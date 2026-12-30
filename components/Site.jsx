'use client';
import Motion from './Motion';
import Header from './Header';
import Hero from './Hero';
import Catalog from './Catalog';
import Order from './Order';
import Calculator from './Calculator';
import Process from './Process';
import { Repair, Cases, Team, LiveCars } from './Extras';
import { About, SoldTeaser, SeoText, Auctions, Reviews, Faq, Contacts, Footer } from './Sections';

export default function Site() {
  return (
    <>
      <Motion />
      <Header />
      <main id="top">
        <Hero />
        <Catalog />
        <LiveCars />
        <Calculator />
        <Order />
        <About />
        <Cases />
        <Repair />
        <Process />
        <Team />
        <Reviews />
        <Faq />
        <SoldTeaser />
        <Auctions />
        <SeoText />
        <Contacts />
      </main>
      <Footer />
    </>
  );
}
