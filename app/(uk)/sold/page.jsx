import SoldPage from '@/components/SoldPage';
import { SOLD_FAQ } from '@/lib/soldFaq';

const title = 'За скільки продано авто на аукціоні США — перевірити по VIN | Urban Auto';
const description = 'Дізнайтеся, за скільки продали авто на Copart чи IAAI: ціна продажу, дата, пробіг і пошкодження за VIN або номером лота. Історія продажу авто з США.';

export const metadata = {
  title, description,
  alternates: { canonical: '/sold/' },
  openGraph: { type: 'website', locale: 'uk_UA', siteName: 'Urban Auto', title, description, url: '/sold/', images: ['/img/og.png'] },
};

export default function Page() {
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: SOLD_FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <SoldPage />
    </>
  );
}
