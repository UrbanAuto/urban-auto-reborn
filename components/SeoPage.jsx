'use client';
import Motion from './Motion';
import Header from './Header';
import Order from './Order';
import Calculator from './Calculator';
import TechCatalog from './TechCatalog';
import { IntentPanel } from './Extras';
import { Footer } from './Sections';
import { SEO_PAGES } from '@/lib/seoPages';
import { SITE } from '@/lib/data';

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';

export default function SeoPage({ slug }) {
  const p = SEO_PAGES.find((x) => x.slug === slug);
  return (
    <>
      <Motion />
      <Header home={false} />
      <main className="page-top">
        <article className="container seo-page">
          <nav className="crumbs" aria-label="Навігація"><a href={`${BASE}/`}>Головна</a> / <span>{p.nav}</span></nav>
          <h1 className="h2">{p.h1}</h1>
          <p className="lead">{p.intro}</p>
          <div className="seo-cta">
            <a className="btn btn-fire" href="#order">Залишити заявку</a>
            {p.calc && <a className="btn" href="#calc">Порахувати вартість</a>}
            <a className="btn" href={`${BASE}/catalog/`}>Каталог лотів</a>
            <a className="btn" href={`https://t.me/${SITE.telegram}`} target="_blank" rel="noopener noreferrer">Написати в Telegram</a>
          </div>
          {p.intent && <IntentPanel kinds={['onsite', 'transit']} source={p.nav} />}
          {p.lots && <section className="tech-page"><h2>Живі лоти з аукціонів</h2><TechCatalog queries={p.lots} /></section>}
          <details className="more"><summary>Детальніше</summary>
          {p.blocks.map((b) => (
            <section key={b.h}>
              <h2>{b.h}</h2>
              {b.p?.map((t) => <p key={t}>{t}</p>)}
              {b.list && <ul>{b.list.map((t) => <li key={t}>{t}</li>)}</ul>}
            </section>
          ))}
          <section>
            <h2>Часті питання</h2>
            {p.faq.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}
          </section>
          </details>
          <section>
            <h2>Читайте також</h2>
            <ul className="seo-links">{SEO_PAGES.filter((x) => x.slug !== p.slug).map((x) => <li key={x.slug}><a href={`${BASE}/${x.slug}/`}>{x.nav}</a></li>)}{p.also?.map(([path, name]) => <li key={path}><a href={`${BASE}${path}`}>{name}</a></li>)}</ul>
          </section>
        </article>
        {p.calc && <Calculator />}
        <Order />
      </main>
      <Footer />
    </>
  );
}
