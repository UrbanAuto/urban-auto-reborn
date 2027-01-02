import '../../globals.css';
import { Manrope } from 'next/font/google';
import { SITE_URL } from '@/lib/seo';
import Analytics from '@/components/Analytics';

// Кореневий layout англійських сторінок для покупців у Європі (<html lang="en">)
const body = Manrope({ subsets: ['latin', 'cyrillic'], variable: '--f-body', display: 'swap' });

export const metadata = {
  metadataBase: new URL(SITE_URL),
  icons: { icon: `${process.env.NEXT_PUBLIC_BASE_PATH || ''}/img/favicon.png` },
};

export const viewport = { themeColor: '#f5f5f7' };

export default function EnLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${body.variable}`}>
      <body>{children}<Analytics /></body>
    </html>
  );
}
