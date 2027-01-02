// Запити сайту до кабінету клієнта (сервер — lead-bot/cabinet.js).
const API = (process.env.NEXT_PUBLIC_LEAD_API || '').replace(/\/+$/, '');
const KEY = 'ua_cab';
const DEVICE = 'ua_cab_dev'; // позначка «з цього пристрою вже входили»: чужі невдалі спроби входу власника не блокують

export const getToken = () => { try { return localStorage.getItem(KEY) || ''; } catch { return ''; } };
const store = (key, v) => { try { if (v) localStorage.setItem(key, v); else localStorage.removeItem(key); } catch { /* приватний режим */ } };
const setToken = (t) => store(KEY, t);
const getDevice = () => { try { return localStorage.getItem(DEVICE) || ''; } catch { return ''; } };
const setDevice = (t) => { if (t) store(DEVICE, t); };

async function req(path, { method = 'GET', body, raw } = {}) {
  if (!API) throw new Error('Кабінет тимчасово недоступний.');
  const token = getToken();
  let res;
  try {
    res = await fetch(API + path, { method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: raw || (body ? JSON.stringify(body) : undefined) });
  } catch { throw new Error('Немає зв’язку із сервером. Перевірте інтернет і спробуйте ще раз.'); }
  const j = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && path !== '/cabinet/login') setToken('');
    const e = new Error(j.message || 'Щось пішло не так. Спробуйте ще раз.');
    e.status = res.status;
    throw e;
  }
  return j;
}

// Пароль не залишає телефон клієнта: на сервер іде лише ключ, обчислений із нього.
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const newSalt = () => hex(crypto.getRandomValues(new Uint8Array(16)));
async function derive(password, salt) {
  const text = new TextEncoder();
  const base = await crypto.subtle.importKey('raw', text.encode(password), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: text.encode(salt), iterations: 310000 }, base, 256));
}

export async function register({ password, ...profile }) {
  const salt = newSalt();
  const r = await req('/cabinet/register', { method: 'POST', body: { ...profile, salt, key: await derive(password, salt) } });
  setToken(r.token);
  setDevice(r.device);
}
export async function login(phone, password) {
  const { salt } = await req(`/cabinet/salt?phone=${encodeURIComponent(phone)}`);
  const r = await req('/cabinet/login', { method: 'POST', body: { phone, key: await derive(password, salt), device: getDevice() } });
  setToken(r.token);
  setDevice(r.device);
}
export const me = () => req('/cabinet/me');
// пароль потрібен лише тоді, коли змінюється номер телефону
export const saveProfile = async (profile, password, salt) => req('/cabinet/me', { method: 'PUT', body: password ? { ...profile, key: await derive(password, salt) } : profile });
export async function changePassword(current, next, salt) {
  const fresh = newSalt();
  const r = await req('/cabinet/password', { method: 'PUT', body: { key: await derive(current, salt), newSalt: fresh, newKey: await derive(next, fresh) } });
  setDevice(r.device);
}
export async function deleteAccount(password, salt) {
  await req('/cabinet/me', { method: 'DELETE', body: { key: await derive(password, salt) } });
  setToken('');
}
export async function logout() {
  await req('/cabinet/logout', { method: 'POST' }).catch(() => {});
  setToken('');
}

export async function publishCar(car, photos, onStep) {
  const { id } = await req('/cabinet/cars', { method: 'POST', body: car });
  for (let i = 0; i < photos.length; i += 1) {
    onStep?.(`Завантажуємо фото ${i + 1} з ${photos.length}…`);
    await req(`/cabinet/cars/${id}/photo`, { method: 'PUT', raw: photos[i] });
  }
  onStep?.('Надсилаємо на перевірку…');
  await req(`/cabinet/cars/${id}/publish`, { method: 'POST' });
  return id;
}
export const setStatus = (id, status) => req(`/cabinet/cars/${id}/status`, { method: 'POST', body: { status } });
export const transit = async () => (await req('/transit')).data || [];

/** Зменшує фото в браузері (довша сторона 1600 px, JPEG), щоб швидко завантажувалося. */
export async function shrink(file) {
  let img;
  try { img = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch {
    img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Не вдалося прочитати фото «${file.name}».`));
      el.src = URL.createObjectURL(file);
    });
  }
  const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  let blob;
  for (let q = 0.82; q > 0.3; q -= 0.12) {
    blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', q));
    if (blob && blob.size <= 1_900_000) break;
  }
  if (!blob) throw new Error(`Не вдалося обробити фото «${file.name}».`);
  return blob;
}
