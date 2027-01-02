// Cloudflare Worker: приймає заявки з форми сайту й надсилає їх у Telegram-групу через бота.
//   POST /lead   JSON → повідомлення в групу
//   POST /config «Зберіть авто мрії» → лише власнику в особисті (dream.js)
//   POST /track  подія перегляду сторінки → D1 (аналітика, див. stats.js)
//   щогодини cron: о REPORT_HOUR (Київ) надсилає звіт за вчора ОСОБИСТО власнику (не в групу);
//   власник підключається одноразовим посиланням t.me/<бот>?start=zvit_<код> (код лежить у D1, meta.pair_code)
//   щогодини там само перевірка сервера (health.js): власнику пише лише про нові та зниклі проблеми
//   GET  /       → "ok" (перевірка, що Worker живий)
// Змінні (Settings → Variables and Secrets):
//   TELEGRAM_BOT_TOKEN  (Secret)  токен від @BotFather
//   TELEGRAM_CHAT_ID    (Variable) id групи, напр. -1001234567890
//   ALLOWED_ORIGINS     (Variable) домени сайту через кому, напр. https://urbanauto.github.io
//   TELEGRAM_THREAD_ID  (Variable, необов’язково) id теми, якщо в групі ввімкнені Topics
//   ADMIN_SECRET        (Secret, необов’язково) ключ адмін-посилань; без нього Worker створює власний у D1
//   DOMAIN_EXPIRES      (Variable) дата закінчення домену для щогодинної перевірки

import { saveVisit, report, kyiv, dayBefore } from './stats.js';
import { adminLink, cabinet, cabinetCleanup, isCabinet, linkChannel, pendingCount } from './cabinet.js';
import { botToken, getMeta, reportChat, sendLead, setMeta, tg } from './telegram.js';
import { healthCheck, healthLine } from './health.js';
import { dreamConfig } from './dream.js';
import { burst, clientKey, dailyFor, sweepUsage } from '../lib/limits.js';

const LEADS_DAY = 20; // заявок на добу з однієї адреси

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


/** Захист групи від потоку фальшивих заявок: з однієї адреси за хвилину й за добу, усіх разом за хвилину. */
async function tooMany(env, req) {
  const who = clientKey(req);
  if (!(await burst(env.RL_LEAD, who)) || !(await burst(env.RL_LEAD_ALL, 'all'))) return true;
  if (!env.DB) return false;
  try { return !(await dailyFor(env, 'lead', who, LEADS_DAY)); } catch (e) { console.log('lead limit', e.message); return false; } // база не працює — заявку все одно приймаємо
}
const TOO_MANY = { error: 'rate_limited', message: 'Забагато заявок з вашої мережі. Спробуйте пізніше або зателефонуйте нам.' };

// ---------- Telegram-бот: клієнт натискає кнопку на сайті → відкривається бот → вибір записується в групу ----------
// Секрет вебхука виводиться з токена, окремої змінної не потрібно
async function hookSecret(env) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`webhook:${botToken(env)}`));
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

const say = (env, text, chat) => tg(env, 'sendMessage', { chat_id: chat, text, parse_mode: 'HTML', disable_web_page_preview: true });

// Бот не веде діалог: лише записує в групу, що клієнт натиснув (/start transit | onsite), і коротко підтверджує

/** Особисті команди власника сайту: підключення звітів і /zvit. Чужим звіт не показуємо. */
async function ownerCommand(env, chat, text, origin) {
  const pair = /^\/start\s+zvit_([A-Za-z0-9]{8,40})$/.exec(text);
  if (pair) {
    const code = await getMeta(env, 'pair_code');
    if (!code || pair[1] !== code) { await say(env, 'Це посилання вже не діє.', chat); return true; }
    await setMeta(env, 'report_chat', chat);
    await env.DB.prepare("DELETE FROM meta WHERE key = 'pair_code'").run();
    await say(env, '✅ Готово. Звіт по сайту приходитиме сюди щодня о 9:00 за вчора.\n/zvit — за сьогодні, /zvit_vchora — за вчора.', chat);
    await say(env, await report(env, kyiv().day), chat);
    return true;
  }
  if (chat !== (await reportChat(env))) return false;
  if (/^\/admin(@\w+)?(\s|$)/i.test(text)) {
    await tg(env, 'sendMessage', { chat_id: chat, text: 'Адмін-панель «Авто в дорозі». Посилання діє добу. Нікому його не пересилайте: там телефони клієнтів.', reply_markup: { inline_keyboard: [[{ text: '🛠 Відкрити адмін-панель', url: await adminLink(env, origin) }]] } });
    return true;
  }
  const cmd = /^\/zvit(_vchora)?(@\w+)?(\s|$)/i.exec(text);
  if (cmd) { await say(env, await report(env, cmd[1] ? dayBefore(kyiv().day) : kyiv().day), chat); return true; }
  if (text === '/start') { await say(env, '/zvit — звіт за сьогодні, /zvit_vchora — за вчора, /admin — авто в дорозі.', chat); return true; }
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
  await sendLead(env, `🔔 <b>Клієнт натиснув на сайті:</b> ${intent || 'відкрив бота'}\n👤 ${who(m.from)}\n<i>Сайт Urban Auto</i>`);
  await tg(env, 'sendMessage', { chat_id: m.chat.id, text: 'Дякуємо! Ваш запит передано менеджеру Urban Auto — він зв’яжеться з вами найближчим часом.' });
}

export default {
  // Щогодини: перевірка сервера, а о REPORT_HOUR за Києвом один раз звіт за вчора й прибирання даних, старших 90 днів
  async scheduled(event, env) {
    await cabinetCleanup(env).catch((e) => console.log('cabinet cleanup', e.message));
    // щогодини: крок «добірки дня» з Кореї на сервері пошуку (без ключа там нічого не відбувається)
    await env.SEARCH?.fetch('https://search/korea/tick').catch((e) => console.log('korea tick', e.message));
    // і крок вітрини проданих авто (нові запити лише після 1-го та 15-го числа)
    await env.SEARCH?.fetch('https://search/showcase/tick').catch((e) => console.log('showcase tick', e.message));
    if (env.DB) await sweepUsage(env).catch((e) => console.log('usage sweep', e.message));
    const bad = await healthCheck(env).catch((e) => { console.log('health', e.message); return null; });
    const now = kyiv();
    if (!env.DB || now.hour !== Number(env.REPORT_HOUR || 9)) return;
    await env.DB.prepare('DELETE FROM visits WHERE ts < ?1').bind(Date.now() - 90 * 86400000).run();
    const to = await reportChat(env);
    if (!to || (await getMeta(env, 'last_report')) === now.day) return; // без отримувача нікуди не шлемо (у групу — ні)
    const waiting = await pendingCount(env).catch(() => 0);
    const extra = [healthLine(bad), waiting ? `🕓 Авто чекають на перевірку: ${waiting} (напишіть /admin)` : ''].filter(Boolean).join('\n');
    const r = await say(env, `${await report(env, dayBefore(now.day))}\n\n${extra}`, to);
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
      // Підключає вебхук бота до цього Worker (адреса завжди ця сама). Черга повідомлень боту не скидається,
      // а подробиці відповіді Telegram лишаються в журналі Worker.
      if (!(await burst(env.RL_LEAD, `setup:${clientKey(req)}`))) return json({ ok: false }, 429, {});
      const r = await tg(env, 'setWebhook', { url: `${url.origin}/webhook`, secret_token: await hookSecret(env), allowed_updates: ['message'] });
      if (!r.ok) console.log('setWebhook', r.status, (await r.json().catch(() => ({}))).description);
      return json({ ok: r.ok }, r.ok ? 200 : 502, {});
    }
    if (req.method === 'POST' && url.pathname === '/track') {
      // Подія з сайту (sendBeacon, text/plain). Відповідь порожня, помилки не важливі для відвідувача.
      if (c.ok && (await burst(env.RL_TRACK, clientKey(req)))) {
        try { await saveVisit(env, req.headers.get('User-Agent') || '', JSON.parse((await req.text()).slice(0, 4000))); } catch (e) { console.log('track error', e.message); }
      }
      return new Response(null, { status: 204, headers: c.headers });
    }
    if (req.method === 'POST' && url.pathname === '/click') {
      // Клієнт натиснув на сайті «Авто в дорозі» / «Авто по місцю» → одразу повідомлення в групу
      if (!c.ok) return json({ error: 'forbidden' }, 403, c.headers);
      if (!botToken(env) || !env.TELEGRAM_CHAT_ID) return json({ error: 'not_configured' }, 500, c.headers);
      let b; try { b = await req.json(); } catch { return json({ error: 'bad_json' }, 400, c.headers); }
      if (!b || typeof b !== 'object') return json({ error: 'bad_json' }, 400, c.headers);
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
      if (await tooMany(env, req)) return json(TOO_MANY, 429, c.headers);
      const sent = await sendLead(env, `🔔 <b>Клієнт натиснув на сайті:</b> ${intent}${lotLines}${extraLines ? `\n\n${extraLines}` : ''}\n\n👤 Ім’я: <b>${esc(name)}</b>\n📱 Телефон: <b>${esc(phone)}</b>\n📍 Розділ: ${esc(clip(b.source, 40) || 'сайт')}\n\n<i>Сайт Urban Auto · ${time}</i>`);
      return sent ? json({ ok: true }, 200, c.headers) : json({ error: 'telegram_failed' }, 502, c.headers);
    }
    // «Зберіть авто мрії»: запит на пошук — лише власнику в особисті (dream.js)
    if (req.method === 'POST' && url.pathname === '/config') return dreamConfig(req, env, { cors: c, limited: tooMany, tooMany: TOO_MANY });
    if (req.method !== 'POST' || url.pathname !== '/lead') return json({ error: 'not_found' }, 404, c.headers);
    if (!c.ok) return json({ error: 'forbidden' }, 403, c.headers);
    if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return json({ error: 'not_configured' }, 500, c.headers);

    let body;
    try { body = await req.json(); } catch { return json({ error: 'bad_json' }, 400, c.headers); }
    if (!body || typeof body !== 'object') return json({ error: 'bad_json' }, 400, c.headers);
    if (body.website) return json({ ok: true }, 200, c.headers); // honeypot: боти заповнюють приховане поле

    const d = {
      type: body.type === 'consult' ? 'consult' : 'order',
      name: clip(body.name, 80), phone: clip(body.phone, 24),
      make: body.make, model: body.model, country: clip(body.country, 30), year: clip(body.year, 4),
      budget: clip(body.budget, 9).replace(/\D/g, ''), repair: body.repair === undefined ? undefined : !!body.repair, note: clip(body.note, 600),
    };
    if (!d.name || !/^\+?[0-9\s\-()]{10,18}$/.test(d.phone)) return json({ error: 'invalid', message: 'Вкажіть ім’я та коректний телефон.' }, 422, c.headers);

    if (await tooMany(env, req)) return json(TOO_MANY, 429, c.headers);
    if (!(await sendLead(env, formatLead(d)))) return json({ error: 'telegram_failed' }, 502, c.headers);
    return json({ ok: true }, 200, c.headers);
  },
};
