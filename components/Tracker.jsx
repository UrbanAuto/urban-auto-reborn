'use client';
import { useEffect } from 'react';
import { startVisit, send, markSection, markScroll, markVisible } from '@/lib/visit';

const NAMES = { catalog: 'Лоти з аукціону', live: 'Авто в дорозі та по місцю', order: 'Форма підбору', calc: 'Калькулятор', process: 'Як це працює', repair: 'Ремонт', cases: 'Приклади авто', usp: 'Переваги', 'about-service': 'Про послугу', auctions: 'Аукціони', reviews: 'Відгуки', contacts: 'Контакти' };

/** Фіксує, які блоки сторінки побачив відвідувач і скільки часу провів. */
export default function Tracker() {
  useEffect(() => {
    if (!startVisit()) return undefined;
    const blocks = [...document.querySelectorAll('main > section, main > .hero')];
    const label = (el) => (el.classList.contains('hero') ? 'Перший екран' : NAMES[el.id] || el.querySelector('h1,h2')?.textContent.trim().slice(0, 40) || '');
    // Блок вважається побаченим, коли він доїхав до верхніх двох третин екрана
    const done = new Set();
    const check = () => blocks.forEach((el, i) => {
      if (done.has(i)) return;
      const r = el.getBoundingClientRect();
      if (r.top >= window.innerHeight * 0.65 || r.bottom <= 0) return;
      done.add(i);
      const name = label(el);
      if (name) markSection(i, name);
    });
    let last = 0; let tail;
    const scroll = () => {
      markScroll(Math.round(((window.scrollY + window.innerHeight) / document.body.scrollHeight) * 100));
      clearTimeout(tail); tail = setTimeout(check, 150);
      if (Date.now() - last > 200) { last = Date.now(); check(); }
    };
    check();
    const vis = () => markVisible(document.visibilityState === 'visible');
    const leave = () => markVisible(false);
    window.addEventListener('scroll', scroll, { passive: true });
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('pagehide', leave);
    const timers = [setTimeout(send, 8000), setTimeout(send, 30000)];
    return () => {
      clearTimeout(tail); timers.forEach(clearTimeout);
      window.removeEventListener('scroll', scroll);
      document.removeEventListener('visibilitychange', vis);
      window.removeEventListener('pagehide', leave);
    };
  }, []);
  return null;
}
