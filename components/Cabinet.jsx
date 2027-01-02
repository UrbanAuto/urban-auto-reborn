'use client';
import { useCallback, useEffect, useState } from 'react';
import Motion from './Motion';
import Header from './Header';
import AddCar from './AddCar';
import Icon from './Icon';
import { Footer } from './Sections';
import { CITY_HINTS, REGIONS, normPhone } from '@/lib/carForm';
import { changePassword, deleteAccount, getToken, login, logout, me, register, saveProfile, setStatus } from '@/lib/cabinet';

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';
const fmt = (n) => Number(n).toLocaleString('uk-UA');
const dateUa = (d) => new Date(d).toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric' });

function Password({ name, placeholder, autoComplete }) {
  const [show, setShow] = useState(false);
  return (
    <span className="cab-pass">
      <input name={name} type={show ? 'text' : 'password'} placeholder={placeholder} aria-label={placeholder} autoComplete={autoComplete} required minLength={8} maxLength={100} />
      <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Сховати пароль' : 'Показати пароль'}>{show ? 'Сховати' : 'Показати'}</button>
    </span>
  );
}

function ProfileFields({ values = {} }) {
  const [region, setRegion] = useState(values.region || '');
  return (
    <>
      <input name="first" placeholder="Ім’я" aria-label="Ім’я" defaultValue={values.first} autoComplete="given-name" required maxLength={40} />
      <input name="last" placeholder="Прізвище" aria-label="Прізвище" defaultValue={values.last} autoComplete="family-name" required maxLength={40} />
      <input name="phone" className="full" type="tel" placeholder="Телефон +380XXXXXXXXX" aria-label="Телефон" defaultValue={values.phone} autoComplete="tel" required />
      <select name="region" aria-label="Область" value={region} onChange={(e) => setRegion(e.target.value)} required>
        <option value="">Область</option>
        {REGIONS.map((r) => <option key={r} value={r}>{r}</option>)}
      </select>
      <input name="city" placeholder="Місто" aria-label="Місто" defaultValue={values.city} list="cab-cities" required maxLength={60} />
      <datalist id="cab-cities">{(CITY_HINTS[region] || []).map((c) => <option key={c} value={c} />)}</datalist>
    </>
  );
}

const fields = (form) => Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, String(v).trim()]));

/** Виконує дію форми та показує «зачекайте», помилку чи підтвердження. */
function useAction() {
  const [state, setState] = useState({ busy: false, error: '', ok: '' });
  const run = async (action, ok = '') => {
    setState({ busy: true, error: '', ok: '' });
    try { await action(); setState({ busy: false, error: '', ok }); } catch (e) { setState({ busy: false, error: e.message, ok: '' }); }
  };
  return [state, run];
}
const Status = ({ s }) => (<>{s.error && <div className="vin-msg" role="alert">{s.error}</div>}{s.ok && <div className="cab-ok" role="status">{s.ok}</div>}</>);

function Auth({ selling, onDone }) {
  const [tab, setTab] = useState(selling ? 'register' : 'login');
  const [s, run] = useAction();
  const submit = (e) => {
    e.preventDefault();
    const d = fields(e.currentTarget);
    run(async () => {
      if (tab === 'login') await login(d.phone, d.password);
      else await register({ ...d, consent: d.consent === 'on' });
      await onDone();
    });
  };
  return (
    <div className="cab-auth">
      <h1 className="cab-title">{tab === 'login' ? 'Вхід у кабінет' : 'Реєстрація'}</h1>
      {selling && <p className="add-hint">Зареєструйтесь або увійдіть, щоб виставити авто.</p>}
      <div className="cab-tabs">
        <button type="button" className={tab === 'login' ? 'on' : ''} onClick={() => setTab('login')}>Вхід</button>
        <button type="button" className={tab === 'register' ? 'on' : ''} onClick={() => setTab('register')}>Реєстрація</button>
      </div>
      <form className="cab-form" onSubmit={submit} key={tab}>
        {tab === 'login' ? <input name="phone" className="full" type="tel" placeholder="Телефон +380XXXXXXXXX" aria-label="Телефон" autoComplete="tel" required /> : <ProfileFields />}
        <span className="full"><Password name="password" placeholder={tab === 'login' ? 'Пароль' : 'Пароль, від 8 символів'} autoComplete={tab === 'login' ? 'current-password' : 'new-password'} /></span>
        {tab === 'register' && (
          <>
            <input className="cab-hp" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
            <label className="full cab-consent"><input type="checkbox" name="consent" required />Погоджуюсь на обробку моїх персональних даних для публікації оголошення та зв’язку зі мною</label>
          </>
        )}
        <div className="full"><Status s={s} /></div>
        <button className="btn btn-fire full" type="submit" disabled={s.busy}>{s.busy ? 'Зачекайте…' : tab === 'login' ? 'Увійти' : 'Зареєструватися'}</button>
      </form>
    </div>
  );
}

function Profile({ data, reload, onExit }) {
  const [p, runProfile] = useAction();
  const [pw, runPassword] = useAction();
  const [del, runDelete] = useAction();
  const [confirm, setConfirm] = useState(false);
  const [newPhone, setNewPhone] = useState(false); // номер — це логін: для зміни просимо пароль
  const changed = (value) => { const phone = normPhone(value); return Boolean(phone) && phone !== data.user.phone; };
  return (
    <>
      <h1 className="cab-title">Налаштування профілю</h1>
      <form className="cab-form" onChange={(e) => { if (e.target.name === 'phone') setNewPhone(changed(e.target.value)); }} onSubmit={(e) => {
        e.preventDefault();
        const { password, ...d } = fields(e.currentTarget);
        runProfile(async () => {
          if (changed(d.phone) && !password) { setNewPhone(true); throw new Error('Щоб змінити номер, введіть пароль.'); }
          await saveProfile(d, changed(d.phone) ? password : '', data.salt);
          await reload();
          setNewPhone(false);
        }, 'Зміни збережені.');
      }}>
        <ProfileFields values={data.user} />
        {newPhone && <span className="full"><Password name="password" placeholder="Пароль, щоб змінити номер" autoComplete="current-password" /></span>}
        <div className="full"><Status s={p} /></div>
        <button className="btn btn-fire" type="submit" disabled={p.busy}>Застосувати зміни</button>
      </form>

      <h2 className="cab-sub">Зміна паролю</h2>
      <form className="cab-form one" onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const d = fields(form);
        runPassword(async () => {
          if (d.next !== d.again) throw new Error('Нові паролі не збігаються.');
          await changePassword(d.current, d.next, data.salt);
          form.reset();
          await reload();
        }, 'Пароль змінено.');
      }}>
        <Password name="current" placeholder="Поточний пароль" autoComplete="current-password" />
        <Password name="next" placeholder="Новий пароль" autoComplete="new-password" />
        <Password name="again" placeholder="Повторіть новий пароль" autoComplete="new-password" />
        <Status s={pw} />
        <button className="btn btn-fire" type="submit" disabled={pw.busy}>Підтвердити</button>
      </form>

      <div className="cab-exit">
        <button type="button" className="btn" onClick={onExit}>Вийти з профілю</button>
        <button type="button" className="btn cab-danger" onClick={() => setConfirm(!confirm)}>Видалити акаунт</button>
      </div>
      {confirm && (
        <form className="cab-form one cab-confirm" onSubmit={(e) => { e.preventDefault(); const d = fields(e.currentTarget); runDelete(async () => { await deleteAccount(d.password, data.salt); window.location.href = `${BASE}/`; }); }}>
          <p>Акаунт, усі ваші авто й фото буде видалено назавжди. Щоб підтвердити, введіть пароль.</p>
          <Password name="password" placeholder="Пароль" autoComplete="current-password" />
          <Status s={del} />
          <button className="btn cab-danger" type="submit" disabled={del.busy}>Так, видалити назавжди</button>
        </form>
      )}
    </>
  );
}

function Cars({ title, cars, reload, actions, empty }) {
  const [s, run] = useAction();
  return (
    <>
      <h1 className="cab-title">{title}</h1>
      <Status s={s} />
      {!cars.length && <div className="empty">{empty}</div>}
      {cars.map((c) => (
        <article className="cab-car" key={c.id}>
          {c.photos[0] ? <img src={c.photos[0]} alt="" loading="lazy" /> : <i />}
          <div>
            <h3>{c.make} {c.model} {c.year}</h3>
            <b>${fmt(c.price)}</b>
            <small>№ {c.id} · {c.status === 'pending' || c.status === 'rejected' ? 'надіслано' : 'опубліковано'} {dateUa(c.published)}{c.status === 'removed' ? ' · знято менеджером' : ''}</small>
            {c.status === 'pending' && <small><br /><strong>🕓 На перевірці.</strong> З’явиться на сайті після схвалення.</small>}
            {c.status === 'rejected' && <small><br /><strong>✕ Відхилено.</strong> Щоб дізнатися причину, напишіть менеджеру.</small>}
            {['active', 'sold', 'archived'].includes(c.status) && (
              <div className="cab-car-btns">
                {actions.map(([status, label]) => <button key={status} type="button" className="btn btn-sm" disabled={s.busy} onClick={() => run(async () => { await setStatus(c.id, status); await reload(); })}>{label}</button>)}
              </div>
            )}
          </div>
        </article>
      ))}
    </>
  );
}

export default function Cabinet() {
  const [data, setData] = useState(undefined); // undefined — перевіряємо, null — не увійшов
  const [view, setView] = useState('profile'); // profile | mine | sold | archive | add
  const [selling, setSelling] = useState(false);
  const [sent, setSent] = useState(false); // щойно надіслали оголошення
  const [problem, setProblem] = useState('');

  const reload = useCallback(async () => {
    try { setData(await me()); setProblem(''); } catch (e) {
      if (e.status !== 401) setProblem(e.message);
      setData(null);
    }
  }, []);

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const sell = query.has('sell');
    setSelling(sell);
    if (sell) setView('add');
    if (query.has('sent')) { setSent(true); setView('mine'); window.history.replaceState(null, '', window.location.pathname); }
    if (getToken()) reload(); else setData(null);
  }, [reload]);

  // після входу та при зміні розділу — на початок сторінки
  const signedIn = Boolean(data);
  useEffect(() => { window.scrollTo(0, 0); window.__lenis?.scrollTo(0, { immediate: true }); }, [view, signedIn]);
  const open = (v) => { setSent(false); setView(v); };
  const exit = async () => { await logout(); setData(null); setView('profile'); setSelling(false); };

  const cars = data?.cars || [];
  const sold = cars.filter((c) => c.status === 'sold');
  const archive = cars.filter((c) => c.status === 'archived' || c.status === 'removed');
  const active = cars.filter((c) => c.status === 'active');
  const mine = cars.filter((c) => ['pending', 'rejected', 'active'].includes(c.status));
  const item = (id, icon, label, count) => (
    <button type="button" className={view === id ? 'on' : ''} onClick={() => open(id)}><Icon name={icon} size={18} />{label}{count !== undefined && <em>{count}</em>}</button>
  );

  return (
    <>
      <Motion />
      <Header home={false} />
      <main className="page-top">
        <section className="section tight" style={{ paddingTop: 0 }}>
          <div className="container">
            {data === undefined && <div className="empty">Завантажуємо…</div>}
            {data === null && <>{problem && <div className="vin-msg">{problem}</div>}<Auth selling={selling} onDone={reload} /></>}
            {data && view === 'add' && <AddCar onCancel={() => open('profile')} />}
            {data && view !== 'add' && (
              <div className="cab-grid">
                <aside className="cab-side">
                  <p>Привіт, <b>{data.user.first}</b></p>
                  {item('profile', 'key', 'Налаштування профілю')}
                  {item('mine', 'doc', 'Мої оголошення', mine.length)}
                  {item('sold', 'car', 'Продані автомобілі', sold.length)}
                  {item('archive', 'box', 'Архівні автомобілі', archive.length)}
                  <button type="button" className="btn btn-fire cab-sell" onClick={() => open('add')}>+ Продати авто</button>
                  {active.length > 0 && <a href={`${BASE}/avto-v-dorozi/?mine=1`}>Ваші авто на сайті: {active.length} →</a>}
                </aside>
                <div className="cab-main">
                  {view === 'profile' && <Profile data={data} reload={reload} onExit={exit} />}
                  {view === 'mine' && (
                    <>
                      {sent && <p className="cab-ok" role="status">{cars.some((c) => c.status === 'pending') ? '✓ Оголошення надіслано на перевірку. Воно з’явиться на сайті після схвалення.' : '✓ Оголошення опубліковане.'}</p>}
                      <Cars title="Мої оголошення" cars={mine} reload={reload} actions={[['sold', 'Авто продано'], ['archived', 'Прибрати в архів']]} empty="Тут з’являться ваші оголошення." />
                    </>
                  )}
                  {view === 'sold' && <Cars title="Продані автомобілі" cars={sold} reload={reload} actions={[['archived', 'В архів'], ['active', 'Повернути на сайт']]} empty="Проданих авто ще немає." />}
                  {view === 'archive' && <Cars title="Архівні автомобілі" cars={archive} reload={reload} actions={[['active', 'Опублікувати знову'], ['sold', 'Продано']]} empty="В архіві порожньо." />}
                </div>
              </div>
            )}
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
