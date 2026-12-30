'use client';
import { useState } from 'react';
import { SITE } from '@/lib/data';
import { contactLink } from '@/lib/contact';
import { trackLead } from '@/lib/analytics';

const LEAD_API = (process.env.NEXT_PUBLIC_LEAD_API || '').replace(/\/+$/, '');

/** Коротка заявка: ім’я, телефон і одне поле. Решту уточнить менеджер. */
export default function Order() {
  const [sent, setSent] = useState(false);
  const [state, setState] = useState('idle'); // idle | sending | done
  const submit = async (e) => {
    e.preventDefault();
    const form = e.currentTarget;
    const d = Object.fromEntries(new FormData(form));
    if (LEAD_API) {
      setState('sending');
      try {
        const res = await fetch(`${LEAD_API}/lead`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'order', name: d.name, phone: d.phone, note: d.note, website: d.website }) });
        if (res.ok) { trackLead('order', { lead_source_page: 'Підбір під замовлення' }); setState('done'); form.reset(); return; }
      } catch { /* запасний варіант нижче: Telegram менеджера */ }
      setState('idle');
    }
    const text = ['Заявка на підбір авто (сайт Urban Auto)', `Ім’я: ${d.name}`, `Телефон: ${d.phone}`, d.note ? `Шукаю: ${d.note}` : null].filter(Boolean).join('\n');
    const link = contactLink(text, 'Заявка на підбір авто');
    if (link.external) window.open(link.href, '_blank', 'noopener');
    else window.location.href = link.href;
    setSent(true);
  };
  return (
    <section className="section alt" id="order">
      <div className="container split">
        <div>
          <h2 className="h2" data-reveal>Опишіть авто — знайдемо краще</h2>
          <p className="lead" data-reveal>Залиште ім’я й телефон. Менеджер уточнить деталі, підбере перевірені варіанти та порахує суму.</p>
        </div>
        <form className="panel" onSubmit={submit}>
          <div className="form-grid">
            <div className="input"><label htmlFor="o-name">Ім’я</label><input id="o-name" name="name" required placeholder="Ваше ім’я" autoComplete="name" /></div>
            <div className="input"><label htmlFor="o-phone">Телефон</label><input id="o-phone" name="phone" required type="tel" placeholder="+380XXXXXXXXX" autoComplete="tel" pattern="\+?[0-9\s\-\(\)]{10,18}" /></div>
            <div className="input full"><label htmlFor="o-note">Яке авто шукаєте?</label><input id="o-note" name="note" placeholder="напр. Toyota RAV4, до $25 000" /></div>
            <input name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: 'absolute', left: '-9999px', opacity: 0 }} />
            <button className="btn btn-fire full" type="submit" disabled={state === 'sending'}>{state === 'sending' ? 'Надсилаємо…' : 'Надіслати заявку менеджеру'}</button>
          </div>
          {state === 'done' && <div className="ok">Дякуємо! Заявку отримано — менеджер зв’яжеться з вами протягом 15 хвилин у робочий час.</div>}
          {sent && state !== 'done' && <div className="ok">Відкрито Telegram із готовою заявкою — натисніть «Надіслати». Якщо цього не сталося — зателефонуйте {SITE.phoneLabel} або напишіть на {SITE.email}.</div>}
        </form>
      </div>
    </section>
  );
}
