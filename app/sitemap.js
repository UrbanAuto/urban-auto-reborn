import { url } from '@/lib/seo';
import { SEO_PAGES } from '@/lib/seoPages';
import { TECH_PAGES } from '@/lib/techPages';
import { BRANDS } from '@/lib/brands';

export const dynamic = 'force-static';

// lastmod навмисно немає: Google зважає лише на правдиві дати, а збірка йде щодня
export default function sitemap() {
  return [
    { url: url('/'), changeFrequency: 'weekly', priority: 1 },
    { url: url('/catalog/'), changeFrequency: 'daily', priority: 0.8 },
    { url: url('/avto-z-korei/'), changeFrequency: 'daily', priority: 0.8 },
    { url: url('/avto-z-kytaiu/'), changeFrequency: 'daily', priority: 0.8 },
    { url: url('/avto-v-dorozi/'), changeFrequency: 'daily', priority: 0.8 },
    { url: url('/zibraty-avto/'), changeFrequency: 'monthly', priority: 0.6 },
    { url: url('/sold/'), changeFrequency: 'monthly', priority: 0.5 },
    { url: url('/company/'), changeFrequency: 'monthly', priority: 0.5 },
    { url: url('/pro-kompaniiu/'), changeFrequency: 'monthly', priority: 0.6 },
    { url: url('/tehnika/'), changeFrequency: 'weekly', priority: 0.8 },
    ...TECH_PAGES.map((p) => ({ url: url(`/tehnika/${p.slug}/`), changeFrequency: 'daily', priority: 0.7 })),
    { url: url('/en/jet-skis/'), changeFrequency: 'daily', priority: 0.7 },
    { url: url('/marky/'), changeFrequency: 'weekly', priority: 0.7 },
    ...BRANDS.flatMap((b) => [
      { url: url(`/marky/${b.slug}/`), changeFrequency: 'daily', priority: 0.7 },
      ...(b.models || []).map((m) => ({ url: url(`/marky/${b.slug}/${m.slug}/`), changeFrequency: 'daily', priority: 0.6 })),
    ]),
    ...SEO_PAGES.map((p) => ({ url: url(`/${p.slug}/`), changeFrequency: 'monthly', priority: 0.8 })),
  ];
}
