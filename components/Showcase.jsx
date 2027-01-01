'use client';
import { useEffect, useState } from 'react';
import LotModal from './LotModal';
import LotRequestModal from './LotRequest';
import Icon from './Icon';
import { SOLD_API } from '@/lib/sold';

const fmt = (n) => Number(n).toLocaleString('uk-UA');
const dateUa = (d) => new Date(d).toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric' });
const PAGE = 10;
const EMPTY = { vin: '', country: '', body: '', make: '', model: '', year_from: '', year_to: '', price_from: '', price_to: '' };
const COUNTRY = { usa: 'США', canada: 'Канада' };
const SORTS = {
  new: ['Від нових до старих', (a, b) => b.saleDate.localeCompare(a.saleDate)],
  old: ['Від старих до нових', (a, b) => a.saleDate.localeCompare(b.saleDate)],
  cheap: ['Спочатку дешевші', (a, b) => a.bid - b.bid],
  expensive: ['Спочатку дорожчі', (a, b) => b.bid - a.bid],
};
const uniq = (list) => [...new Set(list.filter((v) => v && v !== '—'))].sort();

const match = (c, f) => (!f.vin || String(c.vin).toLowerCase().includes(f.vin.trim().toLowerCase()))
  && (!f.country || c.country === f.country) && (!f.body || c.body === f.body)
  && (!f.make || c.make === f.make) && (!f.model || c.model === f.model)
  && (!f.year_from || c.year >= Number(f.year_from)) && (!f.year_to || c.year <= Number(f.year_to))
  && (!f.price_from || c.bid >= Number(f.price_from)) && (!f.price_to || c.bid <= Number(f.price_to));

function Card({ c, onOpen, onAsk }) {
  const specs = [
    ['route', c.km > 0 ? `${fmt(Math.round(c.km / 1000))} тис. км` : '—'], ['clock', c.year],
    ['bolt', c.fuel], ['wrench', c.gear || '—'],
    ['box', c.engine], ['car', c.drive && c.drive !== '—' ? `${c.drive} привід` : '—'],
  ];
  return (
    <article className="show-card">
      <div className="show-photo" onClick={() => onOpen(c)}>
        <img src={c.image} alt={`${c.year} ${c.make} ${c.model}, продано на аукціоні`} loading="lazy" />
        <span className="show-vin"><Icon name="car" size={14} />{c.vin}</span>
      </div>
      <div className="show-info">
        <h3>{c.make} {c.model} {c.year}</h3>
        <small>продано на аукціоні {c.auction} за</small>
        <b className="show-price">${fmt(c.bid)}</b>
        <ul className="show-specs">{specs.map(([icon, value], i) => <li key={i}><Icon name={icon} size={18} />{value}</li>)}</ul>
        <p className="show-date"><Icon name="clock" size={16} />Дата продажу: <b>{dateUa(c.saleDate)}</b></p>
        <div className="show-btns">
          <button className="btn btn-fire" type="button" onClick={() => onOpen(c)}>Переглянути автомобіль</button>
          <button className="btn" type="button" onClick={() => onAsk(c)}>Дізнатися ціну під ключ</button>
        </div>
      </div>
    </article>
  );
}

/** Каталог проданих на аукціонах США авто: ціна й дата торгів, ціну «під ключ» — у менеджера. */
export default function Showcase() {
  const [list, setList] = useState({ cars: [], updatedAt: null });
  const [f, setF] = useState(EMPTY);
  const [sort, setSort] = useState('new');
  const [shown, setShown] = useState(PAGE);
  const [panel, setPanel] = useState(false);
  const [open, setOpen] = useState(null);
  const [ask, setAsk] = useState(null);

  useEffect(() => {
    if (!SOLD_API) return;
    fetch(`${SOLD_API}/showcase`).then((r) => r.json()).then((j) => setList({ cars: j.data || [], updatedAt: j.updatedAt })).catch(() => {});
  }, []);

  if (!list.cars.length) return null;
  const set = (k, v) => { setF((p) => ({ ...p, [k]: v, ...(k === 'make' ? { model: '' } : {}) })); setShown(PAGE); };
  const cars = list.cars.filter((c) => match(c, f)).sort(SORTS[sort][1]);
  const years = uniq(list.cars.map((c) => c.year)).reverse();
  const select = (key, label, options) => (
    <label>{label}
      <select value={f[key]} onChange={(e) => set(key, e.target.value)}>
        <option value="">Усі</option>
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </label>
  );
  const same = (arr) => arr.map((v) => [v, v]);
  const price = (key, label) => <label>{label}<input type="number" min="0" step="500" inputMode="numeric" value={f[key]} onChange={(e) => set(key, e.target.value)} placeholder="$" /></label>;

  return (
    <section className="section tight" id="showcase">
      <div className="container">
        <h2 className="h2">Продані авто <span className="grad">з аукціонів США</span></h2>
        <p className="lead">За скільки такі авто продали на Copart та IAAI. Це результати торгів, а не наші поставки. Скільки таке авто коштуватиме «під ключ», підкаже менеджер.</p>

        <div className="show-top">
          <b>Знайдено {fmt(cars.length)} авто</b>
          <input value={f.vin} onChange={(e) => set('vin', e.target.value)} placeholder="Пошук за VIN" aria-label="Пошук за VIN у каталозі" autoCapitalize="characters" spellCheck="false" />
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
              {select('country', 'Країна покупки', uniq(list.cars.map((c) => c.country)).map((v) => [v, COUNTRY[v] || v]))}
              {select('body', 'Тип кузова', same(uniq(list.cars.map((c) => c.body))))}
              {select('make', 'Марка', same(uniq(list.cars.map((c) => c.make))))}
              {f.make && select('model', 'Модель', same(uniq(list.cars.filter((c) => c.make === f.make).map((c) => c.model))))}
              {select('year_from', 'Рік від', same(years))}
              {select('year_to', 'Рік до', same(years))}
              {price('price_from', 'Ціна на аукціоні від')}
              {price('price_to', 'Ціна на аукціоні до')}
            </div>
          </aside>

          <div>
            {cars.slice(0, shown).map((c) => <Card key={c.id} c={c} onOpen={setOpen} onAsk={setAsk} />)}
            {!cars.length && <div className="empty">За такими параметрами нічого не знайдено. Спробуйте прибрати частину фільтрів.</div>}
            {shown < cars.length && <div style={{ textAlign: 'center', marginTop: 28 }}><button className="btn" type="button" onClick={() => setShown(shown + PAGE)}>Показати ще</button></div>}
            {list.updatedAt && <p className="k-note">Список оновлено {dateUa(list.updatedAt)}. Оновлюємо двічі на місяць.</p>}
          </div>
        </div>
      </div>
      {open && <LotModal car={open} priceLabel="Продано на аукціоні за" onClose={() => setOpen(null)} />}
      {ask && <LotRequestModal car={ask} kind="calc" source="Продані лоти — каталог" onClose={() => setAsk(null)} />}
    </section>
  );
}
