// Готує фото для сайту з папок МИ/, repair/ та team.jpg: стискає, обрізає, прибирає метадані.
// Запуск з кореня проєкту: node scripts/photos.cjs
const sharp = require('sharp');
const fs = require('fs');

const out = (p) => `public/img/${p}`;
const webp = (src, file, w, h, position = 'centre', q = 78) =>
  sharp(src).rotate().resize(w, h, { fit: 'cover', position, withoutEnlargement: false }).webp({ quality: q }).toFile(out(file));

(async () => {
  fs.mkdirSync(out('team'), { recursive: true });
  const src = (n) => `МИ/photo_${n}_2026-12-30_15-41-17.jpg`;
  await sharp('team.jpg').rotate().resize(1280, 960, { fit: 'cover' }).webp({ quality: 76 }).toFile(out('team/office.webp'));
  await sharp('team.jpg').rotate().resize(720, 540, { fit: 'cover' }).webp({ quality: 74 }).toFile(out('team/office-s.webp'));
  // Нікіта — зі скриншота телефона: прибираємо рядок стану та кнопки навігації
  const cut = await sharp(src(11)).extract({ left: 0, top: 200, width: 591, height: 820 }).toBuffer();
  await webp(cut, 'team/nikita.webp', 540, 720, 'top', 80);
  let i = 0;
  for (const n of [7, 8, 1, 3, 4, 2, 10, 5, 6]) await webp(src(n), `team/m${++i}.webp`, 420, 560, 'top', 74);

  const pairs = [
    ['mercedes', 'mercedes-gls-before.jpg', 'mercedes-gls-after.jpg'], ['lincoln', 'lincoln-before.jpg', 'lincoln-after.jpg'],
    ['camaro', 'camaro-before.jpg', 'camaro-after.jpg'], ['tesla', 'tesla-before.jpg', 'tesla-after.jpg', 'centre', { left: 117, top: 712, width: 1300, height: 975 }], // авто по центру кадру
    ['alfa', 'alfa-before.jpg', 'alfa-after.jpg', 'centre', 'bottom'], ['alfa2', 'alfa2-before.jpg', 'alfa2-after.jpg'],
    ['nissan', 'nissan-before.jpg', 'nissan-after.jpg'], ['audi', 'ba-audi-old.webp', 'ba-audi-new.webp'],
    ['jeep', 'ba-jeep-old.webp', 'ba-jeep-new.webp'],
  ];
  fs.mkdirSync(out('repair'), { recursive: true });
  for (const [name, before, after, pb = 'centre', pa = 'centre'] of pairs) {
    await webp(`repair/${before}`, `repair/${name}-before.webp`, 960, 720, pb, 74);
    // pa — або напрям обрізання, або точний прямокутник кадру
    const a = typeof pa === 'object' ? await sharp(await sharp(`repair/${after}`).rotate().toBuffer()).extract(pa).toBuffer() : `repair/${after}`;
    const pos = typeof pa === 'object' ? 'centre' : pa;
    await webp(a, `repair/${name}-after.webp`, 960, 720, pos, 74);
    await webp(a, `repair/${name}-thumb.webp`, 200, 150, pos, 70);
  }
  // Перший екран: справжнє фото пригнаного авто
  await webp('repair/mercedes-gls-after.jpg', 'hero.webp', 1100, 880, 'centre', 76);
  await webp('repair/mercedes-gls-after.jpg', 'hero-s.webp', 640, 512, 'centre', 74);
})();
