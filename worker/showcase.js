// Продані авто на аукціонах США (Copart, IAAI) — лише ПІДТВЕРДЖЕНІ продажі.
//   GET /sold-list?make=&model=&year_from=&year_to=&platform=&cursor=  → пошук проданих за маркою й моделлю
//   GET /showcase       → 5 останніх проданих
//   GET /showcase/tick  → крок тижневого оновлення (бот викликає щогодини)
// Це результати торгів, а не поставки Urban Auto, тому на сайті вони так і підписані.

const STEP = 5;        // запитів за один крок
const LATEST = 5;      // авто в блоці «Останні продані»
const TTL_SOLD = 60 * 60 * 6; // результати пошуку кешуються, щоб берегти ліміт запитів
// [марка, модель] — з цих моделей беремо останні продажі
export const TARGETS = [
  ['Toyota', 'RAV4'], ['Toyota', 'Camry'], ['Honda', 'CR-V'], ['BMW', 'X5'], ['Tesla', 'Model 3'],
  ['Mazda', 'CX-5'], ['Hyundai', 'Tucson'], ['Audi', 'Q5'], ['Volkswagen', 'Tiguan'], ['Nissan', 'Rogue'],
];

/** Понеділок поточного тижня: коли змінюється — збираємо список заново. */
export const period = (d = new Date()) => { const m = new Date(d); m.setUTCDate(m.getUTCDate() - ((m.getUTCDay() + 6) % 7)); return m.toISOString().slice(0, 10); };

/** Лише підтверджений продаж («Sold on Approval» ще може не відбутися). */
export const confirmed = (r) => r.auction?.result_confirmed === true && r.auction?.outcome_status === 'Sold'
  && r.pricing?.sale_price_usd > 0 && Boolean(r.auction?.last_sold_day);

const gearOf = (v) => (/manual/i.test(v || '') ? 'Механіка' : /auto|cvt/i.test(v || '') ? 'Автомат' : '—');
const driveOf = (v) => (/all|awd|4x4|4wd|four/i.test(v || '') ? 'Повний' : /front|fwd/i.test(v || '') ? 'Передній' : /rear|rwd/i.test(v || '') ? 'Задній' : '—');

export function toCard(r, mapCar, make, model) {
  const car = mapCar(r);
  return { ...car, vin: r.vin, make: make || car.make, model: model || car.model, gear: gearOf(r.vehicle_specs?.transmission), drive: driveOf(r.vehicle_specs?.drive_type), bid: Math.round(r.pricing.sale_price_usd), saleDate: r.auction.last_sold_day, images: car.images.slice(0, 10) };
}
const newest = (a, b) => String(b.saleDate).localeCompare(String(a.saleDate));

let ready;
const prepare = (env) => (ready ||= env.DB.prepare('CREATE TABLE IF NOT EXISTS show_cache (k TEXT PRIMARY KEY, body TEXT NOT NULL, at INTEGER NOT NULL)').run());
async function load(env, k) {
  const row = await env.DB.prepare('SELECT body, at FROM show_cache WHERE k = ?1').bind(k).first();
  return row ? { data: JSON.parse(row.body), at: row.at } : null;
}
const save = (env, k, data) => env.DB.prepare('INSERT INTO show_cache (k, body, at) VALUES (?1, ?2, ?3) ON CONFLICT(k) DO UPDATE SET body = ?2, at = ?3').bind(k, JSON.stringify(data), Date.now()).run();

export async function showcaseTick(env, { upstream, mapCar }) {
  if (!env.APIBARA_KEY || !env.DB) return { state: 'off' };
  await prepare(env);
  // замок: два запуски одночасно не повинні витрачати запити двічі
  const now = Date.now();
  const lock = await env.DB.prepare("INSERT INTO show_cache (k, body, at) VALUES ('lock', '1', ?1) ON CONFLICT(k) DO UPDATE SET at = ?1 WHERE at < ?2 RETURNING k").bind(now, now - 20000).first();
  if (!lock) return { state: 'busy' };
  const p = period();
  if ((await load(env, 'current'))?.data.period === p) return { state: 'done' };
  const saved = (await load(env, 'state'))?.data;
  let next = saved?.period === p ? saved.next : 0;

  for (let n = 0; n < STEP && next < TARGETS.length; n += 1) {
    const [make, model] = TARGETS[next];
    const res = await upstream(env, '/vehicles', [['lot_sub_status', 'Ended'], ['make', make.toUpperCase()], ['model', model.toUpperCase()], ['year_from', '2015'], ['per_page', '20']]);
    if ([401, 402, 403, 429, 504].includes(res.status)) return { state: 'limit', next }; // ліміт чи немає відповіді — спробуємо за годину
    const rows = res.ok ? (await res.json()).data || [] : [];
    const best = rows.filter(confirmed).map((r) => toCard(r, mapCar, make, model)).filter((c) => c.images.length >= 4 && c.bid >= 1500).sort(newest)[0];
    await save(env, `latest:${next}`, { period: p, car: best || null });
    next += 1;
    await save(env, 'state', { period: p, next });
  }
  if (next < TARGETS.length) return { state: 'collecting', next };

  const cars = [];
  for (let i = 0; i < TARGETS.length; i += 1) {
    const part = (await load(env, `latest:${i}`))?.data;
    if (part?.period === p && part.car) cars.push(part.car);
  }
  cars.sort(newest);
  if (cars.length >= LATEST) await save(env, 'current', { period: p, cars: cars.slice(0, LATEST) });
  return { state: 'built', total: cars.length };
}

/** Параметри пошуку проданих: лише перевірені значення. */
export function soldParams(query) {
  const text = (k) => { const v = String(query.get(k) || '').trim(); return /^[A-Za-z0-9 .\-()/&]{1,40}$/.test(v) ? v.toUpperCase() : ''; };
  const year = (k) => (/^(19|20)\d\d$/.test(query.get(k) || '') ? query.get(k) : '');
  const make = text('make');
  if (!make) return null;
  const platform = ['copart', 'iaai'].includes(query.get('platform')) ? query.get('platform') : '';
  const params = [['lot_sub_status', 'Ended'], ['make', make], ['model', text('model')], ['year_from', year('year_from')], ['year_to', year('year_to')], ['platform', platform], ['per_page', '20']];
  return params.filter(([, v]) => v);
}

async function soldList(request, env, ctx, { upstream, mapCar, cached }) {
  const query = new URL(request.url).searchParams;
  const params = soldParams(query);
  if (!params) return { status: 400, body: JSON.stringify({ error: 'bad_query', message: 'Оберіть марку.' }) };
  const asked = String(query.get('cursor') || '');
  const cursor = /^[\x21-\x7E]{1,6000}$/.test(asked) ? asked : '';
  const key = `sold/${params.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&')}&c=${encodeURIComponent(cursor)}`;
  return cached(request, ctx, key, TTL_SOLD, async () => {
    const cars = [];
    let next = cursor;
    // на сторінці бувають непідтверджені продажі, тому за потреби беремо ще одну
    for (let page = 0; page < 2 && cars.length < 6; page += 1) {
      const res = await upstream(env, '/vehicles', next ? [...params, ['cursor', next]] : params);
      if (!res.ok && page) break; // друга сторінка не вдалася — віддаємо вже знайдене
      if (res.status === 429) return { status: 429, body: JSON.stringify({ error: 'rate_limited', message: 'Забагато запитів, спробуйте пізніше.' }) };
      if (!res.ok) return { status: 502, body: JSON.stringify({ error: 'upstream', message: 'Сервіс тимчасово недоступний.' }) };
      const j = await res.json();
      cars.push(...(j.data || []).filter(confirmed).map((r) => toCard(r, mapCar)));
      next = j.meta?.has_more ? j.meta?.next_cursor || '' : '';
      if (!next) break;
    }
    cars.sort(newest);
    return { status: 200, body: JSON.stringify({ data: cars, next: next || null }) };
  });
}

export async function showcase(request, env, ctx, h, helpers) {
  const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...extra, ...h } });
  const path = new URL(request.url).pathname.replace(/\/+$/, '');
  if (path === '/sold-list') {
    const r = await soldList(request, env, ctx, helpers);
    return new Response(r.body, { status: r.status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...h } });
  }
  if (path === '/showcase/tick') return json(await showcaseTick(env, helpers));
  if (!env.DB) return json({ data: [] });
  await prepare(env);
  const current = await load(env, 'current');
  const cars = [...(current?.data.cars || [])].sort(newest).slice(0, LATEST);
  return json({ data: cars, updatedAt: current ? new Date(current.at).toISOString() : null }, 200, { 'Cache-Control': 'public, max-age=900' });
}
