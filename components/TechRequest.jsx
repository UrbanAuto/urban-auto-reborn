'use client';
import { useState } from 'react';
import { SITE } from '@/lib/data';
import { viberLink, whatsappLink } from '@/lib/contact';
import { trackLead } from '@/lib/analytics';

const LEAD_API = (process.env.NEXT_PUBLIC_LEAD_API || '').replace(/\/+$/, '');

/** Коротка заявка на техніку: ім’я, телефон, що шукати → та сама Telegram-група. */
export default function TechRequest({ category, title = 'Залишити заявку на спецтехніку', placeholder = 'Наприклад: трактор John Deere, бюджет до $20 000' }) {
  const [state, setState] = useState('idle'); // idle | sending | done | error
  const submit = async (e) => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.currentTarget));
    setState('sending');
    try {
      const res = await fetch(`${LEAD_API}/lead`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'order', name: d.name, phone: d.phone, make: category, note: d.note, country: 'США', website: d.website }) });
      if (!res.ok) throw new Error('fail');
      trackLead('tech', { lead_source_page: category });
      setState('done');
    } catch { setState('error'); }
  };
  return (
    <section className="tech-request" id="request">
      <h2>{title}</h2>
      {state === 'done' ? <p className="ask-done"><i>✓</i>Дякуємо! Заявку отримано, менеджер зв’яжеться з вами.</p> : (
        <form className="ask-form" onSubmit={submit}>
          <label>Ім’я<input name="name" required placeholder="Ваше ім’я" autoComplete="name" /></label>
          <label>Телефон<input name="phone" required type="tel" placeholder="+380XXXXXXXXX" autoComplete="tel" pattern="\+?[0-9\s\-\(\)]{10,18}" title="Вкажіть номер у форматі +380XXXXXXXXX" /></label>
          <label>Що шукаєте<textarea name="note" rows="3" placeholder={placeholder} /></label>
          <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: 'absolute', left: '-9999px' }} />
          <button className="btn btn-fire" type="submit" disabled={state === 'sending'}>{state === 'sending' ? 'Надсилаємо…' : 'Надіслати заявку'}</button>
          {state === 'error' && <p className="vin-msg">Не вдалося надіслати. Напишіть нам у месенджер або зателефонуйте.</p>}
        </form>
      )}
      <div className="seo-cta">
        <a className="btn" href={`https://t.me/${SITE.telegram}`} target="_blank" rel="noopener noreferrer">Telegram</a>
        <a className="btn" href={viberLink()}>Viber</a>
        <a className="btn" href={whatsappLink(`Доброго дня! Цікавить ${category}.`)} target="_blank" rel="noopener noreferrer">WhatsApp</a>
        <a className="btn" href={`tel:${SITE.phone}`}>{SITE.phoneLabel}</a>
      </div>
    </section>
  );
}
