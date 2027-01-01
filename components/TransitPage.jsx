'use client';
import { useCallback, useEffect, useState } from 'react';
import Motion from './Motion';
import Header from './Header';
import CarView from './CarView';
import LotRequestModal from './LotRequest';
import Icon from './Icon';
import { Footer } from './Sections';
import { getToken, me, setStatus, transit } from '@/lib/cabinet';

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';
const fmt = (n) => Number(n).toLocaleString('uk-UA');
const dateUa = (d) => new Date(d).toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric' });
const PAGE = 10;
const EMPTY = { q: '', type: '', body: '', make: '', model: '', country: '', year_from: '', year_to: '', price_from: '', price_to: '' };
const SORTS = {
  new: ['Від нових до старих', (a, b) => b.published - a.published],
  old: ['Від старих до нових', (a, b) => a.published - b.published],
  cheap: ['Спочатку дешевші', (a, b) => a.price - b.price],
  expensive: ['Спочатку дорожчі', (a, b) => b.price - a.price],
};
const uniq = (list) => [...new Set(list.filter(Boolean))].sort();
// запит менеджеру використовує ту саму форму, що й лоти
const asLot = (c) => ({ id: c.vin || `№${c.id}`, vin: c.vin, lot: c.id, make: c.make, model: c.model, year: c.year, bid: c.price, auction: 'Авто в дорозі' });

const match = (c, f) => {
  const q = f.q.trim().toLowerCase();
  return (!q || `${c.make} ${c.model} ${c.vin}`.toLowerCase().includes(q))
    && ['type', 'body', 'make', 'model', 'country'].every((k) => !f[k] || c[k] === f[k])
    && (!f.year_from || c.year >= Number(f.year_from)) && (!f.year_to || c.year <= Number(f.year_to))
    && (!f.price_from || c.price >= Number(f.price_from)) && (!f.price_to || c.price <= Number(f.price_to));
};

function Card({ c, own, onOpen, onAsk }) {
  const specs = [['car', c.body || c.type], ['clock', c.year], ['bolt', c.fuel], ['wrench', c.gear], ['box', c.engine ? `${c.engine} л` : ''], ['route', c.drive ? `${c.drive} привід` : '']].filter(([, v]) => v);
  return (
    <article className="show-card">
      <div className="show-photo" onClick={() => onOpen(c)}>
        <img src={c.photos[0]} alt={`${c.make} ${c.model} ${c.year}, авто в дорозі`} loading="lazy" />
        <span className="road-tag"><Icon name="ship" size={14} />В дорозі</span>
        {c.vin && <span className="show-vin"><Icon name="car" size={14} />{c.vin}</span>}
      </div>
      <div className="show-info">
        <h3>{c.make} {c.model} {c.year}</h3>
        {own && <small className="road-own">Ваше авто</small>}
        <b className="show-price">${fmt(c.price)}</b>
        <ul className="show-specs">{specs.map(([icon, value]) => <li key={icon}><Icon name={icon} size={18} />{value}</li>)}</ul>
        <p className="show-date"><Icon name="clock" size={16} />Опубліковано: <b>{dateUa(c.published)}</b></p>
        <div className="show-btns">
          <button className="btn btn-fire" type="button" onClick={() => onOpen(c)}>Переглянути автомобіль</button>
          <button className="btn" type="button" onClick={() => onAsk(c)}>Написати менеджеру</button>
        </div>
      </div>
    </article>
  );
}

export default function TransitPage() {
  const [state, setState] = useState({ loading: true, error: '', cars: [] });
  const [own, setOwn] = useState([]);
  const [f, setF] = useState(EMPTY);
  const [sort, setSort] = useState('new');
  const [shown, setShown] = useState(PAGE);
  const [panel, setPanel] = useState(false);
  const [open, setOpen] = useState(null);
  const [ask, setAsk] = useState(null);
  const [flags, setFlags] = useState({ fresh: false, mine: false });

  const load = useCallback(async () => {
    try {
      const cars = await transit();
      setState({ loading: false, error: '', cars });
      return cars;
    } catch (e) {
      setState({ loading: false, error: e.message, cars: [] });
      return [];
    }
  }, []);

  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    setFlags({ fresh: p.has('new'), mine: p.has('mine') });
    load().then((cars) => { const hit = cars.find((c) => String(c.id) === p.get('id')); if (hit) setOpen(hit); });
    if (getToken()) me().then((r) => setOwn(r.cars.filter((c) => c.status === 'active').map((c) => c.id))).catch(() => {});
  }, [load]);

  const close = useCallback(() => {
    setOpen(null);
    const url = new URL(window.location.href);
    if (url.searchParams.has('id')) { url.searchParams.delete('id'); url.searchParams.delete('new'); window.history.replaceState(null, '', url.pathname + url.search); }
  }, []);

  const change = async (id, status) => {
    try { await setStatus(id, status); close(); await load(); } catch (e) { window.alert(e.message); }
  };

  const set = (k, v) => { setF((p) => ({ ...p, [k]: v, ...(k === 'make' ? { model: '' } : {}) })); setShown(PAGE); };
  const all = flags.mine ? state.cars.filter((c) => own.includes(c.id)) : state.cars;
  const cars = all.filter((c) => match(c, f)).sort(SORTS[sort][1]);
  const years = uniq(all.map((c) => c.year)).reverse();
  const select = (key, label, values) => (
    <label>{label}
      <select value={f[key]} onChange={(e) => set(key, e.target.value)}>
        <option value="">Усі</option>
        {values.map((v) => <option key={v} value={v}>{v}</option>)}
      </select>
    </label>
  );
  const price = (key, label) => <label>{label}<input type="number" min="0" step="500" inputMode="numeric" value={f[key]} onChange={(e) => set(key, e.target.value)} placeholder="$" /></label>;

  return (
    <>
      <Motion />
      <Header home={false} />
      <main className="page-top">
        <section className="section tight" style={{ paddingTop: 0 }}>
          <div className="container">
            <div className="road-head">
              <div>
                <h1 className="h2">Авто <span className="grad">в дорозі</span></h1>
                <p className="lead">Авто, які вже їдуть до України. Маєте своє авто в дорозі? Виставте його самі за кілька хвилин.</p>
              </div>
              <a className="btn btn-fire" href={`${BASE}/kabinet/?sell=1`}>+ Продати авто</a>
            </div>

            {flags.fresh && <p className="cab-ok">✓ Опубліковано. Ваше авто вже на сайті, менеджер отримав повідомлення.</p>}
            {flags.mine && <p className="cab-ok">Показані лише ваші авто. <a href={`${BASE}/avto-v-dorozi/`}>Показати всі</a></p>}

            {state.loading && <div className="empty">Завантажуємо…</div>}
            {state.error && <div className="empty">{state.error}</div>}
            {!state.loading && !state.error && !all.length && <div className="empty">Зараз тут немає авто. Ваше може бути першим.</div>}

            {all.length > 0 && (
              <>
                <div className="show-top">
                  <b>Знайдено {fmt(cars.length)} авто</b>
                  <input value={f.q} onChange={(e) => set('q', e.target.value)} placeholder="Марка, модель або VIN" aria-label="Пошук авто в дорозі" spellCheck="false" />
                  <label>Сортувати:
                    <select value={sort} onChange={(e) => setSort(e.target.value)}>
                      {Object.entries(SORTS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
                    </select>
                  </label>
                </div>

                <div className="show-grid">
                  <aside className={`show-filters ${panel ? 'open' : ''}`}>
                    <button type="button" className="show-toggle" onClick={() => setPanel(!panel)} aria-expanded={panel}>Фільтри {panel ? '▴' : '▾'}</button>
                    <div className="show-fields">
                      <button type="button" className="show-clear" onClick={() => { setF(EMPTY); setShown(PAGE); }}>Очистити фільтр</button>
                      {select('type', 'Тип транспорту', uniq(all.map((c) => c.type)))}
                      {select('body', 'Тип кузова', uniq(all.map((c) => c.body)))}
                      {select('make', 'Марка', uniq(all.map((c) => c.make)))}
                      {f.make && select('model', 'Модель', uniq(all.filter((c) => c.make === f.make).map((c) => c.model)))}
                      {select('country', 'Країна покупки', uniq(all.map((c) => c.country)))}
                      {select('year_from', 'Рік від', years)}
                      {select('year_to', 'Рік до', years)}
                      {price('price_from', 'Ціна від')}
                      {price('price_to', 'Ціна до')}
                    </div>
                  </aside>

                  <div>
                    {cars.slice(0, shown).map((c) => <Card key={c.id} c={c} own={own.includes(c.id)} onOpen={setOpen} onAsk={setAsk} />)}
                    {!cars.length && <div className="empty">За такими параметрами нічого не знайдено. Спробуйте прибрати частину фільтрів.</div>}
                    {shown < cars.length && <div style={{ textAlign: 'center', marginTop: 28 }}><button className="btn" type="button" onClick={() => setShown(shown + PAGE)}>Показати ще</button></div>}
                  </div>
                </div>
              </>
            )}
          </div>
        </section>
      </main>
      <Footer />
      {open && (
        <CarView car={open} onClose={close} actions={own.includes(open.id) ? (
          <>
            <button className="btn btn-fire" type="button" onClick={() => change(open.id, 'sold')}>Авто продано</button>
            <button className="btn" type="button" onClick={() => change(open.id, 'archived')}>Прибрати в архів</button>
          </>
        ) : <button className="btn btn-fire" type="button" onClick={() => setAsk(open)}>Написати менеджеру</button>} />
      )}
      {ask && <LotRequestModal car={asLot(ask)} kind="road" source="Авто в дорозі" onClose={() => setAsk(null)} />}
    </>
  );
}
