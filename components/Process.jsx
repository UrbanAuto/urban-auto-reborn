import { STEPS } from '@/lib/data';

/** «Як це працює»: шість коротких кроків без довгої прокрутки. */
export default function Process() {
  return (
    <section className="section process" id="process">
      <div className="container">
        <h2 className="h2" data-reveal>Шлях авто: від підбору до ваших ключів</h2>
        <ol className="steps">
          {STEPS.map((s) => <li key={s.n}><b>{s.n}</b><h3>{s.title}</h3><p>{s.text}</p></li>)}
        </ol>
      </div>
    </section>
  );
}
