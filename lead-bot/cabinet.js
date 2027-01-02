// Кабінет клієнта та розділ «Авто в дорозі».
//   /cabinet/*       реєстрація, вхід, профіль, додавання авто (потрібен токен сесії)
//   GET /transit     опубліковані авто (без даних власника)
//   GET /photo/<id>  фото з KV
//   /manage          сторінка перевірки та керування оголошенням за підписаним посиланням із Telegram
//   /admin           усі авто для власника (посилання на добу видає бот на команду /admin)
// Нове оголошення отримує статус pending і з’являється на сайті лише після схвалення власником.
// Змінити фото чи опис після надсилання продавець не може, тому схвалене лишається таким, яким його бачили.
// Пароль у браузері перетворюється на ключ (PBKDF2), сюди приходить лише ключ,
// а в базі лежить SHA-256 від нього з «сіллю». Самих паролів сервер не бачить і не зберігає.
import { CAR_TYPES, COUNTRIES, DRIVES, FUELS, GEARS, MAX_PHOTOS, OPTIONS, REGIONS, normPhone } from '../lib/carForm.js';
import { botToken, getMeta, ownerChats, setMeta, tg, toGroupApi, toOwner } from './telegram.js';
import { burst, clientKey, today } from '../lib/limits.js';

export { normPhone };

const DAY = 86400000;
const HOUR = 3600000;
const SESSION = 30 * DAY;
const MAX_PHOTO = 2_000_000; // браузер стискає фото перед відправкою
const MAX_LISTED = 20;       // опублікованих і тих, що чекають на перевірку, в одного клієнта
const PHOTOS_DAY = 80;       // фото на добу з одного акаунта (4 повні оголошення)
const PHOTOS_DAY_ALL = 300;  // усі клієнти разом: безкоштовне сховище приймає 1000 записів на добу
const STORAGE = 900_000_000; // байтів: понад це нові фото не приймаємо (у сховищі 1 ГБ)
const FAILS_HOUR = 30;       // невдалих входів за годину на один номер з усіх адрес
const BLOCKED = 'Ваш акаунт заблоковано. Напишіть менеджеру.';

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha = async (s) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));
const random = (n = 32) => hex(crypto.getRandomValues(new Uint8Array(n)));
const same = (a, b) => { if (a.length !== b.length) return false; let x = 0; for (let i = 0; i < a.length; i += 1) x |= a.charCodeAt(i) ^ b.charCodeAt(i); return x === 0; };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u0009\u000B-\u001F\u007F]/g, ' ').trim().slice(0, n);
const site = (env) => env.SITE_URL || 'https://urban-auto.com.ua';

let ready;
const prepare = (env) => (ready ||= env.DB.batch([
  env.DB.prepare('CREATE TABLE IF NOT EXISTS cab_users (id INTEGER PRIMARY KEY AUTOINCREMENT, phone TEXT NOT NULL UNIQUE, first TEXT NOT NULL, last TEXT NOT NULL, region TEXT NOT NULL, city TEXT NOT NULL, salt TEXT NOT NULL, hash TEXT NOT NULL, created INTEGER NOT NULL)'),
  env.DB.prepare('CREATE TABLE IF NOT EXISTS cab_sessions (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL, expires INTEGER NOT NULL)'),
  env.DB.prepare('CREATE TABLE IF NOT EXISTS cab_cars (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, status TEXT NOT NULL, data TEXT NOT NULL, created INTEGER NOT NULL, published INTEGER)'),
  env.DB.prepare('CREATE TABLE IF NOT EXISTS cab_rate (k TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL)'),
  env.DB.prepare('CREATE TABLE IF NOT EXISTS cab_blocked (phone TEXT PRIMARY KEY, user_id INTEGER NOT NULL, at INTEGER NOT NULL)'),
  env.DB.prepare('CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT)'),
]).catch((e) => { ready = null; throw e; }));

/** Не більше max спроб за вікно часу. Коли їх вибрано, нового запису в базу немає. */
async function allow(env, key, max, windowMs) {
  const now = Date.now();
  const row = await env.DB.prepare('INSERT INTO cab_rate (k, n, until) VALUES (?1, 1, ?2) ON CONFLICT(k) DO UPDATE SET n = CASE WHEN until < ?3 THEN 1 ELSE n + 1 END, until = CASE WHEN until < ?3 THEN ?2 ELSE until END WHERE until < ?3 OR n < ?4 RETURNING n').bind(key, now + windowMs, now, max).first();
  return Boolean(row);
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
  const { bytes, ...d } = JSON.parse(row.data); // розмір фото — лише для внутрішнього обліку
  return { ...d, id: row.id, status: row.status, published: row.published, photos: (d.photos || []).map((p) => photoUrl(origin, p)) };
};

// спершу рядок, потім файли: тоді паралельне завантаження помітить, що оголошення вже нема, і прибере своє фото
async function removeCar(env, id) {
  const row = await env.DB.prepare('DELETE FROM cab_cars WHERE id = ?1 RETURNING data').bind(id).first();
  if (!row) return;
  for (const p of JSON.parse(row.data).photos || []) await env.PHOTOS.delete(`ph:${p}`);
}

// ---------- підписи ----------
// Ключ не залежить від токена бота: ADMIN_SECRET, якщо заданий, інакше випадковий, який Worker сам створює й тримає в D1.
async function signKey(env) {
  if (env.ADMIN_SECRET) return String(env.ADMIN_SECRET);
  await prepare(env);
  let key = await getMeta(env, 'sign_key');
  if (!key) {
    await env.DB.prepare("INSERT INTO meta (key, value) VALUES ('sign_key', ?1) ON CONFLICT(key) DO NOTHING").bind(random(32)).run();
    key = await getMeta(env, 'sign_key');
  }
  if (!key) throw new Error('no_sign_key');
  return key;
}
async function hmac(secret, text) {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(text)));
}
const sign = async (env, id, secret) => (await hmac(secret || (await signKey(env)), `manage:${id}`)).slice(0, 32);
const signAdmin = async (env, exp) => hmac(await signKey(env), `admin:${exp}`);
// позначка пристрою, з якого вже входили; зміна пароля (нова «сіль») її скасовує
const deviceToken = async (env, user) => (await hmac(await signKey(env), `device:${user.id}:${user.salt}`)).slice(0, 32);

// ---------- Telegram ----------
export function listingMessage(env, car, user) {
  const price = `$${Number(car.price).toLocaleString('uk-UA')}`;
  return [
    `🕓 <b>Нове авто на перевірку</b> · № ${car.id}`,
    '',
    `🚘 <b>${esc(carTitle(car))}</b>`,
    `💵 ${esc(price)}`,
    car.vin ? `🔑 VIN: ${esc(car.vin)}` : '',
    `📷 Фото: ${car.photos.length}`,
    '',
    `👤 <b>${esc(user.first)} ${esc(user.last)}</b>`,
    `📱 ${esc(user.phone)}`,
    `📍 ${esc(user.city)}, ${esc(user.region)}`,
    '',
    'На сайті з’явиться лише після вашого схвалення.',
  ].filter((l, i, all) => l || all[i - 1]).join('\n');
}

async function notify(env, origin, car, user) {
  if (!botToken(env)) return;
  // Повідомлення з посиланням іде власнику сайту в особисті (чи в прив’язаний ним канал); у групу — лише якщо власника ще не підключено
  const send = (await ownerChats(env)).length ? toOwner : toGroupApi;
  const extra = { parse_mode: 'HTML', reply_markup: { inline_keyboard: [[{ text: '👀 Переглянути й вирішити', url: `${origin}/manage?id=${car.id}&sig=${await sign(env, car.id)}` }]] } };
  const text = listingMessage(env, car, user);
  const res = await send(env, 'sendPhoto', { photo: car.photos[0], caption: text, ...extra });
  if (!res?.ok) {
    const again = await send(env, 'sendMessage', { text, disable_web_page_preview: true, ...extra });
    if (!again?.ok) console.log('cabinet notify failed', again?.status);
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

// ---------- рішення власника ----------
const STATUS = { pending: 'на перевірці', active: 'на сайті', sold: 'продано', archived: 'в архіві', removed: 'знято з сайту', rejected: 'відхилено', draft: 'чернетка' };

// з яких станів куди можна перейти: так стара вкладка чи кнопка не опублікує неперевірене
const MOVES = {
  approve: ['pending', 'rejected'], reject: ['pending'],
  active: ['sold', 'archived', 'removed'], sold: ['active', 'archived', 'removed'], archived: ['active', 'sold', 'removed'], removed: ['active', 'sold', 'archived'],
};
async function moderate(env, id, action) {
  if (!Object.hasOwn(MOVES, action)) return;
  const status = { approve: 'active', reject: 'rejected' }[action] || action;
  const where = `id = ?2 AND status IN (${MOVES[action].map((s) => `'${s}'`).join(', ')})`;
  // щойно схвалене авто стає на сайті «найновішим»
  if (action === 'approve') await env.DB.prepare(`UPDATE cab_cars SET status = ?1, published = ?3 WHERE ${where}`).bind(status, id, Date.now()).run();
  else await env.DB.prepare(`UPDATE cab_cars SET status = ?1 WHERE ${where}`).bind(status, id).run();
}

/** Заблокований не може публікувати; його авто зникають із сайту, а ті, що чекали на перевірку, відхиляються. */
async function blockAuthor(env, carId) {
  const user = await env.DB.prepare('SELECT u.id, u.phone FROM cab_cars c JOIN cab_users u ON u.id = c.user_id WHERE c.id = ?1').bind(carId).first();
  if (!user) return;
  await env.DB.batch([
    env.DB.prepare('INSERT INTO cab_blocked (phone, user_id, at) VALUES (?1, ?2, ?3) ON CONFLICT(phone) DO UPDATE SET user_id = ?2, at = ?3').bind(user.phone, user.id, Date.now()),
    env.DB.prepare("UPDATE cab_cars SET status = CASE status WHEN 'pending' THEN 'rejected' ELSE 'removed' END WHERE user_id = ?1 AND status IN ('pending', 'active')").bind(user.id),
  ]);
  const { results } = await env.DB.prepare("SELECT id FROM cab_cars WHERE user_id = ?1 AND status = 'draft'").bind(user.id).all();
  for (const c of results) await removeCar(env, c.id);
}

export async function pendingCount(env) {
  await prepare(env);
  return (await env.DB.prepare("SELECT COUNT(*) AS n FROM cab_cars WHERE status = 'pending'").first())?.n || 0;
}

// ---------- сторінка перевірки та керування (відкривається з кнопки в Telegram) ----------
async function manage(req, env, url) {
  const page = (body, status = 200) => new Response(`<!doctype html><html lang="uk"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Urban Auto — оголошення</title><style>body{font:16px/1.5 system-ui,sans-serif;max-width:420px;margin:32px auto;padding:0 16px}img{width:100%;border-radius:12px}.pics{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}.pics img{aspect-ratio:4/3;object-fit:cover;border-radius:8px}.note{white-space:pre-wrap;overflow-wrap:anywhere}button{display:block;width:100%;margin:10px 0;padding:13px;border-radius:12px;border:1px solid #bbb;background:#fff;font:600 15px system-ui;cursor:pointer}</style>${body}`, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY' } });
  const form = req.method === 'POST' ? await req.formData() : url.searchParams;
  const id = Number(form.get('id'));
  const sig = String(form.get('sig') || '');
  if (!id || !same(sig, await sign(env, id))) return page('<p>Посилання недійсне.</p>', 403);
  if (req.method === 'POST') {
    const action = String(form.get('action'));
    if (action === 'delete') { await removeCar(env, id); return page('<p>✅ Оголошення видалено разом із фото.</p>'); }
    await moderate(env, id, action);
  }
  const row = await env.DB.prepare('SELECT c.*, u.first, u.last, u.phone, u.city, u.region FROM cab_cars c JOIN cab_users u ON u.id = c.user_id WHERE c.id = ?1').bind(id).first();
  if (!row) return page('<p>Оголошення вже видалене.</p>', 404);
  const car = view(row, url.origin);
  const button = (action, label) => `<form method="post" action="/manage"><input type="hidden" name="id" value="${id}"><input type="hidden" name="sig" value="${esc(sig)}"><input type="hidden" name="action" value="${action}"><button>${label}</button></form>`;
  const buttons = row.status === 'pending' || row.status === 'rejected'
    ? `${button('approve', '✅ Опублікувати на сайті')}${row.status === 'pending' ? button('reject', '❌ Відхилити') : ''}`
    : `${button('sold', '✅ Продано')}${button('archived', '🗄 В архів')}${button('removed', '⛔ Зняти з сайту')}${button('active', '↩️ Повернути на сайт')}`;
  const specs = [['Тип', car.type], ['Кузов', car.body], ['Привід', car.drive], ['Коробка', car.gear], ['Пальне', car.fuel], ['Двигун', car.engine ? `${car.engine} л` : ''], ['Країна покупки', car.country], ['VIN', car.vin]]
    .filter(([, v]) => v).map(([k, v]) => `${k}: <b>${esc(v)}</b>`).join('<br>');
  return page(`${car.photos[0] ? `<img src="${esc(car.photos[0])}" alt="">` : ''}<h2>${esc(carTitle(car))}</h2><p>$${Number(car.price).toLocaleString('uk-UA')} · зараз: <b>${STATUS[row.status] || esc(row.status)}</b><br>${esc(row.first)} ${esc(row.last)}, <a href="tel:${esc(row.phone)}">${esc(row.phone)}</a><br>${esc(row.city)}, ${esc(row.region)}</p>${buttons}<p>${specs}</p>${car.note ? `<p class="note">${esc(car.note)}</p>` : ''}${car.options?.length ? `<p>${car.options.map(esc).join(', ')}</p>` : ''}<div class="pics">${car.photos.map((p) => `<a href="${esc(p)}" target="_blank"><img src="${esc(p)}" alt="" loading="lazy"></a>`).join('')}</div>${button('delete', '🗑 Видалити назавжди')}`);
}

// ---------- адмін-панель власника (посилання видає бот на команду /admin) ----------
const ADMIN_TTL = DAY;
export async function adminLink(env, origin) {
  const exp = Date.now() + ADMIN_TTL;
  return `${origin}/admin?exp=${exp}&sig=${await signAdmin(env, exp)}`;
}

const TABS = [['pending', 'На перевірці'], ['active', 'На сайті'], ['sold', 'Продані'], ['archived', 'Архів'], ['removed', 'Зняті'], ['rejected', 'Відхилені'], ['all', 'Усі'], ['blocked', 'Заблоковані']];
const ADMIN_CSS = 'body{font:15px/1.45 system-ui,sans-serif;background:#f5f5f7;color:#13151b;max-width:760px;margin:0 auto;padding:18px 14px 60px}h1{font-size:22px;margin:0 0 12px}nav{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 16px}nav a{padding:8px 14px;border-radius:999px;border:1px solid #ccc;background:#fff;color:inherit;text-decoration:none;font-weight:600}nav a.on{background:#1b1f2b;border-color:#1b1f2b;color:#fff}article{display:grid;grid-template-columns:132px minmax(0,1fr);gap:12px;background:#fff;border:1px solid #ddd;border-radius:16px;padding:12px;margin:0 0 12px}article img,article i{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:10px;background:#eceef2}h2{font-size:16px;margin:0}b.price{font-size:20px}small{display:block;color:#626878}.btns{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:8px}form{margin:0}button,.btns a{font:600 14px system-ui;padding:9px 13px;border-radius:10px;border:1px solid #bbb;background:#fff;color:inherit;text-decoration:none;cursor:pointer}summary{list-style:none;font:600 14px system-ui;padding:9px 13px;border-radius:10px;border:1px solid #d9a3a3;color:#a23c3c;cursor:pointer}summary::-webkit-details-marker{display:none}details[open] summary{margin:0 0 8px}button.del{background:#a23c3c;border-color:#a23c3c;color:#fff}p.empty{padding:30px;text-align:center;border:1px dashed #bbb;border-radius:16px;color:#626878}article.user{display:block}article.user .btns{margin-top:10px}';

async function admin(req, env, url) {
  const headers = { 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY', 'X-Robots-Tag': 'noindex' };
  const page = (body, status = 200) => new Response(`<!doctype html><html lang="uk"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Urban Auto — адмін-панель</title><style>${ADMIN_CSS}</style>${body}`, { status, headers: { 'Content-Type': 'text/html; charset=utf-8', ...headers } });
  const form = req.method === 'POST' ? await req.formData() : url.searchParams;
  const exp = Number(form.get('exp'));
  const sig = String(form.get('sig') || '');
  if (!(exp > Date.now()) || !same(sig, await signAdmin(env, exp))) return page('<h1>Посилання не діє</h1><p>Напишіть боту /admin, і він надішле нове.</p>', 403);
  const asked = TABS.some(([t]) => t === form.get('tab')) ? form.get('tab') : '';
  const here = (t) => `/admin?exp=${exp}&sig=${sig}&tab=${t}`;
  if (req.method === 'POST') {
    const id = Number(form.get('id'));
    const action = String(form.get('action'));
    if (action === 'delete') await removeCar(env, id);
    else if (action === 'block') await blockAuthor(env, id);
    else if (action === 'unblock') await env.DB.prepare('DELETE FROM cab_blocked WHERE user_id = ?1').bind(id).run();
    else await moderate(env, id, action);
    return new Response(null, { status: 303, headers: { Location: here(asked || 'pending'), ...headers } });
  }
  const { results: counts } = await env.DB.prepare("SELECT status, COUNT(*) AS n FROM cab_cars WHERE status != 'draft' GROUP BY status").all();
  const blocked = (await env.DB.prepare('SELECT COUNT(*) AS n FROM cab_blocked').first()).n;
  const count = (t) => (t === 'blocked' ? blocked : counts.filter((c) => t === 'all' || c.status === t).reduce((sum, c) => sum + c.n, 0));
  const tab = asked || (count('pending') ? 'pending' : 'active');
  const button = (id, action, label) => `<form method="post" action="/admin"><input type="hidden" name="exp" value="${exp}"><input type="hidden" name="sig" value="${esc(sig)}"><input type="hidden" name="tab" value="${tab}"><input type="hidden" name="id" value="${id}"><input type="hidden" name="action" value="${action}"><button${action === 'delete' || action === 'block' ? ' class="del"' : ''}>${label}</button></form>`;
  const day = (ts) => new Date(ts).toLocaleDateString('uk-UA', { timeZone: 'Europe/Kyiv' });
  let cards;
  if (tab === 'blocked') {
    const { results } = await env.DB.prepare('SELECT b.user_id, b.phone, b.at, u.first, u.last, u.city FROM cab_blocked b LEFT JOIN cab_users u ON u.id = b.user_id ORDER BY b.at DESC LIMIT 300').all();
    cards = results.map((u) => `<article class="user"><h2>${u.first ? `${esc(u.first)} ${esc(u.last)}` : 'Акаунт видалено'}</h2><small><a href="tel:${esc(u.phone)}">${esc(u.phone)}</a>${u.city ? `, ${esc(u.city)}` : ''} · заблоковано ${day(u.at)}</small><div class="btns">${button(u.user_id, 'unblock', 'Розблокувати')}</div></article>`).join('');
  } else {
    const query = "SELECT c.id, c.user_id, c.status, c.data, c.published, u.first, u.last, u.phone, u.city, EXISTS(SELECT 1 FROM cab_blocked b WHERE b.user_id = u.id OR b.phone = u.phone) AS blocked FROM cab_cars c JOIN cab_users u ON u.id = c.user_id WHERE c.status != 'draft'";
    const { results } = tab === 'all'
      ? await env.DB.prepare(`${query} ORDER BY c.status = 'pending' DESC, c.published DESC LIMIT 300`).all()
      : await env.DB.prepare(`${query} AND c.status = ?1 ORDER BY c.published DESC LIMIT 300`).bind(tab).all();
    const secret = await signKey(env);
    cards = (await Promise.all(results.map(async (row) => {
      const car = view(row, url.origin);
      const waiting = row.status === 'pending' || row.status === 'rejected';
      const actions = waiting
        ? `<a href="/manage?id=${row.id}&sig=${await sign(env, row.id, secret)}" target="_blank" rel="noreferrer">Переглянути все</a>${button(row.id, 'approve', '✅ Опублікувати')}${row.status === 'pending' ? button(row.id, 'reject', '❌ Відхилити') : ''}`
        : row.status === 'active' ? `<a href="${site(env)}/avto-v-dorozi/?id=${row.id}" target="_blank" rel="noreferrer">Відкрити на сайті</a>${button(row.id, 'sold', 'Продано')}${button(row.id, 'removed', 'Зняти з сайту')}` : button(row.id, 'active', 'Повернути на сайт');
      const author = row.blocked ? button(row.user_id, 'unblock', 'Розблокувати автора') : `<details><summary>Заблокувати автора</summary>${button(row.id, 'block', 'Так, заблокувати й прибрати з сайту всі авто автора')}</details>`;
      return `<article>${car.photos[0] ? `<img src="${esc(car.photos[0])}" alt="" loading="lazy">` : '<i></i>'}<div><h2>${esc(carTitle(car))}</h2><b class="price">$${Number(car.price).toLocaleString('uk-UA')}</b><small>№ ${row.id} · ${day(row.published)} · ${STATUS[row.status] || esc(row.status)} · фото: ${car.photos.length}</small><small>${esc(row.first)} ${esc(row.last)}, <a href="tel:${esc(row.phone)}">${esc(row.phone)}</a>, ${esc(row.city)}${row.blocked ? ' · ⛔ заблоковано' : ''}</small></div><div class="btns">${actions}${author}<details><summary>Видалити</summary>${button(row.id, 'delete', 'Так, видалити назавжди разом із фото')}</details></div></article>`;
    }))).join('');
  }

  return page(`<h1>Авто в дорозі</h1><nav>${TABS.map(([t, label]) => `<a class="${t === tab ? 'on' : ''}" href="${here(t)}">${label} (${count(t)})</a>`).join('')}<a href="${site(env)}/kabinet/?sell=1" target="_blank" rel="noreferrer">+ Додати авто</a></nav>${cards || `<p class="empty">${tab === 'blocked' ? 'Заблокованих немає.' : 'Тут поки немає авто.'}</p>`}`);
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

  const who = clientKey(req);
  if (!(await burst(env.RL_CAB, who))) return fail(429, 'Забагато запитів. Спробуйте за хвилину.');
  await prepare(env);
  if (path === '/manage') return manage(req, env, url);
  if (path === '/admin') return admin(req, env, url);

  if (req.method === 'GET' && path === '/transit') {
    const { results } = await env.DB.prepare("SELECT id, status, data, published FROM cab_cars WHERE status = 'active' ORDER BY published DESC LIMIT 300").all();
    return json({ data: results.map((r) => view(r, url.origin)) }, 200, { 'Cache-Control': 'no-store' });
  }

  if (!okOrigin) return fail(403, 'Запит із чужого сайту.');
  const body = async () => { try { return await req.json(); } catch { return {}; } };
  const session = async (userId) => {
    const token = random();
    await env.DB.prepare('INSERT INTO cab_sessions (token, user_id, expires) VALUES (?1, ?2, ?3)').bind(await sha(token), userId, Date.now() + SESSION).run();
    return token;
  };
  const hexKey = (v, n) => (new RegExp(`^[a-f0-9]{${n}}$`).test(v || '') ? v : null);
  const byPhone = (phone) => env.DB.prepare('SELECT * FROM cab_users WHERE phone = ?1').bind(phone).first();

  const blockedPhone = async (phone) => Boolean(await env.DB.prepare('SELECT 1 FROM cab_blocked WHERE phone = ?1').bind(phone).first());

  // лише читання (частоту обмежує RL_CAB), щоб перебір номерів не витрачав ліміт записів
  if (req.method === 'GET' && path === '/cabinet/salt') {
    const phone = normPhone(url.searchParams.get('phone'));
    if (!phone) return fail(422, 'Вкажіть номер у форматі +380XXXXXXXXX.');
    // для невідомого номера віддаємо таку саму на вигляд «сіль», щоб не видавати, хто зареєстрований
    return json({ salt: (await byPhone(phone))?.salt || (await hmac(await signKey(env), `salt:${phone}`)).slice(0, 32) });
  }

  if (req.method === 'POST' && path === '/cabinet/register') {
    const b = await body();
    if (b.website) return fail(422, 'Не вдалося зареєструватися.'); // honeypot
    const p = cleanProfile(b); const salt = hexKey(b.salt, 32); const key = hexKey(b.key, 64);
    if (!p || !salt || !key) return fail(422, 'Заповніть усі поля.');
    if (!b.consent) return fail(422, 'Потрібна згода на обробку персональних даних.');
    if (!(await allow(env, `reg:${who}`, 5, HOUR))) return fail(429, 'Забагато реєстрацій. Спробуйте за годину.');
    if (await blockedPhone(p.phone)) return fail(403, 'Реєстрація з цим номером недоступна. Напишіть менеджеру.');
    if (await byPhone(p.phone)) return fail(409, 'Цей номер уже зареєстрований. Увійдіть або напишіть менеджеру.');
    const user = await env.DB.prepare('INSERT INTO cab_users (phone, first, last, region, city, salt, hash, created) VALUES (?1,?2,?3,?4,?5,?6,?7,?8) RETURNING *').bind(p.phone, p.first, p.last, p.region, p.city, salt, await sha(salt + key), Date.now()).first();
    return json({ token: await session(user.id), device: await deviceToken(env, user), user: publicUser(user) });
  }

  if (req.method === 'POST' && path === '/cabinet/login') {
    const b = await body();
    const phone = normPhone(b.phone); const key = hexKey(b.key, 64);
    if (!phone || !key) return fail(422, 'Вкажіть телефон і пароль.');
    // спершу ліміти на адресу відвідувача, потім на пару «номер + адреса»
    if (!(await allow(env, `login-day:${who}`, 100, DAY))) return fail(429, 'Забагато спроб. Спробуйте завтра.');
    if (!(await allow(env, `login:${who}`, 30, 600000))) return fail(429, 'Забагато спроб. Зачекайте 10 хвилин.');
    if (!(await allow(env, `login:${phone}:${who}`, 10, HOUR))) return fail(429, 'Забагато спроб. Зачекайте годину.');
    const user = await byPhone(phone);
    // стеля невдалих спроб на номер з усіх адрес. Пристрій, з якого вже входили, вона не стосується,
    // тому чужими спробами власника з його кабінету не виштовхати
    const trusted = Boolean(user) && same(String(b.device || ''), await deviceToken(env, user));
    const failKey = `fail:${phone}`;
    if (!trusted && !(await allow(env, failKey, FAILS_HOUR, HOUR))) return fail(429, 'Забагато невдалих спроб для цього номера. Спробуйте за годину або напишіть менеджеру.');
    if (!user || !same(await sha(user.salt + key), user.hash)) return fail(401, 'Неправильний телефон або пароль.');
    if (!trusted) await env.DB.prepare('UPDATE cab_rate SET n = n - 1 WHERE k = ?1 AND n > 0').bind(failKey).run(); // вдалий вхід не рахуємо
    return json({ token: await session(user.id), device: await deviceToken(env, user), user: publicUser(user) });
  }

  // далі — лише для того, хто увійшов
  const bearer = (req.headers.get('Authorization') || '').replace(/^Bearer /, '');
  const tokenHash = bearer ? await sha(bearer) : '';
  const user = tokenHash ? await env.DB.prepare('SELECT u.* FROM cab_sessions s JOIN cab_users u ON u.id = s.user_id WHERE s.token = ?1 AND s.expires > ?2').bind(tokenHash, Date.now()).first() : null;
  if (!user) return fail(401, 'Увійдіть у кабінет.');
  const banned = Boolean(await env.DB.prepare('SELECT 1 FROM cab_blocked WHERE user_id = ?1 OR phone = ?2 LIMIT 1').bind(user.id, user.phone).first());
  const checkPassword = async (key) => {
    if (!(await allow(env, `pass:${user.id}`, 8, 600000))) return false;
    return Boolean(hexKey(key, 64)) && same(await sha(user.salt + key), user.hash);
  };

  if (path === '/cabinet/me' && req.method === 'GET') {
    const { results } = await env.DB.prepare("SELECT id, status, data, published FROM cab_cars WHERE user_id = ?1 AND status != 'draft' ORDER BY published DESC").bind(user.id).all();
    return json({ user: publicUser(user), salt: user.salt, cars: results.map((r) => view(r, url.origin)) });
  }
  if (path === '/cabinet/me' && req.method === 'PUT') {
    const b = await body();
    const p = cleanProfile(b);
    if (!p) return fail(422, 'Заповніть усі поля.');
    if (banned) return fail(403, BLOCKED);
    // номер — це логін, тому змінити його можна лише з паролем
    if (p.phone !== user.phone) {
      if (!hexKey(b.key, 64)) return fail(403, 'Щоб змінити номер, введіть пароль.');
      if (!(await checkPassword(b.key))) return fail(403, 'Поточний пароль неправильний.');
      if (!(await allow(env, `phone:${user.id}`, 5, DAY)) || !(await allow(env, `phone:${who}`, 5, DAY))) return fail(429, 'Номер змінювали забагато разів. Спробуйте завтра або напишіть менеджеру.');
      if (await blockedPhone(p.phone)) return fail(403, 'Цей номер використати не можна. Напишіть менеджеру.');
      if (await byPhone(p.phone)) return fail(409, 'Цей номер уже зареєстрований.');
    }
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
    return json({ ok: true, device: await deviceToken(env, { id: user.id, salt }) });
  }
  if (path === '/cabinet/logout' && req.method === 'POST') {
    await env.DB.prepare('DELETE FROM cab_sessions WHERE token = ?1').bind(tokenHash).run();
    return json({ ok: true });
  }

  if (path === '/cabinet/cars' && req.method === 'POST') {
    if (banned) return fail(403, BLOCKED);
    const car = cleanCar(await body());
    if (!car) return fail(422, 'Заповніть тип, марку, модель, рік і ціну.');
    const listed = await env.DB.prepare("SELECT COUNT(*) AS n FROM cab_cars WHERE user_id = ?1 AND status IN ('active', 'pending')").bind(user.id).first();
    if (listed.n >= MAX_LISTED) return fail(429, `Одночасно можна опублікувати не більше ${MAX_LISTED} авто (разом із тими, що на перевірці).`);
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
    if (banned) return fail(403, BLOCKED);
    const data = JSON.parse(row.data);
    // фото й опис можна змінювати лише в чернетці: після надсилання на перевірку оголошення незмінне
    if (m[2] === 'photo' && req.method === 'PUT') {
      const full = `Не більше ${MAX_PHOTOS} фото.`;
      const bad = 'Це не схоже на фото.';
      if (row.status !== 'draft' || data.photos.length >= MAX_PHOTOS) return fail(409, full);
      if (Number(req.headers.get('Content-Length')) > MAX_PHOTO) return fail(422, bad);
      const bytes = await req.arrayBuffer();
      const head = new Uint8Array(bytes.slice(0, 3));
      if (bytes.byteLength > MAX_PHOTO || head[0] !== 0xff || head[1] !== 0xd8 || head[2] !== 0xff) return fail(422, bad);
      // старі оголошення без обліку розміру рахуємо по 400 КБ за фото
      const stored = await env.DB.prepare("SELECT COALESCE(SUM(COALESCE(json_extract(data, '$.bytes'), json_array_length(data, '$.photos') * 400000)), 0) AS n FROM cab_cars").first();
      if (stored.n + bytes.byteLength > STORAGE) return fail(429, 'Сховище фото заповнене. Напишіть менеджеру.');
      const key = random(16);
      // місце в оголошенні займаємо до запису у сховище й одним запитом: паралельні завантаження не обійдуть ліміт
      const slot = await env.DB.prepare("UPDATE cab_cars SET data = json_set(json_insert(data, '$.photos[#]', ?1), '$.bytes', COALESCE(json_extract(data, '$.bytes'), 0) + ?2) WHERE id = ?3 AND status = 'draft' AND json_array_length(data, '$.photos') < ?4 RETURNING json_array_length(data, '$.photos') AS n").bind(key, bytes.byteLength, row.id, MAX_PHOTOS).first();
      if (!slot) return fail(409, `Не вдалося додати фото: не більше ${MAX_PHOTOS} в одному оголошенні.`);
      const release = () => env.DB.prepare("UPDATE cab_cars SET data = json_set(data, '$.photos', json((SELECT json_group_array(value) FROM json_each(cab_cars.data, '$.photos') WHERE value <> ?1)), '$.bytes', MAX(0, COALESCE(json_extract(data, '$.bytes'), 0) - ?2)) WHERE id = ?3").bind(key, bytes.byteLength, row.id).run();
      if (!(await allow(env, `photo:${user.id}`, PHOTOS_DAY, DAY))) { await release(); return fail(429, 'Забагато фото за добу. Спробуйте завтра.'); }
      if (!(await allow(env, 'photo:all', PHOTOS_DAY_ALL, DAY))) { await release(); return fail(429, 'Сьогодні завантажено забагато фото. Спробуйте завтра.'); }
      try { await env.PHOTOS.put(`ph:${key}`, bytes); } catch (e) {
        console.log('photo put', e.message);
        await release();
        return fail(503, 'Не вдалося зберегти фото. Спробуйте ще раз.');
      }
      // поки фото записувалось, чернетку могли видалити: тоді прибираємо й файл
      const kept = await env.DB.prepare("SELECT 1 FROM cab_cars c, json_each(c.data, '$.photos') j WHERE c.id = ?1 AND j.value = ?2").bind(row.id, key).first();
      if (!kept) { await env.PHOTOS.delete(`ph:${key}`); return fail(409, 'Оголошення вже видалене.'); }
      return json({ count: slot.n });
    }
    if (m[2] === 'publish' && req.method === 'POST') {
      if (row.status !== 'draft') return fail(409, 'Оголошення вже надіслане.');
      if (!data.photos.length) return fail(422, 'Додайте хоча б одне фото.');
      // одним запитом: з кількох одночасних натискань спрацює лише одне, і власник отримає одне повідомлення
      const sent = await env.DB.prepare("UPDATE cab_cars SET status = 'pending', published = ?1 WHERE id = ?2 AND status = 'draft' AND json_array_length(data, '$.photos') > 0 AND NOT EXISTS (SELECT 1 FROM cab_blocked WHERE user_id = ?3) AND (SELECT COUNT(*) FROM cab_cars c WHERE c.user_id = ?3 AND c.status IN ('active', 'pending')) < ?4 RETURNING *").bind(Date.now(), row.id, user.id, MAX_LISTED).first();
      if (!sent) return fail(409, 'Не вдалося надіслати оголошення. Перевірте в кабінеті, чи воно вже не на перевірці.');
      const sending = notify(env, url.origin, view(sent, url.origin), user).catch((e) => console.log('cabinet notify', e.message));
      if (ctx?.waitUntil) ctx.waitUntil(sending); else await sending;
      return json({ id: row.id, status: 'pending' });
    }
    if (m[2] === 'status' && req.method === 'POST') {
      const { status } = await body();
      if (!['sold', 'archived', 'active'].includes(status)) return fail(409, 'Не можна змінити статус.');
      // неперевірені, відхилені та зняті менеджером продавець змінити не може
      const done = await env.DB.prepare("UPDATE cab_cars SET status = ?1 WHERE id = ?2 AND status IN ('active', 'sold', 'archived') RETURNING id").bind(status, row.id).first();
      return done ? json({ ok: true }) : fail(409, 'Не можна змінити статус.');
    }
  }
  return fail(404, 'Не знайдено.');
}

/** Раз на добу прибираємо фото без оголошення. Видаляємо лише те, що було «нічиїм» і попереднього разу. */
async function sweepPhotos(env) {
  const seen = JSON.parse((await getMeta(env, 'orphan_photos')) || '{}');
  if (seen.day === today()) return;
  const keys = [];
  let cursor;
  do {
    const page = await env.PHOTOS.list({ prefix: 'ph:', cursor });
    keys.push(...page.keys.map((k) => k.name.slice(3)));
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  // посилання читаємо після списку файлів: усе вже завантажене на той момент записане в оголошеннях
  const { results } = await env.DB.prepare("SELECT j.value AS k FROM cab_cars c, json_each(c.data, '$.photos') j").all();
  const taken = new Set(results.map((r) => r.k));
  // у базі жодного фото, а в сховищі є — схоже на помилку (не та база), нічого не чіпаємо
  const orphans = taken.size ? keys.filter((k) => !taken.has(k)) : [];
  const old = new Set(seen.keys);
  const gone = new Set(orphans.filter((k) => old.has(k)).slice(0, 200));
  for (const k of gone) await env.PHOTOS.delete(`ph:${k}`);
  await setMeta(env, 'orphan_photos', JSON.stringify({ day: today(), keys: orphans.filter((k) => !gone.has(k)).slice(0, 500) }));
}

/** Щогодини: прибираємо незавершені чернетки, прострочені сесії та лічильники, а раз на добу — нічиї фото. */
export async function cabinetCleanup(env) {
  if (!env.DB || !env.PHOTOS) return;
  await prepare(env);
  const { results } = await env.DB.prepare("SELECT id FROM cab_cars WHERE status = 'draft' AND created < ?1 LIMIT 5").bind(Date.now() - DAY).all();
  for (const c of results) await removeCar(env, c.id);
  await env.DB.batch([
    env.DB.prepare('DELETE FROM cab_sessions WHERE expires < ?1').bind(Date.now()),
    env.DB.prepare('DELETE FROM cab_rate WHERE until < ?1').bind(Date.now()),
  ]);
  await sweepPhotos(env);
}
