import SeoPage from '@/components/SeoPage';
import { SEO_PAGES } from '@/lib/seoPages';
import { url } from '@/lib/seo';

export const dynamicParams = false;
export function generateStaticParams() { return SEO_PAGES.map((p) => ({ slug: p.slug })); }

const find = (slug) => SEO_PAGES.find((p) => p.slug === slug);

export async function generateMetadata({ params }) {
  const p = find((await params).slug);
  const path = `/${p.slug}/`;
  return {
    title: p.title,
    description: p.description,
    alternates: { canonical: path },
    openGraph: { type: 'website', locale: 'uk_UA', siteName: 'Urban Auto', title: p.title, description: p.description, url: path, images: ['/img/og.png'] },
  };
}

export default async function Page({ params }) {
  const p = find((await params).slug);
  const ld = [
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: p.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Головна', item: url('/') },
      { '@type': 'ListItem', position: 2, name: p.nav, item: url(`/${p.slug}/`) },
    ] },
  ];
  return (
    <>
      {ld.map((d) => <script key={d['@type']} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(d) }} />)}
      <SeoPage slug={p.slug} />
    </>
  );
}
