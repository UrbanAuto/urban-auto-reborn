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
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        const name = label(e.target);
        if (name) markSection(blocks.indexOf(e.target), name);
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -35% 0px' });
    blocks.forEach((b) => io.observe(b));
    const scroll = () => markScroll(Math.round(((window.scrollY + window.innerHeight) / document.body.scrollHeight) * 100));
    const vis = () => markVisible(document.visibilityState === 'visible');
    const leave = () => markVisible(false);
    window.addEventListener('scroll', scroll, { passive: true });
    document.addEventListener('visibilitychange', vis);
    window.addEventListener('pagehide', leave);
    const timers = [setTimeout(send, 8000), setTimeout(send, 30000)];
    return () => {
      io.disconnect(); timers.forEach(clearTimeout);
      window.removeEventListener('scroll', scroll);
      document.removeEventListener('visibilitychange', vis);
      window.removeEventListener('pagehide', leave);
    };
  }, []);
  return null;
}
