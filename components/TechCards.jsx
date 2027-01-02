import { TECH_PAGES } from '@/lib/techPages';

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';

/** Картки категорій техніки. Фото постійні (public/img/tehnika/<slug>.jpg), з лотів аукціонів. */
export default function TechCards() {
  return (
    <ul className="tech-cards">
      {TECH_PAGES.filter((p) => !p.noCard).map((p) => (
        <li key={p.slug}>
          <a href={`${BASE}/tehnika/${p.slug}/`}>
            <span className="tech-pic"><img src={`${BASE}/img/tehnika/${p.slug}.jpg`} alt={p.h1} loading="lazy" width="900" height="675" /></span>
            <b>{p.nav}</b>
          </a>
        </li>
      ))}
    </ul>
  );
}
