'use client';
import { useEffect, useState } from 'react';
import { SOLD_API } from '@/lib/sold';
import CarCard from './CarCard';
import LotModal from './LotModal';

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';

/** Вітрина на головній: три найближчі торги наживо (лише ще не минулі) + перехід до каталогу. */
export default function Catalog() {
  const [list, setList] = useState([]);
  const [open, setOpen] = useState(null);
  useEffect(() => {
    if (!SOLD_API) return undefined;
    let alive = true;
    const get = (platform) => fetch(`${SOLD_API}/vehicles?${new URLSearchParams({ platform, type: 'AUTOMOBILE', per_page: '8' })}`)
      .then((r) => (r.ok ? r.json() : { data: [] })).then((j) => j.data || []).catch(() => []);
    Promise.all([get('copart'), get('iaai')]).then(([a, b]) => {
      const today = new Date().toISOString().slice(0, 10);
      const mix = [];
      for (let i = 0; i < Math.max(a.length, b.length); i++) { if (a[i]) mix.push(a[i]); if (b[i]) mix.push(b[i]); }
      if (alive) setList(mix.filter((c) => c.image && (!c.saleDate || c.saleDate >= today)).slice(0, 3).map((c) => ({ ...c, bid: c.bid ?? 0 })));
    });
    return () => { alive = false; };
  }, []);
  return (
    <section className="section" id="catalog">
      <div className="container">
        <span className="eyebrow" data-reveal>Каталог</span>
        <h2 className="h2" data-reveal>Найближчі торги <span className="grad">на аукціонах</span></h2>
        <p className="lead" data-reveal>Підбірка лотів Copart та IAAI з найближчою датою торгів. Весь каталог із пошуком і фільтрами — на окремій сторінці.</p>
        {list.length > 0 && <div className="cars" style={{ marginTop: 40 }}>{list.map((c) => <CarCard key={c.id} c={c} onOpen={setOpen} />)}</div>}
        <div style={{ textAlign: 'center', marginTop: 44 }} data-reveal>
          <a className="btn btn-fire" href={`${BASE}/catalog/`}>Усі автомобілі →</a>
        </div>
      </div>
      {open && <LotModal car={open} onClose={() => setOpen(null)} />}
    </section>
  );
}
