import BrandPage from '@/components/BrandPage';
import { BRANDS, findBrand, findModel } from '@/lib/brands';
import { brandFaq } from '@/lib/brandFaq';
import { brandMetadata, brandLd } from '@/lib/brandMeta';

export const dynamicParams = false;
export function generateStaticParams() { return BRANDS.flatMap((b) => (b.models || []).map((m) => ({ brand: b.slug, model: m.slug }))); }

export async function generateMetadata({ params }) {
  const { brand, model } = await params;
  return brandMetadata(findModel(brand, model), `/marky/${brand}/${model}/`);
}

export default async function Page({ params }) {
  const { brand, model } = await params;
  const b = findBrand(brand); const m = findModel(brand, model);
  return (
    <>
      {brandLd(brandFaq(b, m), [[b.name, `/marky/${brand}/`], [m.name, `/marky/${brand}/${model}/`]]).map((d) => <script key={d['@type']} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(d) }} />)}
      <BrandPage brand={brand} model={model} />
    </>
  );
}
