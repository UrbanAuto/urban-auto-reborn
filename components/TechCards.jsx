import { TECH_PAGES } from '@/lib/techPages';

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';

// Пікапи мають власну сторінку поза /tehnika/, але шукають їх і тут
const CARDS = [...TECH_PAGES, { slug: 'pikapy', path: '/pikapy-z-ssha/', nav: 'Пікапи', h1: 'Пікапи з США' }];

/** Картки категорій техніки. Фото постійні (public/img/tehnika/<slug>.jpg), з лотів аукціонів. */
export default function TechCards() {
  return (
    <ul className="tech-cards">
      {CARDS.map((p) => (
        <li key={p.slug}>
          <a href={`${BASE}${p.path || `/tehnika/${p.slug}/`}`}>
            <span className="tech-pic"><img src={`${BASE}/img/tehnika/${p.slug}.jpg`} alt={p.h1} loading="lazy" width="900" height="675" /></span>
            <b>{p.nav}</b>
          </a>
        </li>
      ))}
    </ul>
  );
}
