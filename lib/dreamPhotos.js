// Фото моделей для «Зберіть авто мрії». Усі з Wikimedia Commons; ліцензія CC BY-SA вимагає
// вказувати автора, ліцензію й зміни (фон прибрано, колір міняється), тому це видно під кожним фото.
// Файли: public/img/models/ (вирізане авто + маска фарби).
// Цей список не потрібен Worker’у (lead-bot), тому лежить окремо від dreamCar.js.
// w, h: розмір вирізаного авто; ref: типова яскравість фарби (потрібна для перефарбовування, див. paint.js)
const P = (make, model, slug, w, h, ref, author, license, licenseUrl, page) => ({ make, model, src: `/img/models/${slug}.webp`, mask: `/img/models/${slug}.mask.png`, w, h, ref, author, license, licenseUrl, page });

export const PHOTOS = [
  P('Toyota', 'RAV4', 'toyota-rav4', 900, 450, 178, 'Mr.choppers', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0', 'https://commons.wikimedia.org/wiki/File:2024_Toyota_RAV4_Prime_XSE_Premium_in_Silver_Sky_with_Midnight_Black_roof,_front_left.jpg'),
  P('Toyota', 'Camry', 'toyota-camry', 900, 342, 162, 'EurovisionNim', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0', 'https://commons.wikimedia.org/wiki/File:2018_Toyota_Camry_(ASV70R)_Ascent_sedan_(2018-08-27)_01.jpg'),
  P('Toyota', 'Corolla', 'toyota-corolla', 900, 401, 113, 'MercurySable99', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0', 'https://commons.wikimedia.org/wiki/File:2021_Toyota_Corolla_LE,_front_right,_07-13-2024.jpg'),
  P('Toyota', 'Highlander', 'toyota-highlander', 899, 476, 156, 'Alexander Migl', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0', 'https://commons.wikimedia.org/wiki/File:Toyota_Highlander_Hybrid_(XU70)_1X7A6356.jpg'),
  P('Toyota', 'Land Cruiser Prado', 'toyota-land-cruiser-prado', 900, 477, 224, 'Mr.choppers', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0', 'https://commons.wikimedia.org/wiki/File:2024_Toyota_Land_Cruiser_250_VX_in_Platinum_White_Pearl_Mica,_front_left.jpg'),
  P('Honda', 'CR-V', 'honda-cr-v', 867, 444, 201, '© M 93', 'CC BY-SA 3.0 de', 'https://creativecommons.org/licenses/by-sa/3.0/de/deed.en', 'https://commons.wikimedia.org/wiki/File:Honda_CR-V_e-HEV_Elegance_AWD_(VI)_%E2%80%93_f_14072024.jpg'),
  P('Ford', 'Escape', 'ford-escape', 900, 460, 189, 'Mr.choppers', 'CC BY-SA 3.0', 'https://creativecommons.org/licenses/by-sa/3.0', 'https://commons.wikimedia.org/wiki/File:2021_Ford_Escape_Hybrid_SEL_AWD_in_Oxford_White,_front_left.jpg'),
  P('Ford', 'Mustang', 'ford-mustang', 900, 432, 122, 'Alexander Migl', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0', 'https://commons.wikimedia.org/wiki/File:Ford_Mustang_VII_GT_Rutesheimer_Autoschau_2025_DSC_9234.jpg'),
  P('BMW', 'X5', 'bmw-x5', 888, 513, 120, 'Vauxford', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0', 'https://commons.wikimedia.org/wiki/File:2019_BMW_X5_M50d_Automatic_3.0.jpg'),
  P('BMW', 'X3', 'bmw-x3', 900, 458, 215, 'Alexander-93', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0', 'https://commons.wikimedia.org/wiki/File:BMW_G45_20_IMG_3794.jpg'),
  P('BMW', '3 Series', 'bmw-3-series', 888, 423, 137, 'Alexander-93', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0', 'https://commons.wikimedia.org/wiki/File:BMW_G20_(2022)_IMG_7316_(2).jpg'),
  P('Mazda', 'CX-5', 'mazda-cx-5', 900, 468, 159, 'Mr.choppers', 'CC BY-SA 3.0', 'https://creativecommons.org/licenses/by-sa/3.0', 'https://commons.wikimedia.org/wiki/File:2024_Mazda_CX-5_2.5_S_Select_in_Platinum_Quartz_Metallic,_front_right.jpg'),
  P('Nissan', 'Rogue', 'nissan-rogue', 900, 450, 111, 'Elise240SX', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0', 'https://commons.wikimedia.org/wiki/File:2024_Nissan_Rogue_SV_Moonroof_in_Gun_Metallic,_front_right,_2026-06-14.jpg'),
  P('Hyundai', 'Tucson', 'hyundai-tucson', 900, 458, 112, '© M 93', 'CC BY-SA 3.0 de', 'https://creativecommons.org/licenses/by-sa/3.0/de/deed.en', 'https://commons.wikimedia.org/wiki/File:Hyundai_Tucson_1.6_T-GDI_PHEV_Prime_(IV)_%E2%80%93_f_05072025.jpg'),
  P('Hyundai', 'Santa Fe', 'hyundai-santa-fe', 900, 462, 140, 'Elise240SX', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0', 'https://commons.wikimedia.org/wiki/File:2024_Hyundai_Santa_Fe_Luxury_AWD_in_Hampton_Grey,_front_left,_2024-06-30.jpg'),
  P('Kia', 'Sportage', 'kia-sportage', 863, 400, 219, 'LuvsMG481', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0', 'https://commons.wikimedia.org/wiki/File:2025_Kia_Sportage_S_front_only.jpg'),
  P('Kia', 'Sorento', 'kia-sorento', 900, 493, 139, 'Kevauto', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0', 'https://commons.wikimedia.org/wiki/File:2024_Kia_Sorento_X-Line_SX_Prestige_(facelift),_front_12.20.24.jpg'),
  P('Volkswagen', 'Tiguan', 'volkswagen-tiguan', 898, 481, 199, 'Alexander-93', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0', 'https://commons.wikimedia.org/wiki/File:Volkswagen_Tiguan_III_IMG_8823_(cropped).jpg'),
  P('Volkswagen', 'ID.4', 'volkswagen-id-4', 882, 458, 192, 'LuvsMG481', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0', 'https://commons.wikimedia.org/wiki/File:2025_Volkswagen_ID4_Pro_Redspot_front.jpg'),
  P('Audi', 'Q5', 'audi-q5', 900, 474, 201, '© M 93', 'CC BY-SA 3.0 de', 'https://creativecommons.org/licenses/by-sa/3.0/de/deed.en', 'https://commons.wikimedia.org/wiki/File:Audi_Q5_2.0_TDI_quattro_S_line_(GU)_%E2%80%93_f_13102025.jpg'),
  P('Audi', 'Q7', 'audi-q7', 900, 390, 173, 'Ethan Llamas', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0', 'https://commons.wikimedia.org/wiki/File:Audi_Q7_4M_FL2_3.0_V6_MHEV_quattro_Satellite_Silver_Metallic_01_(cropped).jpg'),
  P('Tesla', 'Model 3', 'tesla-model-3', 900, 486, 67, 'Alexander-93', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0', 'https://commons.wikimedia.org/wiki/File:Tesla_Model_3_(2023)_Autofr%C3%BChling_Ulm_IMG_9282.jpg'),
  P('Tesla', 'Model Y', 'tesla-model-y', 900, 454, 186, '© M 93', 'CC BY-SA 3.0 de', 'https://creativecommons.org/licenses/by-sa/3.0/de/deed.en', 'https://commons.wikimedia.org/wiki/File:Tesla_Model_Y_Premium_(Facelift)_%E2%80%93_f_05052026.jpg'),
  P('Jeep', 'Grand Cherokee', 'jeep-grand-cherokee', 900, 484, 187, 'Elise240SX', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0', 'https://commons.wikimedia.org/wiki/File:2022_Jeep_Grand_Cherokee_Summit_Reserve_4x4_in_Bright_White,_Front_Left,_01-16-2022.jpg'),
  P('Lexus', 'RX', 'lexus-rx', 876, 433, 209, '© M 93', 'CC BY-SA 3.0 de', 'https://creativecommons.org/licenses/by-sa/3.0/de/deed.en', 'https://commons.wikimedia.org/wiki/File:Lexus_RX_500h_F_SPORT%2B_(V)_%E2%80%93_f_14072024.jpg'),
  P('Mercedes-Benz', 'GLE', 'mercedes-benz-gle', 865, 464, 206, '© M 93', 'CC BY-SA 3.0 de', 'https://creativecommons.org/licenses/by-sa/3.0/de/deed.en', 'https://commons.wikimedia.org/wiki/File:Mercedes-Benz_GLE_350_d_4MATIC_AMG_Line_(V_167)_%E2%80%93_f_18042021.jpg'),
  P('Mercedes-Benz', 'GLC', 'mercedes-benz-glc', 899, 455, 198, 'Alexander Migl', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0', 'https://commons.wikimedia.org/wiki/File:Mercedes-Benz_X254_1X7A6343.jpg'),
  P('Subaru', 'Outback', 'subaru-outback', 900, 414, 146, 'MercurySable99', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0', 'https://commons.wikimedia.org/wiki/File:2026_Subaru_Outback_Wilderness,_front_left,_05-24-2026.jpg'),
  P('BYD', 'Song Plus', 'byd-song-plus', 900, 533, 200, 'User3204', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0', 'https://commons.wikimedia.org/wiki/File:2023_BYD_Song_Plus_DM-i_(front).jpg'),
  P('Zeekr', '001', 'zeekr-001', 885, 487, 135, 'User3204', 'CC BY-SA 4.0', 'https://creativecommons.org/licenses/by-sa/4.0', 'https://commons.wikimedia.org/wiki/File:2022_Zeekr_001_(front).jpg'),
];

// «RAV 4», «rav4» і «RAV-4» — одна модель. Інакше тільки точний збіг, щоб «Corolla Cross» не показала фото Corolla.
const key = (make, model) => `${make}|${model}`.toLowerCase().replace(/[\s.-]/g, '');

export const findPhoto = (make, model) => (make && model ? PHOTOS.find((p) => key(p.make, p.model) === key(make, model)) : undefined);
export const modelsWithPhoto = (make) => PHOTOS.filter((p) => p.make === make).map((p) => p.model);
