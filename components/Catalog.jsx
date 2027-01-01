'use client';
import { useEffect, useState } from 'react';
import { SOLD_API } from '@/lib/sold';
import { MAKES } from '@/lib/data';
import CarCard from './CarCard';
import LotModal from './LotModal';

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';
const YEARS = Array.from({ length: 12 }, (_, i) => new Date().getFullYear() - i);

/** Швидкий пошук: відкриває каталог із вибраними фільтрами. */
function QuickSearch() {
  const [f, setF] = useState({ make: '', country: 'all', year: '', budget: '' });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = (e) => {
    e.preventDefault();
    const p = new URLSearchParams();
    Object.entries(f).forEach(([k, v]) => { if (v && v !== 'all') p.set(k, v); });
    window.location.href = `${BASE}/catalog/${p.toString() ? `?${p}` : ''}`;
  };
  return (
    <form className="search" onSubmit={submit}>
      <div className="field"><label>Марка</label>
        <select aria-label="Марка" value={f.make} onChange={set('make')}><option value="">Будь-яка</option>{MAKES.map((m) => <option key={m}>{m}</option>)}</select></div>
      <div className="field"><label>Країна</label>
        <select aria-label="Країна" value={f.country} onChange={set('country')}><option value="all">Усі країни</option><option value="usa">США</option><option value="canada">Канада</option>{!SOLD_API && <option value="europe">Європа</option>}</select></div>
      <div className="field"><label>Рік від</label>
        <select aria-label="Рік від" value={f.year} onChange={set('year')}><option value="">Будь-який</option>{YEARS.map((y) => <option key={y}>{y}</option>)}</select></div>
      <div className="field"><label>Ставка до, $</label>
        <input type="number" inputMode="numeric" min="0" step="500" aria-label="Ставка до, $" placeholder="напр. 25000" value={f.budget} onChange={set('budget')} /></div>
      <button className="btn btn-fire" type="submit">Знайти авто</button>
    </form>
  );
}

/** Вітрина на головній: три найближчі торги наживо (лише ще не минулі) + пошук і перехід до каталогу. */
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
        <h2 className="h2" data-reveal>Найближчі торги на аукціонах</h2>
        <p className="lead" data-reveal>Живі лоти Copart та IAAI. Шукайте за маркою, роком і ставкою.</p>
        <QuickSearch />
        {list.length > 0 && <div className="cars scroller">{list.map((c) => <CarCard key={c.id} c={c} onOpen={setOpen} />)}</div>}
        <div style={{ textAlign: 'center', marginTop: 28 }}>
          <a className="btn btn-fire" href={`${BASE}/catalog/`}>Усі автомобілі →</a>
        </div>
      </div>
      {open && <LotModal car={open} onClose={() => setOpen(null)} />}
    </section>
  );
}
