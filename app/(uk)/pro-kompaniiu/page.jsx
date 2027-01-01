import Motion from '@/components/Motion';
import Header from '@/components/Header';
import { Footer } from '@/components/Sections';
import { crumbsLd } from '@/lib/seo';
import { COMPANY_UA, SITE } from '@/lib/data';

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';
const TITLE = 'Про компанію Urban Auto: реквізити та як платити';
const DESCRIPTION = 'Urban Auto: ТОВ «УРБАН ІНВЕСТ ГРУП» в Україні та URBAN AUTO LLC у США. Реквізити, як перевірити компанії та куди перераховується депозит.';

export const metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: '/pro-kompaniiu/' },
  openGraph: { type: 'website', locale: 'uk_UA', siteName: 'Urban Auto', url: '/pro-kompaniiu/', images: ['/img/og.png'], title: TITLE, description: DESCRIPTION },
};

const UA_ROWS = [
  ['Повна назва', COMPANY_UA.fullName],
  ['Код ЄДРПОУ', COMPANY_UA.code],
  ['Дата реєстрації', '20 листопада 2023 року'],
  ['Офіс', SITE.address],
  ['Телефон', SITE.phoneLabel],
  ['Пошта', 'info@urban-auto.com.ua'],
];
const US_ROWS = [
  ['Назва', 'URBAN AUTO LLC'],
  ['Форма', 'товариство з обмеженою відповідальністю, штат Флорида'],
  ['Номер у реєстрі Флориди', 'L26000221967'],
  ['Дата заснування', '20 квітня 2026 року'],
  ['Адреса', '7901 4th St N, Ste 300, St. Petersburg, FL 33702, USA'],
  ['Керуючий учасник', 'Nikita Kravchenko'],
];
const Table = ({ rows }) => <table><tbody>{rows.map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>)}</tbody></table>;

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbsLd([['Про компанію', '/pro-kompaniiu/']])) }} />
      <Motion />
      <Header home={false} />
      <main className="page-top">
        <div className="container company">
          <h1 className="h2">Про компанію</h1>
          <p>Urban Auto допомагає купити й пригнати авто зі США, Канади, Європи, Південної Кореї та Китаю. В Україні працюємо з 2023 року.</p>

          <h2>Компанія в Україні</h2>
          <Table rows={UA_ROWS} />
          <p>Компанію можна перевірити в державному реєстрі за кодом ЄДРПОУ {COMPANY_UA.code}.</p>

          <h2>Компанія у США</h2>
          <Table rows={US_ROWS} />
          <p>Запис можна перевірити в реєстрі корпорацій Флориди (sunbiz.org) за номером L26000221967.</p>

          <h2>Хто що робить</h2>
          <ul>
            <li>URBAN AUTO LLC шукає й перевіряє авто на аукціонах США (Copart, IAAI, Manheim) та в дилерів, оплачує покупку, готує документи на експорт, організовує перевезення по США й морем.</li>
            <li>Команда в Києві відповідає за митне оформлення, доставку та ремонт в Україні.</li>
          </ul>

          <h2>Як платити</h2>
          <p>Клієнти з України перераховують депозит на рахунок {COMPANY_UA.shortName} (ЄДРПОУ {COMPANY_UA.code}). Клієнти з країн ЄС можуть платити на американський рахунок URBAN AUTO LLC.</p>
          <p>Рахунки від URBAN AUTO LLC надсилаємо лише з пошти info@urban-auto.com.ua. Ми не просимо платити на особисті картки чи рахунки сторонніх осіб. Якщо реквізити викликають сумнів, зателефонуйте нам перед оплатою.</p>

          <h2>Контакти</h2>
          <ul>
            <li>Телефон: <a href={`tel:${SITE.phone}`}>{SITE.phoneLabel}</a></li>
            <li>Telegram: <a href={`https://t.me/${SITE.telegram}`} target="_blank" rel="noopener noreferrer">@{SITE.telegram}</a></li>
            <li>Пошта: <a href="mailto:info@urban-auto.com.ua">info@urban-auto.com.ua</a></li>
          </ul>
          <p><a href={`${BASE}/company/`} hrefLang="en">Company information in English</a></p>
        </div>
      </main>
      <Footer />
    </>
  );
}
