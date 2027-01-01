import CatalogPage from '@/components/CatalogPage';
import { crumbsLd } from '@/lib/seo';
import { SOLD_API } from '@/lib/sold';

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
      {/* Список лотів і з’єднання з серверами фото починають вантажитися ще до запуску скриптів */}
      {SOLD_API && <link rel="preload" as="fetch" crossOrigin="anonymous" href={`${SOLD_API}/vehicles?per_page=20&sort=auction_soonest`} />}
      <link rel="preconnect" href="https://vis.iaai.com" />
      <link rel="preconnect" href="https://cs.copart.com" />
      <CatalogPage />
    </>
  );
}
