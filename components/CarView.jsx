'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { OPTIONS } from '@/lib/carForm';

const fmt = (n) => Number(n).toLocaleString('uk-UA');

export const carSpecs = (c) => [
  ['Тип', c.type], ['Кузов', c.body], ['Рік', c.year], ['Привід', c.drive], ['Коробка', c.gear], ['Пальне', c.fuel],
  ['Двигун', c.engine ? `${c.engine} л` : ''], ['Країна покупки', c.country], ['VIN', c.vin],
].filter(([, v]) => v);

/** Вікно авто з розділу «Авто в дорозі» (те саме для попереднього перегляду). */
export default function CarView({ car, onClose, actions, label = 'Авто в дорозі' }) {
  const imgs = car.photos || [];
  const [i, setI] = useState(0);
  const touch = useRef(null);
  const go = useCallback((d) => { if (imgs.length) setI((v) => (v + d + imgs.length) % imgs.length); }, [imgs.length]);

  useEffect(() => {
    window.__lenis?.stop();
    document.documentElement.style.overflow = 'hidden';
    const key = (e) => { if (e.key === 'Escape') onClose(); if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); };
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); window.__lenis?.start(); document.documentElement.style.overflow = ''; };
  }, [go, onClose]);

  const options = OPTIONS.map(([group, list]) => [group, list.filter((o) => car.options?.includes(o))]).filter(([, list]) => list.length);

  return createPortal(
    <div className="modal" role="dialog" aria-modal="true" aria-label={`${car.make} ${car.model}`} onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <button className="modal-x" onClick={onClose} aria-label="Закрити" type="button">✕</button>
        <div className="modal-gallery">
          <div className="stage"
            onTouchStart={(e) => { touch.current = e.touches[0].clientX; }}
            onTouchEnd={(e) => { if (touch.current == null) return; const dx = e.changedTouches[0].clientX - touch.current; if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1); touch.current = null; }}>
            {imgs.length ? <img key={imgs[i]} src={imgs[i]} alt={`${car.make} ${car.model}, фото ${i + 1}`} className="in" /> : <p className="stage-none">Фото ще не додані</p>}
            {imgs.length > 1 && <>
              <button className="g-nav prev" onClick={() => go(-1)} aria-label="Попереднє фото" type="button">‹</button>
              <button className="g-nav next" onClick={() => go(1)} aria-label="Наступне фото" type="button">›</button>
              <span className="counter">{i + 1} / {imgs.length}</span>
            </>}
          </div>
          {imgs.length > 1 && (
            <div className="strip">
              {imgs.map((s, k) => <button key={s} type="button" className={k === i ? 'on' : ''} onClick={() => setI(k)}><img src={s} alt="" loading="lazy" /></button>)}
            </div>
          )}
        </div>
        <div className="modal-info">
          <span className="src-line">{label}</span>
          <h3>{car.make} {car.model} {car.year}</h3>
          <div className="m-price"><small>Ціна</small><b>{car.price ? `$${fmt(car.price)}` : '—'}</b></div>
          <dl>{carSpecs(car).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          {car.note && <p className="car-note">{car.note}</p>}
          {options.map(([group, list]) => (
            <div className="car-opts" key={group}><b>{group}</b><ul>{list.map((o) => <li key={o}>{o}</li>)}</ul></div>
          ))}
          {actions && <div className="m-actions m-pin">{actions}</div>}
        </div>
      </div>
    </div>,
    document.body,
  );
}
