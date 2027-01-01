import TransitPage from '@/components/TransitPage';
import { crumbsLd } from '@/lib/seo';

const title = 'Авто в дорозі в Україну — купити з доставкою | Urban Auto';
const description = 'Авто, які вже їдуть до України: фото, ціна, характеристики. Маєте своє авто в дорозі — виставте його на продаж самі за кілька хвилин.';

export const metadata = {
  title, description,
  alternates: { canonical: '/avto-v-dorozi/' },
  openGraph: { type: 'website', locale: 'uk_UA', siteName: 'Urban Auto', title, description, url: '/avto-v-dorozi/', images: ['/img/og.png'] },
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbsLd([['Авто в дорозі', '/avto-v-dorozi/']])) }} />
      <TransitPage />
    </>
  );
}
