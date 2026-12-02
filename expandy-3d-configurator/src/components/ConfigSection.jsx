export function ConfigSection({ step, title, value, hint, id, children, muted = false }) {
  const headingId = `${id}-heading`
  return (
    <section className={`ex-section${muted ? ' is-muted' : ''}`} aria-labelledby={headingId}>
      <div className="ex-section__head">
        <h3 className="ex-section__title" id={headingId}>
          {step}. {title}
        </h3>
        {value && <span className="ex-section__value">{value}</span>}
      </div>
      {hint && <p className="ex-section__hint">{hint}</p>}
      {children}
    </section>
  )
}
