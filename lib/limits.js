// Захист платних і безкоштовних лімітів (спільне для обох Worker-ів).
//   burst — частота за хвилину через Workers Rate Limiting: у базу нічого не пише;
//   daily — добовий лічильник у D1 (таблиця api_usage): коли стелю досягнуто, нового запису немає.

const DAY = 86400000;

/** Адреса відвідувача. В IPv6 одному клієнту належить ціла мережа /64, тому рахуємо її як одну. */
export function clientKey(request) {
  const ip = request.headers.get('CF-Connecting-IP') || 'local';
  if (!ip.includes(':') || ip.includes('.')) return ip;
  const [head, tail] = ip.toLowerCase().split('::');
  const a = head ? head.split(':') : [];
  const b = tail ? tail.split(':') : [];
  const all = tail === undefined ? a : [...a, ...Array(Math.max(0, 8 - a.length - b.length)).fill('0'), ...b];
  return `${all.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, '')).join(':')}::/64`;
}

/** false — забагато запитів за хвилину. Без binding (локально) чи при його збої не заважаємо. */
export async function burst(binding, key) {
  if (!binding) return true;
  try { return (await binding.limit({ key })).success !== false; } catch { return true; }
}

export const today = () => new Date().toISOString().slice(0, 10);

let ready;
const prepare = (env) => (ready ||= env.DB.prepare('CREATE TABLE IF NOT EXISTS api_usage (k TEXT PRIMARY KEY, n INTEGER NOT NULL, day TEXT NOT NULL)').run()
  .catch((e) => { ready = null; throw e; }));

/** true — добова стеля ще не досягнута (і цей раз уже порахований). */
export async function daily(env, name, max) {
  await prepare(env);
  const day = today();
  const row = await env.DB.prepare('INSERT INTO api_usage (k, n, day) VALUES (?1, 1, ?2) ON CONFLICT(k) DO UPDATE SET n = n + 1 WHERE n < ?3 RETURNING n').bind(`${name}:${day}`, day, max).first();
  return !!row;
}

/** Скільки вже пораховано сьогодні (лише читання). */
export async function used(env, name) {
  await prepare(env);
  return (await env.DB.prepare('SELECT n FROM api_usage WHERE k = ?1').bind(`${name}:${today()}`).first())?.n || 0;
}

/** Той самий лічильник окремо для кожного відвідувача. Адреса в базі не зберігається, лише її хеш. */
export async function dailyFor(env, name, who, max) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${today()}:${who}`));
  const id = [...new Uint8Array(digest).slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('');
  return daily(env, `${name}:${id}`, max);
}

export async function sweepUsage(env) {
  await prepare(env);
  await env.DB.prepare('DELETE FROM api_usage WHERE day < ?1').bind(new Date(Date.now() - 2 * DAY).toISOString().slice(0, 10)).run();
}
