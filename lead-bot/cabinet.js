// Кабінет клієнта та розділ «Авто в дорозі».
//   /cabinet/*       реєстрація, вхід, профіль, додавання авто (потрібен токен сесії)
//   GET /transit     опубліковані авто (без даних власника)
//   GET /photo/<id>  фото з KV
//   /manage          сторінка керування оголошенням за підписаним посиланням із Telegram
//   /admin           усі авто для власника (посилання на добу видає бот на команду /admin)
// Пароль у браузері перетворюється на ключ (PBKDF2), сюди приходить лише ключ,
// а в базі лежить SHA-256 від нього з «сіллю». Самих паролів сервер не бачить і не зберігає.
import { CAR_TYPES, COUNTRIES, DRIVES, FUELS, GEARS, MAX_PHOTOS, OPTIONS, REGIONS } from '../lib/carForm.js';

const DAY = 86400000;
const SESSION = 30 * DAY;
const MAX_PHOTO = 2_000_000; // браузер стискає фото перед відправкою
const MAX_LISTED = 20;       // одночасно опублікованих авто в одного клієнта

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha = async (s) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const random = (n = 32) => hex(crypto.getRandomValues(new Uint8Array(n)));
const same = (a, b) => { if (a.length !== b.length) return false; let x = 0; for (let i = 0; i < a.length; i += 1) x |= a.charCodeAt(i) ^ b.charCodeAt(i); return x === 0; };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, ' ').trim().slice(0, n);
const botToken = (env) => (String(env.TELEGRAM_BOT_TOKEN || '').match(/\d+:[A-Za-z0-9_-]+/) || [''])[0];
const tg = (env, method, body) => fetch(`https://api.telegram.org/bot${botToken(env)}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const site = (env) => env.SITE_URL || 'https://urban-auto.com.ua';

export function normPhone(v) {
  let d = String(v || '').replace(/[^\d+]/g, '');
  if (d.startsWith('00')) d = `+${d.slice(2)}`;
  if (/^0\d{9}$/.test(d)) d = `+38${d}`; else if (/^380\d{9}$/.test(d)) d = `+${d}`;
  return /^\+\d{10,15}$/.test(d) ? d : null;
}

let ready;
const prepare = (env) => (ready ||= env.DB.batch([
  env.DB.prepare('CREATE TABLE IF NOT EXISTS cab_users (id INTEGER PRIMARY KEY AUTOINCREMENT, phone TEXT NOT NULL UNIQUE, first TEXT NOT NULL, last TEXT NOT NULL, region TEXT NOT NULL, city TEXT NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL, created INTEGER NOT NULL)'),
  env.DB.prepare('CREATE TABLE IF NOT EXISTS cab_sessions (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires INTEGER NOT NULL)'),
  env.DB.prepare('CREATE TABLE IF NOT EXISTS cab_cars (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, status TEXT NOT NULL, data TEXT NOT NULL, created INTEGER NOT NULL, published INTEGER)'),
  env.DB.prepare('CREATE TABLE IF NOT EXISTS cab_rate (k TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL)'),
]));

/** Не більше max спроб за вікно часу. */
async function allow(env, key, max, windowMs) {
  const now = Date.now();
  const row = await env.DB.prepare('INSERT INTO cab_rate (k, n, until) VALUES (?1, 1, ?2) ON CONFLICT(k) DO UPDATE SET n = CASE WHEN until < ?3 THEN 1 ELSE n + 1 END, until = CASE WHEN until < ?3 THEN ?2 ELSE until END RETURNING n').bind(key, now + windowMs, now).first();
  return row.n <= max;
}

const publicUser = (u) => ({ first: u.first, last: u.last, phone: u.phone, region: u.region, city: u.city });

export function cleanProfile(b) {
  const p = { first: clean(b.first, 40), last: clean(b.last, 40), phone: normPhone(b.phone), region: REGIONS.includes(b.region) ? b.region : '', city: clean(b.city, 60) };
  return p.first && p.last && p.phone && p.region && p.city ? p : null;
}

/** Лише перевірені поля форми авто. */
export function cleanCar(b) {
  const type = CAR_TYPES.find(([t]) => t === b.type);
  const one = (list, v) => (list.includes(v) ? v : '');
  const num = (v, min, max) => { const n = Number(String(v ?? '').replace(',', '.').replace(/\s/g, '')); return String(v ?? '').trim() && Number.isFinite(n) && n >= min && n <= max ? n : null; };
  const vin = String(b.vin || '').toUpperCase().replace(/\s/g, '');
  const car = {
    type: type?.[0] || '', body: type?.[1].includes(b.body) ? b.body : '', make: clean(b.make, 40), model: clean(b.model, 40),
    year: num(b.year, 1950, new Date().getFullYear() + 1), drive: one(DRIVES, b.drive), price: num(b.price, 1, 10_000_000),
    vin: /^[A-Z0-9]{5,17}$/.test(vin) ? vin : '', gear: one(GEARS, b.gear), fuel: one(FUELS, b.fuel), engine: num(b.engine, 0.1, 30),
    country: one(COUNTRIES, b.country),
    note: clean(b.note, 3000), options: OPTIONS.flatMap(([, list]) => list).filter((o) => Array.isArray(b.options) && b.options.includes(o)),
  };
  return car.type && car.make && car.model && car.year && car.price ? car : null;
}

const carTitle = (c) => `${c.make} ${c.model}, ${c.year}`;
const photoUrl = (origin, id) => `${origin}/photo/${id}`;
const view = (row, origin) => {
  const d = JSON.parse(row.data);
  return { ...d, id: row.id, status: row.status, published: row.published, photos: (d.photos || []).map((p) => photoUrl(origin, p)) };
};

async function removeCar(env, id) {
  const row = await env.DB.prepare('SELECT data FROM cab_cars WHERE id = ?1').bind(id).first();
  if (!row) return;
  for (const p of JSON.parse(row.data).photos || []) await env.PHOTOS.delete(`ph:${p}`);
  await env.DB.prepare('DELETE FROM cab_cars WHERE id = ?1').bind(id).run();
}

// ---------- Telegram ----------
const sign = async (env, id) => (await sha(`manage:${id}:${botToken(env) || (env.DEV ? 'dev' : '')}`)).slice(0, 32);
const getMeta = async (env, key) => (await env.DB.prepare('SELECT value FROM meta WHERE key = ?1').bind(key).first())?.value || '';

export function listingMessage(env, car, user) {
  const price = `$${Number(car.price).toLocaleString('uk-UA')}`;
  return [
    `🆕 <b>Нове авто в дорозі</b> · № ${car.id}`,
    '',
    `🚘 <b>${esc(carTitle(car))}</b>`,
    `💵 ${esc(price)}`,
    car.vin ? `🔑 VIN: ${esc(car.vin)}` : '',
    `📷 Фото: ${car.photos.length}`,
    `🔗 ${site(env)}/avto-v-dorozi/?id=${car.id}`,
    '',
    `👤 <b>${esc(user.first)} ${esc(user.last)}</b>`,
    `📱 ${esc(user.phone)}`,
    `📍 ${esc(user.city)}, ${esc(user.region)}`,
  ].filter((l, i, all) => l || all[i - 1]).join('\n');
}

async function notify(env, origin, car, user) {
  if (!botToken(env)) return;
  // Повідомлення з посиланням іде власнику сайту в особисті (чи в прив’язаний ним канал); у групу — лише якщо власника ще не підключено
  const own = (await getMeta(env, 'cabinet_chat')) || env.REPORT_CHAT_ID || (await getMeta(env, 'report_chat'));
  const chat = own || env.TELEGRAM_CHAT_ID;
  if (!chat) return;
  const extra = { parse_mode: 'HTML', reply_markup: { inline_keyboard: [[{ text: '⚙️ Продано / зняти з сайту', url: `${origin}/manage?id=${car.id}&sig=${await sign(env, car.id)}` }]] } };
  if (!own && env.TELEGRAM_THREAD_ID) extra.message_thread_id = Number(env.TELEGRAM_THREAD_ID);
  const text = listingMessage(env, car, user);
  const res = await tg(env, 'sendPhoto', { chat_id: chat, photo: car.photos[0], caption: text, ...extra });
  if (!res.ok) {
    const again = await tg(env, 'sendMessage', { chat_id: chat, text, disable_web_page_preview: true, ...extra });
    if (!again.ok) console.log('cabinet notify failed', again.status);
  }
}

/** Власник сайту пересилає боту будь-який допис свого каналу → нові авто приходять у цей канал. */
export async function linkChannel(env, message, ownerChat) {
  const channel = message.forward_origin?.chat || message.forward_from_chat;
  if (String(message.chat.id) !== String(ownerChat) || channel?.type !== 'channel') return false;
  if (channel.username) {
    await tg(env, 'sendMessage', { chat_id: ownerChat, text: 'Це відкритий канал: телефони клієнтів і кнопку зняття авто бачили б усі. Зробіть канал приватним і перешліть допис ще раз.' });
    return true;
  }
  const me = await (await tg(env, 'getChatMember', { chat_id: channel.id, user_id: Number(botToken(env).split(':')[0]) })).json().catch(() => ({}));
  if (me.result?.status !== 'administrator') {
    await tg(env, 'sendMessage', { chat_id: ownerChat, text: 'Спочатку додайте мене адміністратором каналу, а потім перешліть допис ще раз.' });
    return true;
  }
  await env.DB.prepare("INSERT INTO meta (key, value) VALUES ('cabinet_chat', ?1) ON CONFLICT(key) DO UPDATE SET value = ?1").bind(String(channel.id)).run();
  await tg(env, 'sendMessage', { chat_id: ownerChat, text: `✅ Готово. Нові авто з кабінету приходитимуть у канал «${channel.title}».` });
  return true;
}

// ---------- сторінка керування (відкривається з кнопки в Telegram) ----------
const STATUS = { active: 'на сайті', sold: 'продано', archived: 'в архіві', removed: 'знято з сайту', draft: 'чернетка' };

async function manage(req, env, url) {
  const page = (body, status = 200) => new Response(`<!doctype html><html lang="uk"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Urban Auto — оголошення</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:420px;margin:32px auto;padding:0 16px}img{width:100%;border-radius:12px}button{display:block;width:100%;margin:10px 0;padding:13px;border-radius:12px;border:1px solid #bbb;background:#fff;font:600 15px system-ui;cursor:pointer}</style>${body}`, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
  const form = req.method === 'POST' ? await req.formData() : url.searchParams;
  const id = Number(form.get('id'));
  const sig = String(form.get('sig') || '');
  if ((!botToken(env) && !env.DEV) || !id || !same(sig, await sign(env, id))) return page('<p>Посилання недійсне.</p>', 403);
  if (req.method === 'POST') {
    const action = String(form.get('action'));
    if (action === 'delete') { await removeCar(env, id); return page('<p>✅ Оголошення видалено разом із фото.</p>'); }
    if (['active', 'sold', 'archived', 'removed'].includes(action)) await env.DB.prepare("UPDATE cab_cars SET status = ?1 WHERE id = ?2 AND status != 'draft'").bind(action, id).run();
  }
  const row = await env.DB.prepare('SELECT c.*, u.first, u.last, u.phone FROM cab_cars c JOIN cab_users u ON u.id = c.user_id WHERE c.id = ?1').bind(id).first();
  if (!row) return page('<p>Оголошення вже видалене.</p>', 404);
  const car = view(row, url.origin);
  const button = (action, label) => `<form method="post" action="/manage"><input type="hidden" name="id" value="${id}"><input type="hidden" name="sig" value="${esc(sig)}"><input type="hidden" name="action" value="${action}"><button>${label}</button></form>`;
  return page(`${car.photos[0] ? `<img src="${esc(car.photos[0])}" alt="">` : ''}<h2>${esc(carTitle(car))}</h2><p>$${Number(car.price).toLocaleString('uk-UA')} · зараз: <b>${STATUS[row.status] || esc(row.status)}</b><br>${esc(row.first)} ${esc(row.last)}, ${esc(row.phone)}</p>${button('sold', '✅ Продано')}${button('archived', '🗄 В архів')}${button('removed', '⛔ Зняти з сайту')}${button('active', '↩️ Повернути на сайт')}${button('delete', '🗑 Видалити назавжди')}`);
}

// ---------- адмін-панель власника (посилання видає бот на команду /admin) ----------
const ADMIN_TTL = DAY;
const signAdmin = async (env, exp) => sha(`admin:${exp}:${botToken(env) || (env.DEV ? 'dev' : '')}`);
export async function adminLink(env, origin) {
  const exp = Date.now() + ADMIN_TTL;
  return `${origin}/admin?exp=${exp}&sig=${await signAdmin(env, exp)}`;
}

const TABS = [['active', 'На сайті'], ['sold', 'Продані'], ['archived', 'Архів'], ['removed', 'Зняті'], ['all', 'Усі']];
const ADMIN_CSS = 'body{font:15px/1.45 system-ui,sans-serif;background:#f5f5f7;color:#13151b;max-width:760px;margin:0 auto;padding:18px 14px 60px}h1{font-size:22px;margin:0 0 12px}nav{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 16px}nav a{padding:8px 14px;border-radius:999px;border:1px solid #ccc;background:#fff;color:inherit;text-decoration:none;font-weight:600}nav a.on{background:#1b1f2b;border-color:#1b1f2b;color:#fff}article{display:grid;grid-template-columns:132px minmax(0,1fr);gap:12px;background:#fff;border:1px solid #ddd;border-radius:16px;padding:12px;margin:0 0 12px}article img,article i{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:10px;background:#eceef2}h2{font-size:16px;margin:0}b.price{font-size:20px}small{display:block;color:#626878}.btns{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:8px}form{margin:0}button,.btns a{font:600 14px system-ui;padding:9px 13px;border-radius:10px;border:1px solid #bbb;background:#fff;color:inherit;text-decoration:none;cursor:pointer}summary{list-style:none;font:600 14px system-ui;padding:9px 13px;border-radius:10px;border:1px solid #d9a3a3;color:#a23c3c;cursor:pointer}summary::-webkit-details-marker{display:none}details[open] summary{margin:0 0 8px}button.del{background:#a23c3c;border-color:#a23c3c;color:#fff}p.empty{padding:30px;text-align:center;border:1px dashed #bbb;border-radius:16px;color:#626878}';

async function admin(req, env, url) {
  const headers = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', 'X-Robots-Tag': 'noindex' };
  const page = (body, status = 200) => new Response(`<!doctype html><html lang="uk"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Urban Auto — адмін-панель</title><style>${ADMIN_CSS}</style>${body}`, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', ...headers } });
  const form = req.method === 'POST' ? await req.formData() : url.searchParams;
  const exp = Number(form.get('exp'));
  const sig = String(form.get('sig') || '');
  if ((!botToken(env) && !env.DEV) || !(exp > Date.now()) || !same(sig, await signAdmin(env, exp))) return page('<h1>Посилання не діє</h1><p>Напишіть боту /admin, і він надішле нове.</p>', 403);
  const tab = TABS.some(([t]) => t === form.get('tab')) ? form.get('tab') : 'active';
  const here = (t) => `/admin?exp=${exp}&sig=${sig}&tab=${t}`;
  if (req.method === 'POST') {
    const id = Number(form.get('id'));
    const action = String(form.get('action'));
    if (action === 'delete') await removeCar(env, id);
    else if (['active', 'sold', 'archived', 'removed'].includes(action)) await env.DB.prepare("UPDATE cab_cars SET status = ?1 WHERE id = ?2 AND status != 'draft'").bind(action, id).run();
    return new Response(null, { status: 303, headers: { Location: here(tab), ...headers } });
  }
  const { results: counts } = await env.DB.prepare("SELECT status, COUNT(*) AS n FROM cab_cars WHERE status != 'draft' GROUP BY status").all();
  const count = (t) => counts.filter((c) => t === 'all' || c.status === t).reduce((sum, c) => sum + c.n, 0);
  const query = "SELECT c.id, c.status, c.data, c.published, u.first, u.last, u.phone, u.city FROM cab_cars c JOIN cab_users u ON u.id = c.user_id WHERE c.status != 'draft'";
  const { results } = tab === 'all'
    ? await env.DB.prepare(`${query} ORDER BY c.published DESC LIMIT 300`).all()
    : await env.DB.prepare(`${query} AND c.status = ?1 ORDER BY c.published DESC LIMIT 300`).bind(tab).all();

  const button = (id, action, label) => `<form method="post" action="/admin"><input type="hidden" name="exp" value="${exp}"><input type="hidden" name="sig" value="${esc(sig)}"><input type="hidden" name="tab" value="${tab}"><input type="hidden" name="id" value="${id}"><input type="hidden" name="action" value="${action}"><button${action === 'delete' ? ' class="del"' : ''}>${label}</button></form>`;
  const cards = results.map((row) => {
    const car = view(row, url.origin);
    return `<article>${car.photos[0] ? `<img src="${esc(car.photos[0])}" alt="" loading="lazy">` : '<i></i>'}<div><h2>${esc(carTitle(car))}</h2><b class="price">$${Number(car.price).toLocaleString('uk-UA')}</b><small>№ ${row.id} · ${new Date(row.published).toLocaleDateString('uk-UA', { timeZone: 'Europe/Kyiv' })} · ${STATUS[row.status] || esc(row.status)} · фото: ${car.photos.length}</small><small>${esc(row.first)} ${esc(row.last)}, <a href="tel:${esc(row.phone)}">${esc(row.phone)}</a>, ${esc(row.city)}</small></div><div class="btns">${row.status === 'active' ? `<a href="${site(env)}/avto-v-dorozi/?id=${row.id}" target="_blank" rel="noreferrer">Відкрити на сайті</a>${button(row.id, 'sold', 'Продано')}${button(row.id, 'removed', 'Зняти з сайту')}` : button(row.id, 'active', 'Повернути на сайт')}<details><summary>Видалити</summary>${button(row.id, 'delete', 'Так, видалити назавжди разом із фото')}</details></div></article>`;
  }).join('');

  return page(`<h1>Авто в дорозі</h1><nav>${TABS.map(([t, label]) => `<a class="${t === tab ? 'on' : ''}" href="${here(t)}">${label} (${count(t)})</a>`).join('')}<a href="${site(env)}/kabinet/?sell=1" target="_blank" rel="noreferrer">+ Додати авто</a></nav>${cards || '<p class="empty">Тут поки немає авто.</p>'}`);
}

// ---------- запити ----------
export const isCabinet = (path) => path === '/transit' || path === '/manage' || path === '/admin' || path.startsWith('/cabinet/') || path.startsWith('/photo/');

export async function cabinet(req, env, ctx) {
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, '');
  const origin = req.headers.get('Origin') || '';
  const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  const okOrigin = allowed.includes(origin);
  const headers = { ...(okOrigin ? { 'Access-Control-Allow-Origin': origin } : {}), 'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', Vary: 'Origin' };
  const json = (data, status = 200, extra = {}) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', ...extra, ...headers } });
  const fail = (status, message) => json({ error: status, message }, status);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (!env.DB || !env.PHOTOS) return fail(503, 'Кабінет ще не налаштований.');

  if (req.method === 'GET' && path.startsWith('/photo/')) {
    const key = path.slice(7);
    const body = /^[a-f0-9]{32}$/.test(key) ? await env.PHOTOS.get(`ph:${key}`, 'arrayBuffer') : null;
    return body ? new Response(body, { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' } }) : new Response('not found', { status: 404 });
  }

  await prepare(env);
  if (path === '/manage') return manage(req, env, url);
  if (path === '/admin') return admin(req, env, url);

  if (req.method === 'GET' && path === '/transit') {
    const { results } = await env.DB.prepare("SELECT id, status, data, published FROM cab_cars WHERE status = 'active' ORDER BY published DESC LIMIT 300").all();
    return json({ data: results.map((r) => view(r, url.origin)) }, 200, { 'Cache-Control': 'no-store' });
  }

  if (!okOrigin) return fail(403, 'Запит із чужого сайту.');
  const ip = req.headers.get('CF-Connecting-IP') || 'local';
  const body = async () => { try { return await req.json(); } catch { return {}; } };
  const session = async (userId) => {
    const token = random();
    await env.DB.prepare('INSERT INTO cab_sessions (token, user_id, expires) VALUES (?1, ?2, ?3)').bind(await sha(token), userId, Date.now() + SESSION).run();
    return token;
  };
  const hexKey = (v, n) => (new RegExp(`^[a-f0-9]{${n}}$`).test(v || '') ? v : null);
  const byPhone = (phone) => env.DB.prepare('SELECT * FROM cab_users WHERE phone = ?1').bind(phone).first();

  if (req.method === 'GET' && path === '/cabinet/salt') {
    if (!(await allow(env, `salt:${ip}`, 60, 600000))) return fail(429, 'Забагато спроб. Зачекайте кілька хвилин.');
    const phone = normPhone(url.searchParams.get('phone'));
    if (!phone) return fail(422, 'Вкажіть номер у форматі +380XXXXXXXXX.');
    // для невідомого номера віддаємо таку саму на вигляд «сіль», щоб не видавати, хто зареєстрований
    return json({ salt: (await byPhone(phone))?.salt || (await sha(`salt:${phone}:${botToken(env)}`)).slice(0, 32) });
  }

  if (req.method === 'POST' && path === '/cabinet/register') {
    const b = await body();
    if (b.website) return fail(422, 'Не вдалося зареєструватися.'); // honeypot
    const p = cleanProfile(b); const salt = hexKey(b.salt, 32); const key = hexKey(b.key, 64);
    if (!p || !salt || !key) return fail(422, 'Заповніть усі поля.');
    if (!b.consent) return fail(422, 'Потрібна згода на обробку персональних даних.');
    if (!(await allow(env, `reg:${ip}`, 5, 3600000))) return fail(429, 'Забагато реєстрацій. Спробуйте за годину.');
    if (await byPhone(p.phone)) return fail(409, 'Цей номер уже зареєстрований. Увійдіть або напишіть менеджеру.');
    const user = await env.DB.prepare('INSERT INTO cab_users (phone, first, last, region, city, salt, hash, created) VALUES (?1,?2,?3,?4,?5,?6,?7,?8) RETURNING *').bind(p.phone, p.first, p.last, p.region, p.city, salt, await sha(salt + key), Date.now()).first();
    return json({ token: await session(user.id), user: publicUser(user) });
  }

  if (req.method === 'POST' && path === '/cabinet/login') {
    const b = await body();
    const phone = normPhone(b.phone); const key = hexKey(b.key, 64);
    if (!phone || !key) return fail(422, 'Вкажіть телефон і пароль.');
    if (!(await allow(env, `login:${phone}:${ip}`, 8, 600000)) || !(await allow(env, `login:${ip}`, 30, 600000))) return fail(429, 'Забагато спроб. Зачекайте 10 хвилин.');
    const user = await byPhone(phone);
    if (!user || !same(await sha(user.salt + key), user.hash)) return fail(401, 'Неправильний телефон або пароль.');
    return json({ token: await session(user.id), user: publicUser(user) });
  }

  // далі — лише для того, хто увійшов
  const bearer = (req.headers.get('Authorization') || '').replace(/^Bearer /, '');
  const tokenHash = bearer ? await sha(bearer) : '';
  const user = tokenHash ? await env.DB.prepare('SELECT u.* FROM cab_sessions s JOIN cab_users u ON u.id = s.user_id WHERE s.token = ?1 AND s.expires > ?2').bind(tokenHash, Date.now()).first() : null;
  if (!user) return fail(401, 'Увійдіть у кабінет.');
  const checkPassword = async (key) => {
    if (!(await allow(env, `pass:${user.id}`, 8, 600000))) return false;
    return Boolean(hexKey(key, 64)) && same(await sha(user.salt + key), user.hash);
  };

  if (path === '/cabinet/me' && req.method === 'GET') {
    const { results } = await env.DB.prepare("SELECT id, status, data, published FROM cab_cars WHERE user_id = ?1 AND status != 'draft' ORDER BY published DESC").bind(user.id).all();
    return json({ user: publicUser(user), salt: user.salt, cars: results.map((r) => view(r, url.origin)) });
  }
  if (path === '/cabinet/me' && req.method === 'PUT') {
    const p = cleanProfile(await body());
    if (!p) return fail(422, 'Заповніть усі поля.');
    const other = await byPhone(p.phone);
    if (other && other.id !== user.id) return fail(409, 'Цей номер уже зареєстрований.');
    await env.DB.prepare('UPDATE cab_users SET phone = ?1, first = ?2, last = ?3, region = ?4, city = ?5 WHERE id = ?6').bind(p.phone, p.first, p.last, p.region, p.city, user.id).run();
    return json({ user: p });
  }
  if (path === '/cabinet/me' && req.method === 'DELETE') {
    const b = await body();
    if (!(await checkPassword(b.key))) return fail(403, 'Неправильний пароль.');
    const { results } = await env.DB.prepare('SELECT id FROM cab_cars WHERE user_id = ?1').bind(user.id).all();
    for (const c of results) await removeCar(env, c.id);
    await env.DB.batch([env.DB.prepare('DELETE FROM cab_sessions WHERE user_id = ?1').bind(user.id), env.DB.prepare('DELETE FROM cab_users WHERE id = ?1').bind(user.id)]);
    return json({ ok: true });
  }
  if (path === '/cabinet/password' && req.method === 'PUT') {
    const b = await body();
    const salt = hexKey(b.newSalt, 32); const next = hexKey(b.newKey, 64);
    if (!salt || !next) return fail(422, 'Вкажіть новий пароль.');
    if (!(await checkPassword(b.key))) return fail(403, 'Поточний пароль неправильний.');
    await env.DB.batch([
      env.DB.prepare('UPDATE cab_users SET salt = ?1, hash = ?2 WHERE id = ?3').bind(salt, await sha(salt + next), user.id),
      env.DB.prepare('DELETE FROM cab_sessions WHERE user_id = ?1 AND token != ?2').bind(user.id, tokenHash),
    ]);
    return json({ ok: true });
  }
  if (path === '/cabinet/logout' && req.method === 'POST') {
    await env.DB.prepare('DELETE FROM cab_sessions WHERE token = ?1').bind(tokenHash).run();
    return json({ ok: true });
  }

  if (path === '/cabinet/cars' && req.method === 'POST') {
    const car = cleanCar(await body());
    if (!car) return fail(422, 'Заповніть тип, марку, модель, рік і ціну.');
    const listed = await env.DB.prepare("SELECT COUNT(*) AS n FROM cab_cars WHERE user_id = ?1 AND status = 'active'").bind(user.id).first();
    if (listed.n >= MAX_LISTED) return fail(429, `Одночасно можна опублікувати не більше ${MAX_LISTED} авто.`);
    if (!(await allow(env, `car:${user.id}`, 10, DAY))) return fail(429, 'Забагато оголошень за добу.');
    // незавершену спробу прибираємо
    const { results } = await env.DB.prepare("SELECT id FROM cab_cars WHERE user_id = ?1 AND status = 'draft'").bind(user.id).all();
    for (const c of results) await removeCar(env, c.id);
    const row = await env.DB.prepare("INSERT INTO cab_cars (user_id, status, data, created) VALUES (?1, 'draft', ?2, ?3) RETURNING id").bind(user.id, JSON.stringify({ ...car, photos: [] }), Date.now()).first();
    return json({ id: row.id });
  }

  const m = /^\/cabinet\/cars\/(\d+)\/(photo|publish|status)$/.exec(path);
  if (m) {
    const row = await env.DB.prepare('SELECT * FROM cab_cars WHERE id = ?1 AND user_id = ?2').bind(Number(m[1]), user.id).first();
    if (!row) return fail(404, 'Оголошення не знайдено.');
    const data = JSON.parse(row.data);
    if (m[2] === 'photo' && req.method === 'PUT') {
      if (row.status !== 'draft' || data.photos.length >= MAX_PHOTOS) return fail(409, `Не більше ${MAX_PHOTOS} фото.`);
      const bytes = await req.arrayBuffer();
      const head = new Uint8Array(bytes.slice(0, 3));
      if (bytes.byteLength > MAX_PHOTO || head[0] !== 0xff || head[1] !== 0xd8 || head[2] !== 0xff) return fail(422, 'Це не схоже на фото.');
      const key = random(16);
      await env.PHOTOS.put(`ph:${key}`, bytes);
      data.photos.push(key);
      await env.DB.prepare('UPDATE cab_cars SET data = ?1 WHERE id = ?2').bind(JSON.stringify(data), row.id).run();
      return json({ count: data.photos.length });
    }
    if (m[2] === 'publish' && req.method === 'POST') {
      if (row.status !== 'draft') return fail(409, 'Оголошення вже опубліковане.');
      if (!data.photos.length) return fail(422, 'Додайте хоча б одне фото.');
      const published = Date.now();
      await env.DB.prepare("UPDATE cab_cars SET status = 'active', published = ?1 WHERE id = ?2").bind(published, row.id).run();
      const car = view({ ...row, status: 'active', published }, url.origin);
      const sending = notify(env, url.origin, car, user).catch((e) => console.log('cabinet notify', e.message));
      if (ctx?.waitUntil) ctx.waitUntil(sending); else await sending;
      return json({ id: row.id });
    }
    if (m[2] === 'status' && req.method === 'POST') {
      const { status } = await body();
      if (!['sold', 'archived', 'active'].includes(status) || ['draft', 'removed'].includes(row.status)) return fail(409, 'Не можна змінити статус.');
      await env.DB.prepare('UPDATE cab_cars SET status = ?1 WHERE id = ?2').bind(status, row.id).run();
      return json({ ok: true });
    }
  }
  return fail(404, 'Не знайдено.');
}

/** Щогодини: прибираємо незавершені чернетки, прострочені сесії та лічильники. */
export async function cabinetCleanup(env) {
  if (!env.DB || !env.PHOTOS) return;
  await prepare(env);
  const { results } = await env.DB.prepare("SELECT id FROM cab_cars WHERE status = 'draft' AND created < ?1 LIMIT 5").bind(Date.now() - DAY).all();
  for (const c of results) await removeCar(env, c.id);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM cab_sessions WHERE expires < ?1').bind(Date.now()),
    env.DB.prepare('DELETE FROM cab_rate WHERE until < ?1').bind(Date.now()),
  ]);
}
