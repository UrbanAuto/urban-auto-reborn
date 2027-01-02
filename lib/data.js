/** Українська компанія (дані з реєстру за кодом, який дав власник) */
export const COMPANY_UA = {
  fullName: 'ТОВАРИСТВО З ОБМЕЖЕНОЮ ВІДПОВІДАЛЬНІСТЮ «УРБАН ІНВЕСТ ГРУП»',
  shortName: 'ТОВ «УРБАН ІНВЕСТ ГРУП»',
  code: '45203932',
};

export const SITE = {
  name: 'URBAN AUTO',
  email: 'info@urban-auto.com.ua',
  address: 'м. Київ, Кловський узвіз, 7А',
  hours: 'Пн–Сб 10:00–19:00, Нд — вихідний',
  instagram: 'https://www.instagram.com/urban_auto_ua/',
  tiktok: 'https://www.tiktok.com/@urbanautoua',
  mapsLink: 'https://www.google.com/maps/search/?api=1&query=Urban+Auto+%D0%9A%D0%BB%D0%BE%D0%B2%D1%81%D1%8C%D0%BA%D0%B8%D0%B9+%D1%83%D0%B7%D0%B2%D1%96%D0%B7+7%D0%B0+%D0%9A%D0%B8%D1%97%D0%B2',
  original: 'https://urban-auto.com.ua/',
  mapEmbed: 'https://www.google.com/maps?q=%D0%9A%D0%BB%D0%BE%D0%B2%D1%81%D1%8C%D0%BA%D0%B8%D0%B9%20%D1%83%D0%B7%D0%B2%D1%96%D0%B7%207%D0%90%2C%20%D0%9A%D0%B8%D1%97%D0%B2&output=embed',
  // Контакти менеджера: кнопка «Зв’язатися з менеджером» відкриває Telegram (або телефон, якщо логін порожній)
  telegram: 'NikitaAmerika', // логін менеджера без @
  phone: '+380664951570',
  phoneLabel: '+380 66 495 15 70',
  bot: 'UrbanAutoLeads_bot', // бот заявок: записує в групу, що саме обрав клієнт
};

export const NAV = [
  { id: 'dream', label: 'Авто мрії', page: '/zibraty-avto/', badge: 'новинка' },
  { id: 'catalog', label: 'Каталог', page: '/catalog/' },
  { id: 'road', label: 'Авто в дорозі', page: '/avto-v-dorozi/' },
  { id: 'korea', label: 'Корея', page: '/avto-z-korei/' },
  { id: 'china', label: 'Китай', page: '/avto-z-kytaiu/' },
  { id: 'tehnika', label: 'Спецтехніка', page: '/tehnika/' },
  { id: 'sold', label: 'Продані лоти', page: '/sold/' },
  { id: 'calc', label: 'Калькулятор' },
  { id: 'process', label: 'Як це працює' },
  { id: 'contacts', label: 'Контакти' },
  { id: 'cabinet', label: 'Кабінет', page: '/kabinet/', plain: true },
];

export const COUNTRIES = [
  { id: 'all', label: 'Усі' },
  { id: 'usa', label: 'США' },
  { id: 'canada', label: 'Канада' },
  { id: 'europe', label: 'Європа' },
];

// Приклади лотів (без фото — демонстраційні дані на випадок, якщо cars.json недоступний)
export const CARS = [
  { id: 1, make: 'Tesla', model: 'Model 3 Long Range', year: 2021, km: 48000, fuel: 'Електро', engine: '75 kWh', country: 'usa', price: 17800, auction: 'Copart', body: 'Седан' },
  { id: 2, make: 'Toyota', model: 'RAV4 Hybrid', year: 2020, km: 61000, fuel: 'Гібрид', engine: '2.5', country: 'usa', price: 19400, auction: 'IAAI', body: 'Кросовер' },
  { id: 3, make: 'BMW', model: 'X5 xDrive40i', year: 2019, km: 72000, fuel: 'Бензин', engine: '3.0', country: 'europe', price: 29900, auction: 'Autoscout24', body: 'Кросовер' },
  { id: 4, make: 'Ford', model: 'Mustang GT', year: 2018, km: 54000, fuel: 'Бензин', engine: '5.0', country: 'usa', price: 21500, auction: 'Copart', body: 'Купе' },
  { id: 5, make: 'Honda', model: 'CR-V Touring', year: 2021, km: 39000, fuel: 'Бензин', engine: '1.5', country: 'canada', price: 18600, auction: 'Copart CA', body: 'Кросовер' },
  { id: 6, make: 'Audi', model: 'Q5 Premium', year: 2020, km: 58000, fuel: 'Дизель', engine: '2.0', country: 'europe', price: 26300, auction: 'Mobile.de', body: 'Кросовер' },
  { id: 7, make: 'Hyundai', model: 'Tucson Limited', year: 2022, km: 27000, fuel: 'Бензин', engine: '2.5', country: 'canada', price: 17200, auction: 'IAAI', body: 'Кросовер' },
  { id: 8, make: 'Chevrolet', model: 'Bolt EUV', year: 2022, km: 22000, fuel: 'Електро', engine: '65 kWh', country: 'usa', price: 12900, auction: 'Copart', body: 'Кросовер' },
  { id: 9, make: 'Mercedes-Benz', model: 'GLC 300', year: 2019, km: 66000, fuel: 'Бензин', engine: '2.0', country: 'europe', price: 27800, auction: 'Autoscout24', body: 'Кросовер' },
];

export const MAKES = [
  'Acura', 'Alfa Romeo', 'Aston Martin', 'Audi', 'Bentley', 'BMW', 'Buick', 'Cadillac', 'Chevrolet', 'Chrysler', 'Dodge', 'Ferrari', 'Fiat', 'Ford',
  'Genesis', 'GMC', 'Honda', 'Hyundai', 'Infiniti', 'Jaguar', 'Jeep', 'Kia', 'Lamborghini', 'Land Rover', 'Lexus', 'Lincoln', 'Maserati', 'Mazda',
  'Mercedes-Benz', 'Mini', 'Mitsubishi', 'Nissan', 'Polestar', 'Porsche', 'Ram', 'Rivian', 'Subaru', 'Tesla', 'Toyota', 'Volkswagen', 'Volvo',
];

// «Як це працює» — 6 етапів
export const STEPS = [
  { n: '01', title: 'Підбір', text: 'Узгоджуємо бюджет, модель і які пошкодження для вас прийнятні.' },
  { n: '02', title: 'Аукціон', text: 'Перевіряємо історію, пробіг і пошкодження, визначаємо безпечну ставку.' },
  { n: '03', title: 'Доставка', text: 'Логістика та контейнер. Авто застраховане з моменту покупки до доставки.' },
  { n: '04', title: 'Розмитнення', text: 'Готуємо документи й рахуємо платежі до в’їзду авто в Україну.' },
  { n: '05', title: 'Ремонт за бажанням', text: 'Вартість — лише після оцінки експерта: кузов, фарбування, ходова, електрика.' },
  { n: '06', title: 'Видача та облік', text: 'Передаємо авто й допомагаємо з постановкою на облік.' },
];

export const SERVICES = [
  { icon: 'car', title: 'Кузовні роботи', text: 'Відновлення після ДТП, рихтування, заміна елементів, контроль геометрії.' },
  { icon: 'paint', title: 'Фарбування', text: 'Підбір кольору, локальні та комплексні роботи.' },
  { icon: 'box', title: 'Запчастини', text: 'Підбір за ціною та якістю з прогнозом термінів.' },
  { icon: 'wrench', title: 'Підвіска і ходова', text: 'Ревізія вузлів, заміна зношених деталей, тест-драйв.' },
  { icon: 'bolt', title: 'Електрика', text: 'Діагностика блоків, датчиків і систем безпеки.' },
  { icon: 'sparkle', title: 'Підготовка до видачі', text: 'Детейлінг, хімчистка, фото та звіт по роботах.' },
];

// Приклади пригнаних авто (з urban-auto.com.ua)
export const CASES = [
  { name: 'Tesla Model 3', year: 2021, auction: 'IAAI', city: 'Київ', days: 72, saved: 7400, tags: ['electro', 'sedan'], img: 'tesla-model-3', pos: 'center 56%' },
  { name: 'BMW X3', year: 2020, auction: 'Copart', city: 'Львів', days: 78, saved: 6800, tags: ['petrol', 'crossover'], img: 'bmw-x3' },
  { name: 'Volkswagen Passat', year: 2019, auction: 'Copart', city: 'Київ', days: 68, saved: 5100, tags: ['petrol', 'sedan'], img: 'vw-passat' },
  { name: 'Ford Mustang Mach-E', year: 2022, auction: 'IAAI', city: 'Одеса', days: 81, saved: 8300, tags: ['electro', 'crossover'], img: 'mustang-mach-e' },
  { name: 'Hyundai Tucson', year: 2021, auction: 'Copart', city: 'Дніпро', days: 70, saved: 4900, tags: ['petrol', 'crossover'], img: 'hyundai-tucson' },
  { name: 'Audi A4', year: 2020, auction: 'IAAI', city: 'Київ', days: 74, saved: 6000, tags: ['petrol', 'sedan'], img: 'audi-a4' },
  { name: 'Nissan Ariya', year: 2023, auction: 'Copart', city: 'Харків', days: 79, saved: 7700, tags: ['electro', 'crossover'], img: 'nissan-ariya' },
  { name: 'Mazda CX-5', year: 2020, auction: 'IAAI', city: 'Київ', days: 66, saved: 5300, tags: ['petrol', 'crossover'], img: 'mazda-cx5' },
  { name: 'Polestar 2', year: 2022, auction: 'Copart', city: 'Одеса', days: 82, saved: 7950, tags: ['electro', 'sedan'], img: 'polestar-2' },
  { name: 'Mercedes C300', year: 2019, auction: 'IAAI', city: 'Київ', days: 75, saved: 6450, tags: ['petrol', 'sedan'], img: 'mercedes-c300' },
  { name: 'Toyota RAV4', year: 2021, auction: 'Copart', city: 'Вінниця', days: 69, saved: 5600, tags: ['petrol', 'crossover'], img: 'toyota-rav4' },
  { name: 'Volkswagen ID.4', year: 2022, auction: 'IAAI', city: 'Львів', days: 77, saved: 8050, tags: ['electro', 'crossover'], img: 'vw-id4' },
];

export const CASE_FILTERS = [
  { id: 'all', label: 'Усі' },
  { id: 'electro', label: 'Електро' },
  { id: 'petrol', label: 'Бензин' },
  { id: 'crossover', label: 'Кросовер' },
  { id: 'sedan', label: 'Седан' },
];

// Ремонт «до / після»: фото в public/img/repair/<id>-before.webp і <id>-after.webp
export const BEFORE_AFTER = [
  { id: 'alfa2', title: 'Alfa Romeo Giulia' },
  { id: 'mercedes', title: 'Mercedes-Benz GLS' },
  { id: 'lincoln', title: 'Lincoln' },
  { id: 'camaro', title: 'Chevrolet Camaro' },
  { id: 'tesla', title: 'Tesla Model 3' },
  { id: 'alfa', title: 'Ще одна Giulia' },
  { id: 'nissan', title: 'Nissan' },
  { id: 'audi', title: 'Audi A4' },
  { id: 'jeep', title: 'Jeep' },
];

export const USP = [
  { icon: 'shield', title: 'Гарантія доставки', text: 'Гарантуємо доставку авто. Воно застраховане з моменту покупки до доставки.' },
  { icon: 'search', title: 'Перевірка авто до ставки', text: 'VIN-звіти, фотоархів, прогноз бюджету відновлення, оцінка ліквідності.' },
  { icon: 'doc', title: 'Прозора схема роботи', text: 'Договір, фінансова звітність, узгодження витрат до їх появи.' },
  { icon: 'route', title: 'Контроль логістики', text: 'Від порту до майданчика в Україні ви бачите статус і терміни.' },
  { icon: 'wrench', title: 'Власна команда ремонту', text: 'Керуємо якістю напряму, без випадкових СТО.' },
  { icon: 'key', title: 'Супровід до обліку', text: 'Документи, консультації та постановка на облік після доставки.' },
];

export const AUCTIONS = [
  { name: 'Copart', region: 'США · Канада', text: 'Найбільший онлайн-аукціон авто після ДТП і чистих лотів. Тисячі машин щодня.', hue: 0 },
  { name: 'IAAI', region: 'США · Канада', text: 'Insurance Auto Auctions — страхові лоти, лізингові повернення та авто з відновлення.', hue: 1 },
  { name: 'Manheim', region: 'США', text: 'Закритий дилерський майданчик: лізингові та корпоративні авто у відмінному стані.', hue: 2 },
  { name: 'Канада', region: 'Північна Америка', text: 'Перевірені канадські майданчики — вигідні лоти з меншою конкуренцією.', hue: 0 },
  { name: 'Європа', region: 'Німеччина · Польща · Литва', text: 'Європейські майданчики та дилери з підтвердженою історією авто.', hue: 1 },
  { name: 'Корея й Китай', region: 'Азія', text: 'Перевірені майданчики Південної Кореї та Китаю: кросовери, гібриди й електромобілі.', hue: 2 },
];

// Відгуки з Google: скриншоти, які зробив власник (public/img/reviews/r1…r9.webp); text — те саме словами, для читачів екрана й пошуку
export const REVIEWS = [
  { img: 'r1', name: 'SonyaLebed', h: 472, text: 'Пригнали автівку під ключ моєму батьку — Toyota Rav 4 2018 року. Всім рекомендую! Менеджери класні, відкриті, зрозуміло пояснюють як йде робота, за що і скільки треба сплачувати. Доставили машину за 2,5 місяці, зараз вже стоїть на то. Батько не може дочекатися коли буде їздити на новій тачці)' },
  { img: 'r2', name: 'Katerin Krauz', h: 392, text: 'Купляла авто, дуже задоволена, радію, голову мені загалом не робить, ТО не більше. Приїхала швидко, насправді в 2 місяці вклались як обіцяли. Вдячна хлопцям за оперативність та якість' },
  { img: 'r3', name: 'Аня Котова', h: 666, text: 'Дуже раджу цю компанію! Менеджер був максимально компетентний і провів мене від А до Я. Допоміг визначитися з авто, врахував всі мої побажання та бюджет. Навіть вдалося знайти авто …' },
  { img: 'r4', name: 'Игорь Антонович', h: 392, text: 'Рекомендую як надійну та відповідальну компанію, інформували на кожному етапі, чекав автомобіль 3 місяці, купляли повністю цілу, приїхала, пройшла базове ТО, катаюсь на ній вже місяць, більше чим задоволений співпрацею з компанією …' },
  { img: 'r5', name: 'Vasil Gern', h: 391, text: 'Хочу поділитися враженнями після співпраці з компанією, працював з менеджером Іваном, торгували десь 3 тижні, але воно того коштувало, виграли авто на 1400 $ дешевше мого бюджету, ще й в максимальній комплектації. Авто вже на підході …' },
  { img: 'r6', name: 'Шевчук Ілля', h: 512, text: 'Хочу подякувати компанії за якісний пригон автомобіля! Усе пройшло чітко — від підбору до доставки. Завжди були на зв’язку, пояснювали кожен етап і допомагали з усіма питаннями. Авто приїхало в тому стані, який обговорювали, без неприємних сюрпризів. Залишився задоволений співпрацею, однозначно рекомендую!' },
  { img: 'r7', name: 'Семен Бойко', h: 666, text: 'Хочу подякувати за якісний автомобіль, ми з дівчиною дуже раді. Автомобіль ішов доволі швидко близько 2 місяців. На початку не сильно вірив те що вийде купити, але дякую що реалізували все. Менеджеру Роману передаю велике дякую за пророблену роботу' },
  { img: 'r8', name: 'Іван', h: 626, text: 'Купив собі таку файну тачку, дуже дякую менеджеру Тимофію. Чекав автомобіль 4 місяців, але авто повністю ціле. Цілком задоволений пригоном, буду рекомендувати. Дякую' },
  { img: 'r9', name: 'Gari Osborn', h: 272, text: 'Хлопці молодці, підтримували на всіх етапах! Роботою задоволений, вдячний)' },
];

// Офіційні правила для зносок у відповідях
const RULES_PAY = [
  ['Copart: депозит та оплата', 'https://www.copart.com/content/us/en/buyer/payments/deposits-and-upgrades'],
  ['IAAI: способи оплати', 'https://www.iaai.com/us/buying-services/how-to-pay'],
  ['Податковий кодекс України: акциз і ПДВ', 'https://zakon.rada.gov.ua/laws/show/2755-17'],
];

// Перші FAQ_TOP питань видно одразу, решта — під «Ще питання»
export const FAQ_TOP = 5;
export const FAQ = [
  { q: 'Скільки в середньому триває пригін авто?', a: 'У середньому 65–85 днів залежно від аукціону, порту, сезону і маршруту доставки.' },
  { q: 'Як проходить оплата?', a: 'Поетапно: страховий депозит, торги лота, логістика, митні платежі та ремонт (за бажанням). Депозит перераховується на рахунок нашої української компанії ТОВ «УРБАН ІНВЕСТ ГРУП» (код ЄДРПОУ 45203932). Якщо ви клієнт з Європи, можна платити на американський рахунок URBAN AUTO LLC. Суму депозиту й умови повернення менеджер називає до підписання договору.', refs: RULES_PAY },
  { q: 'Що з гарантіями?', a: 'Гарантуємо доставку авто. Авто застраховане на весь час перевезення: з моменту покупки до доставки.' },
  { q: 'Як ви перевіряєте автомобіль перед покупкою?', a: 'Використовуємо VIN-звіти, аналіз фото, історію торгів, ризики по пошкодженнях і ринкові ціни.' },
  { q: 'Чи можна замовити пригін без ремонту?', a: 'Так, можемо передати авто в стані «як прибуло». Якщо потрібен ремонт, його вартість називаємо лише після оцінки експерта.' },
  { q: 'З якими аукціонами працюєте?', a: 'Copart, IAAI, Manheim (закритий майданчик США), а також перевірені майданчики Канади, Кореї, Китаю та Європи з підтвердженою історією.' },
  { q: 'Чи допомагаєте з постановкою на облік?', a: 'Так, супроводжуємо до отримання номерів та повного пакету документів.' },
  { q: 'Чи працюєте з електромобілями?', a: 'Так. Електромобілі перевіряємо окремо: батарея й електроніка.' },
  { q: 'Чи можна замовити авто під перепродаж?', a: 'Так, розраховуємо модель з урахуванням ліквідності та ринкової маржі.' },
  { q: 'Чи можлива дистанційна співпраця?', a: 'Повністю. Всі ключові етапи підтверджуються фото, відео і документами онлайн.' },
];
