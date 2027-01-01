'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { C_BODIES, C_EMPTY, C_FUELS, C_GEARS, C_KM, C_MAKES, C_NAMES, C_PRESETS, C_SORTS, C_YEARS, chinaCar, money, searchChina, summary } from '@/lib/china';
import { SITE } from '@/lib/data';
import { viberLink, whatsappLink } from '@/lib/contact';
import { trackLead } from '@/lib/analytics';
import { goTo } from '@/lib/scroll';
import ModelNames from './ModelNames';

const LEAD_API = (process.env.NEXT_PUBLIC_LEAD_API || '').replace(/\/+$/, '');
const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';
const num = (n) => n.toLocaleString('uk-UA');
const km = (n) => (n === null || n === undefined ? null : `${num(n)} км`);
const carNote = (c) => [`Авто з Китаю: ${c.title}`, km(c.km), `ціна в Китаї ${money(c.priceUsd)}`, c.url].filter(Boolean).join(', ');

/** Заявка менеджеру: ім’я, телефон, що шукати (параметри пошуку або вибране авто). */
function Form({ note, onNote, car }) {
  const [state, setState] = useState('idle'); // idle | sending | done | error
  const submit = async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    setState('sending');
    const text = car ? [carNote(car), d.note].filter(Boolean).join(' | ') : d.note;
    try {
      const res = await fetch(`${LEAD_API}/lead`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'order', name: d.name, phone: d.phone, make: car ? car.make || 'Авто з Китаю' : 'Авто з Китаю', model: car ? car.model || car.title : '', country: 'Китай', note: text, website: d.website }) });
      if (!res.ok) throw new Error('fail');
      trackLead('china', { lead_source_page: 'Авто з Китаю' });
      setState('done');
    } catch { setState('error'); }
  };
  if (state === 'done') return <p className="ask-done"><i>✓</i>Дякуємо! Заявку отримано, менеджер зв’яжеться з вами.</p>;
  return (
    <form className="ask-form" onSubmit={submit}>
      <label>Ім’я<input name="name" required placeholder="Ваше ім’я" autoComplete="name" /></label>
      <label>Телефон<input name="phone" required type="tel" placeholder="+380XXXXXXXXX" autoComplete="tel" pattern="\+?[0-9\s\-\(\)]{10,18}" title="Вкажіть номер у форматі +380XXXXXXXXX" /></label>
      <label>{car ? 'Ваше питання (необов’язково)' : 'Що шукаєте'}
        <textarea name="note" rows="3" placeholder={car ? 'Наприклад: скільки коштуватиме під ключ?' : 'Наприклад: BYD Song Plus, до $20 000'} {...(onNote ? { value: note, onChange: (e) => onNote(e.target.value) } : {})} />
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
    <div className="modal ask-modal" role="dialog" aria-modal="true" aria-label="Заявка на авто з Китаю" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="ask-box">
        <div className="ask-head">
          <img className="ask-logo" src={`${BASE}/img/logo.png`} alt="" width="44" height="44" />
          <div><span className="ask-kind">Авто з Китаю</span><b className="ask-car">{car.title}</b></div>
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
  useEffect(() => { let on = true; chinaCar(car.id).then((r) => on && setFull(r)); return () => { on = false; }; }, [car.id]);
  const c = full?.data || car;
  const imgs = c.images?.length ? c.images : [car.image];
  const go = (d) => setI((v) => (v + d + imgs.length) % imgs.length);
  const rows = [
    ['Випуск', c.made || c.year], ['Пробіг', km(c.km)], ['Пальне', c.fuel], ['Двигун', c.engineL ? `${c.engineL} л` : null],
    ['Коробка', c.gear], ['Привід', c.drive], ['Місць', c.seats], ['Зміни власника', c.owners], ['Місто', c.city],
  ].filter(([, v]) => v !== null && v !== undefined && v !== '');
  return createPortal(
    <div className="modal" role="dialog" aria-modal="true" aria-label={car.title} onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <button className="modal-x" onClick={onClose} aria-label="Закрити">✕</button>
        <div className="modal-gallery">
          <div className="stage">
            <img key={imgs[i]} referrerPolicy="no-referrer" src={imgs[i]} alt={`${car.title} — фото ${i + 1}`} className="in" />
            {imgs.length > 1 && <>
              <button className="g-nav prev" onClick={() => go(-1)} aria-label="Попереднє фото">‹</button>
              <button className="g-nav next" onClick={() => go(1)} aria-label="Наступне фото">›</button>
              <span className="counter">{i + 1} / {imgs.length}</span>
            </>}
            <span className="src-tag">🇨🇳 Che168</span>
          </div>
        </div>
        <div className="modal-info">
          <span className="src-line">🇨🇳 Китай · оголошення Che168</span>
          <h3>{car.title}</h3>
          <div className="m-price"><small>Ціна в Китаї</small><b>{money(car.priceUsd)}</b></div>
          {!full && <div className="stage-load" style={{ position: 'relative', height: 40 }}><i /></div>}
          {full?.status === 'error' && <div className="vin-msg">{full.error}</div>}
          <dl>{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
          <div className="m-actions"><button className="btn btn-fire" onClick={() => onAsk(c)}>Хочу це авто</button></div>
          <p className="note">Ціна — за авто в Китаї. Доставку, мито, акциз і ПДВ порахуємо для конкретного авто.</p>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default function ChinaSearch() {
  const [f, setF] = useState(C_EMPTY);
  const [res, setRes] = useState({ status: 'loading', items: [], total: 0, page: 0, hasMore: false });
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [open, setOpen] = useState(null);
  const [ask, setAsk] = useState(null);
  const reqId = useRef(0);
  const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
  const live = res.status === 'ok' || res.status === 'error';

  const run = useCallback(async (filters, page = 0) => {
    const id = ++reqId.current;
    setBusy(true);
    const j = await searchChina(filters, page);
    if (id !== reqId.current) return;
    setBusy(false);
    setRes((s) => (j.status === 'ok'
      ? { status: 'ok', items: page ? [...s.items, ...j.data.filter((c) => !s.items.some((o) => o.id === c.id))] : j.data, total: j.total, page: j.page, hasMore: j.hasMore, updated: j.fetchedAt }
      : { status: j.status, items: page ? s.items : [], total: 0, page: 0, hasMore: false, error: j.error }));
  }, []);
  useEffect(() => { run(C_EMPTY); }, [run]);

  // Немає живих оголошень → пошук веде до заявки з уже вписаними параметрами
  const search = (filters) => {
    setNote(summary(filters));
    if (res.status === 'off') goTo('china-request');
    else run(filters);
  };
  const submit = (e) => { e.preventDefault(); search(f); };
  const preset = (p) => { const next = { ...C_EMPTY, ...p }; setF(next); search(next); };
  const same = (p) => Object.entries({ ...C_EMPTY, ...p }).every(([k, v]) => k === 'sort' || f[k] === v);
  const dirty = !same({});
  const pickName = (p) => { preset(p); if (res.status !== 'off') goTo('china-results'); };

  const select = (key, label, list) => (
    <select value={f[key]} onChange={(e) => set(key, e.target.value)} aria-label={label}>
      <option value="">{label}</option>
      {list.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );

  return (
    <>
      <ModelNames title="Як називаються знайомі моделі в Китаї" text="Деякі моделі (або їхні «близнюки») в Китаї називаються інакше й можуть трохи відрізнятися. Натисніть — покажемо такі авто." items={C_NAMES} onPick={pickName} />
      <div className="tabs k-chips">
        {C_PRESETS.map(([l, p]) => <button key={l} type="button" className={`tab ${same(p) ? 'active' : ''}`} onClick={() => preset(p)}>{l}</button>)}
      </div>
      <form className="filters k-filters" onSubmit={submit}>
        <select value={f.make} onChange={(e) => setF((p) => ({ ...p, make: e.target.value, model: '' }))} aria-label="Марка">
          <option value="">Марка</option>
          {C_MAKES.map((m) => <option key={m}>{m}</option>)}
        </select>
        <input value={f.model} onChange={(e) => set('model', e.target.value)} placeholder="Модель" aria-label="Модель" maxLength="40" />
        {select('year_from', 'Рік від', C_YEARS.map((y) => [y, `від ${y}`]))}
        {select('km_to', 'Пробіг до', C_KM.map((k) => [k, `до ${num(Number(k))} км`]))}
        {select('fuel', 'Пальне', C_FUELS)}
        {select('body', 'Кузов', C_BODIES)}
        {select('gear', 'Коробка', C_GEARS)}
        <input type="number" min="0" step="500" inputMode="numeric" value={f.price_from} onChange={(e) => set('price_from', e.target.value)} placeholder="Ціна від, $" aria-label="Ціна в Китаї від, доларів" />
        <input type="number" min="0" step="500" inputMode="numeric" value={f.price_to} onChange={(e) => set('price_to', e.target.value)} placeholder="Ціна до, $" aria-label="Ціна в Китаї до, доларів" />
        {res.status === 'ok' && (
          <select value={f.sort} onChange={(e) => { const next = { ...f, sort: e.target.value }; setF(next); run(next); }} aria-label="Сортування">
            {C_SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        )}
        <button className="btn btn-fire" type="submit">{res.status === 'off' ? 'Підібрати' : 'Пошук'}</button>
        {dirty && <button className="btn" type="button" onClick={() => { setF(C_EMPTY); setNote(''); if (live) run(C_EMPTY); }}>Скинути</button>}
      </form>

      <div id="china-results" />
      {res.status === 'ok' && (
        <div className="live-bar">
          <span className="dot" />Пошук по оголошеннях Che168, Китай
          {res.updated && <> · оновлено {new Date(res.updated).toLocaleString('uk-UA', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</>}
          <b>знайдено {num(res.total)}</b>
        </div>
      )}
      {res.status === 'error' && <div className="vin-msg" style={{ marginBottom: 20 }}>{res.error}</div>}
      {live && (
        <div className="cars">
          {!busy && res.status === 'ok' && res.items.length === 0 && <div className="empty">За такими параметрами нічого не знайдено. Спробуйте прибрати частину фільтрів або залиште заявку нижче.</div>}
          {res.items.map((c) => (
            <article className="car" key={c.id} onClick={() => setOpen(c)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setOpen(c)}>
              <div className="car-visual">
                <img src={c.image} alt={`${c.title} з Китаю`} loading="lazy" referrerPolicy="no-referrer" className="car-photo" />
                <span className="badge src">🇨🇳 Китай</span>
                {c.year && <span className="badge r">{c.year}</span>}
              </div>
              <div className="car-body">
                <h3>{c.title}</h3>
                <div className="car-meta">{[km(c.km), c.city].filter(Boolean).map((v) => <span key={v}>{v}</span>)}</div>
                <div className="car-foot">
                  <div className="price"><small>ціна в Китаї</small><b>{money(c.priceUsd)}</b></div>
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
      {live && res.items.length > 0 && <p className="k-note">Ціни — за авто в Китаї. Доставку, мито, акциз і ПДВ порахуємо для конкретного авто.</p>}

      <section className="tech-request k-request" id="china-request">
        <h2>{res.status === 'off' ? 'Залиште параметри — підберемо авто з Китаю' : 'Не знайшли потрібне? Підберемо'}</h2>
        <Form note={note} onNote={setNote} />
        <div className="seo-cta">
          <a className="btn" href={`https://t.me/${SITE.telegram}`} target="_blank" rel="noopener noreferrer">Telegram</a>
          <a className="btn" href={viberLink()}>Viber</a>
          <a className="btn" href={whatsappLink('Доброго дня! Цікавить авто з Китаю.')} target="_blank" rel="noopener noreferrer">WhatsApp</a>
          <a className="btn" href={`tel:${SITE.phone}`}>{SITE.phoneLabel}</a>
        </div>
      </section>

      {open && <CarModal car={open} onClose={() => setOpen(null)} onAsk={(c) => { setOpen(null); setAsk(c); }} />}
      {ask && <AskModal car={ask} onClose={() => setAsk(null)} />}
    </>
  );
}
