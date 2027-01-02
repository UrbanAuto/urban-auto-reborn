'use client';
import { useEffect, useState } from 'react';
import { AUCTIONS, REVIEWS, FAQ, FAQ_TOP, USP, SITE, COMPANY_UA } from '@/lib/data';
import { viberLink, whatsappLink } from '@/lib/contact';
import { Brand } from './Header';
import Icon from './Icon';
import { SEO_PAGES } from '@/lib/seoPages';

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';

export function SoldTeaser() {
  const go = (e) => { e.preventDefault(); const v = new FormData(e.currentTarget).get('q'); window.location.href = `${BASE}/sold/${v ? `?q=${encodeURIComponent(v)}` : ''}`; };
  return (
    <section className="section tight">
      <div className="container">
        <div className="teaser" data-reveal>
          <div>
            <h2 className="h2" style={{ marginBottom: 10 }}>За скільки продали це авто?</h2>
            <p className="lead">Введіть VIN або номер лота Copart чи IAAI — покажемо ціну продажу, дату й локацію.</p>
          </div>
          <form className="vin-form" onSubmit={go}>
            <input name="q" placeholder="VIN чи № лота …" aria-label="VIN або номер лота" autoCapitalize="characters" spellCheck="false" />
            <button type="submit" aria-label="Шукати"><Icon name="search" size={22} /></button>
          </form>
        </div>
      </div>
    </section>
  );
}

/** «Про нас» і «Чому обирають нас» в одному блоці: кожна думка один раз. */
export function About() {
  const s = [['8', '+', 'років досвіду команди'], ['1000', '+', 'реальних пригнаних авто'], ['95', '%', 'клієнтів по рекомендації'], ['62', '%', 'повторні замовлення'], ['100', '%', 'підтримка на кожному етапі']];
  return (
    <section className="section" id="usp">
      <div className="container">
        <h2 className="h2" data-reveal style={{ maxWidth: 820 }}>Купуєте з фото й цифрами, а не наосліп</h2>
        <p className="lead" data-reveal>Перевіряємо лот, веземо, розмитнюємо й показуємо фото на кожному кроці. Ремонт — за бажанням, після оцінки експерта.</p>
        <div className="stats five" data-stagger>
          {s.map(([n, suf, l]) => <div className="stat" key={l}><b data-count={n} data-suffix={suf}>{n}{suf}</b><span>{l}</span></div>)}
        </div>
        <p className="since">Urban Auto в Україні працює з 2023 року.</p>
        <h3 className="h3" data-reveal>Чому з нами спокійніше</h3>
        <div className="usp-grid">
          {USP.map((u) => <div className="usp" key={u.title}><i><Icon name={u.icon} /></i><h4>{u.title}</h4><p>{u.text}</p></div>)}
        </div>
      </div>
    </section>
  );
}

export function SeoText() {
  return (
    <section className="section tight" id="about-service">
      <div className="container" style={{ maxWidth: 900 }}>
        <h2 className="h2" data-reveal>Пригін авто зі США та Європи під ключ у Києві</h2>
        <div className="seo-text">
          <p>Urban Auto приганяє авто зі США та Європи під ключ: підбираємо лот на аукціонах Copart та IAAI, перевіряємо історію за VIN, визначаємо безпечну ставку, організовуємо доставку й розмитнення, а за бажанням відновлюємо авто у власній команді ремонту. Також приганяємо авто з Канади, Кореї та Китаю.</p>
          <details className="more"><summary>Детальніше</summary>
            <p>Ми знаходимося не лише в Україні, а й в Америці: у США працює наша компанія URBAN AUTO LLC (Флорида). Вона перевіряє авто на аукціонах, оплачує покупку, готує документи на експорт та організовує перевезення по США й морем. Приганяємо авто в Україну, Польщу та Чехію.</p>
            <p>Купити авто з Америки чи з Європи вигідніше, коли всі витрати відомі наперед. Тому ми працюємо за договором, узгоджуємо платежі до їх появи, а орієнтовний бюджет можна порахувати в калькуляторі ще до ставки на аукціоні. Середній термін пригону авто — 65–85 днів залежно від аукціону, порту та маршруту.</p>
            <p>Працюємо з бензиновими, дизельними та гібридними авто, а також з електромобілями. Офіс у Києві: Кловський узвіз, 7А, телефон {SITE.phoneLabel}.</p>
          </details>
        </div>
      </div>
    </section>
  );
}

export function Auctions() {
  return (
    <section className="section alt tight" id="auctions">
      <div className="container">
        <h2 className="h2" data-reveal>Де купуємо авто</h2>
        <p className="lead" data-reveal>Провідні майданчики США, Канади, Кореї, Китаю та Європи. Торгуємо від вашого імені.</p>
        <div className="auc-grid">
          {AUCTIONS.map((a) => (
            <div className="auc" key={a.name}><h3>{a.name}</h3><div className="reg">{a.region}</div><p>{a.text}</p></div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function Reviews() {
  return (
    <section className="section tight" id="reviews">
      <div className="container">
        <h2 className="h2" data-reveal>Відгуки клієнтів у Google</h2>
        <div className="rev-grid scroller">
          {REVIEWS.map((r) => (
            <img key={r.img} className="rev-shot" src={`${BASE}/img/reviews/${r.img}.webp`} width="832" height={r.h} loading="lazy"
              alt={`Відгук у Google, 5 зірок. ${r.name}: ${r.text}`} />
          ))}
        </div>
      </div>
    </section>
  );
}

function Question({ f }) {
  return (
    <details>
      <summary>{f.q}</summary>
      <p>{f.a}</p>
      {f.refs && (
        <p className="refs">Офіційні правила: {f.refs.map(([label, href], i) => <a key={href} href={href} target="_blank" rel="noopener noreferrer">[{i + 1}] {label}</a>)}</p>
      )}
    </details>
  );
}

export function Faq() {
  return (
    <section className="section alt tight" id="faq">
      <div className="container faq">
        <div className="faq-side">
          <h2 className="h2 faq-title" data-reveal>Часті питання</h2>
          <aside className="faq-help">
            <b>Не знайшли відповідь?</b>
            <p>Напишіть або зателефонуйте — менеджер відповість.</p>
            <a className="btn btn-fire" href={`https://t.me/${SITE.telegram}`} target="_blank" rel="noopener noreferrer">Написати в Telegram</a>
            <a className="btn" href={`tel:${SITE.phone}`}>{SITE.phoneLabel}</a>
          </aside>
        </div>
        <div className="faq-list">
          {FAQ.slice(0, FAQ_TOP).map((f) => <Question key={f.q} f={f} />)}
          <details className="faq-more">
            <summary>Ще питання</summary>
            <div className="faq-list">{FAQ.slice(FAQ_TOP).map((f) => <Question key={f.q} f={f} />)}</div>
          </details>
        </div>
      </div>
    </section>
  );
}

export function Contacts() {
  return (
    <section className="section tight" id="contacts">
      <div className="container">
        <h2 className="h2" data-reveal>Контакти</h2>
        <p className="lead">Приїжджайте в офіс або напишіть — відповімо протягом 15 хвилин у робочий час. Ми є в Америці, в Україні та в Польщі (Варшава).</p>
        <p className="us-ops">В Україні: {COMPANY_UA.shortName}, ЄДРПОУ {COMPANY_UA.code}. У США: URBAN AUTO LLC (Флорида). <a href={`${BASE}/pro-kompaniiu/`}>Про компанію</a></p>
        <div className="contact-grid">
          <a className="c-card" href={`tel:${SITE.phone}`}><small>Телефон менеджера</small><b>{SITE.phoneLabel}</b></a>
          <div className="c-card">
            <small>Месенджери</small>
            <a className="msg" href={`https://t.me/${SITE.telegram}`} target="_blank" rel="noopener noreferrer"><b>Telegram</b><span>@{SITE.telegram}</span></a>
            <a className="msg" href={viberLink()}><b>Viber</b><span>{SITE.phoneLabel}</span></a>
            <a className="msg" href={whatsappLink()} target="_blank" rel="noopener noreferrer"><b>WhatsApp</b><span>{SITE.phoneLabel}</span></a>
          </div>
          <a className="c-card" href={`mailto:${SITE.email}`}><small>Email</small><b>{SITE.email}</b></a>
          <div className="c-card"><small>Офіс</small><b>{SITE.address}</b></div>
          <div className="c-card"><small>Графік роботи</small><b>Пн–Сб 10:00–19:00</b><span>Неділя — вихідний</span></div>
          <a className="c-card" href={SITE.instagram} target="_blank" rel="noopener noreferrer"><small>Instagram</small><b>@urban_auto_ua</b></a>
          <a className="c-card" href={SITE.tiktok} target="_blank" rel="noopener noreferrer"><small>TikTok</small><b>@urbanautoua</b></a>
          <a className="c-card" href={SITE.mapsLink} target="_blank" rel="noopener noreferrer"><small>Google Карти</small><b>Прокласти маршрут</b><span>Відкрити офіс на карті</span></a>
        </div>
        <div className="map">
          <iframe title="Карта офісу Urban Auto" loading="lazy" allowFullScreen src={SITE.mapEmbed} />
        </div>
      </div>
    </section>
  );
}

export function Footer() {
  return (
    <>
    <FloatingContact />
    <footer className="footer">
      <div className="container footer-in">
        <div className="footer-cols">
          <div className="footer-about">
            <Brand home={false} />
            <span>© Urban Auto · Пригін авто під ключ</span>
          </div>
          <nav className="footer-col" aria-label="Авто">
            <b>Авто</b>
            {SEO_PAGES.map((p) => <a key={p.slug} href={`${BASE}/${p.slug}/`}>{p.nav}</a>)}
            <a href={`${BASE}/avto-z-korei/`}>Авто з Кореї</a>
            <a href={`${BASE}/avto-z-kytaiu/`}>Авто з Китаю</a>
            <a href={`${BASE}/zibraty-avto/`}>Зберіть авто мрії</a>
            <a href={`${BASE}/sold/`}>За скільки продано авто</a>
            <a href={`${BASE}/marky/`}>Усі марки авто</a>
          </nav>
          <nav className="footer-col" aria-label="Спецтехніка">
            <b>Спецтехніка</b>
            <a href={`${BASE}/tehnika/`}>Уся спецтехніка</a>
            <a href={`${BASE}/tehnika/kombainy/`}>Комбайни з США</a>
            <a href={`${BASE}/tehnika/traktory/`}>Трактори з США</a>
            <a href={`${BASE}/tehnika/hidrotsykly/`}>Гідроцикли з США</a>
          </nav>
          <div className="footer-col">
            <b>Контакти</b>
            <a href={`tel:${SITE.phone}`}>{SITE.phoneLabel}</a>
            <a href={`https://t.me/${SITE.telegram}`} target="_blank" rel="noopener noreferrer">Telegram</a>
            <a href={viberLink()}>Viber</a>
            <a href={whatsappLink()} target="_blank" rel="noopener noreferrer">WhatsApp</a>
            <a href={SITE.instagram} target="_blank" rel="noopener noreferrer">Instagram</a>
            <a href={SITE.tiktok} target="_blank" rel="noopener noreferrer">TikTok</a>
            <a href={SITE.mapsLink} target="_blank" rel="noopener noreferrer">Google Карти</a>
          </div>
        </div>
        <p className="footer-legal">
          {COMPANY_UA.shortName}, код ЄДРПОУ {COMPANY_UA.code} · <a href={`${BASE}/pro-kompaniiu/`}>Про компанію</a>
          <br />
          URBAN AUTO LLC · Florida limited liability company, document No. L26000221967 ·{' '}
          7901 4th St N, Ste 300, St. Petersburg, FL 33702, USA ·{' '}
          <a href="mailto:info@urban-auto.com.ua">info@urban-auto.com.ua</a> ·{' '}
          <a href={`${BASE}/company/`}>Company info</a>
        </p>
      </div>
    </footer>
    </>
  );
}

/** Плаваюча кнопка зв'язку на всіх сторінках: Telegram, Viber, WhatsApp, дзвінок. */
function FloatingContact() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return undefined;
    const key = (e) => e.key === 'Escape' && setOpen(false);
    const away = (e) => { if (!e.target.closest?.('.fc')) setOpen(false); };
    document.addEventListener('keydown', key);
    document.addEventListener('click', away);
    return () => { document.removeEventListener('keydown', key); document.removeEventListener('click', away); };
  }, [open]);
  const ext = { target: '_blank', rel: 'noopener noreferrer' };
  return (
    <div className={`fc ${open ? 'open' : ''}`}>
      <div className="fc-menu" role="menu" aria-hidden={!open}>
        <a role="menuitem" tabIndex={open ? 0 : -1} className="fc-tg" href={`https://t.me/${SITE.telegram}`} {...ext}><i>T</i>Telegram</a>
        <a role="menuitem" tabIndex={open ? 0 : -1} className="fc-vb" href={viberLink()}><i>V</i>Viber</a>
        <a role="menuitem" tabIndex={open ? 0 : -1} className="fc-wa" href={whatsappLink()} {...ext}><i>W</i>WhatsApp</a>
        <a role="menuitem" tabIndex={open ? 0 : -1} className="fc-ph" href={`tel:${SITE.phone}`}><i><Icon name="phone" size={16} /></i>Зателефонувати</a>
      </div>
      <button className="fc-btn" type="button" aria-expanded={open} aria-label={open ? 'Закрити меню зв’язку' : 'Зв’язатися з менеджером'} onClick={() => setOpen((v) => !v)}>
        {open ? <span aria-hidden="true">✕</span> : <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /></svg>}
      </button>
    </div>
  );
}
