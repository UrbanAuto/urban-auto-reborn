// Вхід у «Зберіть авто мрії» на головній: невелика картка під кнопками.
import s from './DreamEntry.module.css';

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';

export default function DreamEntry() {
  return (
    <a className={`${s.card} hero-intro`} href={`${BASE}/zibraty-avto/`}>
      <svg viewBox="0 10 400 142" className={s.car} aria-hidden="true">
        <path d="M42 126 H68 A28 28 0 0 1 124 126 H278 A28 28 0 0 1 334 126 H360 C372 126 378 118 378 106 L376 90 C374 82 366 78 354 76 L296 68 L248 27 C238 20 224 17 204 17 H118 C100 17 88 21 80 30 L56 68 C46 74 40 84 40 96 V116 C40 122 40 126 42 126 Z" />
        <circle cx="96" cy="124" r="24" /><circle cx="306" cy="124" r="24" />
      </svg>
      <span><small>Не знаєте точно, яке авто?</small><b>Зберіть авто мрії →</b></span>
    </a>
  );
}
