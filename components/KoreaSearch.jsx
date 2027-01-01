'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { K_EMPTY, K_FUELS, K_GEARS, K_KM, K_MAKES, K_NAMES, K_PRESETS, K_SEATS, K_SORTS, K_YEARS, koreaCar, koreaModels, money, searchKorea, summary } from '@/lib/korea';
import { SITE } from '@/lib/data';
import { viberLink, whatsappLink } from '@/lib/contact';
import { trackLead } from '@/lib/analytics';
import { goTo } from '@/lib/scroll';
import ModelNames from './ModelNames';

const LEAD_API = (process.env.NEXT_PUBLIC_LEAD_API || '').replace(/\/+$/, '');
const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';
const num = (n) => n.toLocaleString('uk-UA');
const title = (c) => `${c.year || ''} ${c.make} ${c.model}`.trim();
const litres = (cc) => (cc ? `${(cc / 1000).toFixed(1)} л` : null);
const carNote = (c) => `Авто з Кореї: ${title(c)} ${c.badge}, ${num(c.km)} км, ціна в Кореї ${money(c.priceUsd)}. https://fem.encar.com/cars/detail/${c.id}`;

/** Заявка менеджеру: ім’я, телефон, що шукати (параметри пошуку або вибране авто). */
function Form({ note, onNote, car }) {
  const [state, setState] = useState('idle'); // idle | sending | done | error
  const submit = async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    setState('sending');
    const text = car ? [carNote(car), d.note].filter(Boolean).join(' | ') : d.note;
    try {
      const res = await fetch(`${LEAD_API}/lead`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'order', name: d.name, phone: d.phone, make: car ? car.make : 'Авто з Кореї', model: car ? car.model : '', country: 'Корея', note: text, website: d.website }) });
      if (!res.ok) throw new Error('fail');
      trackLead('korea', { lead_source_page: 'Авто з Кореї' });
      setState('done');
    } catch { setState('error'); }
  };
  if (state === 'done') return <p className="ask-done"><i>✓</i>Дякуємо! Заявку отримано, менеджер зв’яжеться з вами.</p>;
  return (
    <form className="ask-form" onSubmit={submit}>
      <label>Ім’я<input name="name" required placeholder="Ваше ім’я" autoComplete="name" /></label>
      <label>Телефон<input name="phone" required type="tel" placeholder="+380XXXXXXXXX" autoComplete="tel" pattern="\+?[0-9\s\-\(\)]{10,18}" title="Вкажіть номер у форматі +380XXXXXXXXX" /></label>
      <label>{car ? 'Ваше питання (необов’язково)' : 'Що шукаєте'}
        <textarea name="note" rows="3" placeholder={car ? 'Наприклад: скільки коштуватиме під ключ?' : 'Наприклад: Hyundai Palisade, 7 місць, до $25 000'} {...(onNote ? { value: note, onChange: (e) => onNote(e.target.value) } : {})} />
      </label>
      <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: 'absolute', left: '-9999px' }} />
      <button className="btn btn-fire" type="submit" disabled={state === 'sending'}>{state === 'sending' ? 'Надсилаємо…' : 'Надіслати заявку'}</button>
      {state === 'error' && <p className="vin-msg">Не вдалося надіслати. Напишіть нам у месенджер або зателефонуйте.</p>}
    </form>
  );
}

function useLock(onClose) {
  useEffect(() => {
    window.__lenis?.stop();
    document.documentElement.style.overflow = 'hidden';
    const key = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); window.__lenis?.start(); document.documentElement.style.overflow = ''; };
  }, [onClose]);
}

function AskModal({ car, onClose }) {
  useLock(onClose);
  return createPortal(
    <div className="modal ask-modal" role="dialog" aria-modal="true" aria-label="Заявка на авто з Кореї" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="ask-box">
        <div className="ask-head">
          <img className="ask-logo" src={`${BASE}/img/logo.png`} alt="" width="44" height="44" />
          <div><span className="ask-kind">Авто з Кореї</span><b className="ask-car">{title(car)}</b></div>
          <button className="ask-x" onClick={onClose} aria-label="Закрити" type="button">✕</button>
        </div>
        <div className="ask-body"><Form car={car} /></div>
      </div>
    </div>,
    document.body,
  );
}

function CarModal({ car, onClose, onAsk }) {
  const [full, setFull] = useState(null);
  const [i, setI] = useState(0);
  useLock(onClose);
  useEffect(() => { let on = true; koreaCar(car.id).then((r) => on && setFull(r)); return () => { on = false; }; }, [car.id]);
  const c = full?.data || car;
  const imgs = c.images?.length ? c.images : [car.image];
  const go = (d) => setI((v) => (v + d + imgs.length) % imgs.length);
  const h = c.history;
  const rows = [
    ['Випуск', c.made || c.year], ['Пробіг', `${num(c.km)} км`], ['Пальне', c.fuel], ['Двигун', litres(c.engineCc)],
    ['Потужність', c.powerPs ? `${c.powerPs} к.с.` : null], ['Коробка', c.gear], ['Привід', full?.data ? c.drive || 'уточнимо' : null], ['Місць', c.seats], ['VIN', c.vin],
    ['Страхові випадки', h ? h.accidents : null], ['Зміни власника', h ? h.owners : null],
    ['Повна загибель', h ? (h.totalLoss ? 'була' : 'не було') : null], ['Затоплення', h ? (h.flood ? 'було' : 'не було') : null],
    ['Таксі / прокат', h ? (h.rental || h.commercial ? 'так' : 'ні') : null],
  ].filter(([, v]) => v !== null && v !== undefined && v !== '');
  return createPortal(
    <div className="modal" role="dialog" aria-modal="true" aria-label={title(car)} onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <button className="modal-x" onClick={onClose} aria-label="Закрити">✕</button>
        <div className="modal-gallery">
          <div className="stage">
            <img key={imgs[i]} referrerPolicy="no-referrer" src={imgs[i]} alt={`${title(car)} — фото ${i + 1}`} className="in" />
            {imgs.length > 1 && <>
              <button className="g-nav prev" onClick={() => go(-1)} aria-label="Попереднє фото">‹</button>
              <button className="g-nav next" onClick={() => go(1)} aria-label="Наступне фото">›</button>
              <span className="counter">{i + 1} / {imgs.length}</span>
            </>}
            <span className="src-tag">🇰🇷 Encar</span>
          </div>
        </div>
        <div className="modal-info">
          <span className="src-line">🇰🇷 Південна Корея · оголошення Encar</span>
          <h3>{title(car)}</h3>
          {car.badge && <p>{car.badge}</p>}
          <div className="m-price"><small>Ціна в Кореї</small><b>{money(car.priceUsd)}</b></div>
          {!full && <div className="stage-load" style={{ position: 'relative', height: 40 }}><i /></div>}
          {full?.status === 'error' && <div className="vin-msg">{full.error}</div>}
          <dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          <div className="m-actions"><button className="btn btn-fire" onClick={() => onAsk(c)}>Хочу це авто</button></div>
          <p className="note">Ціна — за авто в Кореї. Доставку, мито, акциз і ПДВ порахуємо для конкретного авто.</p>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default function KoreaSearch() {
  const [f, setF] = useState(K_EMPTY);
  const [res, setRes] = useState({ status: 'loading', items: [], total: 0, page: 0, hasMore: false });
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [open, setOpen] = useState(null);
  const [ask, setAsk] = useState(null);
  const [models, setModels] = useState([]);
  const reqId = useRef(0);
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const live = res.status === 'ok' || res.status === 'error';

  const run = useCallback(async (filters, page = 0) => {
    const id = ++reqId.current;
    setBusy(true);
    const j = await searchKorea(filters, page);
    if (id !== reqId.current) return;
    setBusy(false);
    setRes((s) => (j.status === 'ok'
      ? { status: 'ok', items: page ? [...s.items, ...j.data.filter((c) => !s.items.some((o) => o.id === c.id))] : j.data, total: j.total, page: j.page, hasMore: j.hasMore, updated: j.fetchedAt, source: j.source, limited: j.limited }
      : { status: j.status, items: page ? s.items : [], total: 0, page: 0, hasMore: false, error: j.error }));
  }, []);
  useEffect(() => { run(K_EMPTY); }, [run]);

  // Моделі вибраної марки (коли оголошення вже підключені)
  useEffect(() => {
    let on = true;
    setModels([]);
    if (f.make && live) koreaModels(f.make).then((r) => on && r.status === 'ok' && setModels(r.data));
    return () => { on = false; };
  }, [f.make, live]);

  // Немає живих оголошень → пошук веде до заявки з уже вписаними параметрами
  const search = (filters) => {
    setNote(summary(filters));
    if (res.status === 'off') goTo('korea-request');
    else run(filters);
  };
  const submit = (e) => { e.preventDefault(); search(f); };
  const preset = (p) => { const next = { ...K_EMPTY, ...p }; setF(next); search(next); };
  const same = (p) => Object.entries({ ...K_EMPTY, ...p }).every(([k, v]) => k === 'sort' || f[k] === v);
  const dirty = !same({});
  const pickName = (p) => { preset(p); if (res.status !== 'off') goTo('korea-results'); };

  const select = (key, label, list) => (
    <select value={f[key]} onChange={(e) => set(key, e.target.value)} aria-label={label}>
      <option value="">{label}</option>
      {list.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );

  return (
    <>
      <ModelNames title="Як називаються знайомі моделі в Кореї" text="Частина марок і моделей у Кореї має інші назви. Натисніть — покажемо такі авто." items={K_NAMES} onPick={pickName} />
      <div className="tabs k-chips">
        {K_PRESETS.map(([l, p]) => <button key={l} type="button" className={`tab ${same(p) ? 'active' : ''}`} onClick={() => preset(p)}>{l}</button>)}
      </div>
      <form className="filters k-filters" onSubmit={submit}>
        <select value={f.make} onChange={(e) => setF((p) => ({ ...p, make: e.target.value, model: '' }))} aria-label="Марка">
          <option value="">Марка</option>
          {K_MAKES.map((m) => <option key={m}>{m}</option>)}
        </select>
        {models.length
          ? select('model', 'Модель', models.map((m) => [m.name, `${m.name} (${num(m.count)})`]))
          : <input value={f.model} onChange={(e) => set('model', e.target.value)} placeholder="Модель" aria-label="Модель" maxLength="40" />}
        {select('year_from', 'Рік від', K_YEARS.map((y) => [y, `від ${y}`]))}
        {select('km_to', 'Пробіг до', K_KM.map((k) => [k, `до ${num(Number(k))} км`]))}
        {select('fuel', 'Пальне', K_FUELS)}
        {select('seats', 'Кількість місць', K_SEATS)}
        {select('gear', 'Коробка', K_GEARS)}
        <input type="number" min="0" step="500" inputMode="numeric" value={f.price_from} onChange={(e) => set('price_from', e.target.value)} placeholder="Ціна від, $" aria-label="Ціна в Кореї від, доларів" />
        <input type="number" min="0" step="500" inputMode="numeric" value={f.price_to} onChange={(e) => set('price_to', e.target.value)} placeholder="Ціна до, $" aria-label="Ціна в Кореї до, доларів" />
        {res.status === 'ok' && (
          <select value={f.sort} onChange={(e) => { const next = { ...f, sort: e.target.value }; setF(next); run(next); }} aria-label="Сортування">
            {K_SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        )}
        <button className="btn btn-fire" type="submit">{res.status === 'off' ? 'Підібрати' : 'Пошук'}</button>
        {dirty && <button className="btn" type="button" onClick={() => { setF(K_EMPTY); setNote(''); if (live) run(K_EMPTY); }}>Скинути</button>}
      </form>

      <div id="korea-results" />
      {res.status === 'ok' && (
        <div className="live-bar">
          <span className="dot" />{res.source === 'pick' ? 'Добірка дня з Encar, Корея' : 'Пошук по всіх оголошеннях Encar'}
          {res.updated && <> · оновлено {new Date(res.updated).toLocaleString('uk-UA', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</>}
          <b>{res.source === 'pick' && !dirty ? 'у добірці' : 'знайдено'} {num(res.total)}</b>
        </div>
      )}
      {res.limited && <div className="vin-msg" style={{ marginBottom: 20 }}>Ліміт пошуку на сьогодні вичерпано — показуємо збіги з добірки дня.</div>}
      {res.status === 'error' && <div className="vin-msg" style={{ marginBottom: 20 }}>{res.error}</div>}
      {live && (
        <div className="cars">
          {!busy && res.status === 'ok' && res.items.length === 0 && <div className="empty">За такими параметрами нічого не знайдено. Спробуйте прибрати частину фільтрів або залиште заявку нижче.</div>}
          {res.items.map((c) => (
            <article className="car" key={c.id} onClick={() => setOpen(c)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setOpen(c)}>
              <div className="car-visual">
                <img src={c.image} alt={`${title(c)} з Кореї`} loading="lazy" referrerPolicy="no-referrer" className="car-photo" />
                <span className="badge src">🇰🇷 Корея</span>
                <span className="badge r">{c.year}</span>
                {c.dropUsd > 0 && <span className="badge b">Ціну знижено на {money(c.dropUsd)}</span>}
              </div>
              <div className="car-body">
                <h3>{c.make} {c.model}</h3>
                {c.badge && <p className="k-badge">{c.badge}</p>}
                <div className="car-meta">{[c.made, `${num(c.km)} км`, c.fuel, litres(c.engineCc), c.gear, c.powerPs && `${c.powerPs} к.с.`].filter(Boolean).map((v) => <span key={v}>{v}</span>)}</div>
                <div className="car-foot">
                  <div className="price"><small>ціна в Кореї</small><b>{money(c.priceUsd)}</b></div>
                  <div className="car-btns">
                    <button className="btn btn-sm" onClick={(e) => { e.stopPropagation(); setOpen(c); }}>Детальніше</button>
                    <button className="btn btn-fire btn-sm" onClick={(e) => { e.stopPropagation(); setAsk(c); }}>Хочу</button>
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
      {(busy || res.status === 'loading') && <div className="stage-load" style={{ position: 'relative', height: 80 }}><i /></div>}
      {res.hasMore && !busy && <div style={{ textAlign: 'center', marginTop: 40 }}><button className="btn" onClick={() => run(f, res.page + 1)}>Показати ще</button></div>}
      {live && res.items.length > 0 && <p className="k-note">Ціни — за авто в Кореї. Доставку, мито, акциз і ПДВ порахуємо для конкретного авто.</p>}

      <section className="tech-request k-request" id="korea-request">
        <h2>{res.status === 'off' ? 'Залиште параметри — підберемо авто з Кореї' : 'Не знайшли потрібне? Підберемо'}</h2>
        <Form note={note} onNote={setNote} />
        <div className="seo-cta">
          <a className="btn" href={`https://t.me/${SITE.telegram}`} target="_blank" rel="noopener noreferrer">Telegram</a>
          <a className="btn" href={viberLink()}>Viber</a>
          <a className="btn" href={whatsappLink('Доброго дня! Цікавить авто з Кореї.')} target="_blank" rel="noopener noreferrer">WhatsApp</a>
          <a className="btn" href={`tel:${SITE.phone}`}>{SITE.phoneLabel}</a>
        </div>
      </section>

      {open && <CarModal car={open} onClose={() => setOpen(null)} onAsk={(c) => { setOpen(null); setAsk(c); }} />}
      {ask && <AskModal car={ask} onClose={() => setAsk(null)} />}
    </>
  );
}
