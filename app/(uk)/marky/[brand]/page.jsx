import BrandPage from '@/components/BrandPage';
import { BRANDS, findBrand } from '@/lib/brands';
import { brandFaq } from '@/lib/brandFaq';
import { brandMetadata, brandLd } from '@/lib/brandMeta';

export const dynamicParams = false;
export function generateStaticParams() { return BRANDS.map((b) => ({ brand: b.slug })); }

export async function generateMetadata({ params }) {
  const b = findBrand((await params).brand);
  return brandMetadata(b, `/marky/${b.slug}/`);
}

export default async function Page({ params }) {
  const b = findBrand((await params).brand);
  return (
    <>
      {brandLd(brandFaq(b), [[b.name, `/marky/${b.slug}/`]]).map((d) => <script key={d['@type']} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(d) }} />)}
      <BrandPage brand={b.slug} />
    </>
  );
}
