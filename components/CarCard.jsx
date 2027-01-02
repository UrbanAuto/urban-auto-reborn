'use client';
import { useState } from 'react';
import CarSvg from './CarSvg';
import LotRequestModal from './LotRequest';
import Icon from './Icon';
import { cardImg } from '@/lib/img';
import { saneKm } from '@/lib/clean';

const fmt = (n) => n.toLocaleString('uk-UA');
const FLAG = { usa: '🇺🇸', canada: '🇨🇦', europe: '🇪🇺' };
const dateUa = (d) => new Date(d).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long' });

export default function CarCard({ c, onOpen, eager = false, first = false }) {
  const [ask, setAsk] = useState(false);
  const photo = c.image ? c.images?.[0] || c.image : '';
  return (
    <article className="car" onClick={() => onOpen(c)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && onOpen(c)}>
      <div className="car-visual">
        {c.image ? <img src={cardImg(photo)} alt={`${c.make} ${c.model}`} loading={eager ? 'eager' : 'lazy'} fetchPriority={first ? 'high' : undefined} decoding="async" width="640" height="480" className="car-photo"
          onError={(e) => { if (e.currentTarget.src !== photo) e.currentTarget.src = photo; }} /> : <CarSvg id={`k${c.id}`} body={c.body} />}
        <span className="badge src">{FLAG[c.country]} {c.auction}</span>
        <span className="badge r">{c.year}</span>
        {c.saleDate && <span className="badge b">Торги {dateUa(c.saleDate)}</span>}
      </div>
      <div className="car-body">
        <h3>{c.make} {c.model}</h3>
        <div className="car-meta">{saneKm(c.km) > 0 && <span>{fmt(c.km)} км</span>}{[c.fuel, c.engine, c.body].filter((v) => v && v !== '—').map((v) => <span key={v}>{v}</span>)}</div>
        {(c.damage || c.location) && (
          <div className="lot-info">
            {c.damage && <span><Icon name="alert" size={14} />{c.damage}</span>}
            {c.location && <span><Icon name="pin" size={14} />{c.location}</span>}
            {c.lot && <span>Лот № {c.lot}</span>}
          </div>
        )}
        <div className="car-foot">
          <div className="price"><small>поточна ставка</small>{c.bid > 0 ? <b>${fmt(c.bid)}</b> : <b className="nobid">ще немає</b>}</div>
          <div className="car-btns">
            <button className="btn btn-sm" onClick={(e) => { e.stopPropagation(); onOpen(c); }}>Детальніше</button>
            <button className="btn btn-fire btn-sm" onClick={(e) => { e.stopPropagation(); setAsk(true); }}>Менеджер</button>
          </div>
        </div>
      </div>
      {ask && <LotRequestModal car={c} kind="manager" source="Каталог" onClose={() => setAsk(false)} />}
    </article>
  );
}
