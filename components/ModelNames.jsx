/** Блок «знайома назва → назва на цьому ринку». Натискання шукає таку модель. */
export default function ModelNames({ title, text, items, onPick }) {
  return (
    <div className="names">
      <b className="names-h">{title}</b>
      <p className="names-text">{text}</p>
      <div className="names-grid">
        {items.map(([known, local, make, model]) => (
          <button key={known} type="button" className="names-item" onClick={() => onPick({ make, model })}>
            <small>{known}</small>
            <span>→ {local}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
