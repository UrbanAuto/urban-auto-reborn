import KoreaPage from '@/components/KoreaPage';
import { crumbsLd } from '@/lib/seo';
import { KOREA_FAQ } from '@/lib/koreaText';

const title = 'Авто з Кореї під ключ — пошук і пригін | Urban Auto';
const description = 'Пошук авто з Кореї: Hyundai, Kia, Genesis, BMW. Фільтри за місцями, пальним, роком, пробігом і ціною. Підберемо та порахуємо вартість під ключ.';

export const metadata = {
  title,
  description,
  alternates: { canonical: '/avto-z-korei/' },
  openGraph: { type: 'website', locale: 'uk_UA', siteName: 'Urban Auto', url: '/avto-z-korei/', images: ['/img/og.png'], title, description },
};

const faqLd = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: KOREA_FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify([crumbsLd([['Авто з Кореї', '/avto-z-korei/']]), faqLd]) }} />
      <KoreaPage />
    </>
  );
}
