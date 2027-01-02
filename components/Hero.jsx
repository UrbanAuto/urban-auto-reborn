'use client';
import { goTo } from '@/lib/scroll';

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';

export default function Hero() {
  return (
    <section className="hero">
      <div className="hero-bg" data-parallax="0.12"><div className="hero-glow g1" /><div className="hero-glow g2" /></div>
      <div className="container hero-in">
        <div className="hero-text">
          <span className="eyebrow hero-intro">Авто зі США · Канади · Європи · Кореї · Китаю</span>
          <h1>
            <span className="line"><span>Приганяємо авто</span></span>{' '}
            <span className="line"><span>з США та Європи</span></span>{' '}
            <span className="line"><span className="grad">під ключ</span></span>
          </h1>
          <p className="hero-sub hero-intro">Рахуємо повну суму ще до ставки на аукціоні. Договір, фото на кожному етапі, авто в Україні за 65–85 днів.</p>
          <div className="hero-cta hero-intro">
            <button className="btn btn-fire" onClick={() => goTo('order')}>Підібрати авто</button>
            <button className="btn btn-quiet" onClick={() => goTo('calc')}>Порахувати вартість</button>
            <a className="btn btn-quiet" href={`${BASE}/zibraty-avto/`}>Зберіть авто мрії →</a>
          </div>
          <p className="hero-where hero-intro">Ми в США (Флорида), в Україні (Київ) і в Польщі (Варшава)</p>
        </div>
        <figure className="hero-photo">
          <img src={`${BASE}/img/hero-alfa.webp`} srcSet={`${BASE}/img/hero-alfa-s.webp 640w, ${BASE}/img/hero-alfa.webp 1100w`} sizes="(max-width: 1024px) 100vw, 540px"
            width="1100" height="880" fetchPriority="high" alt="Alfa Romeo Giulia з США після ремонту в команді Urban Auto" />
          <figcaption>Alfa Romeo Giulia після нашого ремонту</figcaption>
        </figure>
      </div>
    </section>
  );
}
