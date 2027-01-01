// Пошук авто з Кореї: списки фільтрів, швидкі кнопки та запити до нашого сервера (worker/korea.js).
import { SOLD_API } from './sold';

export const K_MAKES = ['Hyundai', 'Kia', 'Genesis', 'BMW', 'Mercedes-Benz', 'Audi', 'Volkswagen', 'Porsche', 'Land Rover', 'MINI', 'Tesla', 'Chevrolet', 'Toyota', 'Lexus', 'Volvo', 'Renault Korea', 'KG Mobility (SsangYong)'];
export const K_FUELS = [['gasoline', 'Бензин'], ['diesel', 'Дизель'], ['hybrid', 'Гібрид'], ['electric', 'Електро'], ['lpg', 'Газ']];
export const K_SEATS = [['5', '5 місць'], ['7', '7 місць'], ['9', '9 місць'], ['7,9', '7–9 місць']];
export const K_GEARS = [['automatic', 'Автомат'], ['manual', 'Механіка']];
export const K_KM = ['30000', '60000', '100000', '150000'];
export const K_SORTS = [['new', 'Спочатку нові'], ['cheap', 'Спочатку дешевші'], ['expensive', 'Спочатку дорожчі']];
export const K_YEARS = Array.from({ length: 12 }, (_, i) => String(new Date().getFullYear() - i));

export const K_EMPTY = { make: '', model: '', year_from: '', km_to: '', fuel: '', seats: '', gear: '', price_from: '', price_to: '', sort: 'new' };

export const K_PRESETS = [
  ['7–9 місць, дизель', { seats: '7,9', fuel: 'diesel' }],
  ['Гібриди від 2022', { fuel: 'hybrid', year_from: '2022' }],
  ['Майже нові, до 30 000 км', { km_to: '30000' }],
  ['До $10 000 у Кореї', { price_to: '10000' }],
  ['Genesis', { make: 'Genesis' }],
  ['BMW дизель', { make: 'BMW', fuel: 'diesel' }],
];

export const money = (n) => `$${Number(n).toLocaleString('uk-UA')}`;
const label = (list, v) => list.find(([k]) => k === v)?.[1];

/** «Genesis, дизель, 7–9 місць, від 2022 р.» — для заявки менеджеру. */
export function summary(f) {
  return [
    [f.make, f.model].filter(Boolean).join(' '),
    label(K_FUELS, f.fuel)?.toLowerCase(),
    label(K_SEATS, f.seats),
    label(K_GEARS, f.gear)?.toLowerCase(),
    f.year_from && `від ${f.year_from} р.`,
    f.km_to && `пробіг до ${Number(f.km_to).toLocaleString('uk-UA')} км`,
    f.price_from && `ціна в Кореї від ${money(f.price_from)}`,
    f.price_to && `ціна в Кореї до ${money(f.price_to)}`,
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

export function searchKorea(f, page = 0) {
  const p = new URLSearchParams(Object.entries({ ...f, page: String(page) }).filter(([, v]) => v !== ''));
  return get(`/korea?${p}`);
}

export const koreaCar = (id) => get(`/korea/car?id=${encodeURIComponent(id)}`);
export const koreaModels = (make) => get(`/korea/models?make=${encodeURIComponent(make)}`);

// Перевірено 2027-01-01: відповідність за Вікіпедією та профільними сайтами, наявність — за списком моделей сервісу
const KG = 'KG Mobility (SsangYong)';
export const K_NAMES = [
  ['Renault Samsung', 'Renault Korea', 'Renault Korea', ''],
  ['SsangYong', 'KG Mobility', KG, ''],
  ['Renault Talisman', 'SM6', 'Renault Korea', 'SM6'],
  ['Renault Koleos', 'QM6', 'Renault Korea', 'QM6'],
  ['Renault Arkana', 'XM3', 'Renault Korea', 'XM3'],
  ['Renault Captur', 'QM3', 'Renault Korea', 'QM3'],
  ['Hyundai Elantra', 'Avante', 'Hyundai', 'Avante'],
  ['Hyundai Azera', 'Grandeur', 'Hyundai', 'Grandeur'],
  ['Hyundai H-1', 'Starex', 'Hyundai', 'Starex'],
  ['Kia Picanto', 'Morning', 'Kia', 'Morning'],
  ['Kia Optima', 'K5', 'Kia', 'K5'],
  ['Kia Forte / Cerato', 'K3', 'Kia', 'K3'],
  ['Kia Cadenza', 'K7', 'Kia', 'K7'],
];
