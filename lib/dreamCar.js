// «Зберіть авто мрії»: списки вибору та підсумок. Їх використовують і сторінка, і сервер (lead-bot/dream.js).
// Тут не імпортувати файли з process.env (напр. korea.js): цей список збирається і в Worker.
import { CAR_TYPES, COUNTRIES, DRIVES, FUELS, GEARS, MAKES } from './carForm.js';

export { DRIVES, FUELS, GEARS, MAKES };

export const BODIES = CAR_TYPES[0][1]; // легкові кузови з форми «Продати авто»
export const POPULAR = ['Toyota', 'BMW', 'Mercedes-Benz', 'Audi', 'Volkswagen', 'Hyundai', 'Kia', 'Tesla', 'Lexus', 'BYD'];
export const SOURCES = COUNTRIES.filter((c) => c !== 'Україна' && c !== 'Інше'); // звідки приганяємо
export const COLORS = [
  ['Білий', '#f2f2f0'], ['Чорний', '#16181d'], ['Сірий', '#6e737d'], ['Сріблястий', '#c3c7cd'], ['Синій', '#1f4e8c'],
  ['Червоний', '#a8262b'], ['Зелений', '#2f5d46'], ['Бежевий', '#c9b89a'], ['Коричневий', '#6b4a36'],
];
export const WHEELS = ['Сріблясті', 'Чорні', 'Спортивні'];
export const YEARS_FROM = ['2018', '2020', '2022', '2024'];
export const KM_TO = ['30000', '60000', '100000', '150000']; // ті самі межі, що K_KM у lib/korea.js
export const km = (v) => `до ${Number(v).toLocaleString('uk-UA')} км`;
// Назви — з форми «Продати авто», плюс три часті побажання
export const EXTRAS = ['Шкіряний салон', 'Люк', 'Підігрів сидінь', 'Обігрів керма', 'Клімат-контроль', 'Круїз-контроль', 'Парктронік', 'Система навігації GPS', 'Пам’ять сидінь', 'Фаркоп', 'Камера 360°', 'CarPlay / Android Auto', '7 місць'];
export const INTERIORS = ['Темний', 'Світлий', 'Коричневий', 'Червоний'];
export const BUDGETS = ['до $10 000', '$10 000 – 15 000', '$15 000 – 25 000', '$25 000 – 40 000', 'понад $40 000'];
export const METHODS = ['Дзвінок', 'Telegram', 'Viber', 'WhatsApp'];

/** Порожній вибір: '' означає «не важливо». */
export const EMPTY_CAR = {
  body: '', make: '', model: '', color: '', wheels: '', fuel: '', drive: '', gear: '', year: '', km: '',
  options: [], interior: '', note: '', country: '', budget: '',
};

/** Рядки підсумку: [номер кроку, значок, назва, значення]. Порожнє значення — «не важливо». */
export const summaryRows = (d) => [
  [0, '🚙', 'Кузов', d.body],
  [1, '🚘', 'Марка й модель', [d.make, d.model].filter(Boolean).join(' ')],
  [2, '🎨', 'Колір', d.color],
  [2, '🛞', 'Диски', d.wheels],
  [3, '⛽', 'Пальне', d.fuel],
  [3, '🔧', 'Привід', d.drive],
  [3, '🕹', 'Коробка', d.gear],
  [3, '📅', 'Рік', d.year ? `від ${d.year}` : ''],
  [3, '🛣', 'Пробіг', d.km ? km(d.km) : ''],
  [4, '✅', 'Опції', d.options.join(', ')],
  [4, '🪑', 'Колір салону', d.interior],
  [4, '📝', 'Побажання', d.note],
  [5, '🌍', 'Країна', d.country],
  [5, '💰', 'Бюджет клієнта', d.budget],
];
