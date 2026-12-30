// Метадані та мікророзмітка сторінок марок і моделей (серверна частина)
import { url } from './seo';

// Google показує приблизно 60 знаків заголовка: беремо найповніший варіант, який влазить
const fit = (...options) => options.find((t) => t.length <= 60) || options[options.length - 1];

export function brandMetadata(item, path) {
  const base = `${item.name} з США — купити під ключ (${item.ua})`;
  const title = fit(`${base} | Urban Auto`, base, `${item.name} з США під ключ (${item.ua})`);
  const description = `${item.name} (${item.ua}) з аукціонів США: актуальні лоти Copart та IAAI, перевірка по VIN, доставка, розмитнення і ремонт. Urban Auto, Київ.`;
  return {
    title, description, alternates: { canonical: path },
    openGraph: { type: 'website', locale: 'uk_UA', siteName: 'Urban Auto', title, description, url: path, images: ['/img/og.png'] },
  };
}

export function brandLd(faq, crumbs) {
  return [
    { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [['Головна', '/'], ['Марки', '/marky/'], ...crumbs].map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: url(path) })) },
  ];
}
