'use client';
import Script from 'next/script';
import { useEffect, useState } from 'react';
import { GA_ID, META_ID, ADS_ID, trackContact } from '@/lib/analytics';
import { noTrack } from '@/lib/visit';
import Tracker from './Tracker';

// Клік по будь-якому посиланню зв’язку рахуємо як «контакт» (потрібні й для Meta, і для Google)
const METHODS = [[/^tel:/i, 'phone'], [/^mailto:/i, 'email'], [/(^|\/\/)t\.me\//i, 'telegram'], [/^viber:/i, 'viber'], [/wa\.me\//i, 'whatsapp']];

export default function Analytics() {
  // Рекламні скрипти вантажимо лише після перевірки ?notrack
  const [ads, setAds] = useState(false);
  useEffect(() => { setAds(!noTrack()); }, []);

  useEffect(() => {
    const on = (e) => {
      const a = e.target?.closest?.('a[href]');
      if (!a) return;
      const href = a.getAttribute('href') || '';
      const m = METHODS.find(([re]) => re.test(href));
      if (m) trackContact(m[1]);
    };
    document.addEventListener('click', on, true);
    return () => document.removeEventListener('click', on, true);
  }, []);

  const gIds = ads ? [GA_ID, ADS_ID].filter(Boolean) : [];
  return (
    <>
      <Tracker />
      {gIds.length > 0 && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${gIds[0]}`} strategy="afterInteractive" />
          <Script id="gtag-init" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;gtag('js',new Date());${gIds.map((i) => `gtag('config','${i}');`).join('')}`}
          </Script>
        </>
      )}
      {ads && META_ID && (
        <Script id="meta-pixel" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${META_ID}');fbq('track','PageView');`}
        </Script>
      )}
    </>
  );
}
