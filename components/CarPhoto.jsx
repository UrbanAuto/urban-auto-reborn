'use client';
// Вирізане фото вибраної моделі на «студійному» фоні; кузов перефарбовується у вибраний колір прямо в браузері.
import { useEffect, useRef, useState } from 'react';
import { repaint } from '@/lib/paint';
import s from './DreamCar.module.css';

const load = (src) => new Promise((ok, fail) => { const img = new Image(); img.onload = () => ok(img); img.onerror = fail; img.src = src; });

export default function CarPhoto({ photo, paint, base = '' }) {
  const canvas = useRef(null);
  const pixels = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.all([load(base + photo.src), load(base + photo.mask)]).then(([car, mask]) => {
      const el = canvas.current;
      if (!alive || !el) return;
      const ctx = el.getContext('2d', { willReadFrequently: true });
      ctx.clearRect(0, 0, el.width, el.height);
      ctx.drawImage(mask, 0, 0, el.width, el.height);
      const m = ctx.getImageData(0, 0, el.width, el.height).data;
      ctx.clearRect(0, 0, el.width, el.height);
      ctx.drawImage(car, 0, 0, el.width, el.height);
      pixels.current = { car: ctx.getImageData(0, 0, el.width, el.height), mask: m };
      setReady(true);
    }).catch(() => {}); // фото не завантажилося: лишається назва моделі
    return () => { alive = false; };
  }, [photo, base]);

  useEffect(() => {
    const p = pixels.current;
    if (!ready || !p) return;
    canvas.current.getContext('2d').putImageData(paint ? repaint(p.car, p.mask, photo.ref, paint) : p.car, 0, 0);
  }, [ready, paint, photo]);

  return (
    <div className={`${s.studio} ${ready ? s.shown : ''}`}>
      <canvas ref={canvas} className={s.photo} width={photo.w} height={photo.h} role="img" aria-label={`${photo.make} ${photo.model}`} />
    </div>
  );
}
