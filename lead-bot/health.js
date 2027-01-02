// Щогодинна перевірка. Власнику в особисті пише лише коли щось зламалось або минуло.
// Стан лежить у KV, а не в базі: повідомлення не повторюються, навіть коли база не приймає записи.
// Персональних даних у цих повідомленнях немає.
import { botToken, getMeta, ownerChats, setMeta, tg, toGroupApi } from './telegram.js';
import { today } from '../lib/limits.js';

const HOUR = 3600000;
const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

/** Дві спроби, щоб не лякати через випадковий збій. */
async function alive(get, mark) {
  for (let i = 0; i < 2; i += 1) {
    try { const res = await get(); if (res.ok && (!mark || (await res.text()).includes(mark))) return true; } catch { /* ще раз */ }
  }
  return false;
}

async function findProblems(env) {
  const bad = {};
  const now = Date.now();
  const day = today();
  const site = env.SITE_URL || 'https://urban-auto.com.ua';

  if (!(await alive(() => fetch(`${site}/`, { signal: AbortSignal.timeout(10000) }), 'Urban Auto'))) bad.site = 'Сайт urban-auto.com.ua не відкривається';
  if (env.SEARCH && !(await alive(() => env.SEARCH.fetch('https://search/showcase', { signal: AbortSignal.timeout(10000) })))) bad.search = 'Сервер пошуку авто не відповідає';

  try {
    // заразом помічає переїзд групи в супергрупу ще до першої заявки
    const res = await toGroupApi(env, 'getChatMember', { user_id: Number(botToken(env).split(':')[0]) });
    const j = await res.json();
    const member = ['creator', 'administrator', 'member'].includes(j.result?.status) || (j.result?.status === 'restricted' && j.result.can_send_messages);
    if ((res.ok || res.status === 400 || res.status === 403) && !member) bad.group = `Бот не може писати в групу заявок (${j.description || j.result?.status})`;
  } catch { /* Telegram недоступний: повідомити все одно нема чим */ }

  if (env.DB) {
    try {
      // пробний запис: читання працює й тоді, коли добовий ліміт записів уже вичерпано
      const write = await setMeta(env, 'health_probe', String(now));
      if (write.meta?.size_after > 400e6) bad.size = 'База заповнена понад 400 МБ із 500';
    } catch (e) {
      console.log('health db', e.message);
      bad.db = 'База даних не приймає записи: кабінет і пошук можуть не працювати';
    }
    // таблиць пошуку може ще не бути, тоді й перевіряти нема чого
    const row = (sql, ...args) => env.DB.prepare(sql).bind(...args).first().catch(() => null);
    const meta = async (key) => { try { return JSON.parse((await getMeta(env, key)) || 'null'); } catch { return null; } };
    const pick = await row("SELECT at FROM korea_cache WHERE k = 'pick'");
    if (pick && now - pick.at > 36 * HOUR) bad.pick = 'Добірка авто з Кореї не оновлюється понад добу';
    if ((await row('SELECT n FROM china_usage WHERE k = ?1', `month:${day.slice(0, 7)}`))?.n >= 400) bad.china = 'Китай: використано понад 400 із 480 запитів за місяць';
    if ((await row('SELECT n FROM korea_usage WHERE day = ?1', day))?.n >= 95) bad.korea = 'Корея: ліміт пошуку на сьогодні вичерпано';
    const error = await meta('apibara_error');
    const ok = await meta('apibara_ok');
    // разовий збій не рахуємо: тривога, коли після помилки успішних відповідей не було (оплата чи ключ — одразу)
    if (error && now - error.at < 24 * HOUR && error.at > (ok?.at || 0) + ([401, 402, 403].includes(error.status) ? 0 : 600000)) bad.apibara = `Каталог США/Канади: Apibara відповідає помилкою ${error.status}`;
    if ((await meta('apibara_cap')) === day) bad.cap = 'Каталог США/Канади: денний ліміт запитів вичерпано, показуємо старі копії';
  }

  if (env.PHOTOS) {
    try {
      if (!(await env.PHOTOS.list({ prefix: 'ph:' })).list_complete) bad.photos = 'У кабінеті понад 1000 фото: перевірте вільне місце (всього 1 ГБ)';
    } catch { bad.kv = 'Сховище фото не відповідає'; }
  }

  const left = Math.floor((Date.parse(env.DOMAIN_EXPIRES) - now) / (24 * HOUR));
  if (left <= 30) bad.domain = `Домен urban-auto.com.ua закінчується ${env.DOMAIN_EXPIRES}. Перевірте продовження в nic.ua`;
  return bad;
}

/** Повертає поточні проблеми (для рядка у щоденному звіті). */
export async function healthCheck(env) {
  const before = (await env.PHOTOS.get('health', 'json').catch(() => null)) || { bad: {}, chats: [] };
  const bad = await findProblems(env);
  let chats = await ownerChats(env);
  if (!chats.length) chats = before.chats || []; // база не відповідає — пам’ятаємо, кому писати
  const lines = [
    ...Object.keys(bad).filter((k) => !before.bad[k]).map((k) => `🔴 ${bad[k]}`),
    ...Object.keys(before.bad).filter((k) => !bad[k]).map((k) => `✅ Минуло: ${before.bad[k]}`),
  ];
  if (lines.length) {
    let sent = false;
    for (const chat of chats) {
      sent = Boolean((await tg(env, 'sendMessage', { chat_id: chat, text: `Urban Auto\n${lines.join('\n')}` }).catch(() => null))?.ok);
      if (sent) break;
    }
    if (!sent) return bad; // не дійшло — спробуємо за годину
  }
  const state = { bad, chats };
  if (JSON.stringify(state) !== JSON.stringify({ bad: before.bad, chats: before.chats })) await env.PHOTOS.put('health', JSON.stringify(state)).catch((e) => console.log('health save', e.message));
  return bad;
}

/** Один рядок у щоденному звіті: якщо його немає, зламалась сама перевірка. */
export function healthLine(bad) {
  if (!bad) return '🩺 Сервер: перевірка не спрацювала';
  const list = Object.values(bad);
  return list.length ? `🩺 Є проблеми: ${esc(list.join('; ').slice(0, 450))}` : '🩺 Сервер: усе працює';
}
