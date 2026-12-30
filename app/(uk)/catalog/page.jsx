import CatalogPage from '@/components/CatalogPage';
import { crumbsLd } from '@/lib/seo';

export const metadata = {
  title: 'Каталог авто з аукціонів Copart та IAAI — Urban Auto',
  description: 'Усі лоти Copart та IAAI: пошук за маркою, моделлю, VIN чи номером лота, фільтри та сортування. Розрахунок «під ключ» від Urban Auto.',
  alternates: { canonical: '/catalog/' },
  openGraph: { type: 'website', locale: 'uk_UA', siteName: 'Urban Auto', url: '/catalog/', images: ['/img/og.png'], title: 'Каталог авто з аукціонів Copart та IAAI — Urban Auto', description: 'Усі лоти Copart та IAAI: пошук за маркою, моделлю, VIN чи номером лота, фільтри та сортування. Розрахунок «під ключ» від Urban Auto.', url: '/catalog/' },
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbsLd([['Каталог', '/catalog/']])) }} />
      <CatalogPage />
    </>
  );
}
