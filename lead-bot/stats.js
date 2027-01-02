// Аналітика відвідувань (без cookie): сайт надсилає події → D1 → щоденний звіт у Telegram.
const BOT_UA = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|monitor/i;
const clip = (v, n) => String(v ?? '').trim().slice(0, n);
const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const METHOD = { telegram: 'Telegram', viber: 'Viber', whatsapp: 'WhatsApp', phone: 'дзвінок', email: 'пошта' };
const method = (c) => (Object.hasOwn(METHOD, c) ? METHOD[c] : c);
const NEW_PER_DAY = 3000; // стеля нових переглядів на добу: бережемо добовий ліміт записів бази
const UPDATES = 12;       // скільки разів можна доповнити один перегляд

// лічильник доповнень: колонка з’являється сама
let ready;
const prepare = (env) => (ready ||= env.DB.prepare('ALTER TABLE visits ADD COLUMN n INTEGER NOT NULL DEFAULT 0').run()
  .catch((e) => { if (!/duplicate column/i.test(e.message)) { ready = null; throw e; } }));

export function kyiv(date = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Kyiv', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(date).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) };
}
export const dayBefore = (day) => new Date(Date.parse(`${day}T12:00:00Z`) - 86400000).toISOString().slice(0, 10);

/** Зберігає (або доповнює) перегляд сторінки. Роботів пропускає. */
export async function saveVisit(env, ua, b) {
  if (!env.DB || BOT_UA.test(ua) || !b || typeof b !== 'object') return;
  const pv = clip(b.pv, 40), sid = clip(b.s, 40), path = clip(b.p, 120);
  if (!/^[a-z0-9]{8,40}$/i.test(pv) || !/^[a-z0-9]{8,40}$/i.test(sid) || !path.startsWith('/')) return;
  const sections = Array.isArray(b.sec) ? b.sec.slice(0, 30).map((x) => [Number(x?.[0]) || 0, clip(x?.[1], 50)]) : [];
  const last = sections.length ? sections.reduce((a, x) => (x[0] > a[0] ? x : a))[1] : '';
  const day = kyiv().day;
  await prepare(env);
  // нові рядки отримують номери по порядку, тому кількість за сьогодні — це різниця крайніх номерів (без перебору)
  const count = await env.DB.prepare('SELECT (SELECT MAX(rowid) FROM visits) - (SELECT MIN(rowid) FROM visits WHERE day = ?1) + 1 AS n').bind(day).first();
  if (count?.n >= NEW_PER_DAY) return;
  await env.DB.prepare(`INSERT INTO visits (pv, sid, day, ts, path, source, device, last_section, sections, scroll, seconds, contact, lead)
    VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)
    ON CONFLICT(pv) DO UPDATE SET
      last_section = CASE WHEN ?8 <> '' THEN ?8 ELSE last_section END,
      sections = CASE WHEN ?9 <> '[]' THEN ?9 ELSE sections END,
      scroll = MAX(scroll, ?10), seconds = MAX(seconds, ?11),
      contact = CASE WHEN ?12 <> '' THEN ?12 ELSE contact END, lead = MAX(lead, ?13), n = n + 1
    WHERE n < ?14 OR (contact = '' AND ?12 <> '') OR ?13 > lead`)
    .bind(pv, sid, day, Date.now(), path, clip(b.r, 60), b.d === 'm' ? 'm' : 'd', last, JSON.stringify(sections),
      Math.min(100, Math.max(0, Math.round(Number(b.sc) || 0))), Math.min(7200, Math.max(0, Math.round(Number(b.t) || 0))), Object.hasOwn(METHOD, b.c) ? b.c : '', b.l ? 1 : 0, UPDATES)
    .run();
}

const PAGES = {
  '/': 'Головна', '/catalog/': 'Каталог', '/sold/': 'Продані лоти', '/tehnika/': 'Техніка', '/marky/': 'Марки', '/company/': 'Про компанію (EN)', '/zibraty-avto/': 'Зберіть авто мрії',
  '/avto-z-ssha/': 'Авто зі США', '/avto-po-mistsiu/': 'По місцю та в дорозі', '/vartist-pryhonu/': 'Вартість пригону', '/avto-z-yevropy/': 'Авто з Європи',
  '/avto-z-aukcionu/': 'Авто з аукціону', '/elektromobili-ta-hibrydy/': 'Електро та гібриди', '/remont-avto-z-ssha/': 'Ремонт',
};
const TECH = { kombainy: 'комбайни', traktory: 'трактори', silhosptehnika: 'сільгосптехніка', chovny: 'човни', mototsykly: 'мотоцикли', kvadrotsykly: 'квадроцикли', vantazhivky: 'вантажівки', budtehnika: 'будтехніка', avtobudynky: 'автобудинки' };
const cap = (w) => (w.length <= 3 || /\d/.test(w) ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1));
function pageName(p) {
  if (PAGES[p]) return PAGES[p];
  const [sec, ...rest] = p.split('/').filter(Boolean);
  if (sec === 'tehnika') return `Техніка: ${TECH[rest[0]] || rest[0]}`;
  if (sec === 'marky') return rest.join('-').split('-').map(cap).join(' ');
  return p;
}
function sourceName(r) {
  if (!r || r === 'direct') return 'Напряму';
  if (/google/.test(r)) return 'Google';
  if (/instagram|^ig$/.test(r)) return 'Instagram';
  if (/facebook|^fb$/.test(r)) return 'Facebook';
  if (/tiktok/.test(r)) return 'TikTok';
  if (/t\.me|telegram/.test(r)) return 'Telegram';
  if (/chatgpt|openai|perplexity|gemini|claude/.test(r)) return 'AI-асистенти';
  if (/bing|duckduckgo|yahoo/.test(r)) return 'Інший пошук';
  return r;
}
const tally = (list) => [...list.reduce((m, k) => m.set(k, (m.get(k) || 0) + 1), new Map())].sort((a, b) => b[1] - a[1]);
const top = (list, n) => tally(list).slice(0, n).map(([k, v]) => `• ${esc(k)} — ${v}`).join('\n');
const time = (s) => (s >= 60 ? `${Math.floor(s / 60)} хв ${s % 60} с` : `${s} с`);
// обрізаємо лише по цілих рядках: так не рветься розмітка, і лишається місце для рядка перевірки сервера
const fit = (text, max = 3500) => (text.length <= max ? text : text.slice(0, text.lastIndexOf('\n', max)));

/** Текст звіту за день (HTML для Telegram). */
export function buildReport(day, rows, prevVisits) {
  const date = `${day.slice(8, 10)}.${day.slice(5, 7)}`;
  if (!rows.length) return `📊 <b>Сайт urban-auto.com.ua за ${date}</b>\n\nВідвідувачів не було.`;
  const visits = new Map();
  for (const r of rows) {
    if (!visits.has(r.sid)) visits.set(r.sid, { source: r.source, device: r.device, seconds: 0, rows: [] });
    const v = visits.get(r.sid); v.seconds += r.seconds || 0; v.rows.push(r);
  }
  const all = [...visits.values()];
  const mobile = Math.round((all.filter((v) => v.device === 'm').length / all.length) * 100);
  const secs = all.map((v) => v.seconds).sort((a, b) => a - b);
  const exits = all.map((v) => { const r = v.rows[v.rows.length - 1]; return `${pageName(r.path)}${r.last_section ? ` → «${r.last_section}»` : ''}`; });

  // Головна: яка частка візитів догорнула до кожного блоку
  const home = all.map((v) => v.rows.filter((r) => r.path === '/')).filter((x) => x.length);
  const labels = new Map(); const seen = new Map();
  for (const list of home) {
    const mine = new Map();
    for (const r of list) { try { for (const [i, l] of JSON.parse(r.sections || '[]')) mine.set(i, l); } catch { /* пропускаємо */ } }
    for (const [i, l] of mine) { labels.set(i, l); seen.set(i, (seen.get(i) || 0) + 1); }
  }
  const funnel = [...labels].sort((a, b) => a[0] - b[0]).map(([i, l]) => `• ${esc(l)} — ${Math.round((seen.get(i) / home.length) * 100)}%`).join('\n');

  const contacts = rows.filter((r) => r.contact);
  const leads = new Set(rows.filter((r) => r.lead).map((r) => r.pv)).size;
  return fit([
    `📊 <b>Сайт urban-auto.com.ua за ${date}</b>`,
    '',
    `👥 Візитів: <b>${all.length}</b>${prevVisits != null ? ` (днем раніше ${prevVisits})` : ''}`,
    `📄 Переглядів сторінок: ${rows.length}`,
    `⏱ Типовий час на сайті: ${time(secs[Math.floor(secs.length / 2)])}`,
    `📱 Телефони ${mobile}% · 💻 компʼютери ${100 - mobile}%`,
    '',
    '<b>Звідки прийшли</b>',
    top(all.map((v) => sourceName(v.source)), 6),
    '',
    '<b>Що дивились</b>',
    top(rows.map((r) => pageName(r.path)), 7),
    '',
    '<b>Де виходили з сайту</b>',
    top(exits, 6),
    ...(funnel ? ['', `<b>Головна: хто до чого догорнув</b> (${home.length} віз.)`, funnel] : []),
    '',
    `📞 Натиснули «звʼязатися»: <b>${contacts.length}</b>${contacts.length ? ` (${tally(contacts.map((r) => method(r.contact))).map(([k, v]) => `${esc(k)} ${v}`).join(', ')})` : ''}`,
    `📝 Залишили заявку: <b>${leads}</b>`,
  ].join('\n'));
}

export async function report(env, day) {
  const { results } = await env.DB.prepare('SELECT * FROM visits WHERE day = ?1 ORDER BY ts').bind(day).all();
  const prev = await env.DB.prepare('SELECT COUNT(DISTINCT sid) AS n FROM visits WHERE day = ?1').bind(dayBefore(day)).first();
  return buildReport(day, results, prev?.n ?? null);
}
