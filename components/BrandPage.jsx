'use client';
import { useMemo } from 'react';
import Motion from './Motion';
import Header from './Header';
import TechCatalog from './TechCatalog';
import TechRequest from './TechRequest';
import { Footer } from './Sections';
import { BRANDS, findBrand, findModel } from '@/lib/brands';
import { brandFaq } from '@/lib/brandFaq';

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';

export function BrandLinks({ skip }) {
  return (
    <ul className="tech-links">
      {BRANDS.filter((b) => b.slug !== skip).map((b) => <li key={b.slug}><a href={`${BASE}/marky/${b.slug}/`}>{b.name}</a></li>)}
    </ul>
  );
}

export default function BrandPage({ brand, model }) {
  const b = brand ? findBrand(brand) : null;
  const m = model ? findModel(brand, model) : null;
  const item = m || b;
  const queries = useMemo(() => {
    if (!b) return null;
    const base = { make: b.make, ...(m ? { model: m.model } : {}) };
    return [['copart', 'Copart', { ...base, platform: 'copart' }], ['iaai', 'IAAI', { ...base, platform: 'iaai' }]];
  }, [brand, model]); // eslint-disable-line

  return (
    <>
      <Motion />
      <Header home={false} />
      <main className="page-top">
        <div className="container seo-page tech-page">
          <nav className="crumbs" aria-label="Навігація">
            <a href={`${BASE}/`}>Головна</a> / {b ? <><a href={`${BASE}/marky/`}>Марки</a> / {m ? <><a href={`${BASE}/marky/${b.slug}/`}>{b.name}</a> / <span>{m.name}</span></> : <span>{b.name}</span>}</> : <span>Марки</span>}
          </nav>
          <h1 className="h2">{item ? `${item.name} з США під ключ` : 'Купити авто з США: марки та моделі'}</h1>
          <p className="lead">{item ? item.intro : 'Оберіть марку, щоб побачити актуальні лоти з аукціонів Copart та IAAI.'}</p>
          {b && !m && b.models && <ul className="tech-links">{b.models.map((x) => <li key={x.slug}><a href={`${BASE}/marky/${b.slug}/${x.slug}/`}>{x.name}</a></li>)}</ul>}
          {queries ? <TechCatalog key={`${brand}/${model}`} queries={queries} /> : <BrandLinks />}
          {item && <TechRequest title={`Підібрати ${item.name} з США`} category={item.name} placeholder={`Наприклад: ${item.name}, від 2020 року, бюджет до $20 000`} />}
          {item && (
            <details className="more"><summary>Детальніше</summary>
              <section>
                <h2>Що перевіряємо в {item.name} ({item.ua}) перед купівлею</h2>
                <ul>{item.check.map((t) => <li key={t}>{t}</li>)}</ul>
              </section>
              <section>
                <h2>Часті питання</h2>
                {brandFaq(b, m).map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
              </section>
            </details>
          )}
          {item && <section><h2>Інші марки</h2><BrandLinks skip={b.slug} /></section>}
        </div>
      </main>
      <Footer />
    </>
  );
}
