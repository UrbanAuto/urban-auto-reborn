import { url } from '@/lib/seo';
import { SEO_PAGES } from '@/lib/seoPages';
import { TECH_PAGES } from '@/lib/techPages';
import { BRANDS } from '@/lib/brands';

export const dynamic = 'force-static';

export default function sitemap() {
  const now = new Date();
  return [
    { url: url('/'), lastModified: now, changeFrequency: 'weekly', priority: 1 },
    { url: url('/catalog/'), lastModified: now, changeFrequency: 'daily', priority: 0.8 },
    { url: url('/avto-z-korei/'), lastModified: now, changeFrequency: 'daily', priority: 0.8 },
    { url: url('/avto-z-kytaiu/'), lastModified: now, changeFrequency: 'daily', priority: 0.8 },
    { url: url('/avto-v-dorozi/'), lastModified: now, changeFrequency: 'daily', priority: 0.8 },
    { url: url('/sold/'), lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: url('/company/'), lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: url('/pro-kompaniiu/'), lastModified: now, changeFrequency: 'monthly', priority: 0.6 },
    { url: url('/tehnika/'), lastModified: now, changeFrequency: 'weekly', priority: 0.8 },
    ...TECH_PAGES.map((p) => ({ url: url(`/tehnika/${p.slug}/`), lastModified: now, changeFrequency: 'daily', priority: 0.7 })),
    { url: url('/marky/'), lastModified: now, changeFrequency: 'weekly', priority: 0.7 },
    ...BRANDS.flatMap((b) => [
      { url: url(`/marky/${b.slug}/`), lastModified: now, changeFrequency: 'daily', priority: 0.7 },
      ...(b.models || []).map((m) => ({ url: url(`/marky/${b.slug}/${m.slug}/`), lastModified: now, changeFrequency: 'daily', priority: 0.6 })),
    ]),
    ...SEO_PAGES.map((p) => ({ url: url(`/${p.slug}/`), lastModified: now, changeFrequency: 'monthly', priority: 0.8 })),
  ];
}
