import JetSkisEn from '@/components/JetSkisEn';
import { url } from '@/lib/seo';

const title = 'Jet skis from US auctions, delivered to Europe | Urban Auto';
const description = 'Buy a Sea-Doo, Yamaha WaveRunner or Kawasaki jet ski from US auctions with delivery to Europe or Ukraine. Live lots, checks before bidding, CE marking explained.';
const path = '/en/jet-skis/';

export const metadata = {
  title, description,
  alternates: { canonical: url(path), languages: { en: url(path), uk: url('/tehnika/hidrotsykly/') } },
  openGraph: { type: 'website', locale: 'en_US', siteName: 'Urban Auto', title, description, url: url(path), images: [url('/img/og.png')] },
};

export default function Page() { return <JetSkisEn />; }
