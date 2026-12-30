import './globals.css';
import { Space_Grotesk, Manrope } from 'next/font/google';

const display = Space_Grotesk({ subsets: ['latin'], variable: '--f-display', weight: ['500', '700'], display: 'swap' });
const body = Manrope({ subsets: ['latin', 'cyrillic'], variable: '--f-body', display: 'swap' });

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';

export const metadata = { title: 'Сторінку не знайдено — Urban Auto', robots: { index: false, follow: true } };

export default function GlobalNotFound() {
  return (
    <html lang="uk" className={`${display.variable} ${body.variable}`}>
      <body>
        <main className="notfound">
          <img src={`${BASE}/img/logo.png`} alt="Urban Auto" width="96" height="96" />
          <h1 className="h2">Такої сторінки немає</h1>
          <p>Можливо, посилання застаріло. Почніть з одного з цих розділів.</p>
          <p className="notfound-links">
            <a className="btn btn-fire" href={`${BASE}/`}>На головну</a>
            <a className="btn" href={`${BASE}/catalog/`}>Каталог авто</a>
            <a className="btn" href={`${BASE}/tehnika/`}>Техніка</a>
            <a className="btn" href="tel:+380664951570">+380 66 495 15 70</a>
          </p>
        </main>
      </body>
    </html>
  );
}
