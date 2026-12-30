// Аналітика: GA4, Meta Pixel, Google Ads. Ідентифікатори беруться зі змінних збірки (GitHub → Variables); без них нічого не вантажиться.
import { visitContact, visitLead } from './visit';

const clean = (v) => (/^[A-Za-z0-9_-]+$/.test(v || '') ? v : '');
export const GA_ID = clean(process.env.NEXT_PUBLIC_GA_ID);
export const META_ID = clean(process.env.NEXT_PUBLIC_META_PIXEL_ID);
export const ADS_ID = clean(process.env.NEXT_PUBLIC_ADS_ID);          // AW-XXXXXXXXXX
export const ADS_LEAD = clean(process.env.NEXT_PUBLIC_ADS_LEAD_LABEL); // мітка конверсії «Заявка»

const gtag = (...a) => { if (typeof window !== 'undefined' && typeof window.gtag === 'function') window.gtag(...a); };
const fb = (...a) => { if (typeof window !== 'undefined' && typeof window.fbq === 'function') window.fbq(...a); };

/** Заявка: клієнт залишив ім’я й телефон (форма підбору, лот, «в дорозі» / «по місцю»). */
export function trackLead(source, extra = {}) {
  visitLead();
  gtag('event', 'generate_lead', { lead_source: source, ...extra });
  if (ADS_ID && ADS_LEAD) gtag('event', 'conversion', { send_to: `${ADS_ID}/${ADS_LEAD}` });
  fb('track', 'Lead', { content_name: source });
}

/** Клієнт натиснув на зв’язок: телефон, пошта, Telegram, Viber, WhatsApp. */
export function trackContact(method) {
  visitContact(method);
  gtag('event', 'contact', { method });
  fb('track', 'Contact', { method });
}

/** Клієнт відкрив лот у каталозі. */
export function trackLot(car) {
  const item = { item_id: String(car.lot || car.id || ''), item_name: `${car.year || ''} ${car.make || ''} ${car.model || ''}`.trim(), item_brand: car.make, price: car.bid || 0 };
  gtag('event', 'view_item', { currency: 'USD', value: car.bid || 0, items: [item] });
  fb('track', 'ViewContent', { content_ids: [item.item_id], content_name: item.item_name, content_type: 'vehicle', value: car.bid || 0, currency: 'USD' });
}
