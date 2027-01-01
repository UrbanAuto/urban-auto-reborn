'use client';
import Motion from './Motion';
import Header from './Header';
import KoreaSearch from './KoreaSearch';
import { Footer } from './Sections';
import { KOREA_BLOCKS, KOREA_FAQ } from '@/lib/koreaText';

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';

export default function KoreaPage() {
  return (
    <>
      <Motion />
      <Header home={false} />
      <main className="page-top">
        <section className="section" style={{ paddingTop: 0 }}>
          <div className="container">
            <nav className="crumbs" aria-label="Навігація"><a href={`${BASE}/`}>Головна</a> / <span>Авто з Кореї</span></nav>
            <h1 className="h2">Авто з Кореї <span className="grad">під ключ</span></h1>
            <p className="lead" style={{ marginBottom: 28 }}>Hyundai, Kia, Genesis та європейські марки з корейського ринку. Оберіть параметри, а доставку й розмитнення порахуємо для конкретного авто.</p>
            <KoreaSearch />
            <div className="seo-page k-text">
              <details className="more"><summary>Детальніше про авто з Кореї</summary>
                {KOREA_BLOCKS.map((b) => (
                  <section key={b.h}>
                    <h2>{b.h}</h2>
                    <ul>{b.list.map((t) => <li key={t}>{t}</li>)}</ul>
                  </section>
                ))}
                <section>
                  <h2>Часті питання</h2>
                  {KOREA_FAQ.map((q) => <details key={q.q}><summary>{q.q}</summary><p>{q.a}</p></details>)}
                </section>
              </details>
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}
