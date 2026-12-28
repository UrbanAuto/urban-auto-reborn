'use client';
import { useEffect, useState } from 'react';
import { SOLD_API } from '@/lib/sold';
import { TECH_PAGES } from '@/lib/techPages';

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';
const ICONS = { kombainy: '🌾', traktory: '🚜', silhosptehnika: '🧑‍🌾', chovny: '🚤', mototsykly: '🏍️', kvadrotsykly: '🛻', vantazhivky: '🚚', budtehnika: '🏗️', avtobudynky: '🚐' };

/** Картки категорій техніки: фото з актуального лота, а якщо його немає — значок. */
export default function TechCards() {
  const [photos, setPhotos] = useState({});
  useEffect(() => {
    if (!SOLD_API) return undefined;
    let alive = true;
    TECH_PAGES.filter((p) => p.types).forEach(async (p) => {
      try {
        const res = await fetch(`${SOLD_API}/vehicles?${new URLSearchParams({ type: p.types[0][0], per_page: '4' })}`);
        const img = res.ok ? (await res.json()).data?.find((c) => c.image)?.image : null;
        if (img && alive) setPhotos((s) => ({ ...s, [p.slug]: img }));
      } catch { /* лишається значок */ }
    });
    return () => { alive = false; };
  }, []);
  return (
    <ul className="tech-cards">
      {TECH_PAGES.map((p) => (
        <li key={p.slug}>
          <a href={`${BASE}/tehnika/${p.slug}/`}>
            <span className="tech-pic">{photos[p.slug] ? <img src={photos[p.slug]} alt="" loading="lazy" /> : <i aria-hidden="true">{ICONS[p.slug]}</i>}</span>
            <b>{p.nav}</b>
          </a>
        </li>
      ))}
    </ul>
  );
}
