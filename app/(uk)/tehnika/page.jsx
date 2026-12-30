import TechPage from '@/components/TechPage';
import { crumbsLd } from '@/lib/seo';

const title = 'Техніка з США під замовлення: мотоцикли, човни, трактори';
const description = 'Мотоцикли, човни, гідроцикли, трактори, вантажівки, будівельна техніка та автобудинки з аукціонів США. Актуальні лоти та пригін.';

export const metadata = {
  title, description, alternates: { canonical: '/tehnika/' },
  openGraph: { type: 'website', locale: 'uk_UA', siteName: 'Urban Auto', title, description, url: '/tehnika/', images: ['/img/og.png'] },
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbsLd([['Техніка', '/tehnika/']])) }} />
      <TechPage />
    </>
  );
}
