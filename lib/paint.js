// Перефарбовує тільки кузов (за маскою) на фото вирізаного авто. Тіні й відблиски лишаються від фото.
const lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/**
 * base: ImageData авто; mask: пікселі маски (біле = фарба); ref: типова яскравість фарби на фото; hex: новий колір.
 * Повертає нову ImageData, base не змінюється.
 */
export function repaint(base, mask, ref, hex) {
  const T = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const tl = lum(...T);
  const contrast = tl > 150 ? Math.max(0.3, Math.min(0.62, ref / 280)) : tl < 50 ? 1.05 : 0.92; // світлі кольори — м’якші тіні, а на темному фото ще м’якші
  const gloss = tl > 150 ? 1 : tl < 50 ? 0.5 : 0.75; // на темних відблиски слабші
  const max = Math.max(1.35, Math.min(2.4, 250 / ref));
  const data = base.data;
  const out = new ImageData(new Uint8ClampedArray(data), base.width, base.height);
  const res = out.data;
  for (let i = 0; i < data.length; i += 4) {
    const m = mask[i] / 255;
    if (!m) continue;
    const sh = 1 + (lum(data[i], data[i + 1], data[i + 2]) / ref - 1) * contrast;
    for (let c = 0; c < 3; c++) {
      const v = sh <= 1 ? T[c] * Math.max(sh, 0) : T[c] + (255 - T[c]) * Math.min(1, (sh - 1) / (max - 1)) * gloss;
      res[i + c] = data[i + c] * (1 - m) + v * m;
    }
  }
  return out;
}
