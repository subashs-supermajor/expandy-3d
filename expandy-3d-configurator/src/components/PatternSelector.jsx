import { memo, useMemo } from 'react'
import { getPatternsByCategory } from '../data/patterns.js'
import { getSwatchSource } from '../three/patternTextures.js'

const GROUPS = getPatternsByCategory()

export const PatternSelector = memo(function PatternSelector({
  value,
  onChange,
  disabled,
  onEnableCurtain,
  runtimeConfig,
  labelledBy,
  name = 'ex-pattern',
}) {
  // Swatch images are generated once per pattern (or the real texture is used).
  const swatches = useMemo(() => {
    const out = {}
    GROUPS.forEach((g) => g.patterns.forEach((p) => (out[p.id] = getSwatchSource(p, runtimeConfig))))
    return out
  }, [runtimeConfig])

  if (disabled) {
    return (
      <div className="ex-pattern-disabled">
        <p>Decorative patterns are available with the SEMI and FULL curtain styles.</p>
        <button type="button" className="ex-text-btn" onClick={onEnableCurtain}>
          Add a SEMI curtain
        </button>
      </div>
    )
  }

  return (
    <div className="ex-pattern-grid" role="radiogroup" aria-labelledby={labelledBy}>
      {GROUPS.flatMap((group) =>
        group.patterns.map((pattern) => {
          const checked = value === pattern.id
          const label = `${group.label} ${pattern.name}`
          return (
            <label key={pattern.id} className={`ex-swatch${checked ? ' is-selected' : ''}`} title={label}>
              <input
                type="radio"
                className="ex-sr-only"
                name={name}
                value={pattern.id}
                checked={checked}
                onChange={() => onChange(pattern.id)}
                aria-label={label}
              />
              <span className="ex-swatch__image">
                <img src={swatches[pattern.id]} alt="" loading="lazy" decoding="async" draggable="false" />
              </span>
              <span className="ex-swatch__name">{label}</span>
            </label>
          )
        }),
      )}
    </div>
  )
})
