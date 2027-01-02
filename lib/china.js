// Пошук авто з Китаю: списки фільтрів, швидкі кнопки та запити до нашого сервера (worker/china.js).
import { SOLD_API } from './sold';
import { noHan, saneKm, withMake } from './clean';

export const C_MAKES = ['BYD', 'Geely', 'Chery', 'Haval', 'Changan', 'Tank', 'Zeekr', 'Li Auto', 'NIO', 'XPeng', 'Xiaomi', 'Hongqi', 'Voyah', 'Denza', 'Lynk & Co', 'Leapmotor', 'MG', 'Exeed', 'Jetour',
  'Volkswagen', 'Toyota', 'Honda', 'Nissan', 'Mazda', 'Buick', 'Audi', 'BMW', 'Mercedes-Benz', 'Porsche', 'Lexus', 'Land Rover', 'Volvo', 'Tesla'];
export const C_FUELS = [['new_energy', 'Електро та плагін-гібрид'], ['hybrid', 'Гібрид'], ['gasoline', 'Бензин'], ['diesel', 'Дизель']];
export const C_BODIES = [['suv', 'Кросовер / SUV'], ['mpv', 'Мінівен'], ['compact', 'Компактний клас'], ['midsize', 'Середній клас'], ['large', 'Бізнес-клас'], ['pickup', 'Пікап'], ['sports', 'Спорткар']];
export const C_GEARS = [['automatic', 'Автомат'], ['manual', 'Механіка']];
export const C_KM = ['30000', '60000', '100000', '150000'];
export const C_SORTS = [['new', 'Спочатку нові'], ['cheap', 'Спочатку дешевші'], ['expensive', 'Спочатку дорожчі']];
const NOW = new Date().getFullYear();
export const C_YEARS = Array.from({ length: 10 }, (_, i) => String(NOW - i));

export const C_EMPTY = { make: '', model: '', year_from: '', km_to: '', fuel: '', body: '', gear: '', price_from: '', price_to: '', sort: 'new' };

export const C_PRESETS = [
  ['Електро та плагін-гібриди', { fuel: 'new_energy' }],
  ['Кросовери до 3 років', { body: 'suv', year_from: String(NOW - 3) }],
  ['Мінівени', { body: 'mpv' }],
  ['До $15 000 у Китаї', { price_to: '15000' }],
  ['BYD', { make: 'BYD' }],
  ['Zeekr', { make: 'Zeekr' }],
];

export const money = (n) => `$${Number(n).toLocaleString('uk-UA')}`;
const label = (list, v) => list.find(([k]) => k === v)?.[1];

/** «BYD, електро, від 2024 р.» — для заявки менеджеру. */
export function summary(f) {
  return [
    [f.make, f.model].filter(Boolean).join(' '),
    label(C_FUELS, f.fuel)?.toLowerCase(),
    label(C_BODIES, f.body)?.toLowerCase(),
    label(C_GEARS, f.gear)?.toLowerCase(),
    f.year_from && `від ${f.year_from} р.`,
    f.km_to && `пробіг до ${Number(f.km_to).toLocaleString('uk-UA')} км`,
    f.price_from && `ціна в Китаї від ${money(f.price_from)}`,
    f.price_to && `ціна в Китаї до ${money(f.price_to)}`,
  ].filter(Boolean).join(', ');
}

async function get(path) {
  if (!SOLD_API) return { status: 'off' };
  try {
    const res = await fetch(`${SOLD_API}${path}`);
    const j = await res.json().catch(() => ({}));
    if (res.ok) return { status: 'ok', ...j };
    if (j.error === 'not_configured' || res.status === 403 || res.status === 404 && !j.error) return { status: 'off' };
    return { status: 'error', error: j.message || 'Оголошення тимчасово недоступні.' };
  } catch {
    return { status: 'error', error: 'Оголошення тимчасово недоступні.' };
  }
}

// Чистимо тут, а не лише на сервері: у його кеші ще лежать старі відповіді
const tidy = (c) => ({ ...c, title: withMake(c.title, c.make), city: noHan(c.city) || null, km: saneKm(c.km) });

export async function searchChina(f, page = 0) {
  const p = new URLSearchParams(Object.entries({ ...f, page: String(page) }).filter(([, v]) => v !== ''));
  const j = await get(`/china?${p}`);
  return Array.isArray(j.data) ? { ...j, data: j.data.map(tidy) } : j;
}

export async function chinaCar(id) {
  const j = await get(`/china/car?id=${encodeURIComponent(id)}`);
  return j.data ? { ...j, data: tidy(j.data) } : j;
}

// Перевірено 2027-01-01: відповідність за Вікіпедією та профільними сайтами, наявність — пошуком по оголошеннях
export const C_NAMES = [
  ['VW Jetta', 'Sagitar', 'Volkswagen', 'Sagitar'],
  ['VW Passat', 'Magotan', 'Volkswagen', 'Magotan'],
  ['VW Taos', 'Tharu', 'Volkswagen', 'Tharu'],
  ['VW Atlas', 'Teramont', 'Volkswagen', 'Teramont'],
  ['Toyota Corolla', 'Levin', 'Toyota', 'Levin'],
  ['Toyota RAV4', 'Wildlander', 'Toyota', 'Wildlander'],
  ['Honda CR-V', 'Breeze', 'Honda', 'Breeze'],
  ['Nissan Sentra', 'Sylphy', 'Nissan', 'Sylphy'],
  ['Nissan Altima', 'Teana', 'Nissan', 'Teana'],
  ['BYD Atto 3', 'Yuan PLUS', 'BYD', 'Yuan PLUS'],
  ['BYD Seal U', 'Song PLUS', 'BYD', 'Song PLUS'],
  ['BYD Dolphin Surf', 'Seagull', 'BYD', 'Seagull'],
];
