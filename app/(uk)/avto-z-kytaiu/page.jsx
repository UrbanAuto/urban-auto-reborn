import ChinaPage from '@/components/ChinaPage';
import { crumbsLd } from '@/lib/seo';
import { CHINA_FAQ } from '@/lib/chinaText';

const title = 'Авто з Китаю під ключ — пошук і пригін | Urban Auto';
const description = 'Пошук авто з Китаю: BYD, Zeekr, Li Auto, Geely. Електромобілі, гібриди та кросовери. Підберемо авто та порахуємо вартість під ключ.';

export const metadata = {
  title,
  description,
  alternates: { canonical: '/avto-z-kytaiu/' },
  openGraph: { type: 'website', locale: 'uk_UA', siteName: 'Urban Auto', url: '/avto-z-kytaiu/', images: ['/img/og.png'], title, description },
};

const faqLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: CHINA_FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify([crumbsLd([['Авто з Китаю', '/avto-z-kytaiu/']]), faqLd]) }} />
      <ChinaPage />
    </>
  );
}
