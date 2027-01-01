import Cabinet from '@/components/Cabinet';

export const metadata = {
  title: 'Кабінет клієнта — Urban Auto',
  description: 'Виставте своє авто в дорозі на продаж.',
  robots: { index: false, follow: true },
  alternates: { canonical: '/kabinet/' },
};

export default function Page() {
  return <Cabinet />;
}
