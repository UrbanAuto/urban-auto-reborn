import '../../globals.css';
import { Space_Grotesk, Manrope } from 'next/font/google';
import { SITE_URL } from '@/lib/seo';
import Analytics from '@/components/Analytics';

// Окремий кореневий layout: сторінка компанії англійською (<html lang="en">)
const display = Space_Grotesk({ subsets: ['latin'], variable: '--f-display', weight: ['500', '700'], display: 'swap' });
const body = Manrope({ subsets: ['latin', 'cyrillic'], variable: '--f-body', display: 'swap' });

const TITLE = 'Company information — URBAN AUTO LLC';
const DESCRIPTION = 'URBAN AUTO LLC, Florida limited liability company, document number L26000221967. U.S. operations of Urban Auto.';

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: `${SITE_URL}/company/` },
  icons: { icon: `${process.env.NEXT_PUBLIC_BASE_PATH || ''}/img/favicon.png` },
  openGraph: { type: 'website', locale: 'en_US', siteName: 'Urban Auto', title: TITLE, description: DESCRIPTION, url: `${SITE_URL}/company/`, images: [`${SITE_URL}/img/og.png`] },
};

export const viewport = { themeColor: '#f5f5f7' };

const LLC = {
  '@context': 'https://schema.org',
  '@type': 'Organization',
  '@id': `${SITE_URL}/company/#llc`,
  name: 'URBAN AUTO LLC',
  legalName: 'URBAN AUTO LLC',
  alternateName: 'Urban Auto',
  url: `${SITE_URL}/company/`,
  logo: `${SITE_URL}/img/logo.png`,
  email: 'info@urban-auto.com.ua',
  telephone: '+380664951570',
  foundingDate: '2026-04-20',
  identifier: { '@type': 'PropertyValue', propertyID: 'Florida Division of Corporations document number', value: 'L26000221967' },
  address: { '@type': 'PostalAddress', streetAddress: '7901 4th St N, Ste 300', addressLocality: 'St. Petersburg', addressRegion: 'FL', postalCode: '33702', addressCountry: 'US' },
  parentOrganization: { '@id': `${SITE_URL}/#organization` },
  sameAs: ['https://www.instagram.com/urban_auto_ua/', 'https://www.tiktok.com/@urbanautoua'],
};

export default function CompanyLayout({ children }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${display.variable} ${body.variable}`}>
      <head>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(LLC) }} />
      </head>
      <body>{children}<Analytics /></body>
    </html>
  );
}
