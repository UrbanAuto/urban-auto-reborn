// Готує фото для сайту з папки repair/ та team.jpg: стискає, обрізає, прибирає метадані.
// Запуск з кореня проєкту: node scripts/photos.cjs
const sharp = require('sharp');
const fs = require('fs');

const out = (p) => `public/img/${p}`;
const webp = (src, file, w, h, position = 'centre', q = 78) =>
  sharp(src).rotate().resize(w, h, { fit: 'cover', position, withoutEnlargement: false }).webp({ quality: q }).toFile(out(file));

(async () => {
  fs.mkdirSync(out('team'), { recursive: true });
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
  // Перший екран: Alfa Romeo Giulia після ремонту (кадр так, щоб авто було по центру)
  const hero = await sharp(await sharp('repair/alfa-after.jpg').rotate().toBuffer()).extract({ left: 0, top: 660, width: 1500, height: 1200 }).toBuffer();
  await webp(hero, 'hero-alfa.webp', 1100, 880, 'centre', 78);
  await webp(hero, 'hero-alfa-s.webp', 640, 512, 'centre', 76);
})();
