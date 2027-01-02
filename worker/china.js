// Авто з Китаю: Che168 через XAPI China (сторонній сервіс, не офіційний Che168).
//   GET /china?make=&model=&year_from=&km_to=&fuel=&body=&gear=&price_from=&price_to=&sort=&page=
//   GET /china/car?id=59967821
// Ключ: npx wrangler secret put XAPI_CHINA_KEY
// Безкоштовний тариф: 500 запитів на місяць і 5 за хвилину. Тому запит іде лише на дію відвідувача
// (добірки за розкладом немає), відповіді кешуються в D1, а лічильник не дає перевищити ліміт.
import { burst, clientKey, dailyFor } from '../lib/limits.js';
import { noHan, saneKm, withMake } from '../lib/clean.js';

const API = 'https://api.xapichina.com/v1';
const RATES = 'https://bank.gov.ua/NBUStatService/v1/statdirectory/exchange?json';
const MONTH = 480;
const DAY = 40;
const IP_DAY = 20; // з однієї адреси на добу: щоб один відвідувач (чи скрипт) не забрав увесь денний ліміт
const TTL_FRONT = 60 * 60 * 12; // сторінка без фільтрів
const TTL_LIST = 60 * 60 * 6;
const TTL_CAR = 60 * 60 * 24;

export const MAKES = ['BYD', 'Geely', 'Chery', 'Haval', 'Changan', 'Tank', 'Zeekr', 'Li Auto', 'NIO', 'XPeng', 'Xiaomi', 'Hongqi', 'Voyah', 'Denza', 'Lynk & Co', 'Leapmotor', 'MG', 'Exeed', 'Jetour',
  'Volkswagen', 'Toyota', 'Honda', 'Nissan', 'Mazda', 'Buick', 'Audi', 'BMW', 'Mercedes-Benz', 'Porsche', 'Lexus', 'Land Rover', 'Volvo', 'Tesla'];
const FUELS = ['gasoline', 'diesel', 'hybrid', 'new_energy'];
const BODIES = ['suv', 'mpv', 'compact', 'midsize', 'large', 'pickup', 'sports'];
const GEARS = ['automatic', 'manual'];
const SORTS = { new: 'newest', cheap: 'price_asc', expensive: 'price_desc' };

const json = (data, status, headers) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...headers } });

// ---------- база: кеш і лічильник ----------
async function prepare(env) {
  await env.DB.batch([
    env.DB.prepare('CREATE TABLE IF NOT EXISTS china_usage (k TEXT PRIMARY KEY, n INTEGER NOT NULL)'),
    env.DB.prepare('CREATE TABLE IF NOT EXISTS china_cache (k TEXT PRIMARY KEY, body TEXT NOT NULL, at INTEGER NOT NULL)'),
  ]);
}
async function count(env, k, limit) {
  const row = await env.DB.prepare('INSERT INTO china_usage (k, n) VALUES (?1, 1) ON CONFLICT(k) DO UPDATE SET n = n + 1 WHERE n < ?2 RETURNING n').bind(k, limit).first();
  return !!row;
}
async function take(env, who) {
  const day = new Date().toISOString().slice(0, 10);
  // спершу лише читання: коли ліміт уже вибрано, нічого не пишемо в базу
  if (await env.DB.prepare('SELECT 1 FROM china_usage WHERE (k = ?1 AND n >= ?2) OR (k = ?3 AND n >= ?4) LIMIT 1').bind(`day:${day}`, DAY, `month:${day.slice(0, 7)}`, MONTH).first()) return false;
  if (!(await dailyFor(env, 'china-ip', who, IP_DAY))) return false;
  return (await count(env, `day:${day}`, DAY)) && (await count(env, `month:${day.slice(0, 7)}`, MONTH));
}
async function load(env, k) {
  const row = await env.DB.prepare('SELECT body, at FROM china_cache WHERE k = ?1').bind(k).first();
  return row ? { data: JSON.parse(row.body), at: row.at } : null;
}
const save = (env, k, data) => env.DB.prepare('INSERT INTO china_cache (k, body, at) VALUES (?1, ?2, ?3) ON CONFLICT(k) DO UPDATE SET body = ?2, at = ?3').bind(k, JSON.stringify(data), Date.now()).run();

/** Один запит до сервісу. Повертає { status, data }; status 'limit' — власний ліміт вичерпано. */
async function ask(env, path, who) {
  if (!(await take(env, who))) return { status: 'limit' };
  try {
    const res = await fetch(`${API}/${path}`, { headers: { 'X-API-Key': env.XAPI_CHINA_KEY, Accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
    if (res.ok) return { status: 200, data: await res.json() };
    console.log('xapichina', res.status, path.split('?')[0]);
    return { status: res.status };
  } catch (e) {
    console.log('xapichina', e.message);
    return { status: 503 };
  }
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
  if (res.status !== 404 && hit) return { status: 200, data: hit.data, at: hit.at };
  return { status: res.status };
}

/** Курс НБУ: гривень за 1 долар і 1 юань. Кеш на 12 годин. */
async function rates(env) {
  const hit = await load(env, 'nbu');
  if (hit && Date.now() - hit.at < 43200 * 1000) return hit.data;
  try {
    const list = await (await fetch(RATES, { signal: AbortSignal.timeout(10000) })).json();
    const get = (cc) => list.find((r) => r.cc === cc)?.rate;
    const out = { usd: get('USD'), cny: get('CNY') };
    if (!out.usd || !out.cny) throw new Error('no_rates');
    await save(env, 'nbu', out);
    return out;
  } catch (e) {
    if (hit) return hit.data;
    throw e;
  }
}

// ---------- перетворення ----------
const usd = (cny, r) => (cny > 0 ? Math.round((cny * r.cny) / r.usd) : null);
export const https = (u) => {
  const s = String(u || '').trim().replace(/^\/\//, 'https://').replace(/^http:\/\//i, 'https://');
  return /^https:\/\/[^\s"'<>]+$/i.test(s) ? s : null;
};
const FUEL_UA = [[/plug|phev|插电/i, 'Плагін-гібрид'], [/range|extend|增程/i, 'Гібрид зі збільшеним запасом ходу'], [/hybrid|混/i, 'Гібрид'], [/electric|纯电/i, 'Електро'], [/diesel|柴/i, 'Дизель'], [/gasoline|petrol|汽油/i, 'Бензин']];
const GEAR_UA = [[/manual|手动/i, 'Механіка'], [/cvt|无级/i, 'Варіатор'], [/auto|dct|at|自动|双离合/i, 'Автомат']];
const DRIVE_UA = [[/4wd|awd|all|four|四驱/i, 'Повний'], [/front|fwd|前驱/i, 'Передній'], [/rear|rwd|后驱/i, 'Задній']];
const ua = (map, v) => (v ? map.find(([re]) => re.test(String(v)))?.[1] || String(v) : null);

// Моделі, які сервіс знаходить лише за китайською назвою (перевірено пошуком 2027-01-01)
const ALIASES = {
  BYD: { 'yuan plus': '元PLUS', 'atto 3': '元PLUS', 'song plus': '宋PLUS新能源', 'seal u': '宋PLUS新能源', seagull: '海鸥', 'dolphin surf': '海鸥', 'dolphin mini': '海鸥' },
};

// У назвах трапляються китайські слова. Відомі перекладаємо, а невідомі лишаємо: там часто назва моделі.
// Довші слова стоять перед коротшими.
const WORDS = [
  ['汉兰达', 'Highlander'], ['马自达', 'Mazda'], ['帕萨特', 'Passat'], ['凯美瑞', 'Camry'], ['卡罗拉', 'Corolla'], ['艾瑞泽', 'Arrizo'], ['驱逐舰', 'Destroyer'], ['护卫舰', 'Frigate'],
  ['海豹', 'Seal'], ['海豚', 'Dolphin'], ['海鸥', 'Seagull'], ['朗逸', 'Lavida'], ['速腾', 'Sagitar'], ['迈腾', 'Magotan'], ['宝来', 'Bora'], ['探岳', 'Tayron'], ['途岳', 'Tharu'], ['途观', 'Tiguan'],
  ['雷凌', 'Levin'], ['雅阁', 'Accord'], ['思域', 'Civic'], ['轩逸', 'Sylphy'], ['天籁', 'Teana'], ['奇骏', 'X-Trail'], ['逍客', 'Qashqai'], ['荣放', 'RAV4'], ['皓影', 'Breeze'], ['普拉多', 'Prado'],
  ['瑞虎', 'Tiggo'], ['星越', 'Xingyue'], ['博越', 'Boyue'], ['帝豪', 'Emgrand'], ['缤越', 'Coolray'], ['哈弗', 'Haval'], ['坦克', 'Tank'], ['长安', 'Changan'], ['吉利', 'Geely'], ['奇瑞', 'Chery'],
  ['比亚迪', 'BYD'], ['特斯拉', 'Tesla'], ['大众', 'Volkswagen'], ['丰田', 'Toyota'], ['本田', 'Honda'], ['日产', 'Nissan'], ['奥迪', 'Audi'], ['宝马', 'BMW'], ['奔驰', 'Mercedes-Benz'], ['别克', 'Buick'], ['保时捷', 'Porsche'], ['雷克萨斯', 'Lexus'], ['路虎', 'Land Rover'], ['沃尔沃', 'Volvo'],
  ['理想', 'Li Auto'], ['蔚来', 'NIO'], ['小鹏', 'XPeng'], ['极氪', 'Zeekr'], ['领克', 'Lynk & Co'], ['问界', 'AITO'], ['小米', 'Xiaomi'], ['红旗', 'Hongqi'], ['荣威', 'Roewe'], ['名爵', 'MG'],
  ['林肯', 'Lincoln'], ['凯迪拉克', 'Cadillac'], ['现代', 'Hyundai'], ['起亚', 'Kia'], ['福特', 'Ford'], ['雪佛兰', 'Chevrolet'], ['斯柯达', 'Skoda'], ['三菱', 'Mitsubishi'], ['英菲尼迪', 'Infiniti'], ['讴歌', 'Acura'], ['捷豹', 'Jaguar'], ['斯巴鲁', 'Subaru'], ['标致', 'Peugeot'],
  ['传祺', 'Trumpchi'], ['五菱', 'Wuling'], ['宝骏', 'Baojun'], ['捷途', 'Jetour'], ['星途', 'Exeed'], ['腾势', 'Denza'], ['岚图', 'Voyah'], ['零跑', 'Leapmotor'], ['深蓝', 'Deepal'],
  ['新能源', 'New Energy'], ['后轮驱动版', 'RWD'], ['全轮驱动版', 'AWD'], ['四驱', '4WD'], ['两驱', '2WD'], ['长续航', 'Long Range'], ['高性能版', 'Performance'], ['自动', 'Automatic'], ['手动', 'Manual'],
  ['旗舰', 'Flagship'], ['豪华', 'Luxury'], ['尊贵', 'Premium'], ['舒适', 'Comfort'], ['精英', 'Elite'], ['时尚', 'Style'], ['运动', 'Sport'], ['尊享', 'Premium'], ['智享', ''], ['改款', ''],
  ['海狮', 'Sealion'], ['途安', 'Touran'], ['远景', 'Vision'], ['沃兰多', 'Orlando'], ['影豹', 'Empow'], ['骐达', ''], ['冠军', 'Champion'], ['座', ' seats'],
  // назви комплектацій та норм викидів, без яких назва читається краще
  ['智联创领', ''], ['国VI', ''], ['国V', ''], ['超越', ''], ['荣耀', ''], ['尊荣', ''], ['风尚', ''], ['节能', ''], ['全时', ''], ['悦酷', ''], ['智航', ''], ['纵享', ''], ['款', ''], ['尚', ''],
];
// однозначні назви BYD перекладаємо лише там, де це справді модель: «秦 PLUS», «汉 EV»
const BYD = { 秦: 'Qin', 汉: 'Han', 唐: 'Tang', 宋: 'Song', 元: 'Yuan' };
export function cleanTitle(value, make) {
  let t = String(value || '');
  for (const [zh, en] of WORDS) t = t.split(zh).join(` ${en} `);
  t = t.replace(/(秦|汉|唐|宋|元)(?=\s*(PLUS|Plus|Pro|DM|EV|MAX|Max|L\b|New Energy|\d|$))/g, (m) => ` ${BYD[m]} `)
    .replace(/\b(19|20)\d\d\s*(model year\b|款)/gi, ' ') // рік і так показаний на картці
    .replace(/[\u3000-\u303f\uff00-\uffef]+/g, ' ')
    .replace(/版|型(?![\u4e00-\u9fff])/g, ' ')
    .replace(/\s+\+(?=\s|$)/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/(^| )([\w-]+(?: [\w-]+)?) \2(?= |$)/g, '$1$2') // «AMG AMG», «X6 M X6 M»
    .trim();
  if (/^Model [3YSX]\b/.test(t)) return `Tesla ${t}`;
  // коли шукають за маркою, а в назві її нема — додаємо
  return make && t && !t.toLowerCase().includes(make.toLowerCase()) ? `${make} ${t}` : t;
}
// ієрогліфи, яких немає в словнику, покупцеві нічого не скажуть — прибираємо з готової назви
const latin = (t) => t.replace(/[\u2e80-\u9fff\uf900-\ufaff]+/g, ' ').replace(/\(\s*\)/g, ' ').replace(/\s+/g, ' ').trim();
// мініатюра 320×240 замала для картки — беремо 640×480 з того ж сховища
const bigger = (u) => (u ? u.replace('/320x240_0_q87_c42_', '/640x480_0_q87_c42_') : u);

export function mapCar(c, r, make) {
  return {
    id: String(c.id),
    title: withMake(latin(cleanTitle(c.title, make)), latin(cleanTitle(c.manufacturer))),
    year: c.year || null,
    km: saneKm(c.mileage_km),
    city: noHan(c.location) || null,
    url: https(c.source_url),
    priceCny: c.price_cny || null,
    priceUsd: usd(c.price_cny, r),
    image: bigger(https(c.thumbnail)),
  };
}
const mapList = (j, r, make) => (j.results || []).map((c) => mapCar(c, r, make)).filter((c) => c.priceUsd && c.image && c.title);

export function mapDetail(c, r) {
  const reg = String(c.registration_date || '').match(/(\d{4})\D+(\d{1,2})/);
  return {
    ...mapCar({ ...c, year: c.model_year }, r, c.manufacturer),
    ...(/[\u4e00-\u9fff]/.test(cleanTitle(c.title)) && c.model ? { title: latin(cleanTitle(c.model, c.manufacturer)) || latin(cleanTitle(c.title, c.manufacturer)) } : {}),
    make: c.manufacturer || null,
    model: c.model || null,
    made: reg ? `${reg[2].padStart(2, '0')}.${reg[1]}` : null,
    fuel: ua(FUEL_UA, c.fuel_type),
    gear: ua(GEAR_UA, c.transmission),
    drive: ua(DRIVE_UA, c.drive_type),
    engineL: c.displacement_liters || null,
    seats: c.seat_count || null,
    owners: c.transfer_count ?? null,
    images: (c.photos || []).map(https).filter(Boolean).slice(0, 30),
  };
}

// ---------- фільтри ----------
const num = (v, min, max) => { const n = Number(v); return v !== null && v !== '' && Number.isInteger(n) && n >= min && n <= max ? n : null; };
const oneOf = (list, v) => (list.includes(v) ? v : null);

export function filtersOf(s) {
  const f = {};
  const put = (k, v) => { if (v !== null && v !== undefined && v !== '') f[k] = v; };
  put('make', oneOf(MAKES, s.get('make')));
  put('model', String(s.get('model') || '').replace(/[^\p{L}\p{N} .+&-]/gu, '').trim().slice(0, 40));
  put('year_from', num(s.get('year_from'), 1990, new Date().getFullYear()));
  put('km_to', num(s.get('km_to'), 10000, 500000));
  put('fuel', oneOf(FUELS, s.get('fuel')));
  put('body', oneOf(BODIES, s.get('body')));
  put('gear', oneOf(GEARS, s.get('gear')));
  put('price_from', num(s.get('price_from'), 1, 1000000));
  put('price_to', num(s.get('price_to'), 1, 1000000));
  put('sort', oneOf(['cheap', 'expensive'], s.get('sort')));
  return f;
}

/** Сервіс шукає за віком авто, а ціни — в юанях кроками по 10 000. */
export function buildQuery(f, page, r, year = new Date().getFullYear()) {
  const p = new URLSearchParams();
  const put = (k, v) => { if (v !== undefined && v !== null && v !== '') p.set(k, String(v)); };
  put('brand', f.make);
  put('model', ALIASES[f.make]?.[String(f.model || '').toLowerCase().trim()] || f.model);
  if (f.year_from) put('age_max', Math.max(1, year - f.year_from));
  if (f.km_to) put('mileage_max', Math.max(10000, Math.floor(f.km_to / 10000) * 10000));
  put('fuel_type', f.fuel);
  put('body_style', f.body);
  put('transmission', f.gear);
  const cny = (v) => (v * r.usd) / r.cny / 10000;
  const max = f.price_to ? Math.max(1, Math.floor(cny(f.price_to))) * 10000 : null;
  let min = f.price_from ? Math.ceil(cny(f.price_from)) * 10000 : null;
  if (min && max && min > max) min = max;
  put('price_min', min);
  put('price_max', max);
  if (min || max) put('currency', 'cny');
  put('sort', SORTS[f.sort || 'new']);
  put('page', page + 1);
  put('lang', 'en');
  return p.toString();
}

// ---------- запити з сайту ----------
const fail = (status, headers) => {
  // неправильний ключ — сторінка поводиться як без ключа: приймає заявки, без помилок для відвідувача
  if (status === 401 || status === 403) return json({ error: 'not_configured' }, 503, headers);
  if (status === 404) return json({ error: 'gone', message: 'Це авто вже продане.' }, 404, headers);
  if (status === 429) return json({ error: 'busy', message: 'Забагато запитів одночасно. Спробуйте за хвилину.' }, 429, headers);
  if (status === 'limit') return json({ error: 'rate_limited', message: 'Ліміт пошуку вичерпано. Залиште заявку — підберемо авто вручну.' }, 429, headers);
  return json({ error: 'upstream', message: 'Оголошення тимчасово недоступні. Залиште заявку — підберемо авто вручну.' }, 502, headers);
};

export async function china(request, env, ctx, headers) {
  const url = new URL(request.url);
  // Ліміт запитів малий, тому пускаємо лише запити з нашого сайту
  const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim());
  if (!allowed.includes(request.headers.get('Origin') || '')) return json({ error: 'forbidden' }, 403, headers);
  const who = clientKey(request);
  if (!(await burst(env.RL_SEARCH, who))) return fail(429, headers);
  if (!env.XAPI_CHINA_KEY || !env.DB) return json({ error: 'not_configured' }, 503, headers);

  await prepare(env);
  let r;
  try { r = await rates(env); } catch { return fail(502, headers); }
  const path = url.pathname.replace(/\/+$/, '');

  if (path === '/china/car') {
    const id = String(url.searchParams.get('id') || '');
    if (!/^\d{5,14}$/.test(id)) return json({ error: 'invalid' }, 400, headers);
    const out = await cached(env, `car6:${id}`, TTL_CAR, `cars/${id}?lang=en`, (c) => ({ car: mapDetail(c, r) }), who);
    return out.status === 200 ? json({ data: out.data.car }, 200, headers) : fail(out.status, headers);
  }
  if (path !== '/china') return json({ error: 'not_found' }, 404, headers);

  const f = filtersOf(url.searchParams);
  const page = num(url.searchParams.get('page'), 0, 200) || 0;
  const q = buildQuery(f, page, r);
  const ttl = Object.keys(f).length || page ? TTL_LIST : TTL_FRONT;
  const out = await cached(env, `list4:${q}`, ttl, `search?${q}`, (j) => ({ data: mapList(j, r, f.make), total: j.total_count || 0, page, hasMore: !!j.next_page }), who);
  if (out.status === 200) return json({ ...out.data, fetchedAt: new Date(out.at).toISOString() }, 200, headers);
  // 422 — сервіс не знає такої моделі чи поєднання фільтрів: це «нічого не знайдено», а не поломка
  if (out.status === 422) return json({ data: [], total: 0, page, hasMore: false }, 200, headers);
  return fail(out.status, headers);
}
