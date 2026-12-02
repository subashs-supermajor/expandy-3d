import { CURTAIN_STYLES } from '../data/productOptions.js'
import { formatMoney } from '../utils/money.js'

export function CurtainStyleSelector({ value, onChange, prices, money, labelledBy, name = 'ex-curtain-style' }) {
  return (
    <div className="ex-style-grid" role="radiogroup" aria-labelledby={labelledBy}>
      {CURTAIN_STYLES.map((style) => {
        const checked = value === style.id
        return (
          <label key={style.id} className={`ex-choice ex-style-option${checked ? ' is-selected' : ''}`}>
            <input
              type="radio"
              className="ex-sr-only"
              name={name}
              value={style.id}
              checked={checked}
              onChange={() => onChange(style.id)}
            />
            <span className="ex-choice__label">
              {style.lengthInches ? `${style.label} ${style.lengthInches}"` : style.label}
            </span>
            <span className="ex-choice__sub">{formatMoney(prices[style.id], money)}</span>
            <span className="ex-sr-only">{style.description}</span>
          </label>
        )
      })}
    </div>
  )
}
