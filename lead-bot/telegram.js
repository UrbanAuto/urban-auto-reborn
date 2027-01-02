// Куди бот пише: група заявок (з урахуванням переїзду в супергрупу) та особисті власника.

const esc = (s) => String(s ?? '').replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

export const botToken = (env) => (String(env.TELEGRAM_BOT_TOKEN || '').match(/\d+:[A-Za-z0-9_-]+/) || [''])[0];
export const tg = (env, method, body) => fetch(`https://api.telegram.org/bot${botToken(env)}/${method}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

export const getMeta = async (env, key) => (await env.DB.prepare('SELECT value FROM meta WHERE key = ?1').bind(key).first())?.value || '';
export const setMeta = async (env, key, value) => env.DB.prepare('INSERT INTO meta (key, value) VALUES (?1, ?2) ON CONFLICT(key) DO UPDATE SET value = ?2').bind(key, value).run();
export const reportChat = async (env) => String(env.REPORT_CHAT_ID || (await getMeta(env, 'report_chat')));

/** id групи заявок: новий, якщо Telegram перетворив її на супергрупу. */
export async function groupChat(env) {
  try {
    const moved = JSON.parse((await getMeta(env, 'group_moved')) || 'null');
    if (moved && moved.from === String(env.TELEGRAM_CHAT_ID)) return moved.to; // якщо id у змінних змінили, старий запис не діє
  } catch { /* база недоступна — лишається id зі змінних */ }
  return env.TELEGRAM_CHAT_ID;
}

/** Метод Bot API щодо групи заявок. Якщо група переїхала, запам’ятовуємо новий id і повторюємо. */
export async function toGroupApi(env, method, body) {
  const thread = env.TELEGRAM_THREAD_ID && method.startsWith('send') ? { message_thread_id: Number(env.TELEGRAM_THREAD_ID) } : {};
  const send = (chat) => tg(env, method, { ...body, ...thread, chat_id: chat });
  const res = await send(await groupChat(env));
  if (res.ok) return res;
  const to = (await res.clone().json().catch(() => ({}))).parameters?.migrate_to_chat_id;
  if (!to) return res;
  await setMeta(env, 'group_moved', JSON.stringify({ from: String(env.TELEGRAM_CHAT_ID), to: String(to) })).catch((e) => console.log('group moved', e.message));
  return send(String(to));
}

/** Особисті власника: спершу туди, куди йдуть авто з кабінету, далі особистий чат зі звітами. */
export async function ownerChats(env) {
  const list = [];
  try { list.push(await getMeta(env, 'cabinet_chat')); } catch { /* база недоступна */ }
  try { list.push(await reportChat(env)); } catch { list.push(env.REPORT_CHAT_ID); }
  return [...new Set(list.filter(Boolean).map(String))];
}

/** Повідомлення власнику. Повертає відповідь Telegram або null, якщо власника ще не підключено.
 *  privateOnly — лише особистий чат (id без мінуса): ні група, ні прив’язаний канал. */
export async function toOwner(env, method, body, { privateOnly = false } = {}) {
  let res = null;
  for (const chat of await ownerChats(env)) {
    if (privateOnly && !/^\d+$/.test(chat)) continue;
    res = await tg(env, method, { ...body, chat_id: chat }).catch(() => null);
    if (res?.ok) return res;
  }
  return res;
}

/** Заявка в групу. Якщо група не прийняла її з будь-якої причини, та сама заявка йде власнику в особисті. */
export async function sendLead(env, text) {
  const message = { text, parse_mode: 'HTML', disable_web_page_preview: true };
  const res = await toGroupApi(env, 'sendMessage', message).catch(() => null);
  if (res?.ok) return true;
  const why = (await res?.json().catch(() => null))?.description || 'немає відповіді від Telegram';
  console.log('lead to group failed', res?.status, why);
  const own = await toOwner(env, 'sendMessage', { ...message, text: `⚠️ <b>Заявка не дійшла до групи</b> (${esc(why)})\n\n${text}` });
  return Boolean(own?.ok);
}
