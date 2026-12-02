/**
 * Product copy, selectable options and pricing.
 * This is the single source of truth for prices shown before a Shopify
 * variant price is known. Change prices here only.
 */

export const PRODUCT = {
  name: 'EXPANDY Shower Curtain Liner System',
  brand: 'EXPANDY',
  eyebrow: 'Anti-billow shower system',
  /** Panel heading and one-line pitch. */
  headline: 'EXPANDY shower curtain system',
  tagline: 'A folding expander and matching liner that pushes the curtain out and gives you more room in the shower.',
  description:
    'The EXPANDY anti-billow shower curtain liner system features a folding top expander designed to help keep the shower curtain liner in place.',
  components: [
    'Folding top expander',
    'Shower curtain liner',
    'Eight buttonholes',
    'Optional decorative shower curtain',
    'Shower rod',
    'Hooks and space-hook clips',
  ],
}

export const COLORS = [
  {
    id: 'clear',
    label: 'Clear',
    description: 'Transparent, lets the light through',
  },
  {
    id: 'white',
    label: 'White',
    description: 'Soft opaque white',
  },
]

export const CURTAIN_STYLES = [
  {
    id: 'no-curtain',
    label: 'No Curtain',
    hasCurtain: false,
    lengthInches: null,
    description: 'Expander and liner only',
  },
  {
    id: 'semi',
    label: 'SEMI',
    hasCurtain: true,
    lengthInches: 68,
    description: 'Covers the liner and bathtub area',
  },
  {
    id: 'full',
    label: 'FULL',
    hasCurtain: true,
    lengthInches: 78,
    description: 'Covers the rod, hooks and bathtub ledge',
  },
]

/**
 * Reference prices in cents (USD). The same price applies to Clear and White,
 * and the pattern does not change the price.
 *
 * DEVELOPMENT REFERENCE PRICES: confirm before production. When running inside
 * Shopify, the matched variant's own price is displayed instead.
 */
export const PRICING = {
  currency: 'USD',
  locale: 'en-US',
  byCurtainStyle: {
    'no-curtain': 4250,
    semi: 5750,
    full: 5950,
  },
}

export const DEFAULT_SELECTION = {
  color: 'clear',
  curtainStyle: 'semi',
  patternId: 'dotted-sage',
}

export const COLORS_BY_ID = Object.fromEntries(COLORS.map((c) => [c.id, c]))
export const CURTAIN_STYLES_BY_ID = Object.fromEntries(CURTAIN_STYLES.map((s) => [s.id, s]))

export function getReferencePrice(curtainStyleId) {
  const price = PRICING.byCurtainStyle[curtainStyleId]
  return Number.isFinite(price) ? price : null
}

export function getStyleDisplayLabel(style) {
  if (!style) return ''
  return style.lengthInches ? `${style.label} — ${style.lengthInches} inches` : style.label
}
