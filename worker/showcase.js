// Вітрина проданих авто: близько 100 ПІДТВЕРДЖЕНИХ продажів з аукціонів США (Copart, IAAI).
//   GET /showcase       → готовий список
//   GET /showcase/tick  → крок оновлення (бот викликає щогодини)
// Список збирається двічі на місяць: 1-го та 15-го числа, по кілька запитів за один крок.
// Це результати торгів, а не поставки Urban Auto, тому на сайті вони так і підписані.

const STEP = 6;       // запитів за один крок
const PER_MODEL = 3;  // авто однієї моделі
const MIN_LIST = 40;  // менше — лишаємо попередній список
// [марка, модель на сайті] — у запиті сервісу великими літерами
export const TARGETS = [
  ['Toyota', 'RAV4'], ['Toyota', 'Camry'], ['Toyota', 'Corolla'], ['Toyota', 'Highlander'], ['Toyota', 'Prius'],
  ['Honda', 'CR-V'], ['Honda', 'Accord'], ['Honda', 'Civic'], ['Nissan', 'Rogue'], ['Nissan', 'Leaf'],
  ['Mazda', 'CX-5'], ['Hyundai', 'Tucson'], ['Hyundai', 'Santa Fe'], ['Hyundai', 'Elantra'], ['Kia', 'Sportage'],
  ['Kia', 'Sorento'], ['Tesla', 'Model 3'], ['Tesla', 'Model Y'], ['BMW', 'X3'], ['BMW', 'X5'],
  ['Mercedes-Benz', 'GLC'], ['Mercedes-Benz', 'GLE'], ['Audi', 'Q5'], ['Volkswagen', 'Tiguan'], ['Volkswagen', 'Jetta'],
  ['Ford', 'Escape'], ['Ford', 'Mustang'], ['Ford', 'F-150'], ['Chevrolet', 'Equinox'], ['Jeep', 'Compass'],
  ['Jeep', 'Grand Cherokee'], ['Jeep', 'Wrangler'], ['Subaru', 'Forester'], ['Subaru', 'Outback'], ['Lexus', 'RX'],
  ['Porsche', 'Cayenne'], ['Volvo', 'XC60'], ['Audi', 'Q7'], ['Dodge', 'Challenger'], ['Mitsubishi', 'Outlander'],
];

// Коли аукціон не вказав кузов — лише для моделей, де він один
const CROSSOVERS = ['RAV4', 'Highlander', 'CR-V', 'Rogue', 'CX-5', 'Tucson', 'Santa Fe', 'Sportage', 'Sorento', 'Model Y', 'X3', 'X5', 'GLC', 'GLE', 'Q5', 'Q7', 'Tiguan', 'Escape', 'Equinox', 'Compass', 'Grand Cherokee', 'Wrangler', 'Forester', 'Outback', 'RX', 'Cayenne', 'XC60', 'Outlander'];
const BODY_OF = { Camry: 'Седан', 'Model 3': 'Седан', Jetta: 'Седан', Prius: 'Хетчбек', Leaf: 'Хетчбек', 'F-150': 'Пікап', Challenger: 'Купе' };
export const withBody = (c) => (c.body && c.body !== '—' ? c : { ...c, body: CROSSOVERS.includes(c.model) ? 'Кросовер' : BODY_OF[c.model] || '—' });

export const period = (d = new Date()) => `${d.toISOString().slice(0, 7)}-${d.getUTCDate() < 15 ? 'A' : 'B'}`;

/** Лише підтверджений продаж («Sold on Approval» ще може не відбутися). */
export const confirmed = (r) => r.auction?.result_confirmed === true && r.auction?.outcome_status === 'Sold'
  && r.pricing?.sale_price_usd >= 1500 && r.year >= 2015 && Boolean(r.auction?.last_sold_day);

const gearOf = (v) => (/manual/i.test(v || '') ? 'Механіка' : /auto|cvt/i.test(v || '') ? 'Автомат' : '—');
const driveOf = (v) => (/all|awd|4x4|4wd|four/i.test(v || '') ? 'Повний' : /front|fwd/i.test(v || '') ? 'Передній' : /rear|rwd/i.test(v || '') ? 'Задній' : '—');

export function pickSold(rows, [make, model], mapCar) {
  return rows.filter(confirmed).map((r) => {
    const car = mapCar(r);
    return { ...car, vin: r.vin, make, model, trim: r.model || '', gear: gearOf(r.vehicle_specs?.transmission), drive: driveOf(r.vehicle_specs?.drive_type), bid: Math.round(r.pricing.sale_price_usd), saleDate: r.auction.last_sold_day, images: car.images.slice(0, 10) };
  }).filter((c) => c.images.length >= 4).slice(0, PER_MODEL);
}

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
    if (res.status === 429 || res.status === 401 || res.status === 403) return { state: 'limit', next };
    const rows = res.ok ? (await res.json()).data || [] : [];
    await save(env, `part:${next}`, { period: p, cars: pickSold(rows, TARGETS[next], mapCar) });
    next += 1;
    await save(env, 'state', { period: p, next });
  }
  if (next < TARGETS.length) return { state: 'collecting', next };

  const parts = [];
  for (let i = 0; i < TARGETS.length; i += 1) {
    const part = (await load(env, `part:${i}`))?.data;
    parts.push(part?.period === p ? part.cars : []);
  }
  // по одному авто кожної моделі за коло — щоб однакові не стояли поруч
  const seen = new Set(); const cars = [];
  for (let n = 0; n < PER_MODEL; n += 1) for (const list of parts) { const c = list[n]; if (c && !seen.has(c.id)) { seen.add(c.id); cars.push(c); } }
  if (cars.length >= MIN_LIST) await save(env, 'current', { period: p, cars });
  return { state: 'built', total: cars.length };
}

export async function showcase(request, env, h, helpers) {
  const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...extra, ...h } });
  if (new URL(request.url).pathname.replace(/\/+$/, '') === '/showcase/tick') return json(await showcaseTick(env, helpers));
  if (!env.DB) return json({ data: [] });
  await prepare(env);
  const current = await load(env, 'current');
  return json({ data: (current?.data.cars || []).map(withBody), updatedAt: current ? new Date(current.at).toISOString() : null }, 200, { 'Cache-Control': 'public, max-age=900' });
}
