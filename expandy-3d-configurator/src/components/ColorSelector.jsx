import { COLORS } from '../data/productOptions.js'

export function ColorSelector({ value, onChange, name = 'ex-color', labelledBy }) {
  return (
    <div className="ex-color-grid" role="radiogroup" aria-labelledby={labelledBy}>
      {COLORS.map((color) => {
        const checked = value === color.id
        return (
          <label key={color.id} className={`ex-choice ex-color-option${checked ? ' is-selected' : ''}`}>
            <input
              type="radio"
              className="ex-sr-only"
              name={name}
              value={color.id}
              checked={checked}
              onChange={() => onChange(color.id)}
            />
            <span className={`ex-color-swatch ex-color-swatch--${color.id}`} aria-hidden="true" />
            <span className="ex-choice__label">{color.label}</span>
            <span className="ex-sr-only">{color.description}</span>
          </label>
        )
      })}
    </div>
  )
}
