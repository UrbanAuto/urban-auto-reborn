// Cloudflare Worker: приймає заявки з форми сайту й надсилає їх у Telegram-групу через бота.
//   POST /lead   JSON → повідомлення в групу
//   POST /track  подія перегляду сторінки → D1 (аналітика, див. stats.js)
//   щогодини cron: о REPORT_HOUR (Київ) надсилає звіт за вчора ОСОБИСТО власнику (не в групу);
//   власник підключається одноразовим посиланням t.me/<бот>?start=zvit_<код> (код лежить у D1, meta.pair_code)
//   GET  /       → "ok" (перевірка, що Worker живий)
// Змінні (Settings → Variables and Secrets):
//   TELEGRAM_BOT_TOKEN  (Secret)  токен від @BotFather
//   TELEGRAM_CHAT_ID    (Variable) id групи, напр. -1001234567890
//   ALLOWED_ORIGINS     (Variable) домени сайту через кому, напр. https://urbanauto.github.io
//   TELEGRAM_THREAD_ID  (Variable, необов’язково) id теми, якщо в групі ввімкнені Topics

import { saveVisit, report, kyiv, dayBefore } from './stats.js';
import { adminLink, cabinet, cabinetCleanup, isCabinet, linkChannel } from './cabinet.js';

const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const clip = (v, n) => String(v ?? '').trim().slice(0, n);

function cors(req, env) {
  const origin = req.headers.get('Origin') || '';
  const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  const ok = allowed.includes(origin);
  return {
    ok,
    headers: {
      ...(ok ? { 'Access-Control-Allow-Origin': origin } : {}),
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Vary': 'Origin',
    },
  };
}

const json = (obj, status, headers) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', ...headers } });

export function formatLead(d) {
  const kind = d.type === 'consult' ? '📞 Запис на консультацію' : '🚗 Нова заявка на підбір авто';
  const car = [d.make, d.model].map((x) => clip(x, 60)).filter(Boolean).join(' ');
  const rows = [
    ['👤 Ім’я', d.name],
    ['📱 Телефон', d.phone],
    ['🚘 Авто', car],
    ['🌍 Країна', d.country],
    ['📅 Рік від', d.year],
    ['💰 Бюджет до', d.budget ? `$${d.budget}` : ''],
    ['🛠 Ремонт під ключ', d.repair === undefined ? '' : d.repair ? 'так' : 'ні'],
    ['💬 Шукає / побажання', d.note],
  ].filter(([, v]) => v);
  const time = new Date().toLocaleString('uk-UA', { timeZone: 'Europe/Kyiv', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  return `<b>${kind}</b>\n\n${rows.map(([k, v]) => `${k}: <b>${esc(v)}</b>`).join('\n')}\n\n<i>Сайт Urban Auto · ${time}</i>`;
}


// ---------- Telegram-бот: клієнт натискає кнопку на сайті → відкривається бот → вибір записується в групу ----------
const token = (env) => (String(env.TELEGRAM_BOT_TOKEN || '').match(/\d+:[A-Za-z0-9_-]+/) || [''])[0];
const tg = (env, method, body) => fetch(`https://api.telegram.org/bot${token(env)}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

// Секрет вебхука виводиться з токена, окремої змінної не потрібно
async function hookSecret(env) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`webhook:${token(env)}`));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 48);
}

const INTENTS = {
  transit: '🚢 Шукає авто в дорозі',
  onsite: '📍 Цікавить авто по місцю',
  lot: '💬 Запит менеджеру по лоту',
  lot_calc: '🧮 Просить розрахунок «під ключ» по лоту',
  lot_order: '🛒 Хоче замовити лот',
  road: '🚢 Цікавить авто з розділу «Авто в дорозі»',
};

const who = (u) => `<a href="tg://user?id=${u.id}">${esc([u.first_name, u.last_name].filter(Boolean).join(' ') || 'Клієнт')}</a>${u.username ? ` (@${esc(u.username)})` : ''}`;

async function toGroup(env, text, chat) {
  const payload = { chat_id: chat || env.TELEGRAM_CHAT_ID, text, parse_mode: 'HTML', disable_web_page_preview: true };
  if (env.TELEGRAM_THREAD_ID && !chat) payload.message_thread_id = Number(env.TELEGRAM_THREAD_ID);
  return tg(env, 'sendMessage', payload);
}

// Бот не веде діалог: лише записує в групу, що клієнт натиснув (/start transit | onsite), і коротко підтверджує
const getMeta = async (env, key) => (await env.DB.prepare('SELECT value FROM meta WHERE key = ?1').bind(key).first())?.value || '';
const setMeta = (env, key, value) => env.DB.prepare('INSERT INTO meta (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = ?2').bind(key, value).run();
const reportChat = async (env) => String(env.REPORT_CHAT_ID || (await getMeta(env, 'report_chat')));

/** Особисті команди власника сайту: підключення звітів і /zvit. Чужим звіт не показуємо. */
async function ownerCommand(env, chat, text, origin) {
  const pair = /^\/start\s+zvit_([A-Za-z0-9]{8,40})$/.exec(text);
  if (pair) {
    const code = await getMeta(env, 'pair_code');
    if (!code || pair[1] !== code) { await toGroup(env, 'Це посилання вже не діє.', chat); return true; }
    await setMeta(env, 'report_chat', chat);
    await env.DB.prepare("DELETE FROM meta WHERE key = 'pair_code'").run();
    await toGroup(env, '✅ Готово. Звіт по сайту приходитиме сюди щодня о 9:00 за вчора.\n/zvit — за сьогодні, /zvit_vchora — за вчора.', chat);
    await toGroup(env, await report(env, kyiv().day), chat);
    return true;
  }
  if (chat !== (await reportChat(env))) return false;
  if (/^\/admin(@\w+)?(\s|$)/i.test(text)) {
    await tg(env, 'sendMessage', { chat_id: chat, text: 'Адмін-панель «Авто в дорозі». Посилання діє добу. Нікому його не пересилайте: там телефони клієнтів.', reply_markup: { inline_keyboard: [[{ text: '🛠 Відкрити адмін-панель', url: await adminLink(env, origin) }]] } });
    return true;
  }
  const cmd = /^\/zvit(_vchora)?(@\w+)?(\s|$)/i.exec(text);
  if (cmd) { await toGroup(env, await report(env, cmd[1] ? dayBefore(kyiv().day) : kyiv().day), chat); return true; }
  if (text === '/start') { await toGroup(env, '/zvit — звіт за сьогодні, /zvit_vchora — за вчора, /admin — авто в дорозі.', chat); return true; }
  return false;
}

async function handleUpdate(env, update, origin) {
  const m = update.message;
  const text = String(m?.text || '').trim();
  if (!m || m.chat?.type !== 'private') return; // у групі та на інші повідомлення бот мовчить
  if (env.DB && (await ownerCommand(env, String(m.chat.id), text, origin))) return;
  if (env.DB && (await linkChannel(env, m, await reportChat(env)))) return; // власник переслав допис зі свого каналу
  if (!text.startsWith('/start')) return;
  const intent = INTENTS[text.split(/\s+/)[1] || ''];
  await toGroup(env, `🔔 <b>Клієнт натиснув на сайті:</b> ${intent || 'відкрив бота'}\n👤 ${who(m.from)}\n<i>Сайт Urban Auto</i>`);
  await tg(env, 'sendMessage', { chat_id: m.chat.id, text: 'Дякуємо! Ваш запит передано менеджеру Urban Auto — він зв’яжеться з вами найближчим часом.' });
}

export default {
  // Щогодини: о REPORT_HOUR за Києвом один раз надсилаємо власнику звіт за вчора й прибираємо дані, старші 90 днів
  async scheduled(event, env) {
    await cabinetCleanup(env).catch((e) => console.log('cabinet cleanup', e.message));
    // щогодини: крок «добірки дня» з Кореї на сервері пошуку (без ключа там нічого не відбувається)
    await env.SEARCH?.fetch('https://search/korea/tick').catch((e) => console.log('korea tick', e.message));
    // і крок вітрини проданих авто (нові запити лише після 1-го та 15-го числа)
    await env.SEARCH?.fetch('https://search/showcase/tick').catch((e) => console.log('showcase tick', e.message));
    const now = kyiv();
    if (!env.DB || now.hour !== Number(env.REPORT_HOUR || 9)) return;
    await env.DB.prepare('DELETE FROM visits WHERE ts < ?1').bind(Date.now() - 90 * 86400000).run();
    const to = await reportChat(env);
    if (!to || (await getMeta(env, 'last_report')) === now.day) return; // без отримувача нікуди не шлемо (у групу — ні)
    const r = await toGroup(env, await report(env, dayBefore(now.day)), to);
    if (!r.ok) { console.log('report send failed', r.status); return; }
    await setMeta(env, 'last_report', now.day);
  },
  async fetch(req, env, ctx) {
    const c = cors(req, env);
    const url = new URL(req.url);
    if (isCabinet(url.pathname.replace(/\/+$/, ''))) return cabinet(req, env, ctx); // кабінет клієнта й «Авто в дорозі»
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: c.headers });
    if (req.method === 'GET' && url.pathname === '/') return new Response('ok');
    if (req.method === 'POST' && url.pathname === '/webhook') {
      if (req.headers.get('X-Telegram-Bot-Api-Secret-Token') !== (await hookSecret(env))) return new Response('forbidden', { status: 403 });
      try { await handleUpdate(env, await req.json(), url.origin); } catch (e) { console.log('webhook error', e.message); }
      return new Response('ok'); // Telegram завжди отримує 200
    }
    if (req.method === 'GET' && url.pathname === '/setup') {
      // Підключає вебхук бота до цього Worker (безпечно: адреса вебхука завжди ця сама)
      const r = await tg(env, 'setWebhook', { url: `${url.origin}/webhook`, secret_token: await hookSecret(env), allowed_updates: ['message'], drop_pending_updates: true });
      return json(await r.json().catch(() => ({})), r.ok ? 200 : 502, {});
    }
    if (req.method === 'POST' && url.pathname === '/track') {
      // Подія з сайту (sendBeacon, text/plain). Відповідь порожня, помилки не важливі для відвідувача.
      if (c.ok) {
        try { await saveVisit(env, req.headers.get('User-Agent') || '', JSON.parse((await req.text()).slice(0, 4000))); } catch (e) { console.log('track error', e.message); }
      }
      return new Response(null, { status: 204, headers: c.headers });
    }
    if (req.method === 'POST' && url.pathname === '/click') {
      // Клієнт натиснув на сайті «Авто в дорозі» / «Авто по місцю» → одразу повідомлення в групу
      if (!c.ok) return json({ error: 'forbidden' }, 403, c.headers);
      if (!token(env) || !env.TELEGRAM_CHAT_ID) return json({ error: 'not_configured' }, 500, c.headers);
      let b; try { b = await req.json(); } catch { return json({ error: 'bad_json' }, 400, c.headers); }
      const intent = INTENTS[b.intent];
      const name = clip(b.name, 80), phone = clip(b.phone, 24);
      if (!intent) return json({ error: 'invalid' }, 422, c.headers);
      if (!name || !/^\+?[0-9\s\-()]{10,18}$/.test(phone)) return json({ error: 'invalid', message: 'Вкажіть ім’я та коректний телефон.' }, 422, c.headers);
      const time = new Date().toLocaleString('uk-UA', { timeZone: 'Europe/Kyiv', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
      const L = (String(b.intent).startsWith('lot') || b.intent === 'road') && b.lot && typeof b.lot === 'object' ? b.lot : null;
      const roadLines = L && b.intent === 'road' ? `\n\n🚘 <b>${esc(clip(L.title, 90))}</b>\n№ оголошення: ${esc(clip(L.lot, 20))}${L.vin ? `\n🔑 VIN: ${esc(clip(L.vin, 30))}` : ''}\n💵 Ціна: $${esc(clip(L.bid, 10))}\n🔗 ${env.SITE_URL || 'https://urban-auto.com.ua'}/avto-v-dorozi/?id=${Number(L.lot) || ''}` : '';
      const lotLines = roadLines || (L ? `\n\n🚘 <b>${esc(clip(L.title, 90))}</b>\n🏷 ${esc(clip(L.auction, 20))} · лот № ${esc(clip(L.lot, 20))}\n🔑 VIN/ID: ${esc(clip(L.vin, 30))}\n💵 Ставка: $${esc(clip(L.bid, 10))}${L.location ? `\n📍 ${esc(clip(L.location, 60))}` : ''}` : '');
      const X = b.extra && typeof b.extra === 'object' ? b.extra : {};
      const extraLines = [
        X.maxBid ? `💰 Макс. бюджет/ставка клієнта: <b>$${esc(clip(X.maxBid, 9))}</b>` : '',
        X.repair ? '🛠 Потрібен ремонт під ключ: <b>так</b>' : '',
        X.note ? `💬 Коментар: ${esc(clip(X.note, 500))}` : '',
      ].filter(Boolean).join('\n');
      const r = await toGroup(env, `🔔 <b>Клієнт натиснув на сайті:</b> ${intent}${lotLines}${extraLines ? `\n\n${extraLines}` : ''}\n\n👤 Ім’я: <b>${esc(name)}</b>\n📱 Телефон: <b>${esc(phone)}</b>\n📍 Розділ: ${esc(clip(b.source, 40) || 'сайт')}\n\n<i>Сайт Urban Auto · ${time}</i>`);
      return r.ok ? json({ ok: true }, 200, c.headers) : json({ error: 'telegram_failed' }, 502, c.headers);
    }
    if (req.method !== 'POST' || url.pathname !== '/lead') return json({ error: 'not_found' }, 404, c.headers);
    if (!c.ok) return json({ error: 'forbidden' }, 403, c.headers);
    if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return json({ error: 'not_configured' }, 500, c.headers);

    let body;
    try { body = await req.json(); } catch { return json({ error: 'bad_json' }, 400, c.headers); }
    if (body.website) return json({ ok: true }, 200, c.headers); // honeypot: боти заповнюють приховане поле

    const d = {
      type: body.type === 'consult' ? 'consult' : 'order',
      name: clip(body.name, 80), phone: clip(body.phone, 24),
      make: body.make, model: body.model, country: clip(body.country, 30), year: clip(body.year, 4),
      budget: clip(body.budget, 9).replace(/\D/g, ''), repair: body.repair === undefined ? undefined : !!body.repair, note: clip(body.note, 600),
    };
    if (!d.name || !/^\+?[0-9\s\-()]{10,18}$/.test(d.phone)) return json({ error: 'invalid', message: 'Вкажіть ім’я та коректний телефон.' }, 422, c.headers);

    const payload = { chat_id: env.TELEGRAM_CHAT_ID, text: formatLead(d), parse_mode: 'HTML', disable_web_page_preview: true };
    if (env.TELEGRAM_THREAD_ID) payload.message_thread_id = Number(env.TELEGRAM_THREAD_ID);
    const res = await fetch(`https://api.telegram.org/bot${(String(env.TELEGRAM_BOT_TOKEN).match(/\d+:[A-Za-z0-9_-]+/) || [''])[0]}/sendMessage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const info = await res.json().catch(() => ({}));
      console.log('telegram error', res.status, info.description);
      return json({ error: 'telegram_failed', detail: info.description || res.status, migrate_to_chat_id: info.parameters?.migrate_to_chat_id }, 502, c.headers);
    }
    return json({ ok: true }, 200, c.headers);
  },
};
