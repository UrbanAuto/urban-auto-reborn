import Motion from '@/components/Motion';
import Header from '@/components/Header';
import { Footer } from '@/components/Sections';

const ROWS = [
  ['Legal name', 'URBAN AUTO LLC'],
  ['Entity type', 'Florida Limited Liability Company'],
  ['Florida document number', 'L26000221967'],
  ['Date of formation', 'April 20, 2026'],
  ['Principal office', '7901 4th St N, Ste 300, St. Petersburg, FL 33702, USA'],
  ['Email', 'info@urban-auto.com.ua'],
  ['Phone', '+380 66 495 15 70'],
  ['Managing member', 'Nikita Kravchenko'],
];

export default function Page() {
  return (
    <>
      <Motion />
      <Header home={false} />
      <main className="page-top">
        <div className="container company">
          <h1 className="h2">Company information</h1>
          <p>Urban Auto helps private clients buy and import vehicles from the United States, Canada, Europe, South Korea and China. Our U.S. operations are carried out by URBAN AUTO LLC, a limited liability company registered in the State of Florida, USA.</p>

          <h2>Legal details</h2>
          <table>
            <tbody>{ROWS.map(([k, v]) => <tr key={k}><th scope="row">{k}</th><td>{v}</td></tr>)}</tbody>
          </table>
          <p>The company record can be checked in the Florida Division of Corporations registry (sunbiz.org) by document number L26000221967.</p>

          <h2>What Urban Auto LLC does</h2>
          <ul>
            <li>Finds and checks vehicles at U.S. auctions (Copart, IAAI, Manheim) and dealerships for our clients.</li>
            <li>Pays for vehicles purchased on behalf of our clients.</li>
            <li>Prepares title and export documents.</li>
            <li>Arranges inland transport in the U.S. and ocean shipping.</li>
          </ul>
          <p>Customs clearance, delivery and repairs in Ukraine are handled by the Urban Auto team in Kyiv: 7A Klovskyi Descent, Kyiv, Ukraine.</p>

          <h2>How clients pay</h2>
          <p>Clients pay URBAN AUTO LLC by bank transfer, based on an invoice issued by URBAN AUTO LLC. Payment details are sent only in our invoices from info@urban-auto.com.ua. We never ask clients to pay to personal cards or third-party accounts. If you receive payment details from any other address, contact us before paying.</p>

          <h2>Contact</h2>
          <ul>
            <li>Email: <a href="mailto:info@urban-auto.com.ua">info@urban-auto.com.ua</a></li>
            <li>Phone: <a href="tel:+380664951570">+380 66 495 15 70</a></li>
            <li>Telegram: <a href="https://t.me/NikitaAmerika" target="_blank" rel="noopener noreferrer">@NikitaAmerika</a></li>
          </ul>
        </div>
      </main>
      <Footer />
    </>
  );
}
