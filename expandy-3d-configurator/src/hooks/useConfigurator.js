import { useCallback, useMemo, useReducer } from 'react'
import {
  COLORS_BY_ID,
  CURTAIN_STYLES,
  CURTAIN_STYLES_BY_ID,
  DEFAULT_SELECTION,
  getReferencePrice,
  getStyleDisplayLabel,
} from '../data/productOptions.js'
import { PATTERNS_BY_ID, getPatternFullName } from '../data/patterns.js'
import { resolveVariant } from '../services/variantResolver.js'

function sanitize(initial = {}) {
  return {
    color: COLORS_BY_ID[initial.color] ? initial.color : DEFAULT_SELECTION.color,
    curtainStyle: CURTAIN_STYLES_BY_ID[initial.curtainStyle] ? initial.curtainStyle : DEFAULT_SELECTION.curtainStyle,
    patternId: PATTERNS_BY_ID[initial.patternId] ? initial.patternId : DEFAULT_SELECTION.patternId,
  }
}

function reducer(state, action) {
  switch (action.type) {
    case 'color':
      return COLORS_BY_ID[action.id] && state.color !== action.id ? { ...state, color: action.id } : state
    case 'curtainStyle':
      return CURTAIN_STYLES_BY_ID[action.id] && state.curtainStyle !== action.id ? { ...state, curtainStyle: action.id } : state
    case 'pattern':
      return PATTERNS_BY_ID[action.id] && state.patternId !== action.id ? { ...state, patternId: action.id } : state
    default:
      return state
  }
}

/**
 * Configurator state. The selected pattern is remembered while "No Curtain"
 * is selected, so switching back to SEMI/FULL restores it, but it is not part
 * of the configuration (or the variant lookup) until a curtain is chosen.
 */
export function useConfigurator({ initial, product }) {
  const [selection, dispatch] = useReducer(reducer, initial, sanitize)

  const color = COLORS_BY_ID[selection.color]
  const style = CURTAIN_STYLES_BY_ID[selection.curtainStyle]
  const pattern = style.hasCurtain ? PATTERNS_BY_ID[selection.patternId] : null

  const resolution = useMemo(() => resolveVariant(product, selection), [product, selection])

  const referencePrice = getReferencePrice(selection.curtainStyle)
  const variantPrice = resolution.variant?.price
  const price = Number.isFinite(variantPrice) ? variantPrice : referencePrice
  const priceSource = Number.isFinite(variantPrice) ? 'variant' : 'reference'

  /** Price for each curtain style with the current colour/pattern (for the style cards). */
  const stylePrices = useMemo(() => {
    const out = {}
    for (const s of CURTAIN_STYLES) {
      const v = resolveVariant(product, { ...selection, curtainStyle: s.id }).variant
      out[s.id] = Number.isFinite(v?.price) ? v.price : getReferencePrice(s.id)
    }
    return out
  }, [product, selection])

  const summary = useMemo(
    () => ({
      color: color.label,
      curtainStyle: getStyleDisplayLabel(style),
      pattern: pattern ? getPatternFullName(pattern) : 'None',
    }),
    [color, style, pattern],
  )

  const setColor = useCallback((id) => dispatch({ type: 'color', id }), [])
  const setCurtainStyle = useCallback((id) => dispatch({ type: 'curtainStyle', id }), [])
  const setPattern = useCallback((id) => dispatch({ type: 'pattern', id }), [])

  return {
    selection,
    color,
    style,
    pattern,
    resolution,
    price,
    priceSource,
    referencePrice,
    stylePrices,
    summary,
    canAddToCart: resolution.status === 'ok',
    setColor,
    setCurtainStyle,
    setPattern,
  }
}
