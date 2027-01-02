// Власна аналітика без cookie: перегляд сторінки → бот (звіт у Telegram). Ні імен, ні IP не зберігаємо.
// Щоб власні візити не рахувались, один раз відкрийте сайт з ?notrack (повернути: ?notrack=0).
const API = (process.env.NEXT_PUBLIC_LEAD_API || '').replace(/\/+$/, '');
const uid = () => (Math.random().toString(36).slice(2, 10) + Date.now().toString(36)).slice(0, 32);
let state = null;

function source() {
  const u = new URLSearchParams(window.location.search).get('utm_source');
  if (u) return u.slice(0, 40).toLowerCase();
  try {
    const h = new URL(document.referrer).hostname.replace(/^www\./, '');
    return h && h !== window.location.hostname ? h : 'direct';
  } catch { return 'direct'; }
}
const seconds = () => Math.round((state.active + (state.since ? Date.now() - state.since : 0)) / 1000);

export function send() {
  if (!state) return;
  const body = JSON.stringify({ pv: state.pv, s: state.s, r: state.r, p: state.p, d: state.d, sec: [...state.sec], sc: state.sc, t: seconds(), c: state.c, l: state.l });
  if (!navigator.sendBeacon?.(`${API}/track`, body)) fetch(`${API}/track`, { method: 'POST', body, keepalive: true, mode: 'no-cors' }).catch(() => {});
}

/** Чи просили не рахувати цей пристрій (?notrack; ?notrack=0 повертає). Стосується і нашої статистики, і реклами. */
export function noTrack() {
  const q = new URLSearchParams(window.location.search);
  const asked = q.has('notrack') ? q.get('notrack') !== '0' : null;
  try {
    if (asked !== null) localStorage.setItem('ua_notrack', asked ? '1' : '');
    return !!localStorage.getItem('ua_notrack');
  } catch { return asked === true; }
}

export function startVisit() {
  if (!API || state || typeof window === 'undefined') return false;
  if (noTrack() || navigator.webdriver) return false;
  let s; let r;
  try {
    s = sessionStorage.getItem('ua_sid') || uid(); r = sessionStorage.getItem('ua_src') || source();
    sessionStorage.setItem('ua_sid', s); sessionStorage.setItem('ua_src', r);
  } catch { s = uid(); r = source(); }
  state = { pv: uid(), s, r, p: window.location.pathname, d: window.innerWidth < 860 ? 'm' : 'd', sec: new Map(), sc: 0, active: 0, since: document.visibilityState === 'hidden' ? 0 : Date.now(), c: '', l: false };
  send();
  return true;
}
export const markSection = (i, label) => { state?.sec.set(i, label); };
export const markScroll = (pct) => { if (state && pct > state.sc) state.sc = Math.min(100, pct); };
export function markVisible(visible) {
  if (!state) return;
  if (visible) { state.since = state.since || Date.now(); return; }
  if (state.since) { state.active += Date.now() - state.since; state.since = 0; }
  send();
}
export function visitContact(method) { if (state) { state.c = method; send(); } }
export function visitLead() { if (state) { state.l = true; send(); } }
