import TechPage from '@/components/TechPage';
import { TECH_PAGES, TECH_FAQ } from '@/lib/techPages';
import { url } from '@/lib/seo';

export const dynamicParams = false;
export function generateStaticParams() { return TECH_PAGES.map((p) => ({ cat: p.slug })); }

const find = (slug) => TECH_PAGES.find((p) => p.slug === slug);

export async function generateMetadata({ params }) {
  const p = find((await params).cat);
  const path = `/tehnika/${p.slug}/`;
  return {
    title: p.title, description: p.description, alternates: { canonical: path, ...(p.en ? { languages: { uk: path, en: p.en } } : {}) },
    openGraph: { type: 'website', locale: 'uk_UA', siteName: 'Urban Auto', title: p.title, description: p.description, url: path, images: ['/img/og.png'] },
  };
}

export default async function Page({ params }) {
  const p = find((await params).cat);
  const ld = [
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: (p.faq || TECH_FAQ).map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Головна', item: url('/') },
      { '@type': 'ListItem', position: 2, name: 'Спецтехніка', item: url('/tehnika/') },
      { '@type': 'ListItem', position: 3, name: p.nav, item: url(`/tehnika/${p.slug}/`) },
    ] },
  ];
  return (
    <>
      {ld.map((d) => <script key={d['@type']} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(d) }} />)}
      <TechPage slug={p.slug} />
    </>
  );
}
