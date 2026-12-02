/**
 * Shopify option mapping and MOCK variant data.
 *
 * SHOPIFY_OPTION_MAP translates configurator selections into the option
 * names and values the Shopify product uses. The resolver
 * (src/services/variantResolver.js) uses it to find the matching variant in
 * the REAL product data passed in by the Liquid section. No variant ID is
 * hardcoded anywhere.
 *
 * The mock catalogs below are for local development only. Their IDs start
 * with "MOCK-" so they can never be mistaken for real Shopify variant IDs,
 * and the Shopify cart service refuses them.
 */
import { PATTERNS, PATTERNS_BY_ID, getPatternFullName } from './patterns.js'
import { COLORS, CURTAIN_STYLES, PRICING } from './productOptions.js'

export const SHOPIFY_OPTION_MAP = {
  color: {
    // Option names are compared case-insensitively; any alias matches.
    optionNames: ['Color', 'Colour'],
    values: { clear: 'Clear', white: 'White' },
  },
  curtainStyle: {
    optionNames: ['Curtain Style', 'Curtain'],
    values: { 'no-curtain': 'No Curtain', semi: 'SEMI', full: 'FULL' },
  },
  pattern: {
    optionNames: ['Pattern'],
    // Used when "No Curtain" is selected.
    noPatternValue: 'No Pattern',
    // Pattern values come from each pattern's `shopifyValue` in patterns.js.
    valueFor: (patternId) => PATTERNS_BY_ID[patternId]?.shopifyValue ?? null,
  },
}

/**
 * The placeholder value used by the 12 variants that exist in the
 * development store today (before the 15 pattern variants are created).
 */
export const CURRENT_STORE_PATTERN_PLACEHOLDER = 'Add the 15 curtain patterns later'

const PRODUCT_TITLE = 'EXPANDY Shower Curtain Liner System'
const OPTION_NAMES = ['Color', 'Curtain Style', 'Pattern']

/** Mock SKU, e.g. EXP-WHT-SEMI68-DOTTEDSAGE (real SKUs come from Shopify). */
function mockSku(colorId, styleId, patternKey) {
  const c = colorId === 'white' ? 'WHT' : 'CLR'
  const s = { 'no-curtain': 'NONE', semi: 'SEMI68', full: 'FULL78' }[styleId] ?? styleId.toUpperCase()
  const p = patternKey === 'none' || patternKey === 'placeholder' ? '' : `-${patternKey.replace(/[^a-z0-9]/gi, '').toUpperCase()}`
  return `EXP-${c}-${s}${p}`
}

function mockVariant(colorId, styleId, patternValue, patternKey) {
  const color = SHOPIFY_OPTION_MAP.color.values[colorId]
  const style = SHOPIFY_OPTION_MAP.curtainStyle.values[styleId]
  return {
    id: `MOCK-${colorId}-${styleId}-${patternKey}`,
    title: `${color} / ${style} / ${patternValue}`,
    option1: color,
    option2: style,
    option3: patternValue,
    options: [color, style, patternValue],
    sku: mockSku(colorId, styleId, patternKey),
    price: PRICING.byCurtainStyle[styleId],
    available: true,
  }
}

/**
 * TARGET catalog: what the product should look like once every pattern has its
 * own variant (2 colours x (1 no-curtain + 2 curtain styles x 15 patterns) = 62).
 * Default for local development, so every configuration can be tested.
 */
function buildTargetCatalog() {
  const variants = []
  for (const color of COLORS) {
    for (const style of CURTAIN_STYLES) {
      if (!style.hasCurtain) {
        variants.push(mockVariant(color.id, style.id, SHOPIFY_OPTION_MAP.pattern.noPatternValue, 'none'))
        continue
      }
      for (const pattern of PATTERNS) {
        variants.push(mockVariant(color.id, style.id, pattern.shopifyValue, pattern.id))
      }
    }
  }
  return { id: 'MOCK-PRODUCT', title: PRODUCT_TITLE, options: OPTION_NAMES, variants }
}

/**
 * CURRENT catalog: mirrors the 12 variants in the development store today.
 * Load it with ?mockCatalog=current to check what happens before the pattern
 * variants exist: patterned curtains show a "no matching variant" message
 * and cannot be added to the cart.
 */
function buildCurrentStoreCatalog() {
  const variants = []
  for (const color of COLORS) {
    for (const style of CURTAIN_STYLES) {
      variants.push(mockVariant(color.id, style.id, SHOPIFY_OPTION_MAP.pattern.noPatternValue, 'none'))
      variants.push(mockVariant(color.id, style.id, CURRENT_STORE_PATTERN_PLACEHOLDER, 'placeholder'))
    }
  }
  return { id: 'MOCK-PRODUCT-CURRENT', title: PRODUCT_TITLE, options: OPTION_NAMES, variants }
}

export const MOCK_CATALOGS = {
  target: buildTargetCatalog,
  current: buildCurrentStoreCatalog,
}

export function getMockProduct(catalog = 'target') {
  return (MOCK_CATALOGS[catalog] ?? MOCK_CATALOGS.target)()
}

export function describePatternForShopify(patternId) {
  return getPatternFullName(PATTERNS_BY_ID[patternId])
}
