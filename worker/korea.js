// Авто з Кореї (Encar) через сторонній сервіс encar-api.com. Ключ — секрет Worker ENCAR_API_KEY.
//   GET /korea?make=&model=&year_from=&km_to=&fuel=&seats=&gear=&price_from=&price_to=&sort=&page=
//   GET /korea/models?make=Kia   → моделі марки з кількістю
//   GET /korea/car?id=123        → одне авто: фото, місця, привід, страхова історія
//   GET /korea/tick              → черговий крок «добірки дня» (раз на годину смикає бот lead-bot:
//                                  на безкоштовному Cloudflare вільних розкладів cron не лишилося)
//
// Безкоштовний ключ — 100 запитів на добу, тому:
//   • раз на добу (частинами) збирається «добірка дня»; сторінка без фільтрів живе з неї, без запитів;
//   • пошук за фільтрами кешується на 6 годин; кожен запит рахується, стоп на 95;
//   • коли ліміт вичерпано — стара копія або фільтрація добірки дня.
// Лічильник, кеш і добірка лежать у тій самій базі D1, що й статистика сайту (таблиці korea_*).
import { burst, clientKey, dailyFor } from '../lib/limits.js';

const API = 'https://api.encar-api.com/api';
const PHOTO = 'https://ci.encar.com';
const RATES = 'https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?json';
const DAILY = 95;
const IP_DAY = 40;       // з однієї адреси на добу: щоб один відвідувач (чи скрипт) не забрав увесь денний ліміт
const TTL_LIST = 60 * 60 * 6;
const TTL_CAR = 60 * 60 * 6;
const TTL_MODELS = 60 * 60 * 24;
const PAGE = 24;
const STEP = 5;          // скільки запитів добірки за один запуск cron (щоб не впертися в ліміт CPU)
const MIN_PICK = 200;    // менша добірка вважається невдалою — лишається вчорашня
const EUR_PER_MAN = 6.7; // 10 000 вон ≈ 6,7 € — за цим курсом сервіс фільтрує ціну

const MAKES = ['Hyundai', 'Kia', 'Genesis', 'BMW', 'Mercedes-Benz', 'Audi', 'Volkswagen', 'Porsche', 'Land Rover', 'MINI', 'Tesla', 'Chevrolet', 'Toyota', 'Lexus', 'Volvo', 'Renault Korea', 'KG Mobility (SsangYong)'];
const FUELS = { gasoline: 'Бензин', diesel: 'Дизель', hybrid: 'Гібрид', electric: 'Електро', lpg: 'Газ' };
const SEATS = ['5', '7', '9', '7,9'];
const GEARS = { automatic: ['Автомат', 'Варіатор', 'Напівавтомат'], manual: ['Механіка'] };

// Добірка дня: 32 запити. tag — те, чого немає в рядку (кількість місць), щоб фільтрувати добірку.
export const PICKS = [
  ...MAKES.map((m) => ({ q: { manufacturer: m } })),
  ...['Hyundai', 'Kia', 'Genesis'].map((m) => ({ q: { manufacturer: m, page: 1 } })),
  { q: {} }, { q: { page: 1 } },
  { q: { fuel: 'hybrid', yearFrom: 2022 } }, { q: { fuel: 'hybrid', yearFrom: 2022, page: 1 } },
  { q: { seats: '7,9', fuel: 'diesel' }, tag: '7,9' }, { q: { seats: '7,9', fuel: 'diesel', page: 1 }, tag: '7,9' },
  { q: { seats: '7,9', fuel: 'gasoline' }, tag: '7,9' },
  { q: { priceTo: 7000 } }, { q: { priceTo: 7000, page: 1 } },
  { q: { mileageTo: 30000 } }, { q: { mileageTo: 30000, page: 1 } },
  { q: { fuel: 'electric' } },
];

const num = (v, min, max) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : null; };
const json = (data, status, headers) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers } });
const today = () => new Date().toISOString().slice(0, 10);

// ---------- база: лічильник і кеш ----------
let ready;
function prepare(env) {
  ready ||= env.DB.batch([
    env.DB.prepare('CREATE TABLE IF NOT EXISTS korea_usage (day TEXT PRIMARY KEY, n INTEGER NOT NULL)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS korea_cache (k TEXT PRIMARY KEY, body TEXT NOT NULL, at INTEGER NOT NULL)'),
  ]).catch((e) => { ready = null; throw e; });
  return ready;
}
/** true — запит можна робити (і він уже порахований). */
async function take(env) {
  const row = await env.DB.prepare('INSERT INTO korea_usage (day, n) VALUES (?1, 1) ON CONFLICT(day) DO UPDATE SET n = n + 1 WHERE n < ?2 RETURNING n').bind(today(), DAILY).first();
  return !!row;
}
async function load(env, k) {
  const row = await env.DB.prepare('SELECT body, at FROM korea_cache WHERE k = ?1').bind(k).first();
  return row ? { data: JSON.parse(row.body), at: row.at } : null;
}
const save = (env, k, data) => env.DB.prepare('INSERT INTO korea_cache (k, body, at) VALUES (?1, ?2, ?3) ON CONFLICT(k) DO UPDATE SET body = ?2, at = ?3').bind(k, JSON.stringify(data), Date.now()).run();

/** Один запит до сервісу (з повтором на 503). Повертає { status, data }. */
async function ask(env, path, who) {
  // who порожній — добірка дня по cron, її не обмежуємо за адресою
  if (who) {
    const full = await env.DB.prepare('SELECT 1 FROM korea_usage WHERE day = ?1 AND n >= ?2').bind(today(), DAILY).first();
    if (full || !(await dailyFor(env, 'korea-ip', who, IP_DAY))) return { status: 429 };
  }
  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (!(await take(env))) return { status: 429 };
    let status = 503;
    try {
      const res = await fetch(`${API}/${path}`, { headers: { 'x-api-key': env.ENCAR_API_KEY, Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
      if (res.ok) return { status: 200, data: await res.json() };
      status = res.status;
    } catch (e) { console.log('encar-api', e.message); }
    console.log('encar-api', status, path.split('?')[0]);
    if (status !== 503) return { status };
    await new Promise((ok) => setTimeout(ok, 800));
  }
  return { status: 503 };
}

/** Свіжа копія з бази → запит → стара копія. Порожні списки й помилки не кешуються. */
async function cached(env, k, ttl, path, shape, who) {
  const hit = await load(env, k);
  if (hit && Date.now() - hit.at < ttl * 1000) return { status: 200, data: hit.data, at: hit.at };
  const res = await ask(env, path, who);
  if (res.status === 200) {
    const data = shape(res.data);
    if (!Array.isArray(data.data) || data.data.length) await save(env, k, data);
    return { status: 200, data, at: Date.now() };
  }
  if (res.status !== 404 && hit) return { status: 200, data: hit.data, at: hit.at, old: true };
  return { status: res.status };
}

/** Курс НБУ: гривень за 1 одиницю валюти. Кеш на 12 годин. */
async function rates(env) {
  const hit = await load(env, 'nbu');
  if (hit && Date.now() - hit.at < 43200 * 1000) return hit.data;
  try {
    const list = await (await fetch(RATES, { signal: AbortSignal.timeout(10000) })).json();
    const get = (cc) => list.find((r) => r.cc === cc)?.rate;
    const out = { usd: get('USD'), krw: get('KRW') };
    if (!out.usd || !out.krw) throw new Error('no_rates');
    await save(env, 'nbu', out);
    return out;
  } catch (e) {
    if (hit) return hit.data;
    throw e;
  }
}

// ---------- перетворення ----------
const isLease = (c) => /lease|rent|리스|렌트/i.test([c.SellType, c.en?.sellType, c.en?.leaseType].filter(Boolean).join(' '));

function fuelUa(c) {
  const en = String(c.en?.fuelType || '').toLowerCase();
  const ko = String(c.FuelType || '');
  if (/hybrid|\+\s*electric/.test(en) || /\+전기/.test(ko)) return FUELS.hybrid;
  if (/electric/.test(en) || /^전기/.test(ko)) return FUELS.electric;
  if (/hydrogen/.test(en)) return 'Водень';
  if (/lpg/.test(en) || /LPG/.test(ko)) return FUELS.lpg;
  if (/diesel/.test(en) || /디젤/.test(ko)) return FUELS.diesel;
  if (/gasoline/.test(en) || /가솔린/.test(ko)) return FUELS.gasoline;
  return null;
}
const GEAR_UA = [[/semi|세미/i, 'Напівавтомат'], [/cvt/i, 'Варіатор'], [/manual|수동/i, 'Механіка'], [/auto|오토/i, 'Автомат']];
const gearUa = (c) => GEAR_UA.find(([re]) => re.test(c.en?.transmission || c.Transmission || ''))?.[1] || null;

// API часто віддає порожній привід, тому беремо його з назви комплектації
export function driveOf(badge, drive) {
  const s = `${badge || ''} ${drive || ''}`;
  if (/4WD|AWD|xDrive|quattro|4MATIC|4MOTION/i.test(s)) return 'Повний';
  if (/2WD|sDrive|FWD|RWD/i.test(s)) return '2WD';
  return null;
}

export function photo(path, h) {
  const p = String(path || '');
  if (!/^\/?carpicture[\w./-]*$/i.test(p) || p.includes('..')) return null;
  const file = p.endsWith('_') ? `${p}001.jpg` : p;
  return `${PHOTO}/${file.replace(/^\//, '')}?impolicy=heightRate&rh=${h}&cw=${Math.round(h * 1.8)}&ch=${h}&cg=Center`;
}

// Ціна в Encar — у десятках тисяч вон
const usd = (price, r) => (price > 0 ? Math.round((price * 10000 * r.krw) / r.usd) : null);

export function mapCar(c, r) {
  const en = c.en || {};
  const ym = String(c.Year || '');
  const prev = c.priceDrop?.previousPrice;
  return {
    id: String(c.Id),
    make: en.manufacturer || c.Manufacturer || '',
    model: en.model || c.Model || '',
    badge: en.badge || '',
    year: Number(c.FormYear) || Number(ym.slice(0, 4)) || null,
    made: ym.length === 6 ? `${ym.slice(4)}.${ym.slice(0, 4)}` : null,
    km: Number(c.Mileage) || 0,
    fuel: fuelUa(c),
    gear: gearUa(c),
    engineCc: Number(c.displacementCc) || null,
    powerPs: c.powerPs || null,
    priceKrw: c.Price > 0 ? c.Price * 10000 : null,
    priceUsd: usd(c.Price, r),
    dropUsd: prev > c.Price ? usd(prev, r) - usd(c.Price, r) : null,
    image: photo(c.Photos?.[0]?.location || c.Photo, 480),
  };
}
const mapList = (j, r) => (j.results || []).filter((c) => !isLease(c)).map((c) => mapCar(c, r)).filter((c) => c.priceUsd && c.image);

export function mapDetail(c, r) {
  const en = c.en || {};
  const d = c.details || {};
  const h = c.history;
  const base = mapCar(c, r);
  return {
    ...base,
    color: en.color || null,
    body: en.body || null,
    drive: driveOf(base.badge, d.drive),
    seats: d.seats || null,
    engineCc: d.displacement || base.engineCc,
    vin: d.vin || null,
    images: (c.Photos || []).map((p) => photo(p.location, 900)).filter(Boolean).slice(0, 30),
    history: h ? {
      accidents: (h.ownAccidents || 0) + (h.otherAccidents || 0),
      owners: h.ownerChanges ?? null,
      totalLoss: h.totalLoss || 0,
      flood: (h.floodTotalLoss || 0) + (h.floodPartialLoss || 0),
      theft: h.theft || 0,
      rental: !!h.usedAsRental,
      commercial: !!h.usedCommercially,
    } : null,
  };
}

// ---------- фільтри ----------
/** Лише перевірені значення з адреси. */
export function filtersOf(s) {
  const f = {};
  const make = MAKES.find((m) => m === s.get('make'));
  if (make) f.make = make;
  const model = String(s.get('model') || '').replace(/[^\p{L}\p{N} .\-()]/gu, '').trim().slice(0, 40);
  if (model) f.model = model;
  const year = num(s.get('year_from'), 1990, 2100); if (year) f.year_from = year;
  const km = num(s.get('km_to'), 0, 1000000); if (km) f.km_to = km;
  if (Object.hasOwn(FUELS, s.get('fuel') || '')) f.fuel = s.get('fuel');
  if (SEATS.includes(s.get('seats'))) f.seats = s.get('seats');
  if (Object.hasOwn(GEARS, s.get('gear') || '')) f.gear = s.get('gear');
  const from = num(s.get('price_from'), 0, 1000000); if (from) f.price_from = from;
  const to = num(s.get('price_to'), 0, 1000000); if (to) f.price_to = to;
  if (['cheap', 'expensive'].includes(s.get('sort'))) f.sort = s.get('sort');
  return f;
}

/** Фільтри сайту → параметри сервісу. */
export function buildQuery(f, page, r) {
  const q = new URLSearchParams();
  const put = (k, v) => v !== undefined && q.set(k, String(v));
  put('manufacturer', f.make);
  put('model', f.model);
  put('yearFrom', f.year_from);
  put('mileageTo', f.km_to);
  put('fuel', f.fuel);
  put('seats', f.seats);
  put('transmission', f.gear);
  // Клієнт вводить долари; сервіс фільтрує в євро за власним курсом до вони
  const toEur = (v) => Math.round(((v * r.usd) / r.krw / 10000) * EUR_PER_MAN);
  if (f.price_from) put('priceFrom', toEur(f.price_from));
  if (f.price_to) put('priceTo', toEur(f.price_to));
  put('sort', { cheap: 'priceAsc', expensive: 'priceDesc' }[f.sort]);
  q.set('page', String(page));
  q.set('count', String(PAGE));
  q.sort();
  return q;
}

/** Те саме на добірці дня — коли запити на сьогодні вичерпані. */
export function filterPick(cars, f) {
  const list = cars.filter((c) => (!f.make || c.make.toLowerCase() === f.make.toLowerCase())
    && (!f.model || c.model.toLowerCase().includes(f.model.toLowerCase()))
    && (!f.year_from || c.year >= f.year_from)
    && (!f.km_to || c.km <= f.km_to)
    && (!f.fuel || c.fuel === FUELS[f.fuel])
    && (!f.seats || (c.seatsTag && (f.seats === '7,9' || c.seatsTag === f.seats)))
    && (!f.gear || GEARS[f.gear].includes(c.gear))
    && (!f.price_from || c.priceUsd >= f.price_from)
    && (!f.price_to || c.priceUsd <= f.price_to));
  if (f.sort === 'cheap') list.sort((a, b) => a.priceUsd - b.priceUsd);
  if (f.sort === 'expensive') list.sort((a, b) => b.priceUsd - a.priceUsd);
  return list;
}

const slice = (cars, page) => ({ data: cars.slice(page * PAGE, (page + 1) * PAGE), total: cars.length, page, hasMore: (page + 1) * PAGE < cars.length });

// ---------- добірка дня (по STEP запитів на кожен запуск /korea/tick) ----------
export async function koreaPick(env) {
  if (!env.ENCAR_API_KEY || !env.DB) return;
  await prepare(env);
  // замок: два запуски одночасно не повинні витрачати запити двічі
  const now = Date.now();
  const lock = await env.DB.prepare("INSERT INTO korea_cache (k, body, at) VALUES ('pick:lock', '1', ?1) ON CONFLICT(k) DO UPDATE SET at = ?1 WHERE at < ?2 RETURNING k").bind(now, now - 120000).first();
  if (!lock) return;
  const day = today();
  const current = await load(env, 'pick');
  if (current?.data.day === day) return;
  const state = (await load(env, 'pick:state'))?.data;
  let next = state?.day === day ? state.next : 0;
  if (next >= PICKS.length) return; // сьогодні вже пробували
  const r = await rates(env);
  for (let n = 0; n < STEP && next < PICKS.length; n += 1) {
    const { q, tag } = PICKS[next];
    const p = new URLSearchParams(Object.entries({ page: 0, ...q, count: 50 }).map(([k, v]) => [k, String(v)]));
    const res = await ask(env, `cars?${p}`);
    if (res.status === 429 || res.status === 401 || res.status === 403) break;
    const cars = res.status === 200 ? mapList(res.data, r).map((c) => (tag ? { ...c, seatsTag: tag } : c)) : [];
    await save(env, `pick:${next}`, { day, cars });
    next += 1;
    await save(env, 'pick:state', { day, next });
  }
  if (next < PICKS.length) return;
  const byId = new Map();
  for (let i = 0; i < PICKS.length; i += 1) {
    const part = (await load(env, `pick:${i}`))?.data;
    if (part?.day !== day) continue;
    for (const c of part.cars) byId.set(c.id, { ...byId.get(c.id), ...c });
  }
  const cars = [...byId.values()].sort((a, b) => Number(b.id) - Number(a.id)); // новіші оголошення — вище
  if (cars.length >= MIN_PICK) await save(env, 'pick', { day, cars });
  // прибирання старих записів
  await env.DB.prepare("DELETE FROM korea_cache WHERE at < ?1 AND k NOT IN ('pick', 'nbu')").bind(Date.now() - 7 * 86400000).run();
}

// ---------- запити з сайту ----------
const fail = (status, headers) => {
  if (status === 404) return json({ error: 'gone', message: 'Це авто вже продане.' }, 404, headers);
  if (status === 429) return json({ error: 'rate_limited', message: 'На сьогодні ліміт пошуку вичерпано. Залиште заявку — підберемо авто вручну.' }, 429, headers);
  return json({ error: 'upstream', message: 'Оголошення тимчасово недоступні. Залиште заявку — підберемо авто вручну.' }, 502, headers);
};

export async function korea(request, env, ctx, headers) {
  const url = new URL(request.url);
  // Виклик без перевірки джерела: за добу все одно буде не більше запитів, ніж у добірці
  if (url.pathname.replace(/\/+$/, '') === '/korea/tick') { await koreaPick(env); return json({ ok: true }, 200, headers); }
  // Ліміт запитів малий, тому пускаємо лише запити з нашого сайту
  const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim());
  if (!allowed.includes(request.headers.get('Origin') || '')) return json({ error: 'forbidden' }, 403, headers);
  const who = clientKey(request);
  if (!(await burst(env.RL_SEARCH, who))) return json({ error: 'busy', message: 'Забагато запитів одночасно. Спробуйте за хвилину.' }, 429, headers);
  if (!env.ENCAR_API_KEY || !env.DB) return json({ error: 'not_configured' }, 503, headers);

  await prepare(env);
  let r;
  try { r = await rates(env); } catch { return fail(502, headers); }
  const path = url.pathname.replace(/\/+$/, '');

  if (path === '/korea/car') {
    const id = String(url.searchParams.get('id') || '');
    if (!/^\d{5,12}$/.test(id)) return json({ error: 'invalid' }, 400, headers);
    const out = await cached(env, `car:${id}`, TTL_CAR, `car?id=${id}`, (c) => ({ car: mapDetail(c, r) }), who);
    return out.status === 200 ? json({ data: out.data.car }, 200, headers) : fail(out.status, headers);
  }

  if (path === '/korea/models') {
    const make = MAKES.find((m) => m === url.searchParams.get('make'));
    if (!make) return json({ error: 'invalid' }, 400, headers);
    const q = new URLSearchParams({ facets: '1', manufacturer: make });
    const out = await cached(env, `models:${make}`, TTL_MODELS, `cars?${q}`, (j) => ({ data: (j.models || []).filter((m) => m.modelEn && m.count).map((m) => ({ name: m.modelEn, count: m.count })) }), who);
    return out.status === 200 ? json(out.data, 200, headers) : fail(out.status, headers);
  }

  const f = filtersOf(url.searchParams);
  const page = num(url.searchParams.get('page'), 0, 200) || 0;
  const filtered = Object.keys(f).length > 0;
  // Добірку читаємо лише коли вона потрібна (це найбільший запис у базі)
  const fromPick = async (extra) => {
    const row = await load(env, 'pick');
    if (!row) return null;
    const cars = filtered ? filterPick(row.data.cars, f) : row.data.cars;
    return json({ ...slice(cars, page), source: 'pick', fetchedAt: new Date(row.at).toISOString(), ...extra }, 200, headers);
  };

  // Без фільтрів — добірка дня, жодного запиту
  if (!filtered) { const res = await fromPick(); if (res) return res; }

  const q = buildQuery(f, page, r);
  const out = await cached(env, `list:${q}`, TTL_LIST, `cars?${q}`, (j) => ({ data: mapList(j, r), total: j.total || 0, page, hasMore: (page + 1) * PAGE < (j.total || 0) }), who);
  if (out.status === 200) return json({ ...out.data, source: 'search', fetchedAt: new Date(out.at).toISOString() }, 200, headers);
  const res = await fromPick({ limited: true });
  if (res) return res;
  return fail(out.status, headers);
}
