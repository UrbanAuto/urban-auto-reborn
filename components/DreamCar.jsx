'use client';
// «Зберіть авто мрії»: 6 коротких кроків → запит на пошук власнику. До останньої кнопки нічого не надсилається.
import { useEffect, useRef, useState } from 'react';
import Motion from './Motion';
import Header from './Header';
import DreamDrawing, { WheelIcon } from './DreamDrawing';
import { Footer } from './Sections';
import { BRANDS } from '@/lib/brands';
import { SITE } from '@/lib/data';
import { contactLink, viberLink, whatsappLink } from '@/lib/contact';
import { trackLead } from '@/lib/analytics';
import { normPhone } from '@/lib/carForm';
import { BODIES, BUDGETS, COLORS, DRIVES, EMPTY_CAR, EXTRAS, FUELS, GEARS, INTERIORS, KM_TO, MAKES, METHODS, POPULAR, SOURCES, WHEELS, YEARS_FROM, km, summaryRows } from '@/lib/dreamCar';
import { findPhoto, modelsWithPhoto } from '@/lib/dreamPhotos';
import CarPhoto from './CarPhoto';
import s from './DreamCar.module.css';

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';
const LEAD_API = (process.env.NEXT_PUBLIC_LEAD_API || '').replace(/\/+$/, '');
const STEPS = ['Тип кузова', 'Марка й модель', 'Колір і диски', 'Двигун, коробка, рік', 'Салон і опції', 'Ваші контакти'];
const LAST = STEPS.length - 1;
const TYPING = [1, 4, LAST]; // кроки з текстовими полями: на телефоні авто там не «прилипає», щоб не накривало кнопки
const SAVE_KEY = 'ua_dream'; // лише вибір авто, без імені й телефону; живе до закриття вкладки
const REST = MAKES.filter((m) => !POPULAR.includes(m));
const OTHER = '__other';
const ANY_PAINT = '#a7acb5';
const SEAT = { 'Темний': '#23252c', 'Світлий': '#ded6c6', 'Коричневий': '#8a5a37', 'Червоний': '#9c2b30' };
const EXT = { target: '_blank', rel: 'noopener noreferrer' };
const ANSWER = { 'Дзвінок': 'Менеджер зателефонує вам', Telegram: 'Менеджер напише вам у Telegram', Viber: 'Менеджер напише вам у Viber', WhatsApp: 'Менеджер напише вам у WhatsApp' };

/** Текст повідомлення менеджеру з вибраним авто (без імені й телефону). */
const message = (car, intro) => [intro, ...summaryRows(car).filter(([, , , v]) => v).map(([, , label, v]) => `${label}: ${v}`)].join('\n');

/** Коротко для нижньої смуги: «Білий кросовер · BMW X5». */
function headline(car) {
  const body = car.body === 'Кросовер / позашляховик' ? 'кросовер' : car.body.toLowerCase();
  const neuter = !body || body === 'купе';
  const color = neuter ? car.color.replace(/ий$/, 'е').replace(/ій$/, 'є') : car.color;
  let look = color ? `${color} ${body || 'авто'}` : body.replace(/^./, (c) => c.toUpperCase());
  const name = [car.make, car.model].filter(Boolean).join(' ');
  return [look, name].filter(Boolean).join(' · ') || 'Ваше авто мрії';
}

function Chip({ on, onClick, children }) {
  return <button type="button" className={s.chip} aria-pressed={on} onClick={onClick}>{children}</button>;
}

/** Один вибір із кнопок. Повторне натискання знімає вибір. */
function Pick({ title, options, value, onPick, any = 'Не важливо', label = (o) => o }) {
  return (
    <div className={s.group} role="group" aria-label={title}>
      <h3>{title}</h3>
      <div className={s.chips}>
        {any && <Chip on={!value} onClick={() => onPick('')}>{any}</Chip>}
        {options.map((o) => <Chip key={o} on={value === o} onClick={() => onPick(value === o && any ? '' : o)}>{label(o)}</Chip>)}
      </div>
    </div>
  );
}

function Summary({ car, onEdit, all }) {
  const rows = summaryRows(car).filter(([step, , , v]) => v && (all || step < LAST));
  if (!rows.length) return <p className={s.empty}>Авто ще не описане — це нормально: менеджер допоможе з вибором.</p>;
  return (
    <dl className={s.summary}>
      {rows.map(([step, , label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
          {onEdit && <button type="button" onClick={() => onEdit(step)} aria-label={`Змінити: ${label}`}>Змінити</button>}
        </div>
      ))}
    </dl>
  );
}

function Contacts({ car }) {
  const text = message(car, 'Доброго дня! Шукаю авто (сайт Urban Auto).');
  const tg = contactLink(text, 'Авто мрії');
  return (
    <div className={s.contacts}>
      <a className="btn" href={`tel:${SITE.phone}`}>{SITE.phoneLabel}</a>
      <a className="btn" href={tg.href} {...(tg.external ? EXT : {})}>Telegram</a>
      <a className="btn" href={viberLink()}>Viber</a>
      <a className="btn" href={whatsappLink(text)} {...EXT}>WhatsApp</a>
    </div>
  );
}

/** Головна кнопка після відправки: написати менеджеру тим месенджером, який людина обрала. */
function WriteNow({ car, method }) {
  const text = message(car, 'Доброго дня! Заявку на підбір авто щойно надіслано з сайту Urban Auto.');
  const tg = contactLink(text, 'Авто мрії');
  const link = method === 'WhatsApp' ? { href: whatsappLink(text), ...EXT }
    : method === 'Viber' ? { href: viberLink() }
    : { href: tg.href, ...(tg.external ? EXT : {}) };
  return <a className={`btn btn-fire ${s.now}`} {...link}>Написати менеджеру зараз</a>;
}

function Configurator() {
  const [car, setCar] = useState(EMPTY_CAR);
  const [step, setStep] = useState(0);
  const [custom, setCustom] = useState(false); // марка, якої немає в списку
  const [who, setWho] = useState({ name: '', phone: '', method: METHODS[0], consent: false, website: '' });
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('idle'); // idle | sending | failed | done
  const [problem, setProblem] = useState(null); // текст від сервера після невдалої спроби
  const [ready, setReady] = useState(false);
  const [editing, setEditing] = useState(false); // прийшли зі «Змінити»: одна кнопка повертає до контактів
  const stage = useRef(null);
  const panel = useRef(null);
  const heading = useRef(null);
  const moved = useRef(false);
  const busy = useRef(false);
  const arrived = useRef(0); // коли відкрили крок: щоб подвійний дотик по «Далі» не надіслав заявку
  const leaving = useRef(false); // уже чекаємо на history.back(): другий дотик не має вивести зі сторінки

  /** Показати крок (історію браузера веде той, хто викликає). */
  const show = (n) => { moved.current = true; arrived.current = Date.now(); setStatus('idle'); setStep(n); };

  // Повернення на сторінку (оновлення, «назад» у браузері) не губить вибір
  useEffect(() => {
    let n = 0;
    try {
      const saved = JSON.parse(sessionStorage.getItem(SAVE_KEY) || 'null');
      if (saved?.car && Array.isArray(saved.car.options)) {
        setCar({ ...EMPTY_CAR, ...saved.car });
        setCustom(!!saved.custom);
        n = Math.min(LAST, Math.max(0, Number(window.history.state?.dreamStep ?? saved.step) || 0));
        setStep(n);
      }
    } catch { /* сховище недоступне */ }
    // наявний стан зберігаємо: там службові дані Next.js
    window.history.replaceState({ ...window.history.state, dreamStep: n }, '');
    setReady(true);
  }, []);

  // Кнопка «назад» телефона чи браузера — на крок назад усередині конфігуратора
  useEffect(() => {
    const restoration = window.history.scrollRestoration;
    window.history.scrollRestoration = 'manual';
    const onPop = (e) => {
      leaving.current = false;
      const n = e.state?.dreamStep;
      if (typeof n !== 'number') return;
      if (busy.current) { if (n !== LAST) window.history.forward(); return; } // поки надсилається, лишаємось тут
      show(n);
    };
    window.addEventListener('popstate', onPop);
    return () => { window.removeEventListener('popstate', onPop); window.history.scrollRestoration = restoration; };
  }, []);

  useEffect(() => { if (step === LAST) setEditing(false); }, [step]);
  useEffect(() => {
    if (!ready || status === 'done') return;
    try { sessionStorage.setItem(SAVE_KEY, JSON.stringify({ car, step, custom })); } catch { /* сховище недоступне */ }
  }, [car, step, custom, ready, status]);

  // Новий крок починається з його заголовка, а не з середини сторінки
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    const stuck = stage.current && getComputedStyle(stage.current).position === 'sticky';
    const top = window.innerWidth > 900 ? 90 : stuck ? 61 + stage.current.offsetHeight + 8 : 70;
    const y = Math.max(0, panel.current.getBoundingClientRect().top + window.scrollY - top);
    if (window.scrollY > y) {
      if (window.__lenis) window.__lenis.scrollTo(y, { immediate: true });
      else window.scrollTo(0, y);
    }
    heading.current?.focus({ preventScroll: true });
  }, [step, status]);

  const go = (n) => {
    if (busy.current || n === step) return; // поки заявка надсилається, крок не міняємо: відповідь має з’явитися перед людиною
    window.history.pushState({ ...window.history.state, dreamStep: n, dreamFrom: step }, '');
    show(n);
  };
  // «Назад» і «До контактів»: якщо туди ж веде й кнопка браузера — повертаємось нею, без зайвих записів в історії
  const back = (n) => {
    if (busy.current || leaving.current) return;
    if (window.history.state?.dreamFrom === n) { leaving.current = true; window.history.back(); return; }
    window.history.replaceState({ ...window.history.state, dreamStep: n }, '');
    show(n);
  };
  const edit = (n) => { setEditing(true); go(n); };
  const set = (key) => (value) => { setCar((c) => ({ ...c, [key]: value })); if (status === 'failed') setStatus('idle'); };
  const person = (key) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setWho((w) => ({ ...w, [key]: value }));
    setErrors((x) => ({ ...x, [key]: '' }));
    if (status === 'failed') setStatus('idle');
  };
  const pickMake = (make, own = false) => { setCustom(own); setCar((c) => ({ ...c, make, model: make === c.make ? c.model : '' })); };
  const toggle = (o) => setCar((c) => ({ ...c, options: c.options.includes(o) ? c.options.filter((x) => x !== o) : EXTRAS.filter((x) => x === o || c.options.includes(x)) }));
  const reset = () => {
    setCar(EMPTY_CAR); setCustom(false);
    window.history.replaceState({ ...window.history.state, dreamStep: 0, dreamFrom: null }, '');
    show(0);
  };

  const send = async () => {
    if (busy.current || Date.now() - arrived.current < 700) return;
    const bad = {};
    if (!who.name.trim()) bad.name = 'Вкажіть, як до вас звертатися.';
    if (!normPhone(who.phone)) bad.phone = 'Вкажіть телефон, наприклад +380501234567. Іноземний номер — з кодом країни (+48…).';
    if (!who.consent) bad.consent = 'Без цієї згоди ми не можемо прийняти заявку.';
    setErrors(bad);
    const first = Object.keys(bad)[0];
    if (first) {
      const field = document.getElementById(`dream-${first}`);
      field?.focus({ preventScroll: true });
      field?.scrollIntoView({ block: 'center' });
      return;
    }
    busy.current = true;
    if (status !== 'failed') setProblem(null);
    setStatus('sending');
    let ok = false;
    let message = '';
    if (LEAD_API) {
      const stop = new AbortController();
      const timer = setTimeout(() => stop.abort(), 20000);
      try {
        const res = await fetch(`${LEAD_API}/config`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...car, ...who }), signal: stop.signal });
        const data = await res.json().catch(() => ({}));
        ok = res.ok && data.sent === true; // дякуємо лише коли Telegram прийняв повідомлення
        message = data.message || '';
      } catch { /* мережі немає або сервер не відповів */ }
      clearTimeout(timer);
    }
    busy.current = false;
    setProblem(message);
    moved.current = ok;
    setStatus(ok ? 'done' : 'failed');
    if (ok) {
      setWho((w) => ({ ...w, consent: false })); // щоб після «назад» заявку не надіслали вдруге ненароком
      trackLead('dream', { lead_source_page: 'Зберіть авто мрії' });
      try { sessionStorage.removeItem(SAVE_KEY); } catch { /* сховище недоступне */ }
    }
  };

  const submit = (e) => {
    e.preventDefault();
    if (step === LAST) send(); else if (editing) back(LAST); else go(step + 1);
  };

  useEffect(() => {
    if (status === 'failed') document.getElementById('dream-failed')?.scrollIntoView({ block: 'center' });
  }, [status]);

  const color = COLORS.find(([name]) => name === car.color)?.[1] || ANY_PAINT;
  const brand = BRANDS.find((b) => b.name === car.make);
  const done = status === 'done';
  const sending = status === 'sending';
  const loose = !done && TYPING.includes(step);
  const title = headline(car);
  const models = [...new Set([...(brand?.models || []).map((m) => m.name.replace(`${brand.name} `, '')), ...modelsWithPhoto(car.make)])];
  const photo = findPhoto(car.make, car.model);
  // Після вибору моделі кнопкою показуємо авто (на телефоні воно могло лишитися вище екрана)
  const pickModel = (name) => {
    set('model')(name);
    if (name) setTimeout(() => stage.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60);
  };

  return (
    <section className={`${s.root} ${done ? '' : s.withBar}`}>
      <div className="container">
        <div className={s.head}>
          <h1>Зберіть авто мрії</h1>
          <p>Опишіть авто, а менеджер скаже, що реально підібрати. Потрібні лише ім’я й телефон.</p>
        </div>
        <div className={s.layout}>
          <figure className={`${s.stage} ${photo ? s.plain : ''} ${loose ? s.loose : ''}`} ref={stage}>
            {photo ? (
              <>
                <strong className={s.carName}>{photo.make} {photo.model}</strong>
                <CarPhoto key={photo.src} photo={photo} paint={car.color ? color : null} base={BASE} />
                <figcaption>
                  Фото для прикладу: диски й комплектація можуть відрізнятися
                  <small><a href={photo.page} {...EXT}>Фото: {photo.author}</a>, <a href={photo.licenseUrl} {...EXT}>{photo.license}</a>; фон прибрано, колір змінюється</small>
                </figcaption>
              </>
            ) : (
              <>
                <DreamDrawing body={car.body} paint={color} wheels={car.wheels || WHEELS[0]} interior={SEAT[car.interior]} label={`Схема авто: ${title}. Диски: ${car.wheels || 'не важливо'}.`} />
                <figcaption>Схематичний малюнок, не фото конкретного авто</figcaption>
              </>
            )}
          </figure>

          <div className={s.panel} ref={panel}>
            {done ? (
              <div className={s.done} role="status">
                <h2 ref={heading} tabIndex={-1}>Дякуємо, {who.name.trim()}!</h2>
                <p>Заявку отримано. {ANSWER[who.method]} на номер {normPhone(who.phone)} у робочий час ({SITE.hours.split(',')[0]}). Це заявка на підбір, а не замовлення.</p>
                <WriteNow car={car} method={who.method} />
                <h3>Ваш вибір</h3>
                <Summary car={car} all />
                <div className={s.actions}>
                  <button type="button" className="btn" onClick={reset}>Зібрати ще одне</button>
                  <a className="btn" href={`${BASE}/`}>На головну</a>
                </div>
              </div>
            ) : (
              <form onSubmit={submit} noValidate>
                <div className={s.top}>
                  <button type="button" className={`${s.back} ${step === 0 ? s.gone : ''}`} onClick={() => back(step - 1)} disabled={step === 0 || sending}>‹ Назад</button>
                  <span>Крок {step + 1} з {STEPS.length}</span>
                </div>
                <div className={s.dots}>
                  {STEPS.map((name, i) => <button key={name} type="button" className={i <= step ? s.on : undefined} aria-current={i === step ? 'step' : undefined} aria-label={`Крок ${i + 1}: ${name}`} onClick={() => go(i)} disabled={sending} />)}
                </div>
                <h2 ref={heading} tabIndex={-1}>{STEPS[step]}</h2>
                <fieldset className={s.lock} disabled={sending}>

                {step === 0 && (
                  <div className={s.tiles} role="group" aria-label="Тип кузова">
                    <button type="button" className={s.tile} aria-pressed={!car.body} onClick={() => set('body')('')}><b className={s.question}>?</b><span>Ще не знаю</span></button>
                    {BODIES.map((b) => (
                      <button key={b} type="button" className={s.tile} aria-pressed={car.body === b} onClick={() => set('body')(car.body === b ? '' : b)}>
                        <DreamDrawing body={b} mini />
                        <span>{b}</span>
                      </button>
                    ))}
                  </div>
                )}

                {step === 1 && (
                  <>
                    <div className={s.group} role="group" aria-label="Марка">
                      <h3>Марка</h3>
                      <div className={s.chips}>
                        <Chip on={!car.make && !custom} onClick={() => pickMake('')}>Ще не знаю</Chip>
                        {POPULAR.map((m) => <Chip key={m} on={!custom && car.make === m} onClick={() => pickMake(car.make === m ? '' : m)}>{m}</Chip>)}
                      </div>
                      <select className={s.field} aria-label="Інші марки" value={custom ? OTHER : REST.includes(car.make) ? car.make : ''}
                        onChange={(e) => (e.target.value === OTHER ? pickMake('', true) : pickMake(e.target.value))}>
                        <option value="">Інші марки…</option>
                        {REST.map((m) => <option key={m} value={m}>{m}</option>)}
                        <option value={OTHER}>Немає в списку (впишу)</option>
                      </select>
                      {custom && <input className={s.field} type="text" aria-label="Ваша марка" placeholder="Напишіть марку" maxLength={40} value={car.make} onChange={(e) => set('make')(e.target.value)} />}
                    </div>
                    <div className={s.group}>
                      <h3><label htmlFor="dream-model">Модель</label></h3>
                      {models.length > 0 && (
                        <div className={s.chips}>
                          {models.map((name) => <Chip key={name} on={car.model === name} onClick={() => pickModel(car.model === name ? '' : name)}>{name}</Chip>)}
                        </div>
                      )}
                      <input id="dream-model" className={s.field} type="text" placeholder="Напишіть модель або пропустіть" maxLength={60} value={car.model} onChange={(e) => set('model')(e.target.value)} />
                    </div>
                  </>
                )}

                {step === 2 && (
                  <>
                    <div className={s.group} role="group" aria-label="Колір">
                      <h3>Колір</h3>
                      <div className={s.swatches}>
                        {[['', ''], ...COLORS].map(([name, hex]) => (
                          <button key={name || 'any'} type="button" className={s.swatch} aria-pressed={car.color === name} onClick={() => set('color')(name)}>
                            <i className={name ? undefined : s.anyColor} style={name ? { background: hex } : undefined} />
                            <span>{name || 'Не важливо'}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className={s.group} role="group" aria-label="Диски">
                      <h3>Диски</h3>
                      <div className={s.wheels}>
                        {['', ...WHEELS].map((w) => (
                          <button key={w || 'any'} type="button" className={s.tile} aria-pressed={car.wheels === w} onClick={() => set('wheels')(w)}>
                            {w ? <WheelIcon type={w} /> : <b className={s.question}>?</b>}
                            <span>{w || 'Не важливо'}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                {step === 3 && (
                  <>
                    <Pick title="Пальне" options={FUELS} value={car.fuel} onPick={set('fuel')} />
                    <Pick title="Привід" options={DRIVES} value={car.drive} onPick={set('drive')} />
                    <Pick title="Коробка" options={GEARS} value={car.gear} onPick={set('gear')} />
                    <Pick title="Рік випуску" options={YEARS_FROM} value={car.year} onPick={set('year')} label={(y) => `від ${y}`} />
                    <Pick title="Пробіг" options={KM_TO} value={car.km} onPick={set('km')} label={km} />
                  </>
                )}

                {step === 4 && (
                  <>
                    <div className={s.group} role="group" aria-label="Опції">
                      <h3>Що має бути в авто</h3>
                      <div className={s.chips}>
                        <Chip on={!car.options.length} onClick={() => set('options')([])}>Не важливо</Chip>
                        {EXTRAS.map((o) => <Chip key={o} on={car.options.includes(o)} onClick={() => toggle(o)}>{o}</Chip>)}
                      </div>
                    </div>
                    <Pick title="Колір салону" options={INTERIORS} value={car.interior} onPick={set('interior')} />
                    <div className={s.group}>
                      <h3><label htmlFor="dream-note">Ще побажання</label></h3>
                      <textarea id="dream-note" className={s.field} rows={3} maxLength={600} placeholder="Комплектація, двигун чи будь-що важливе для вас" value={car.note} onChange={(e) => set('note')(e.target.value)} />
                    </div>
                  </>
                )}

                {step === LAST && (
                  <>
                    <div className={s.group}>
                      <h3><label htmlFor="dream-name">Ім’я</label></h3>
                      <input id="dream-name" className={s.field} type="text" autoComplete="name" placeholder="Ваше ім’я" maxLength={80} value={who.name} onChange={person('name')} aria-invalid={!!errors.name} aria-describedby={errors.name ? 'dream-name-error' : undefined} />
                      {errors.name && <p className={s.error} id="dream-name-error" role="alert">{errors.name}</p>}
                    </div>
                    <div className={s.group}>
                      <h3><label htmlFor="dream-phone">Телефон</label></h3>
                      <input id="dream-phone" className={s.field} type="tel" autoComplete="tel" placeholder="+380XXXXXXXXX" maxLength={24} value={who.phone} onChange={person('phone')} aria-invalid={!!errors.phone} aria-describedby={errors.phone ? 'dream-phone-error' : undefined} />
                      {errors.phone && <p className={s.error} id="dream-phone-error" role="alert">{errors.phone}</p>}
                    </div>
                    <Pick title="Як з вами зв’язатися" options={METHODS} value={who.method} any="" onPick={(method) => setWho((w) => ({ ...w, method }))} />
                    <input className={s.trap} name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={who.website} onChange={person('website')} />
                    <label className={s.consent}>
                      <input id="dream-consent" type="checkbox" checked={who.consent} onChange={person('consent')} aria-invalid={!!errors.consent} aria-describedby={errors.consent ? 'dream-consent-error' : undefined} />
                      <span>Погоджуюсь на обробку мого імені, телефону й побажань із заявки, щоб менеджер зв’язався зі мною щодо неї</span>
                    </label>
                    {errors.consent && <p className={s.error} id="dream-consent-error" role="alert">{errors.consent}</p>}
                    <p className={s.fine}>Це заявка на підбір, а не замовлення. Колір, диски й опції — побажання: що з цього реально знайти, скаже менеджер.</p>
                    {(status === 'failed' || (sending && problem !== null)) && ( // під час повторної спроби блок лишається, щоб сторінка не стрибала
                      <div className={s.failed} id="dream-failed" role="alert">
                        <b>Не вдалося надіслати заявку</b>
                        <p>{problem || 'Зателефонуйте нам або напишіть — ваш вибір лишився на сторінці.'}</p>
                        <Contacts car={car} />
                      </div>
                    )}
                    <div className={s.optional}>
                      <p className={s.optionalTitle}>Необов’язково</p>
                      <Pick title="Звідки приганяти" options={SOURCES} value={car.country} onPick={set('country')} any="Порадьте" />
                      <Pick title="Орієнтовний бюджет на все" options={BUDGETS} value={car.budget} onPick={set('budget')} any="Поки не знаю" />
                    </div>
                    <details className={s.review}>
                      <summary>Ваш вибір: переглянути</summary>
                      <Summary car={car} onEdit={edit} />
                    </details>
                  </>
                )}
                {step < LAST && !editing && <button type="button" className={s.skip} onClick={() => go(LAST)}>Досить, залишити телефон →</button>}
                </fieldset>

                <div className={s.bar}>
                  <div className={s.barIn}>
                    <p aria-live="polite">{title}</p>
                    <button type="submit" className="btn btn-fire" disabled={sending}>
                      {step < LAST ? (editing ? 'До контактів' : 'Далі') : sending ? 'Надсилаємо…' : 'Надіслати заявку'}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </div>
        </div>
        <noscript><p className={s.fine}>Щоб зібрати авто, увімкніть JavaScript або зателефонуйте нам: {SITE.phoneLabel}.</p></noscript>
      </div>
    </section>
  );
}

export default function DreamCarPage() {
  return (
    <>
      <Motion />
      <Header home={false} />
      <main id="top"><Configurator /></main>
      <Footer />
    </>
  );
}
