/** Згорнутий блок «знайома назва → назва на цьому ринку». Натискання на модель шукає її. */
export default function ModelNames({ title, text, items, onPick }) {
  return (
    <details className="names">
      <summary>{title}</summary>
      <p className="names-text">{text}</p>
      <div className="names-grid">
        {items.map(([known, local, make, model]) => (
          <button key={known} type="button" className="names-item" onClick={() => onPick({ make, model })}>
            <small>{known}</small>
            <span>→ {local}</span>
          </button>
        ))}
      </div>
    </details>
  );
}
