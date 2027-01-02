// Cloudflare Worker: безпечний «міст» між сайтом і Apibara.
// Ключ API зберігається як секрет Worker (APIBARA_KEY), у браузер не потрапляє.
//   GET /lot?q=VIN_або_лот          → один лот (у т.ч. проданий)
//   GET /vehicles?make=&year_from=… → каталог (Copart + IAAI) з пагінацією через cursor
//   GET /korea…             → авто з Кореї (Encar), див. korea.js
//   GET /china…             → авто з Китаю (Che168), див. china.js
// Розгортання: див. worker/README.md

import { korea } from './korea.js';
import { china } from './china.js';
import { showcase } from './showcase.js';
import { burst, clientKey, daily, dailyFor, today, used } from '../lib/limits.js';

const API = 'https://apibara.tech/api/v1/vehicle-auction';
const MI = 1.609344;
const TTL_LOT = 60 * 60 * 24;   // проданий лот не змінюється — кеш на добу
const TTL_LIST = 60 * 15;       // каталог — кеш 15 хвилин (економить ліміт запитів)
const STALE = 60 * 60 * 24;     // стару копію (коли сервіс не відповідає) віддаємо не старшу за добу
const TIMEOUT = 12000;          // скільки чекаємо на Apibara
const PER_REQUEST = 10;         // найбільше платних запитів на один запит із сайту
const IP_DAILY = 400;           // платних запитів на добу з однієї адреси
const DAILY = 1200;             // усього на добу, якщо не задано APIBARA_DAILY (тариф 50 000 на місяць, із запасом для іншого проєкту)

const FUEL = { gas: 'Бензин', gasoline: 'Бензин', petrol: 'Бензин', diesel: 'Дизель', hybrid: 'Гібрид', electric: 'Електро', flex: 'Бензин' };
const BODY = { suv: 'Кросовер', sedan: 'Седан', coupe: 'Купе', pickup: 'Пікап', hatchback: 'Хетчбек', wagon: 'Універсал', van: 'Мінівен' };
// порядок має значення: перше збігання виграє, тому точніші назви стоять вище
const DAMAGE = { 'front & rear': 'Передня й задня частини', 'left & right': 'Обидва боки', 'left front': 'Передня ліва частина', 'right front': 'Передня права частина', 'left rear': 'Задня ліва частина', 'right rear': 'Задня права частина', 'front': 'Передня частина', 'rear': 'Задня частина', 'side': 'Бічна частина', 'burn - engine': 'Горів двигун', 'engine burn': 'Горів двигун', 'burn - interior': 'Горів салон', 'interior burn': 'Горів салон', 'burn': 'Після пожежі', 'fire': 'Після пожежі', 'hail': 'Град', 'all over': 'По всьому авто', 'roof': 'Дах', 'flood': 'Затоплення', 'water': 'Затоплення', 'undercarriage': 'Днище', 'vandal': 'Вандалізм', 'mechanical': 'Механічні', 'normal': 'Звичайний знос', 'minor dent': 'Дрібні вм’ятини й подряпини', 'biohazard': 'Біологічне або хімічне забруднення', 'chemical': 'Біологічне або хімічне забруднення', 'frame': 'Пошкоджена рама', 'rollover': 'Перевертання', 'suspension': 'Підвіска', 'transmission': 'Коробка передач', 'engine': 'Двигун', 'electrical': 'Електрика', 'stripped': 'Розукомплектоване', 'theft': 'Після викрадення', 'repossession': 'Вилучене кредитором', 'collision': 'Після зіткнення', 'partial repair': 'Частково відремонтоване', 'rejected repair': 'Ремонт відхилено', 'damage history': 'Є історія пошкоджень', 'vin': 'VIN замінений або відсутній', 'unknown': 'Не вказано', 'none': 'Без пошкоджень' };
const pick = (m, v) => { const k = String(v || '').toLowerCase(); return Object.entries(m).find(([a]) => k.includes(a))?.[1]; };
const ua = (d) => (d ? pick(DAMAGE, d) || d : null);

const cors = (env, origin) => {
  const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  const ok = !allowed.length || allowed.includes(origin);
  return { 'Access-Control-Allow-Origin': ok ? origin || '*' : allowed[0], 'Access-Control-Allow-Methods': 'GET, OPTIONS', Vary: 'Origin' };
};
const json = (data, status, headers, extra = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...extra, ...headers } });

const imagesOf = (r, max = 14) => {
  const items = (r.media?.items || []).filter((i) => i.type === 'image').map((i) => i.large || i.full || i.thumb).filter(Boolean);
  return [...new Set(items.length ? items : r.media?.thumbs || [])].slice(0, max);
};

// Повна картка проданого/окремого лота
function mapLot(r) {
  const km = r.odometer?.km ?? (r.odometer?.mi != null ? Math.round(r.odometer.mi * MI) : null);
  const a = r.auction || {}; const p = r.pricing || {};
  return {
    vin: r.vin, lot: String(r.lot_number ?? ''), platform: r.platform, title: r.title, year: r.year, make: r.make, model: r.model,
    status: a.outcome_status || a.phase_label || null, confirmed: a.result_confirmed === true,
    salePrice: p.sale_price_usd ?? p.last_sold_price_usd ?? null, lastBid: p.current_bid_usd ?? null,
    soldDate: a.last_sold_day || (a.outcome_observed_at ? String(a.outcome_observed_at).slice(0, 10) : null),
    auctionDate: a.auction_at || null, location: r.location?.display || null, damage: ua(r.condition?.primary_damage), km, images: imagesOf(r, 20),
  };
}

// Картка для каталогу (та сама форма, що в cars.json на сайті)
function mapCar(r) {
  const loc = r.location?.display || null;
  const km = r.odometer?.km ?? (r.odometer?.mi != null ? Math.round(r.odometer.mi * MI) : 0);
  const a = r.auction || {};
  const date = (a.is_timed ? a.timed_end_at : null) || a.auction_at || null;
  const specs = r.vehicle_specs || {};
  const images = imagesOf(r);
  return {
    id: String(r.vin || r.lot_number), lot: String(r.lot_number ?? ''), auction: r.platform === 'iaai' ? 'IAAI' : 'Copart',
    country: /canada|\((ON|QC|BC|AB|MB|NS|NB|SK|NL|PE)\)/i.test(String(loc)) ? 'canada' : 'usa',
    make: r.make ? (String(r.make).length <= 3 ? String(r.make).toUpperCase() : String(r.make).toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase())) : '—',
    model: r.model || r.title || '', year: r.year, km: Math.round(km || 0),
    fuel: pick(FUEL, specs.fuel_type) || '—', engine: specs.engine?.size_l ? `${specs.engine.size_l} л` : '—',
    body: pick(BODY, specs.body_style ?? r.title) || '—', damage: ua(r.condition?.primary_damage),
    bid: Math.round(r.pricing?.current_bid_usd ?? 0), location: loc, saleDate: date ? String(date).slice(0, 10) : null,
    image: images[0] || null, images,
  };
}

const SORTS = ['auction_soonest', 'recently_added'];
// Провінції Канади: сервіс не має фільтра за країною, тому для Канади запитуємо лоти за регіонами
const CANADA = ['AB', 'BC', 'MB', 'NB', 'NL', 'NS', 'ON', 'PE', 'QC', 'SK'];

// ---------- перевірка фільтрів: у платний сервіс і в ключ кешу йдуть лише зрозумілі значення ----------
const TYPES = ['AUTOMOBILE', 'SUV', 'PICKUP', 'MOTORCYCLE', 'ATV', 'SNOWMOBILE', 'BOAT', 'JET SKI', 'BUS', 'MOTOR HOME', 'RECREATIONAL VEHICLE (RV)', 'FARM EQUIPMENT', 'AGRICULTURE AND FARM EQUIPMENT', 'HEAVY DUTY TRUCKS', 'CONSTRUCTION EQUIPMENT', 'HEAVY EQUIPMENT', 'INDUSTRIAL EQUIPMENT'];
const CURSOR = /^[\x21-\x7E]{1,6000}$/;
const words = (max) => (v) => v.replace(/[^\p{L}\p{N} .\-_&()/'+]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const int = (v, min, max) => { const n = Number(v); return v && Number.isFinite(n) && n >= min && n <= max ? String(Math.round(n)) : ''; };
const oneOf = (list) => (v) => (list.includes(v) ? v : '');
const year = (v) => int(v, 1900, new Date().getFullYear() + 2);
const amount = (v) => int(v, 0, 10_000_000);
const CHECKS = {
  platform: oneOf(['copart', 'iaai']), type: oneOf(TYPES), make: words(40), model: words(40), s: words(60),
  year_from: year, year_to: year, price_min: amount, price_max: amount, odometer_to: amount,
  sort: oneOf(SORTS), cursor: (v) => (CURSOR.test(v) ? v : ''),
};

export function listParams(query) {
  const params = [['lot_status', 'Open']];
  for (const [k, check] of Object.entries(CHECKS)) {
    const v = check(String(query.get(k) || '').trim());
    if (v) params.push([k, v]);
  }
  const per = query.get('per_page');
  if (per) params.push(['per_page', String(Math.min(40, Math.max(1, parseInt(per, 10) || 20)))]);
  for (const k of ['fuel_type[]', 'damage[]']) {
    for (const v of [...new Set(query.getAll(k).map(words(30)).filter(Boolean))].sort().slice(0, 5)) params.push([k, v]);
  }
  if (!params.some(([k]) => k === 'sort')) params.push(['sort', 'auction_soonest']);
  return params;
}

// ---------- платний сервіс: таймаут, ліміти, стара копія ----------
// Для щогодинної перевірки в боті: коли Apibara востаннє відповідала й коли відмовила (не частіше разу на 10 хвилин)
const noted = {};
async function mark(env, key, value) {
  const now = Date.now();
  if (!env.DB || now - (noted[key] || 0) < 600000) return;
  noted[key] = now;
  await env.DB.prepare('INSERT INTO meta (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = ?2').bind(key, JSON.stringify(value)).run().catch(() => {});
}

async function upstream(env, path, params) {
  const url = new URL(API + path);
  for (const [k, v] of params) url.searchParams.append(k, v);
  const res = await fetch(url, { headers: { 'X-API-Key': env.APIBARA_KEY, Accept: 'application/json' }, signal: AbortSignal.timeout(TIMEOUT) })
    .catch((e) => { console.log('apibara', e.name); return new Response('{}', { status: 504 }); }); // мережа чи таймаут — звичайна помилка, а не падіння
  if (res.ok || res.status === 404) await mark(env, 'apibara_ok', { status: res.status, at: Date.now() });
  else if ([401, 402, 403, 429].includes(res.status) || res.status >= 500) await mark(env, 'apibara_error', { status: res.status, at: Date.now() });
  return res;
}

let spare = 100; // якщо база не відповідає, лишаємо невеликий запас на кожну копію Worker
/** Чи можна зробити ще один платний запит. who — адреса відвідувача ('' — власне оновлення по cron). */
async function spend(env, who) {
  if (who && !(await burst(env.RL_UPSTREAM, who))) return false;
  if (!env.DB) return true;
  const max = Number(env.APIBARA_DAILY) || DAILY;
  try {
    // спершу лише читання: коли денну стелю вибрано, чужі адреси не пишуть у базу
    if ((await used(env, 'apibara')) < max) {
      if (who && !(await dailyFor(env, 'apibara-ip', who, IP_DAILY))) return false;
      if (await daily(env, 'apibara', max)) return true;
    }
    await mark(env, 'apibara_cap', today());
    return false;
  } catch (e) {
    console.log('limit', e.message);
    spare -= 1;
    return spare >= 0;
  }
}

let ready;
const prepare = (env) => (ready ||= env.DB.prepare('CREATE TABLE IF NOT EXISTS api_cache (k TEXT PRIMARY KEY, body TEXT NOT NULL, at INTEGER NOT NULL)').run()
  .catch((e) => { ready = null; throw e; }));
const sha = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, '0')).join('');

/** Кеш Cloudflare → копія в базі → запит. Якщо сервіс не відповів чи ліміт вибрано, віддаємо стару копію. */
async function cached(env, ctx, key, ttl, produce) {
  const cache = caches.default;
  const ck = new Request(`https://cache.local/${key}`);
  const hit = await cache.match(ck);
  if (hit) return { body: await hit.text(), status: 200, hit: true };
  let id = ''; let copy = null;
  if (env.DB) {
    try {
      await prepare(env);
      id = await sha(key);
      copy = await env.DB.prepare('SELECT body, at FROM api_cache WHERE k = ?1').bind(id).first();
    } catch (e) { console.log('cache', e.message); }
  }
  const age = copy ? (Date.now() - copy.at) / 1000 : Infinity;
  if (age < ttl) return { body: copy.body, status: 200, hit: true };
  let out;
  try { out = await produce(); } catch (e) {
    console.log('apibara', e.message);
    out = { status: 502, body: JSON.stringify({ error: 'upstream', message: 'Сервіс тимчасово недоступний.' }) };
  }
  if (out.status === 200) {
    ctx.waitUntil(cache.put(ck, new Response(out.body, { headers: { 'Cache-Control': `max-age=${ttl}` } })));
    if (id) ctx.waitUntil(env.DB.prepare('INSERT INTO api_cache (k, body, at) VALUES (?1, ?2, ?3) ON CONFLICT(k) DO UPDATE SET body = ?2, at = ?3').bind(id, out.body, Date.now()).run().catch((e) => console.log('cache save', e.message)));
  } else if (out.status !== 404 && age < STALE) return { body: copy.body, status: 200, hit: false, stale: true };
  return { ...out, hit: false };
}

export default {
  async fetch(request, env, ctx) {
    const origin = request.headers.get('Origin') || '';
    const h = cors(env, origin);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405, h);
    if (new URL(request.url).pathname.startsWith('/korea')) return korea(request, env, ctx, h); // авто з Кореї, свій ключ
    if (new URL(request.url).pathname.startsWith('/china')) return china(request, env, ctx, h); // авто з Китаю, свій ключ
    if (!env.APIBARA_KEY) return json({ error: 'not_configured', message: 'Сервер пошуку ще не налаштовано.' }, 503, h);

    const u = new URL(request.url);
    const path = u.pathname.replace(/\/+$/, '') || '/';

    // власне оновлення від бота приходить без адреси відвідувача
    const who = request.headers.get('CF-Connecting-IP') ? clientKey(request) : '';
    if (who && !(await burst(env.RL_API, who))) return json({ error: 'rate_limited', message: 'Забагато запитів. Спробуйте за хвилину.' }, 429, h);
    let calls = 0;
    const paid = async (e, p, params) => {
      calls += 1;
      if (calls > PER_REQUEST || !(await spend(e, who))) return new Response('{}', { status: 429 });
      return upstream(e, p, params);
    };
    const keep = (req, c, key, ttl, produce) => cached(env, c, key, ttl, produce);

    // ---- Продані авто: пошук за маркою/моделлю та 5 останніх (оновлюються раз на тиждень) ----
    if (path === '/showcase/tick' && env.DB) ctx.waitUntil(prepare(env).then(() => env.DB.prepare('DELETE FROM api_cache WHERE at < ?1').bind(Date.now() - STALE * 1000).run()).catch((e) => console.log('cache sweep', e.message)));
    if (path === '/sold-list' || path === '/showcase' || path === '/showcase/tick') return showcase(request, env, ctx, h, { upstream: paid, mapCar, cached: keep });

    // ---- Каталог ----
    if (path === '/vehicles') {
      const params = listParams(u.searchParams);
      const canada = u.searchParams.get('country') === 'canada';
      if (canada) for (const st of CANADA) params.push(['loc_state[]', st]);
      const has = (k) => params.some(([n]) => n === k);
      const headers = (hit, stale) => ({ 'Content-Type': 'application/json; charset=utf-8', 'X-Cache': hit ? 'HIT' : stale ? 'STALE' : 'MISS', ...h });

      // Один запит до Apibara (з кешем; при ліміті 429 віддаємо стару копію, якщо вона є)
      const fetchOne = async (ps) => {
        const sorted = [...ps].sort((a, b) => (a[0] + a[1]).localeCompare(b[0] + b[1]));
        const key = 'list/' + sorted.map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
        const r = await cached(env, ctx, key, TTL_LIST, async () => {
          const res = await paid(env, '/vehicles', sorted);
          if (res.status === 429) return { status: 429, body: JSON.stringify({ error: 'rate_limited', message: 'Ліміт запитів вичерпано, спробуйте пізніше.' }) };
          if (!res.ok) return { status: 502, body: JSON.stringify({ error: 'upstream', message: 'Сервіс тимчасово недоступний.' }) };
          const j = await res.json();
          return { status: 200, body: JSON.stringify({ data: (j.data || []).map(mapCar), meta: { next_cursor: j.meta?.next_cursor ?? null, has_more: !!j.meta?.has_more }, fetchedAt: new Date().toISOString() }) };
        });
        return r;
      };

      // Звичайний режим: є пошук/марка/тип/аукціон — прямий запит
      const cur = params.find(([k]) => k === 'cursor')?.[1];
      const mix = Boolean(cur?.startsWith('mix:'));
      const plain = has('platform') || has('type') || has('make') || has('s') || (Boolean(cur) && !mix);
      if (plain) {
        const r = await fetchOne(mix ? params.filter(([k]) => k !== 'cursor') : params);
        return new Response(r.body, { status: r.status, headers: headers(r.hit, r.stale) });
      }

      // Змішаний режим: різні джерела (Copart / IAAI, авто, мото, човни, сільгосптехніка, вантажівки…), кожне зі своїм курсором
      const base = params.filter(([k]) => k !== 'cursor' && k !== 'per_page');
      const perPage = parseInt(params.find(([k]) => k === 'per_page')?.[1] || '20', 10);
      const q = Math.max(2, Math.round(perPage / 4)); // розмір «порції» одного джерела
      const SOURCES = [
        ['ca', [['platform', 'copart'], ['type', 'AUTOMOBILE']], q + 2],
        ['ia', [['platform', 'iaai'], ['type', 'AUTOMOBILE']], q + 2],
        ['cs', [['platform', 'copart'], ['type', 'SUV']], q - 2 > 1 ? q - 2 : 2],
        ['is', [['platform', 'iaai'], ['type', 'PICKUP']], q - 2 > 1 ? q - 2 : 2],
        ['mo', [['type', 'MOTORCYCLE']], 2],
        ['bo', [['type', 'BOAT']], 2],
        ['fa', [['type', 'FARM EQUIPMENT']], 1],
        ['ag', [['type', 'AGRICULTURE AND FARM EQUIPMENT']], 1],
        ['at', [['type', 'ATV']], 1],
        ['tr', [['type', 'HEAVY DUTY TRUCKS']], 1],
      ];
      const state = {};
      if (mix) {
        try {
          const raw = JSON.parse(atob(cur.slice(4)));
          for (const [id] of SOURCES) if (raw?.[id] === null || (typeof raw?.[id] === 'string' && CURSOR.test(raw[id]))) state[id] = raw[id];
        } catch { /* зіпсований курсор — починаємо спочатку */ }
      }
      // для Канади лише чотири легкові джерела: менше запитів — рідше впираємося в ліміт сервісу
      const active = SOURCES.filter(([id]) => (!mix || state[id] !== null) && (!canada || ['ca', 'ia', 'cs', 'is'].includes(id)));
      const results = await Promise.all(active.map(async ([id, extra, n]) => {
        const ps = [...base, ...extra, ['per_page', String(canada ? 10 : n)]];
        if (state[id]) ps.push(['cursor', state[id]]);
        const r = await fetchOne(ps);
        if (r.status !== 200) return { id, err: r };
        const j = JSON.parse(r.body);
        return { id, rows: j.data, next: j.meta?.next_cursor || null, at: j.fetchedAt, hit: r.hit, stale: r.stale };
      }));
      const ok = results.filter((r) => !r.err);
      if (!ok.length) { const e = results[0].err; return new Response(e.body, { status: e.status, headers: headers(false) }); }
      const next = { ...state };
      for (const r of ok) next[r.id] = r.next; // null = джерело вичерпано
      const queues = ok.map((r) => [...r.rows].sort((a, b) => (a.country === 'usa' ? 0 : 1) - (b.country === 'usa' ? 0 : 1)));
      const seen = new Set(); const out = [];
      // по черзі беремо по одному лоту з кожного джерела → різні типи й аукціони, без «кластерів»
      for (let i = 0; queues.some((qq) => i < qq.length); i++) for (const qq of queues) { const c = qq[i]; if (c && !seen.has(c.id)) { seen.add(c.id); out.push(c); } }
      // розводимо однакові марки, що йдуть підряд
      for (let i = 1; i < out.length; i++) {
        if (out[i].make !== out[i - 1].make) continue;
        const j = out.findIndex((c, k) => k > i && c.make !== out[i - 1].make && (out[i + 1] ? c.make !== out[i + 1].make : true));
        if (j > 0) [out[i], out[j]] = [out[j], out[i]];
      }
      const more = Object.values(next).some((v) => v);
      const body = JSON.stringify({ data: out, meta: { next_cursor: more ? 'mix:' + btoa(JSON.stringify(next)) : null, has_more: more }, fetchedAt: ok[0].at });
      return new Response(body, { status: 200, headers: headers(ok.every((r) => r.hit), ok.some((r) => r.stale)) });
    }

    // ---- Метадані фільтрів (типи ТЗ тощо), кеш на добу ----
    if (path === '/filters') {
      const r = await cached(env, ctx, 'filters', TTL_LOT, async () => {
        const res = await paid(env, '/vehicles/filters', []);
        if (!res.ok) return { status: 502, body: JSON.stringify({ error: 'upstream', message: 'Сервіс тимчасово недоступний.' }) };
        return { status: 200, body: await res.text() };
      });
      return new Response(r.body, { status: r.status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...h } });
    }

    // ---- Один лот (VIN / номер лота) ----
    if (path === '/lot' || path === '/') {
      const q = (u.searchParams.get('q') || '').trim().toUpperCase();
      if (!/^[A-HJ-NPR-Z0-9]{11,17}$/.test(q) && !/^\d{5,10}$/.test(q))
        return json({ error: 'bad_query', message: 'Введіть VIN (11–17 символів) або номер лота (5–10 цифр).' }, 400, h);
      const r = await cached(env, ctx, `lot/${q}`, TTL_LOT, async () => {
        const res = await paid(env, `/vehicles/${encodeURIComponent(q)}`, []);
        if (res.status === 404) return { status: 404, body: JSON.stringify({ error: 'not_found', message: 'Лот не знайдено.' }) };
        if (res.status === 429) return { status: 429, body: JSON.stringify({ error: 'rate_limited', message: 'Забагато запитів, спробуйте пізніше.' }) };
        if (!res.ok) return { status: 502, body: JSON.stringify({ error: 'upstream', message: 'Сервіс тимчасово недоступний.' }) };
        const j = await res.json();
        return { status: 200, body: JSON.stringify({ data: mapLot(j.data || j), fetchedAt: new Date().toISOString() }) };
      });
      return new Response(r.body, { status: r.status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'X-Cache': r.hit ? 'HIT' : 'MISS', ...h } });
    }

    return json({ error: 'not_found' }, 404, h);
  },
};
