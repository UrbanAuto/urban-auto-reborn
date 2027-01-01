'use client';
import { useEffect, useRef, useState } from 'react';
import CarView from './CarView';
import Icon from './Icon';
import { CAR_TYPES, COUNTRIES, DRIVES, FUELS, GEARS, MAKES, MAX_PHOTOS, OPTIONS } from '@/lib/carForm';
import { publishCar, shrink } from '@/lib/cabinet';

const BASE = process.env.NEXT_PUBLIC_BASE_PATH || '';
const EMPTY = { vin: '', type: '', body: '', make: '', model: '', year: '', drive: '', price: '', note: '', gear: '', fuel: '', engine: '', country: '', options: [] };
const YEARS = Array.from({ length: new Date().getFullYear() - 1979 }, (_, i) => new Date().getFullYear() - i);
const MB30 = 30 * 1024 * 1024;

function Head({ icon, children }) {
  return <h2 className="add-head"><i><Icon name={icon} size={20} /></i>{children}</h2>;
}

/** Форма «Додати автомобіль». */
export default function AddCar({ onCancel }) {
  const [car, setCar] = useState(EMPTY);
  const [photos, setPhotos] = useState([]); // [{ key, file, url }], перше — основне
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [preview, setPreview] = useState(false);
  const drag = useRef(null);
  const urls = useRef([]);
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  const set = (k) => (e) => setCar((p) => ({ ...p, [k]: e.target.value, ...(k === 'type' ? { body: '' } : {}) }));
  const toggle = (o) => setCar((p) => ({ ...p, options: p.options.includes(o) ? p.options.filter((x) => x !== o) : [...p.options, o] }));

  const add = (files, main) => {
    setError('');
    const good = [...files].filter((f) => /^image\/(jpeg|png)$/.test(f.type) && f.size <= MB30);
    if (good.length < files.length) setError('Деякі файли пропущені: потрібні фото JPG, JPEG або PNG до 30 МБ.');
    const items = good.map((file) => { const url = URL.createObjectURL(file); urls.current.push(url); return { key: url, file, url }; });
    setPhotos((p) => (main && items.length ? [...items, ...p] : [...p, ...items]).slice(0, MAX_PHOTOS));
  };
  const move = (from, to) => setPhotos((p) => { const next = [...p]; const [x] = next.splice(from, 1); next.splice(to, 0, x); return next; });
  const picker = (main) => <input type="file" accept="image/jpeg,image/png" multiple={!main} onChange={(e) => { add(e.target.files, main); e.target.value = ''; }} />;

  const missing = () => {
    if (!photos.length) return 'Додайте хоча б одне фото.';
    if (!car.type || !car.make.trim() || !car.model.trim() || !car.year || !Number(car.price)) return 'Заповніть тип транспорту, марку, модель, рік і ціну.';
    return '';
  };

  const publish = async (e) => {
    e.preventDefault();
    const problem = missing();
    if (problem) { setError(problem); return; }
    setError('');
    try {
      const blobs = [];
      for (let i = 0; i < photos.length; i += 1) {
        setBusy(`Готуємо фото ${i + 1} з ${photos.length}…`);
        blobs.push(await shrink(photos[i].file));
      }
      const id = await publishCar(car, blobs, setBusy);
      window.location.href = `${BASE}/avto-v-dorozi/?id=${id}&new=1`;
    } catch (err) {
      setBusy('');
      setError(err.message);
    }
  };

  const types = CAR_TYPES.find(([t]) => t === car.type)?.[1] || [];
  const select = (key, label, values, extra = {}) => (
    <select value={car[key]} onChange={set(key)} aria-label={label} {...extra}>
      <option value="">{label}</option>
      {values.map((v) => <option key={v} value={v}>{v}</option>)}
    </select>
  );

  return (
    <form className="add-form" onSubmit={publish} noValidate>
      <button type="button" className="btn btn-sm add-back" onClick={onCancel}>◂ Назад</button>
      <h1 className="cab-title">Додати автомобіль</h1>

      <Head icon="camera">Додайте декілька фото автомобіля з різних ракурсів</Head>
      <p className="add-hint">Перетягуйте фото, щоб змінити їх порядок. Перше фото — основне.</p>
      <div className="add-photos">
        <label className="drop main">
          {photos[0] ? <img src={photos[0].url} alt="Основне фото" /> : <span><b>↓</b>Додати основне фото<small>JPG, JPEG, PNG · до 30 МБ</small></span>}
          {picker(true)}
        </label>
        <div className="thumbs">
          {photos.map((p, i) => (
            <figure key={p.key} draggable onDragStart={() => { drag.current = i; }} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (drag.current != null) move(drag.current, i); drag.current = null; }}>
              <img src={p.url} alt={`Фото ${i + 1}`} />
              {i > 0 && <button type="button" className="first" onClick={() => move(i, 0)}>Головне</button>}
              <button type="button" className="del" onClick={() => setPhotos((all) => all.filter((x) => x.key !== p.key))} aria-label="Прибрати фото">✕</button>
            </figure>
          ))}
          {photos.length < MAX_PHOTOS && <label className="drop"><span><b>↓</b>Додати фото<small>до {MAX_PHOTOS} штук</small></span>{picker(false)}</label>}
        </div>
      </div>

      <Head icon="car">Основна інформація</Head>
      <div className="add-grid">
        <input className="full" value={car.vin} onChange={set('vin')} placeholder="VIN-код (необов’язково)" aria-label="VIN-код" autoCapitalize="characters" spellCheck="false" maxLength={17} />
        {select('type', 'Тип транспорту', CAR_TYPES.map(([t]) => t))}
        {select('body', 'Тип кузова', types, { disabled: !car.type })}
        <input value={car.make} onChange={set('make')} placeholder="Марка" aria-label="Марка" list="add-makes" maxLength={40} />
        <input value={car.model} onChange={set('model')} placeholder="Модель" aria-label="Модель" maxLength={40} />
        {select('year', 'Рік виготовлення', YEARS)}
        {select('drive', 'Привід', DRIVES)}
        <label className="add-price"><input type="number" min="1" inputMode="numeric" value={car.price} onChange={set('price')} placeholder="Ціна" aria-label="Ціна, доларів США" /><b>USD</b></label>
        <datalist id="add-makes">{MAKES.map((m) => <option key={m} value={m} />)}</datalist>
      </div>

      <Head icon="doc">Додатковий опис</Head>
      <textarea value={car.note} onChange={set('note')} rows={5} maxLength={3000} placeholder="Введіть додаткову інформацію про автомобіль…" aria-label="Додатковий опис" />

      <Head icon="wrench">Додаткові характеристики</Head>
      <div className="add-grid">
        {select('gear', 'Тип коробки передач', GEARS)}
        {select('fuel', 'Тип пального', FUELS)}
        <input value={car.engine} onChange={set('engine')} inputMode="decimal" placeholder="Об’єм двигуна, л" aria-label="Об’єм двигуна в літрах" />
        {select('country', 'Країна покупки', COUNTRIES)}
      </div>

      <Head icon="sparkle">Комплектація</Head>
      <div className="add-opts">
        {OPTIONS.map(([group, list]) => (
          <fieldset key={group}>
            <legend>{group}</legend>
            {list.map((o) => <label key={o}><input type="checkbox" checked={car.options.includes(o)} onChange={() => toggle(o)} />{o}</label>)}
          </fieldset>
        ))}
      </div>

      {error && <div className="vin-msg" role="alert">{error}</div>}
      {busy && <div className="cab-busy" role="status">{busy}</div>}
      <div className="add-actions">
        <button type="button" className="btn" onClick={() => setPreview(true)} disabled={!!busy}>Попередній перегляд</button>
        <span />
        <button type="button" className="btn" onClick={onCancel} disabled={!!busy}>Скасувати</button>
        <button type="submit" className="btn btn-fire" disabled={!!busy}>{busy ? 'Зачекайте…' : 'Опублікувати'}</button>
      </div>
      {preview && <CarView car={{ ...car, photos: photos.map((p) => p.url) }} label="Попередній перегляд" onClose={() => setPreview(false)} />}
    </form>
  );
}
