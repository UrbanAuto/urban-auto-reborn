'use client';
import { useEffect, useRef, useState } from 'react';
import { Brand } from './Header';
import { SOLD_API } from '@/lib/sold';
import { SITE } from '@/lib/data';
import { cardImg } from '@/lib/img';
import { whatsappLink } from '@/lib/contact';
import { trackLead } from '@/lib/analytics';

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';
const LEAD_API = (process.env.NEXT_PUBLIC_LEAD_API || '').replace(/\/+$/, '');

// Сервер віддає пошкодження українською; тут показуємо англійською. Чого немає в списку, того не показуємо
const DAMAGE = {
  'Передня й задня частини': 'Front and rear', 'Обидва боки': 'Both sides', 'Передня ліва частина': 'Front left', 'Передня права частина': 'Front right', 'Задня ліва частина': 'Rear left', 'Задня права частина': 'Rear right',
  'Передня частина': 'Front end', 'Задня частина': 'Rear end', 'Бічна частина': 'Side', 'Горів двигун': 'Engine burn', 'Після пожежі': 'Burn', 'Град': 'Hail', 'По всьому авто': 'All over', 'Затоплення': 'Water / flood', 'Днище': 'Underside',
  'Вандалізм': 'Vandalism', 'Механічні': 'Mechanical', 'Звичайний знос': 'Normal wear', 'Дрібні вм’ятини й подряпини': 'Minor dents and scratches', 'Двигун': 'Engine', 'Електрика': 'Electrical', 'Розукомплектоване': 'Stripped',
  'Після викрадення': 'Theft recovery', 'Вилучене кредитором': 'Repossession', 'Після зіткнення': 'Collision', 'Без пошкоджень': 'None reported', 'Не вказано': 'Not specified',
};
const day = (d) => new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
const name = (c) => `${c.make.replace(/^Yama - /, '')} ${/^(unknown|other)$/i.test(c.model) ? 'jet ski' : c.model}`.replace(/^Othe jet ski/, 'Jet ski');

const BLOCKS = [
  { h: 'What to check before bidding', list: [
    'Engine hours. They matter more than the model year. Auctions often leave them out, so we ask for a photo of the display.',
    'Water damage. If a lot is marked “Water / flood”, water may have reached the engine and electrics. Allow for an engine repair in your budget.',
    'Hull. Photos of the underside should show no cracks, deep gouges or old repairs.',
    'Jet pump. A damaged impeller or wear ring means lost thrust.',
    'Salt water. We look for corrosion in the engine bay and on the fittings.',
    'Completeness: key, seat, display and paperwork. A trailer is included only if the lot says so.',
  ] },
  { h: 'CE marking: read this first if you live in the EU', list: [
    'A jet ski imported into the EU needs CE marking, even if it is used. Models built for the US market may not have it.',
    'Without CE marking the craft has to go through a separate conformity assessment, which takes extra time and money.',
    'That is why we check the builder’s plate before you bid, not after.',
    'If CE marking is missing, we tell you what the assessment involves before you decide.',
  ] },
  { h: 'How it works', list: [
    'You tell us the model, budget and delivery country.',
    'We check the lot and estimate the full cost: auction price and fees, US transport, ocean shipping, taxes and repairs if needed.',
    'You approve the maximum bid. We do not go above it.',
    'We pay for the lot, prepare the title and export documents and arrange shipping.',
    'We handle customs clearance and tax paperwork in the delivery country. The taxes are paid by you, and you approve the estimate before the bid.',
  ] },
  { h: 'When to order', p: ['If you want to ride this summer, start looking in winter. Finding a lot, bidding, shipping and paperwork all take time. We give you the timing for a specific lot before you bid.'] },
];
const FAQ = [
  ['Which countries do you deliver to?', 'Ukraine and European countries, including Poland and the Czech Republic. Tell us your country and we will work out the route and costs for it.'],
  ['How much does it cost in total?', 'It depends on the lot, the route and the taxes in your country. Send us the lot number and we will estimate the total before the auction.'],
  ['Who do I pay?', 'Clients in the EU can pay to the US account of URBAN AUTO LLC, a Florida company. Invoices come only from info@urban-auto.com.ua.'],
  ['Who handles customs and taxes?', 'We handle the paperwork and customs clearance. The taxes are your cost and are included in the estimate you approve before the auction.'],
  ['Is a flooded jet ski worth buying?', 'Only if the price leaves room for engine and electrical repairs. If a working one costs slightly more, we recommend the working one.'],
];

export default function JetSkisEn() {
  const [lots, setLots] = useState({ items: [], loading: true, error: false });
  const [state, setState] = useState('idle'); // idle | sending | done | error
  const note = useRef(null);

  useEffect(() => {
    if (!SOLD_API) { setLots({ items: [], loading: false, error: true }); return undefined; }
    let alive = true;
    fetch(`${SOLD_API}/vehicles?${new URLSearchParams({ type: 'JET SKI', per_page: '40' })}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error('api'))))
      .then((j) => alive && setLots({ items: j.data || [], loading: false, error: false }))
      .catch(() => alive && setLots({ items: [], loading: false, error: true }));
    return () => { alive = false; };
  }, []);

  const ask = (c) => {
    if (note.current) note.current.value = `${c.year} ${name(c)}, ${c.auction} lot ${c.lot}`;
    document.getElementById('request')?.scrollIntoView({ behavior: 'smooth' });
  };
  const submit = async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    setState('sending');
    try {
      const res = await fetch(`${LEAD_API}/lead`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'order', name: d.name, phone: d.phone, make: 'Гідроцикл (клієнт з англійської сторінки)', note: `Країна доставки: ${d.to}. ${d.note}`, country: 'США', website: d.website }) });
      if (!res.ok) throw new Error('fail');
      trackLead('tech', { lead_source_page: 'Jet skis EN' });
      setState('done');
    } catch { setState('error'); }
  };

  return (
    <>
      <header className="header"><div className="container header-in"><Brand home={false} /><a className="btn btn-sm" href={`${BASE}/tehnika/hidrotsykly/`} hrefLang="uk" lang="uk">Українська</a></div></header>
      <main className="page-top">
        <div className="container seo-page tech-page">
          <h1 className="h2">Jet skis from US auctions, delivered to Europe</h1>
          <p className="lead">Sea-Doo, Yamaha WaveRunner, Kawasaki and other jet skis currently listed at US auctions. Pick a lot or tell us the model, budget and country. We check the condition and estimate the full cost before you bid.</p>
          <div className="seo-cta">
            <a className="btn btn-fire" href="#request">Send a request</a>
            <a className="btn" href={whatsappLink('Hello! I am interested in a jet ski from the USA.')} target="_blank" rel="noopener noreferrer">WhatsApp</a>
          </div>
          <div className="tech-catalog">
            {lots.loading && <div className="stage-load" style={{ position: 'relative', height: 80 }}><i /></div>}
            {!lots.loading && lots.items.length === 0 && <div className="empty">{lots.error ? 'The lots could not be loaded.' : 'There are no open lots right now.'} Send a request below and we will look for options.</div>}
            <div className="cars">
              {lots.items.map((c, i) => (
                <article className="car" key={c.id} style={{ cursor: 'default' }}>
                  <div className="car-visual">
                    {c.image && <img src={cardImg(c.image)} alt={name(c)} loading={i < 3 ? 'eager' : 'lazy'} decoding="async" width="640" height="480" className="car-photo" onError={(e) => { if (e.currentTarget.src !== c.image) e.currentTarget.src = c.image; }} />}
                    <span className="badge src">🇺🇸 {c.auction}</span><span className="badge r">{c.year}</span>
                    {c.saleDate && <span className="badge b">Auction {day(c.saleDate)}</span>}
                  </div>
                  <div className="car-body">
                    <h3>{name(c)}</h3>
                    <div className="lot-info">
                      {DAMAGE[c.damage] && <span>Damage: {DAMAGE[c.damage]}</span>}
                      {c.location && <span>{c.location}</span>}
                      {c.lot && <span>Lot {c.lot}</span>}
                    </div>
                    <div className="car-foot">
                      <div className="price"><small>current bid</small>{c.bid > 0 ? <b>${c.bid.toLocaleString('en-US')}</b> : <b className="nobid">none yet</b>}</div>
                      <div className="car-btns"><button type="button" className="btn btn-fire btn-sm" onClick={() => ask(c)}>Ask about it</button></div>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
          <section className="tech-request" id="request">
            <h2>Find me a jet ski</h2>
            {state === 'done' ? <p className="ask-done"><i>✓</i>Thank you! We have your request and will contact you.</p> : (
              <form className="ask-form" onSubmit={submit}>
                <label>Name<input name="name" required placeholder="Your name" autoComplete="name" /></label>
                <label>Phone<input name="phone" required type="tel" placeholder="+48 600 000 000" autoComplete="tel" pattern="\+?[0-9\s\-\(\)]{10,18}" title="Include the country code, for example +48 600 000 000" /></label>
                <label>Delivery country<input name="to" required placeholder="For example: Poland" autoComplete="country-name" /></label>
                <label>What are you looking for?<textarea ref={note} name="note" rows="3" placeholder="For example: Sea-Doo GTI for three people, and your budget" /></label>
                <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: 'absolute', left: '-9999px' }} />
                <button className="btn btn-fire" type="submit" disabled={state === 'sending'}>{state === 'sending' ? 'Sending…' : 'Send request'}</button>
                {state === 'error' && <p className="vin-msg">The request was not sent. Please message us on WhatsApp or call.</p>}
              </form>
            )}
            <div className="seo-cta">
              <a className="btn" href={`https://t.me/${SITE.telegram}`} target="_blank" rel="noopener noreferrer">Telegram</a>
              <a className="btn" href={`tel:${SITE.phone}`}>{SITE.phoneLabel}</a>
              <a className="btn" href={`mailto:${SITE.email}`}>{SITE.email}</a>
            </div>
          </section>
          {BLOCKS.map((b) => <section key={b.h}><h2>{b.h}</h2>{b.p?.map((t) => <p key={t}>{t}</p>)}{b.list && <ul>{b.list.map((t) => <li key={t}>{t}</li>)}</ul>}</section>)}
          <section><h2>Questions and answers</h2>{FAQ.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</section>
          <section><p>© Urban Auto · <a href={`${BASE}/company/`}>Company information</a></p></section>
        </div>
      </main>
    </>
  );
}
