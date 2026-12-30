import BrandPage from '@/components/BrandPage';
import { crumbsLd } from '@/lib/seo';

const title = 'Купити авто з США за маркою: Toyota, BMW, Tesla, Ford';
const description = 'Марки та моделі авто з аукціонів США: актуальні лоти Copart та IAAI, перевірка по VIN, доставка, розмитнення і ремонт під ключ.';

export const metadata = {
  title, description, alternates: { canonical: '/marky/' },
  openGraph: { type: 'website', locale: 'uk_UA', siteName: 'Urban Auto', title, description, url: '/marky/', images: ['/img/og.png'] },
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbsLd([['Марки', '/marky/']])) }} />
      <BrandPage />
    </>
  );
}
