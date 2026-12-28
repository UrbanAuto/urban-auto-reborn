import { url } from '@/lib/seo';
import { SEO_PAGES } from '@/lib/seoPages';

export const dynamic = 'force-static';

export default function sitemap() {
  const now = new Date();
  return [
    { url: url('/'), lastModified: now, changeFrequency: 'weekly', priority: 1 },
    { url: url('/catalog/'), lastModified: now, changeFrequency: 'daily', priority: 0.8 },
    { url: url('/sold/'), lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    { url: url('/company/'), lastModified: now, changeFrequency: 'monthly', priority: 0.5 },
    ...SEO_PAGES.map((p) => ({ url: url(`/${p.slug}/`), lastModified: now, changeFrequency: 'monthly', priority: 0.8 })),
  ];
}
