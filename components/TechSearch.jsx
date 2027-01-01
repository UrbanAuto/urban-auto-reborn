'use client';
import { useEffect, useRef, useState } from 'react';
import { SOLD_API } from '@/lib/sold';
import { detectTech } from '@/lib/search';
import TechCatalog from './TechCatalog';
import CarCard from './CarCard';
import LotModal from './LotModal';

const PAGE = 20;
const POOL_PAGES = 3; // скільки сторінок аукціону (по 40 лотів) переглядаємо для пошуку за моделлю

const norm = (s) => String(s || '').toLowerCase().replace(/[-_]+/g, ' ').replace(/deere/g, 'deer').replace(/\s+/g, ' ').trim();

async function fetchLots(params) {
  const res = await fetch(`${SOLD_API}/vehicles?${new URLSearchParams(params)}`);
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.message || 'Не вдалося завантажити лоти.');
  return { rows: j.data, next: j.meta?.has_more ? j.meta.next_cursor : null };
}

/** Лоти одного типу. З текстом — спершу пошук сервера за маркою, далі перебір перших сторінок за моделлю. */
async function gather(type, query) {
  const words = norm(query).split(' ').filter(Boolean);
  const fits = (c) => { const hay = norm(`${c.year} ${c.make} ${c.model}`); return words.every((w) => hay.includes(w)); };
  const found = query ? (await fetchLots({ type, s: query, per_page: '40' })).rows : [];
  if (found.length >= 8) return found;
  // «harley xl883»: сервер шукає лише за маркою, тому беремо перше слово, а решту звіряємо з моделлю
  if (!found.length && words.length > 1) found.push(...(await fetchLots({ type, s: words[0], per_page: '40' })).rows.filter(fits));
  let cursor = null;
  for (let i = 0; i < POOL_PAGES; i++) {
    const { rows, next } = await fetchLots({ type, per_page: '40', ...(cursor ? { cursor } : {}) });
    found.push(...rows.filter(fits));
    cursor = next;
    if (!cursor) break;
  }
  return found;
}

/** Чим менше число, тим ближче лот до техніки сторінки. */
const score = (c, rank) => { const i = rank.findIndex((re) => re.test(`${c.make} ${c.model}`)); return i < 0 ? rank.length : i; };

/** Пошук по техніці саме цієї сторінки. Без тексту й без впорядкування — звичайний живий каталог. */
export default function TechSearch({ page }) {
  const { types, rank, example, mowers } = page;
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [state, setState] = useState({ items: [], loading: true, error: null });
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState(null);
  const req = useRef(0);
  const full = !!(query || rank);

  useEffect(() => {
    const id = ++req.current;
    if (!full) return;
    if (!SOLD_API) { setState({ items: [], loading: false, error: null }); return; }
    setState({ items: [], loading: true, error: null }); setShown(PAGE);
    Promise.all(types.map(([t]) => gather(t, query))).then((parts) => {
      if (id !== req.current) return;
      const seen = new Set();
      let items = parts.flat().filter((c) => !seen.has(c.id) && seen.add(c.id)).map((c) => ({ ...c, bid: c.bid ?? 0 }));
      if (rank) items = items.map((c, i) => [score(c, rank), i, c]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map((x) => x[2]);
      setState({ items, loading: false, error: null });
    }).catch((e) => { if (id === req.current) setState({ items: [], loading: false, error: e.message }); });
  }, [query, full, types, rank]);

  const submit = (e) => {
    e.preventDefault();
    const raw = text.trim().slice(0, 60);
    const tech = detectTech(raw); // «трактор john deere» → «john deere»: вид техніки вже задає сторінка
    setQuery(tech ? tech.rest : raw);
  };

  return (
    <div className="tech-search-block">
      <form className="filters tech-search" onSubmit={submit} role="search">
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={`Марка або модель, напр. ${example}`} aria-label="Пошук за маркою або моделлю" />
        <button className="btn btn-fire" type="submit">Пошук</button>
        {query && <button className="btn" type="button" onClick={() => { setText(''); setQuery(''); }}>Скинути</button>}
      </form>
      <p className="k-note tech-note">Пошук орієнтовний: аукціони не завжди точно підписують техніку, тому серед результатів можуть бути {mowers ? 'косарки, причепи' : 'причепи'} та інше.</p>
      {!full ? <TechCatalog types={types} /> : (
        <div className="tech-catalog">
          {state.error && <div className="vin-msg">{state.error}</div>}
          {!state.loading && !state.error && state.items.length === 0 && <div className="empty">{query ? `За запитом «${query}» відкритих лотів не знайшли. Спробуйте написати лише марку.` : 'Зараз відкритих лотів у цій категорії немає.'} Залиште заявку нижче, і менеджер підбере варіанти.</div>}
          <div className="cars">{state.items.slice(0, shown).map((c) => <CarCard key={c.id} c={c} onOpen={setOpen} />)}</div>
          {state.loading && <div className="stage-load" style={{ position: 'relative', height: 80 }}><i /></div>}
          {state.items.length > shown && <div style={{ textAlign: 'center', marginTop: 40 }}><button type="button" className="btn" onClick={() => setShown((n) => n + PAGE)}>Показати ще</button></div>}
          {open && <LotModal car={open} onClose={() => setOpen(null)} />}
        </div>
      )}
    </div>
  );
}
