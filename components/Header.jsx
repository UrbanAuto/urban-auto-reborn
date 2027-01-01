'use client';
import { useEffect, useState } from 'react';
import { NAV, SITE } from '@/lib/data';
import { contactLink } from '@/lib/contact';
import { goTo } from '@/lib/scroll';

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';

export function Brand({ home = true, onClick }) {
  return (
    <a className="brand" href={home ? '#top' : `${BASE}/`} onClick={onClick} aria-label="Urban Auto">
      <img className="logo" src={`${BASE}/img/logo.png`} alt="Urban Auto" width="54" height="54" />
      <span className="brand-text">Urban Auto</span>
    </a>
  );
}

export default function Header({ home = true }) {
  const [open, setOpen] = useState(false);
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
            {NAV.map((n) => <a key={n.id} className={n.page && !n.plain ? 'nav-cat' : ''} href={href(n)} onClick={(e) => click(e, n)}>{n.label}</a>)}
          </nav>
          <button className={`burger ${open ? 'open' : ''}`} onClick={() => setOpen(!open)} aria-label="Меню" aria-expanded={open}><span /><span /><span /></button>
        </div>
      </header>
      <div className={`mobile-menu ${open ? 'open' : ''}`}>
        {NAV.map((n) => <a key={n.id} className="m-link" href={href(n)} onClick={(e) => click(e, n)}>{n.label}</a>)}
        <a className="btn btn-fire m-cta" href={mgr.href} {...(mgr.external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}><span>Написати менеджеру</span><small>{SITE.phoneLabel}</small></a>
      </div>
    </>
  );
}
