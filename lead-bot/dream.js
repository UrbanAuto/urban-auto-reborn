// POST /config — «Зберіть авто мрії»: запит на пошук авто (не замовлення).
// Іде ЛИШЕ власнику в особистий чат (ні в групу, ні в канал). Ім’я й телефон ніде не зберігаються й не пишуться в журнал.
// Відповідь { ok, sent: true } — тільки коли Telegram прийняв повідомлення: лише тоді сайт дякує.
import { normPhone } from '../lib/carForm.js';
import { BODIES, BUDGETS, COLORS, DRIVES, EXTRAS, FUELS, GEARS, INTERIORS, KM_TO, METHODS, SOURCES, WHEELS, YEARS_FROM, summaryRows } from '../lib/dreamCar.js';
import { botToken, toOwner } from './telegram.js';

const MAX_BODY = 8000; // символів: повний запит займає близько 2 тисяч

const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const text = (v) => (typeof v === 'string' ? v.trim() : '');
const line = (v, n) => text(v).replace(/\s+/g, ' ').slice(0, n);
const one = (v, list) => (list.includes(v) ? v : '');
const many = (v, list) => (Array.isArray(v) ? list.filter((x) => v.includes(x)) : []);

/** Лишає тільки дозволені значення й обрізає вільний текст. */
export function cleanDream(b) {
  return {
    body: one(b.body, BODIES),
    make: line(b.make, 40),
    model: line(b.model, 60),
    color: one(b.color, COLORS.map(([name]) => name)),
    wheels: one(b.wheels, WHEELS),
    fuel: one(b.fuel, FUELS),
    drive: one(b.drive, DRIVES),
    gear: one(b.gear, GEARS),
    year: one(b.year, YEARS_FROM),
    km: one(b.km, KM_TO),
    options: many(b.options, EXTRAS),
    interior: one(b.interior, INTERIORS),
    note: text(b.note).slice(0, 600),
    country: one(b.country, SOURCES),
    budget: one(b.budget, BUDGETS),
    name: line(b.name, 80),
    phone: normPhone(text(b.phone).slice(0, 24)),
    method: one(b.method, METHODS) || METHODS[0],
    consent: b.consent === true,
  };
}

export function formatDream(d, date = new Date()) {
  const time = date.toLocaleString('uk-UA', { timeZone: 'Europe/Kyiv', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const empty = !summaryRows(d).some(([, , , v]) => v);
  const car = summaryRows({ ...d, country: d.country || 'порадити' }).filter(([, , , v]) => v).map(([, icon, label, v]) => `${icon} ${label}: <b>${esc(v)}</b>`);
  const digits = d.phone.replace(/\D/g, '');
  return [
    '<b>✨ Авто мрії — запит на пошук</b>',
    '',
    `👤 Ім’я: <b>${esc(d.name)}</b>`,
    `📱 Телефон: <b>${esc(d.phone)}</b>`,
    `💬 Як зв’язатися: <b>${esc(d.method)}</b>`,
    `🔗 Відкрити чат: <a href="https://t.me/+${digits}">Telegram</a> · <a href="https://wa.me/${digits}">WhatsApp</a>`,
    '',
    ...(empty ? ['Побажань щодо авто не вказано — потрібна консультація.'] : []),
    ...car,
    '',
    `<i>Це запит на пошук, не замовлення. Сайт Urban Auto · ${time}</i>`,
  ].join('\n');
}

const json = (obj, status, headers) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', ...headers } });

/** Захист той самий, що в /lead: перевірка сайту (cors), приховане поле, ліміти за хвилину й за добу (limited). */
export async function dreamConfig(req, env, { cors, limited, tooMany }) {
  if (!cors.ok) return json({ error: 'forbidden' }, 403, cors.headers);
  if (!botToken(env)) return json({ error: 'not_configured' }, 500, cors.headers);

  let body;
  try {
    const raw = await req.text();
    if (raw.length > MAX_BODY) return json({ error: 'too_large' }, 413, cors.headers);
    body = JSON.parse(raw);
  } catch { return json({ error: 'bad_json' }, 400, cors.headers); }
  if (!body || typeof body !== 'object' || Array.isArray(body)) return json({ error: 'bad_json' }, 400, cors.headers);
  if (body.website) return json({ ok: true }, 200, cors.headers); // honeypot: боту «все добре», але нічого не надсилаємо

  const d = cleanDream(body);
  if (!d.name || !d.phone) return json({ error: 'invalid', message: 'Вкажіть ім’я та коректний телефон (іноземний номер — з кодом країни).' }, 422, cors.headers);
  if (!d.consent) return json({ error: 'invalid', message: 'Потрібна згода на обробку персональних даних.' }, 422, cors.headers);

  if (await limited(env, req)) return json(tooMany, 429, cors.headers);
  const res = await toOwner(env, 'sendMessage', { text: formatDream(d), parse_mode: 'HTML', disable_web_page_preview: true }, { privateOnly: true });
  if (!res?.ok) {
    console.log('dream request not delivered', res?.status || 'no owner chat'); // без даних клієнта
    return json({ error: 'telegram_failed' }, 502, cors.headers);
  }
  return json({ ok: true, sent: true }, 200, cors.headers);
}
