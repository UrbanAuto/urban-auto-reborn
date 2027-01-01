'use client';
import Motion from './Motion';
import Header from './Header';
import SoldSearch from './SoldSearch';
import Showcase from './Showcase';
import { Footer } from './Sections';
import { SOLD_FAQ } from '@/lib/soldFaq';

export default function SoldPage() {
  return (
    <>
      <Motion />
      <Header home={false} />
      <main className="page-top">
        <section className="section" style={{ paddingTop: 0, paddingBottom: 20 }}>
          <div className="container" style={{ maxWidth: 900 }}>
            <h1 className="h2" data-reveal>За скільки продано <span className="grad">авто на аукціоні</span></h1>
            <p className="lead" data-reveal style={{ marginBottom: 30 }}>Введіть VIN або номер лота Copart чи IAAI — покажемо, за скільки продали авто, де був лот і в якому стані.</p>
            <SoldSearch />
            <p className="note">Дані надані сторонніми сервісами й мають інформаційний характер. Ціна продажу не включає збори аукціону, доставку та митні платежі.</p>
            <details className="more"><summary>Детальніше</summary>
              <p>Пошук проданих авто допомагає перевірити історію продажу авто з США перед покупкою: побачити ціну продажу на аукціоні, порівняти її з тим, що просить продавець, і подивитися фото до ремонту.</p>
              <div className="faq">{SOLD_FAQ.map((f) => <details key={f.q}><summary>{f.q}</summary><p>{f.a}</p></details>)}</div>
            </details>
          </div>
        </section>
        <Showcase />
      </main>
      <Footer />
    </>
  );
}
