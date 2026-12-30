'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { SOLD_API } from '@/lib/sold';
import CarCard from './CarCard';
import LotModal from './LotModal';

const PAGE = 20;

/** Живий каталог техніки: один або кілька типів, «Усі» чергує лоти з кожного типу. */
export default function TechCatalog({ types, queries }) {
  const sources = queries || types.map(([t, l]) => [t, l, { type: t }]);
  const key0 = sources.map((x) => x[0]).join();
  const [tab, setTab] = useState('all');
  const [state, setState] = useState({ items: [], cursors: {}, more: false, loading: true, error: null });
  const [open, setOpen] = useState(null);
  const req = useRef(0);

  const load = useCallback(async (which, cursors) => {
    const id = ++req.current;
    const first = !cursors;
    const list = (which === 'all' ? sources.map((x) => x[0]) : [which]).filter((t) => first || cursors[t]);
    setState((s) => ({ ...s, loading: true, error: null, ...(first ? { items: [], more: false } : {}) }));
    try {
      const per = Math.max(4, Math.ceil(PAGE / Math.max(1, list.length)));
      const parts = await Promise.all(list.map(async (type) => {
        const p = new URLSearchParams({ ...sources.find((x) => x[0] === type)[2], per_page: String(per) });
        if (!first) p.set('cursor', cursors[type]);
        const res = await fetch(`${SOLD_API}/vehicles?${p}`);
        const j = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(j.message || 'Не вдалося завантажити лоти.');
        return { type, rows: j.data, next: j.meta?.has_more ? j.meta.next_cursor : null };
      }));
      if (id !== req.current) return;
      const mixed = [];
      for (let i = 0; parts.some((x) => i < x.rows.length); i++) for (const x of parts) if (x.rows[i]) mixed.push({ ...x.rows[i], bid: x.rows[i].bid ?? 0 });
      const next = Object.fromEntries(parts.map((x) => [x.type, x.next]));
      setState((s) => {
        const seen = new Set(first ? [] : s.items.map((c) => c.id));
        const add = mixed.filter((c) => !seen.has(c.id) && seen.add(c.id));
        return { items: first ? add : [...s.items, ...add], cursors: next, more: Object.values(next).some(Boolean), loading: false, error: null };
      });
    } catch (e) {
      if (id === req.current) setState((s) => ({ ...s, loading: false, error: e.message }));
    }
  }, [key0]); // eslint-disable-line

  useEffect(() => { if (SOLD_API) load(tab, null); else setState((s) => ({ ...s, loading: false })); }, [tab, load]);

  return (
    <div className="tech-catalog">
      {sources.length > 1 && (
        <div className="tabs">
          {[['all', 'Усі'], ...sources].map(([v, l]) => <button key={v} type="button" className={`tab ${tab === v ? 'active' : ''}`} onClick={() => setTab(v)}>{l}</button>)}
        </div>
      )}
      {state.error && <div className="vin-msg">{state.error}</div>}
      {!state.loading && !state.error && state.items.length === 0 && <div className="empty">Зараз відкритих лотів у цій категорії немає. Залиште заявку нижче, і менеджер підбере варіанти.</div>}
      <div className="cars">{state.items.map((c) => <CarCard key={c.id} c={c} onOpen={setOpen} />)}</div>
      {state.loading && <div className="stage-load" style={{ position: 'relative', height: 80 }}><i /></div>}
      {state.more && !state.loading && <div style={{ textAlign: 'center', marginTop: 40 }}><button type="button" className="btn" onClick={() => load(tab, state.cursors)}>Показати ще</button></div>}
      {open && <LotModal car={open} onClose={() => setOpen(null)} />}
    </div>
  );
}
