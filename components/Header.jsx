'use client';
import { useEffect, useState } from 'react';
import { NAV, SITE } from '@/lib/data';
import { contactLink } from '@/lib/contact';
import { goTo } from '@/lib/scroll';
import { usePathname } from 'next/navigation';

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';

export function Brand({ home = true, onClick }) {
  return (
    <a className="brand" href={home ? '#top' : `${BASE}/`} onClick={onClick} aria-label="Urban Auto">
      <img className="logo" src={`${BASE}/img/logo-s.webp`} alt="Urban Auto" width="54" height="54" />
      <span className="brand-text">Urban Auto</span>
    </a>
  );
}

/* Значки для меню на телефоні */
const ICONS = {
  dream: 'M12 3l2.5 5.5L20 9.5l-4 4 1 6-5-3-5 3 1-6-4-4 5.500-1z',
  catalog: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  road: 'M3 16V7h11v9M14 10h4l3 3v3h-7M5 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0M15 17a2 2 0 1 0 4 0 2 2 0 1 0-4 0',
  korea: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  china: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  tehnika: 'M3 16a4 4 0 1 0 8 0 4 4 0 1 0-8 0M15.500 17a2.500 2.500 0 1 0 5 0 2.500 2.500 0 1 0-5 0M6 12V5h7l2 7h6v4',
  sold: 'M3 12a9 9 0 1 0 18 0 9 9 0 1 0-18 0M8 12l3 3 5-6',
  calc: 'M5 3h14v18H5zM8 7h8M8 12h1M12 12h1M16 12h0M8 16h1M12 16h1M16 16h0',
  process: 'M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1',
  contacts: 'M5 4h4l2 5-3 2a11 11 0 0 0 5 5l2-3 5 2v4c0 1-1 2-2 2A16 16 0 0 1 3 6c0-1 1-2 2-2z',
  cabinet: 'M8 8a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4 21c1-5 15-5 16 0',
};
const Ico = ({ id }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[id]} /></svg>;

/* Дві групи в меню телефона */
const CARS = ['dream', 'catalog', 'road', 'korea', 'china', 'tehnika', 'sold'];

export default function Header({ home = true }) {
  const [open, setOpen] = useState(false);
  const path = (usePathname() || '/').replace(/\/?$/, '/');
  const here = (n) => (n.page && path.startsWith(n.page) ? 'on' : undefined);
  // Меню на телефоні: блокуємо прокрутку сторінки під меню (без підлагувань)
  useEffect(() => {
    if (!open) return undefined;
    window.__lenis?.stop();
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => { window.__lenis?.start(); document.documentElement.style.overflow = prev; };
  }, [open]);
  const href = (n) => (n.page ? `${BASE}${n.page}` : home ? `#${n.id}` : `${BASE}/#${n.id}`);
  const click = (e, n) => {
    setOpen(false);
    if (n.page || !home) return; // звичайний перехід
    e.preventDefault();
    window.__lenis?.start(); document.documentElement.style.overflow = ''; // знімаємо блокування перед переходом
    goTo(n.id);
  };
  const logo = (e) => { if (home) { e.preventDefault(); goTo('top'); } };
  const mgr = contactLink('Доброго дня! Хочу отримати консультацію щодо пригону авто.');
  return (
    <>
      <header className="header">
        <div className="container header-in">
          <Brand home={home} onClick={logo} />
          <nav className="nav">
            {NAV.map((n) => <a key={n.id} className={[here(n), n.id === 'cabinet' && 'ring'].filter(Boolean).join(' ') || undefined} aria-current={here(n) && 'page'} href={href(n)} onClick={(e) => click(e, n)}>{n.label}{n.badge && <em className="new">{n.badge}</em>}</a>)}
          </nav>
          {NAV.filter((n) => n.badge).map((n) => <a key={n.id} className={['head-new', here(n)].filter(Boolean).join(' ')} aria-current={here(n) && 'page'} href={href(n)} onClick={(e) => click(e, n)}>{n.label}<em className="new">{n.badge}</em></a>)}
          <button className={`burger ${open ? 'open' : ''}`} onClick={() => setOpen(!open)} aria-label="Меню" aria-expanded={open}><span /><span /><span /></button>
        </div>
      </header>
      <div className={`mobile-menu ${open ? 'open' : ''}`}>
        {[['Авто', NAV.filter((n) => CARS.includes(n.id))], ['Допомога', NAV.filter((n) => !CARS.includes(n.id) && n.id !== 'cabinet')]].map(([title, items], g) => (
          <div key={title}>
            <p className="m-title">{title}</p>
            <div className={g ? 'm-group two' : 'm-group'}>
              {items.map((n) => <a key={n.id} className={here(n)} aria-current={here(n) && 'page'} href={href(n)} onClick={(e) => click(e, n)}><Ico id={n.id} /><span>{n.label}</span>{n.badge && <em className="new">{n.badge}</em>}</a>)}
            </div>
          </div>
        ))}
        {NAV.filter((n) => n.id === 'cabinet').map((n) => <div key={n.id}><a className="m-cab ring" aria-current={here(n) && 'page'} href={href(n)} onClick={(e) => click(e, n)}><Ico id={n.id} /><span>{n.label}</span></a></div>)}
        <a className="btn btn-fire m-cta" href={mgr.href} {...(mgr.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}><span>Написати менеджеру</span><small>{SITE.phoneLabel}</small></a>
      </div>
    </>
  );
}
