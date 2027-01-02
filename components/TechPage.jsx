'use client';
import Motion from './Motion';
import Header from './Header';
import TechSearch from './TechSearch';
import TechRequest from './TechRequest';
import TechCards from './TechCards';
import { Footer } from './Sections';
import { TECH_PAGES, TECH_FAQ } from '@/lib/techPages';

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';

export function TechLinks({ skip }) {
  return (
    <ul className="tech-links">
      {TECH_PAGES.filter((x) => x.slug !== skip).map((x) => <li key={x.slug}><a href={`${BASE}/tehnika/${x.slug}/`}>{x.nav}</a></li>)}
    </ul>
  );
}

export default function TechPage({ slug }) {
  const p = TECH_PAGES.find((x) => x.slug === slug);
  return (
    <>
      <Motion />
      <Header home={false} />
      <main className="page-top">
        <div className="container seo-page tech-page">
          <nav className="crumbs" aria-label="Навігація"><a href={`${BASE}/`}>Головна</a> / {p ? <><a href={`${BASE}/tehnika/`}>Спецтехніка</a> / <span>{p.nav}</span></> : <span>Спецтехніка</span>}</nav>
          <h1 className="h2">{p ? p.h1 : 'Спецтехніка з аукціонів США під замовлення'}</h1>
          {p?.en && <p className="lang-switch"><b>Українська</b> / <a href={`${BASE}${p.en}`} hrefLang="en" lang="en">English</a></p>}
          <p className="lead">{p ? p.intro : 'Не лише легкові авто: сільгосптехніка, будівельна техніка, вантажівки, а також мотоцикли, човни та автобудинки. Оберіть категорію, щоб побачити актуальні лоти.'}</p>
          {p ? <TechSearch key={p.slug} page={p} /> : <TechCards />}
          <TechRequest category={p ? p.nav : 'Спецтехніка'} title={p?.requestTitle} placeholder={p?.requestPlaceholder} />
          <details className="more"><summary>Детальніше</summary>
          {p?.blocks?.map((b) => (
            <section key={b.h}>
              <h2>{b.h}</h2>
              {b.p?.map((t) => <p key={t}>{t}</p>)}
              {b.list && <ul>{b.list.map((t) => <li key={t}>{t}</li>)}</ul>}
            </section>
          ))}
          <section>
            <h2>Часті питання</h2>
            {(p?.faq || TECH_FAQ).map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}
          </section>
          </details>
          {p && <section><h2>Інші категорії</h2><TechLinks skip={p.slug} /></section>}
        </div>
      </main>
      <Footer />
    </>
  );
}
