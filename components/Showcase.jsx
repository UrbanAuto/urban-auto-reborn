'use client';
import { useEffect, useState } from 'react';
import LotModal from './LotModal';
import LotRequestModal from './LotRequest';
import Icon from './Icon';
import { SOLD_API } from '@/lib/sold';
import { MAKES } from '@/lib/carForm';
import { BRANDS } from '@/lib/brands';
import { saneKm } from '@/lib/clean';

const fmt = (n) => Number(n).toLocaleString('uk-UA');
const dateUa = (d) => new Date(d).toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric' });
const EMPTY = { make: '', model: '', year_from: '', year_to: '', platform: '' };
const YEARS = Array.from({ length: new Date().getFullYear() - 1999 }, (_, i) => new Date().getFullYear() - i);
const modelsOf = (make) => (BRANDS.find((b) => b.name === make)?.models || []).map((m) => m.model);

function Card({ c, onOpen, onAsk }) {
  const specs = [
    ['route', saneKm(c.km) > 0 ? `${fmt(Math.round(c.km / 1000))} тис. км` : ''], ['clock', c.year],
    ['bolt', c.fuel], ['wrench', c.gear],
    ['box', c.engine], ['car', c.drive && c.drive !== '—' ? `${c.drive} привід` : ''],
  ].filter(([, v]) => v && v !== '—');
  return (
    <article className="show-card">
      <div className="show-photo" onClick={() => onOpen(c)}>
        {c.image && <img src={c.image} alt={`${c.year} ${c.make} ${c.model}, продано на аукціоні`} loading="lazy" />}
        <span className="show-vin"><Icon name="car" size={14} />{c.vin}</span>
      </div>
      <div className="show-info">
        <h3>{c.make} {c.model} {c.year}</h3>
        <small>продано на аукціоні {c.auction} за</small>
        <b className="show-price">${fmt(c.bid)}</b>
        <ul className="show-specs">{specs.map(([icon, value]) => <li key={icon}><Icon name={icon} size={18} />{value}</li>)}</ul>
        <p className="show-date"><Icon name="clock" size={16} />Дата продажу: <b>{dateUa(c.saleDate)}</b></p>
        <div className="show-btns">
          <button className="btn btn-fire" type="button" onClick={() => onOpen(c)}>Переглянути автомобіль</button>
          <button className="btn" type="button" onClick={() => onAsk(c)}>Дізнатися ціну під ключ</button>
        </div>
      </div>
    </article>
  );
}

/** Пошук проданих авто за маркою й моделлю та 5 останніх продажів. */
export default function Showcase() {
  const [f, setF] = useState(EMPTY);
  const [found, setFound] = useState({ loading: false, error: '', cars: null, next: null, query: '' });
  const [latest, setLatest] = useState([]);
  const [open, setOpen] = useState(null);
  const [ask, setAsk] = useState(null);

  useEffect(() => {
    if (!SOLD_API) return;
    fetch(`${SOLD_API}/showcase`).then((r) => r.json()).then((j) => setLatest((j.data || []).slice(0, 5))).catch(() => {});
  }, []);

  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value, ...(k === 'make' ? { model: '' } : {}) }));

  const load = async (query, cursor) => {
    setFound((p) => ({ ...(cursor ? p : { cars: null, next: null }), loading: true, error: '', query }));
    try {
      const res = await fetch(`${SOLD_API}/sold-list?${query}${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`);
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.message || 'Не вдалося виконати пошук.');
      setFound((p) => {
        const before = cursor ? p.cars || [] : [];
        const have = new Set(before.map((c) => c.id));
        return { loading: false, error: '', cars: [...before, ...j.data.filter((c) => !have.has(c.id))], next: j.next, query };
      });
    } catch (e) {
      setFound((p) => ({ ...p, loading: false, error: e.message }));
    }
  };
  const submit = (e) => {
    e.preventDefault();
    if (!f.make) { setFound({ loading: false, error: 'Оберіть марку.', cars: null, next: null, query: '' }); return; }
    load(new URLSearchParams(Object.entries(f).filter(([, v]) => v.trim())).toString());
  };

  const select = (key, label, options, any = 'Усі') => (
    <label>{label}
      <select value={f[key]} onChange={set(key)}>
        <option value="">{any}</option>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
  const same = (arr) => arr.map((v) => [v, v]);
  const card = (c) => <Card key={c.id} c={c} onOpen={setOpen} onAsk={setAsk} />;

  return (
    <>
      <section className="section tight" id="sold-filter" style={{ paddingTop: 40 }}>
        <div className="container" style={{ maxWidth: 900 }}>
          <h2 className="h2">Пошук проданих <span className="grad">за маркою й моделлю</span></h2>
          <p className="lead">За скільки такі авто продали на Copart та IAAI. Це результати торгів, а не наші поставки.</p>
          <form className="sold-filter" onSubmit={submit}>
            {select('make', 'Марка', same(MAKES), 'Оберіть марку')}
            <label>Модель
              <input value={f.model} onChange={set('model')} list="sold-models" placeholder="Напр. Camry" maxLength={40} />
              <datalist id="sold-models">{modelsOf(f.make).map((m) => <option key={m} value={m} />)}</datalist>
            </label>
            {select('year_from', 'Рік від', same(YEARS))}
            {select('year_to', 'Рік до', same(YEARS))}
            {select('platform', 'Аукціон', [['copart', 'Copart'], ['iaai', 'IAAI']])}
            <button className="btn btn-fire" type="submit" disabled={found.loading}>{found.loading ? 'Шукаємо…' : 'Показати продані'}</button>
          </form>

          {found.error && <div className="vin-msg">{found.error}</div>}
          {found.cars && (
            <div className="sold-results" aria-live="polite">
              {found.cars.map(card)}
              {!found.cars.length && <div className="empty">{found.next ? 'Поки не знайшли підтверджених продажів — натисніть «Показати ще».' : 'Проданих авто за таким запитом не знайдено. Перевірте назву моделі.'}</div>}
              {found.next && <div style={{ textAlign: 'center', marginTop: 20 }}><button className="btn" type="button" disabled={found.loading} onClick={() => load(found.query, found.next)}>{found.loading ? 'Шукаємо…' : 'Показати ще'}</button></div>}
            </div>
          )}
        </div>
      </section>

      {latest.length > 0 && (
        <section className="section tight" id="latest">
          <div className="container" style={{ maxWidth: 900 }}>
            <h2 className="h2">Останні <span className="grad">продані авто</span></h2>
            <p className="lead" style={{ marginBottom: 24 }}>Оновлюємо раз на тиждень.</p>
            {latest.map(card)}
          </div>
        </section>
      )}
      {open && <LotModal car={open} priceLabel="Продано на аукціоні за" onClose={() => setOpen(null)} />}
      {ask && <LotRequestModal car={ask} kind="calc" source="Продані лоти" onClose={() => setAsk(null)} />}
    </>
  );
}
