import DreamCarPage from '@/components/DreamCar';
import { crumbsLd } from '@/lib/seo';

const title = 'Зберіть авто мрії — заявка на підбір авто | Urban Auto';
const description = 'Оберіть кузов, марку й колір, додайте побажання — менеджер Urban Auto зв’яжеться з вами. Авто зі США, Канади, Європи, Кореї та Китаю.';

export const metadata = {
  title, description,
  alternates: { canonical: '/zibraty-avto/' },
  openGraph: { type: 'website', locale: 'uk_UA', siteName: 'Urban Auto', title, description, url: '/zibraty-avto/', images: ['/img/og.png'] },
};

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbsLd([['Зберіть авто мрії', '/zibraty-avto/']])) }} />
      <DreamCarPage />
    </>
  );
}
