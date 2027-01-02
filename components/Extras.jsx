'use client';
import { useEffect, useRef, useState } from 'react';
import { contactLink } from '@/lib/contact';
import { sendIntent, INTENTS } from '@/lib/lead';
import { SERVICES, BEFORE_AFTER, CASES, CASE_FILTERS, SITE } from '@/lib/data';
import Icon from './Icon';

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';
const fmt = (n) => n.toLocaleString('uk-UA');

function BeforeAfter({ item, load }) {
  const [v, setV] = useState(50);
  const move = (e) => {
    if (e.buttons !== 1 && e.pointerType === 'mouse') return;
    const r = e.currentTarget.getBoundingClientRect();
    setV(Math.max(1, Math.min(99, ((e.clientX - r.left) / r.width) * 100)));
  };
  const url = (side) => (load ? `url(${BASE}/img/repair/${item.id}-${side}.webp)` : undefined);
  return (
    <figure className="ba">
      <div className="ba-wrap" style={{ '--split': `${v}%` }} onPointerDown={(e) => { e.currentTarget.setPointerCapture?.(e.pointerId); move(e); }} onPointerMove={move}>
        <div className="ba-img ba-after" style={{ backgroundImage: url('after') }} />
        <div className="ba-img ba-before" style={{ backgroundImage: url('before') }} />
        <div className="ba-divider"><i>‹›</i></div>
        <div className="ba-labels"><span>До</span><span>Після</span></div>
        <input className="ba-range" type="range" min="1" max="99" step="0.5" value={v} style={{ '--p': `${v}%` }} onChange={(e) => setV(+e.target.value)} onPointerDown={(e) => e.stopPropagation()} aria-label={`${item.title}: до і після`} />
      </div>
      <figcaption>{item.title}: до → після</figcaption>
    </figure>
  );
}

export function Repair() {
  const [n, setN] = useState(0);
  const item = BEFORE_AFTER[n];
  // Великі фото «до/після» вантажимо, коли відвідувач підходить до блоку
  const [near, setNear] = useState(false);
  const section = useRef(null);
  useEffect(() => {
    if (!window.IntersectionObserver) { setNear(true); return undefined; }
    const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setNear(true); seen.disconnect(); } }, { rootMargin: '700px 0px' });
    seen.observe(section.current);
    return () => seen.disconnect();
  }, []);
  return (
    <section className="section" id="repair" ref={section}>
      <div className="container">
        <h2 className="h2" data-reveal>Ремонт: власна команда відповідає за результат</h2>
        <p className="lead" data-reveal>Ремонт під ключ — за бажанням. Його вартість називаємо тільки після оцінки експерта.</p>
        <div className="ba-show">
          <BeforeAfter key={item.id} item={item} load={near} />
          <div className="ba-thumbs" aria-label="Приклади ремонту">
            {BEFORE_AFTER.map((b, i) => (
              <button type="button" key={b.id} className={i === n ? 'on' : ''} aria-pressed={i === n} onClick={() => setN(i)}>
                <img src={`${BASE}/img/repair/${b.id}-thumb.webp`} alt={`${b.title} після ремонту`} width="200" height="150" loading="lazy" />
                <span>{b.title}</span>
              </button>
            ))}
          </div>
        </div>
        <ul className="svc-list">
          {SERVICES.map((s) => <li key={s.title}><i><Icon name={s.icon} /></i><div><b>{s.title}</b><p>{s.text}</p></div></li>)}
        </ul>
      </div>
    </section>
  );
}

const CASES_FIRST = 6;

export function Cases() {
  const [f, setF] = useState('all');
  const [all, setAll] = useState(false);
  const full = CASES.filter((c) => f === 'all' || c.tags.includes(f));
  const list = all ? full : full.slice(0, CASES_FIRST);
  return (
    <section className="section alt" id="cases">
      <div className="container">
        <h2 className="h2" data-reveal>Приклади пригнаних авто</h2>
        <p className="lead" data-reveal>Реальні авто наших клієнтів. Економію рахуємо порівняно з цінами на такі самі авто на українському ринку.</p>
        <div className="tabs">
          {CASE_FILTERS.map((x) => <button key={x.id} className={`tab ${f === x.id ? 'active' : ''}`} onClick={() => setF(x.id)}>{x.label}</button>)}
        </div>
        <div className="case-grid">
          {list.map((c) => (
            <article className="case" key={c.img}>
              <div className="case-img">
                <img src={`${BASE}/img/cases/${c.img}.webp`} alt={`${c.name} ${c.year}`} loading="lazy" style={c.pos ? { objectPosition: c.pos } : undefined} />
                <span className="badge">{c.auction}</span>
              </div>
              <div className="case-body">
                <h3>{c.name} / {c.year}</h3>
                <div className="case-meta"><span><Icon name="pin" size={14} />{c.city}</span><span><Icon name="clock" size={14} />{c.days} дн.</span></div>
                <span className="save"><small>дешевше ринку на</small> ${fmt(c.saved)}</span>
              </div>
            </article>
          ))}
        </div>
        {full.length > list.length && <div style={{ textAlign: 'center', marginTop: 24 }}><button type="button" className="btn" onClick={() => setAll(true)}>Показати ще {full.length - list.length}</button></div>}
      </div>
    </section>
  );
}

export function Team() {
  return (
    <section className="section" id="team">
      <div className="container">
        <h2 className="h2" data-reveal>Наша команда</h2>
        <p className="lead" data-reveal>Люди, які підбирають і супроводжують ваше авто. Офіс: <a className="team-addr" href={SITE.mapsLink} target="_blank" rel="noopener">{SITE.address}</a>.</p>
        <img className="team-photo" data-reveal src={`${BASE}/img/team/office.webp`} srcSet={`${BASE}/img/team/office-s.webp 720w, ${BASE}/img/team/office.webp 1280w`} sizes="(max-width: 1200px) 100vw, 1150px" width="1280" height="960" alt="Команда Urban Auto в офісі в Києві" loading="lazy" />
      </div>
    </section>
  );
}

/** «В дорозі» / «по місцю»: кнопка відкриває мініформу (ім’я + телефон) → повідомлення в Telegram-групу. */
export function useIntent(source) {
  const [st, setSt] = useState({}); // undefined | form | sending | done
  const open = (kind) => setSt((p) => (p[kind] === 'done' ? p : { ...p, [kind]: 'form' }));
  const submit = async (kind, name, phone) => {
    setSt((p) => ({ ...p, [kind]: 'sending' }));
    const ok = await sendIntent(kind, source, name, phone);
    if (!ok) { const l = contactLink(`${INTENTS[kind].ask}\nІм’я: ${name}\nТелефон: ${phone}`); window.open(l.href, '_blank', 'noopener'); }
    setSt((p) => ({ ...p, [kind]: ok ? 'done' : 'form' }));
  };
  return [st, open, submit];
}

export function IntentButton({ kind, st, open, submit }) {
  const s = st[kind];
  if (s === 'done') return <p className="intent-done">✓ Запит передано менеджеру — він зателефонує вам найближчим часом.</p>;
  if (s === 'form' || s === 'sending') {
    return (
      <form className="intent-form" onSubmit={(e) => { e.preventDefault(); const d = new FormData(e.currentTarget); submit(kind, String(d.get('name')).trim(), String(d.get('phone')).trim()); }}>
        <input name="name" required placeholder="Ваше ім’я" autoComplete="name" />
        <input name="phone" required type="tel" placeholder="+380XXXXXXXXX" autoComplete="tel" pattern="\+?[0-9\s\-\(\)]{10,18}" title="Вкажіть номер у форматі +380XXXXXXXXX" />
        <button className="btn btn-fire" type="submit" disabled={s === 'sending'}>{s === 'sending' ? 'Надсилаємо…' : 'Надіслати менеджеру'}</button>
      </form>
    );
  }
  return <button className="btn btn-fire" type="button" onClick={() => open(kind)}>{INTENTS[kind].button} →</button>;
}

/** Панель, що з’являється в пошуку каталогу, коли клієнт пише «по місцю» чи «в дорозі». */
export function IntentPanel({ kinds, source }) {
  const [st, open, submit] = useIntent(source);
  const text = { transit: 'Авто, які вже викуплені й їдуть до України.', onsite: 'Готові авто, які вже в Україні: можна оглянути наживо.' };
  return (
    <div className="intent-panel">
      {kinds.map((k) => (
        <div className="intent-item" key={k}>
          <div><b>{INTENTS[k].title}</b><span>{text[k]}</span></div>
          <IntentButton kind={k} st={st} open={open} submit={submit} />
        </div>
      ))}
    </div>
  );
}

export function LiveCars() {
  const [st, open, submit] = useIntent('Головна');
  const cards = [
    ['transit', 'ship', 'Авто в дорозі', 'Вже викуплені й їдуть до України. Підберемо під ваш бюджет і скажемо, коли буде в Києві.'],
    ['onsite', 'pin', 'Авто по місцю', 'Готові авто в Україні: можна оглянути наживо й забрати без очікування доставки.'],
  ];
  return (
    <section className="section tight" id="live">
      <div className="container">
        <h2 className="h2" data-reveal>Авто в дорозі та по місцю</h2>
        <div className="live-grid" id="live-cards">
          {cards.map(([kind, icon, title, text]) => (
            <div className="live-card" key={kind}>
              <i><Icon name={icon} /></i>
              <h3>{title}</h3>
              <p>{text}</p>
              <IntentButton kind={kind} st={st} open={open} submit={submit} />
              {kind === 'transit' && <a className="live-more" href={`${process.env.NEXT_PUBLIC_BASE_PATH || ''}/avto-v-dorozi/`}>Дивитися авто в дорозі →</a>}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
