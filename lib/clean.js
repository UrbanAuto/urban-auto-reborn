// Захист від битих даних у чужих оголошеннях (аукціони, Китай). Використовують і сайт, і сервер пошуку.

/** Пробіг понад 2 млн км — помилка в джерелі: такий не показуємо. */
export const saneKm = (km) => (Number.isFinite(km) && km >= 0 && km <= 2_000_000 ? km : null);

/** Прибирає ієрогліфи: покупцеві вони нічого не скажуть. */
export const noHan = (v) => String(v || '')
  .replace(/[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]+/g, ' ')
  .replace(/\(\s*\)/g, ' ')
  .replace(/\s+/g, ' ')
  .replace(/^[\s,·/-]+|[\s,·/-]+$/g, '');

const MAKES = ['Acura', 'AITO', 'Alfa Romeo', 'Audi', 'Baojun', 'BMW', 'Buick', 'BYD', 'Cadillac', 'Changan', 'Chery', 'Chevrolet', 'Chrysler', 'Citroen', 'Deepal', 'Denza', 'Dodge', 'Exeed', 'Fiat', 'Ford', 'Geely', 'Genesis', 'GMC',
  'Haval', 'Honda', 'Hongqi', 'Hyundai', 'Infiniti', 'Jaguar', 'Jeep', 'Jetour', 'Jetta', 'Kia', 'Land Rover', 'Leapmotor', 'Lexus', 'Li Auto', 'Lincoln', 'Lynk & Co', 'Maserati', 'Mazda', 'Mercedes-Benz', 'MG', 'Mini', 'Mitsubishi',
  'NIO', 'Nissan', 'Peugeot', 'Porsche', 'RAM', 'Renault', 'Roewe', 'Skoda', 'Subaru', 'Suzuki', 'Tank', 'Tesla', 'Toyota', 'Trumpchi', 'Volkswagen', 'Volvo', 'Voyah', 'Wuling', 'Xiaomi', 'XPeng', 'Zeekr'];
const HAS_MAKE = new RegExp(`(^|[^A-Za-z])(${[...MAKES, 'VW', 'Benz', 'Mercedes'].join('|')})(?![A-Za-z])`, 'i');

// Лише моделі, назва яких належить одній марці; шукаємо тільки на початку назви
const MODELS = [
  ['Lincoln', 'Navigator|Aviator|Nautilus|Corsair'],
  ['Cadillac', 'Escalade|XT4|XT5|XT6|CT4|CT5|CT6'],
  ['Hyundai', 'Santa Fe|Tucson|Elantra|Sonata|Palisade'],
  ['Kia', 'Sportage|Sorento|Seltos'],
  ['Volkswagen', 'Tiguan|Passat|Magotan|Sagitar|Lavida|Teramont|Tharu|Tayron|Touareg|T-Roc'],
  ['Toyota', 'Camry|Corolla|Levin|RAV4|Wildlander|Highlander|Prado|Land Cruiser|Alphard|Sienna'],
  ['Honda', 'Accord|Civic|CR-V|Odyssey'],
  ['Nissan', 'Sylphy|Teana|X-Trail|Qashqai'],
  ['Buick', 'Envision|Enclave|LaCrosse|GL8'],
  ['Porsche', 'Cayenne|Macan|Panamera'],
  ['Mercedes-Benz', 'GLA|GLB|GLC|GLE|GLS'],
].map(([make, list]) => [make, new RegExp(`^(${list})(?![A-Za-z])`, 'i')]);

/** «Navigator 3.5T» → «Lincoln Navigator 3.5T»: марка від сервісу, інакше за назвою моделі. */
export function withMake(title, make) {
  const t = String(title || '').trim();
  if (!t || HAS_MAKE.test(t)) return t;
  const own = MAKES.find((m) => m.toLowerCase() === String(make || '').trim().toLowerCase());
  const found = own || MODELS.find(([, re]) => re.test(t))?.[0];
  return found ? `${found} ${t}` : t;
}
