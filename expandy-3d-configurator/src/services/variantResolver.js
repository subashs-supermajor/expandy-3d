/**
 * Matches a configurator selection to a variant in Shopify product data.
 *
 * Accepts the shapes Shopify produces:
 *   - Liquid `{{ product | json }}`         options: ['Color', ...], price in cents
 *   - Ajax `/products/<handle>.js`          same as above
 *   - Options as objects [{ name, values }] (product.options_with_values)
 *
 * Never invents a variant: if no variant matches every mapped option exactly,
 * the result has status 'no-match' and Add to Cart is blocked.
 */
import { SHOPIFY_OPTION_MAP } from '../data/shopifyVariants.js'

const norm = (value) => String(value ?? '').trim().toLowerCase()

function toCents(price) {
  if (price == null || price === '') return null
  if (typeof price === 'number') return Number.isInteger(price) ? price : Math.round(price * 100)
  const str = String(price)
  return str.includes('.') ? Math.round(parseFloat(str) * 100) : parseInt(str, 10)
}

export function normalizeProduct(raw) {
  if (!raw || !Array.isArray(raw.variants)) return null
  const optionNames = (raw.options ?? []).map((o) => (typeof o === 'string' ? o : o?.name ?? ''))
  return {
    id: raw.id,
    title: raw.title,
    optionNames,
    variants: raw.variants.map((v) => ({
      id: v.id,
      title: v.title,
      options:
        Array.isArray(v.options) && v.options.length
          ? v.options
          : [v.option1, v.option2, v.option3].filter((x) => x != null),
      price: toCents(v.price),
      sku: v.sku || null,
      available: v.available !== false,
    })),
  }
}

function findOptionIndex(optionNames, aliases) {
  const wanted = aliases.map(norm)
  return optionNames.findIndex((name) => wanted.includes(norm(name)))
}

/** The option values a selection needs, keyed by mapping key. */
export function getExpectedOptionValues(selection) {
  const map = SHOPIFY_OPTION_MAP
  const hasCurtain = selection.curtainStyle !== 'no-curtain'
  return {
    color: map.color.values[selection.color] ?? null,
    curtainStyle: map.curtainStyle.values[selection.curtainStyle] ?? null,
    pattern: hasCurtain ? map.pattern.valueFor(selection.patternId) : map.pattern.noPatternValue,
  }
}

/**
 * @returns {{
 *   status: 'ok' | 'unavailable' | 'no-match' | 'no-product',
 *   variant: object | null,
 *   expected: Array<{ name: string, value: string }>,
 *   message: string
 * }}
 */
export function resolveVariant(product, selection) {
  if (!product) {
    return {
      status: 'no-product',
      variant: null,
      expected: [],
      message: 'Product data is not available, so this configuration cannot be added to the cart.',
    }
  }

  const expectedValues = getExpectedOptionValues(selection)
  const criteria = []
  const missingOptions = []

  for (const [key, mapping] of Object.entries(SHOPIFY_OPTION_MAP)) {
    const index = findOptionIndex(product.optionNames, mapping.optionNames)
    if (index === -1) {
      // A product without a Pattern option can still sell "No Curtain";
      // every other missing option makes the selection unmatchable.
      if (key === 'pattern' && selection.curtainStyle === 'no-curtain') continue
      missingOptions.push(mapping.optionNames[0])
      continue
    }
    criteria.push({ index, name: product.optionNames[index], value: expectedValues[key] })
  }

  const expected = criteria.map(({ name, value }) => ({ name, value: value ?? '—' }))

  if (missingOptions.length) {
    return {
      status: 'no-match',
      variant: null,
      expected,
      message: `The Shopify product has no "${missingOptions.join('", "')}" option, so this configuration has no matching variant.`,
    }
  }

  const variant = product.variants.find((v) =>
    criteria.every(({ index, value }) => value != null && norm(v.options[index]) === norm(value)),
  )

  if (!variant) {
    return {
      status: 'no-match',
      variant: null,
      expected,
      message: 'This configuration is not available to purchase yet: there is no matching product variant.',
    }
  }

  if (!variant.available) {
    return {
      status: 'unavailable',
      variant,
      expected,
      message: 'This configuration is currently sold out.',
    }
  }

  return { status: 'ok', variant, expected, message: '' }
}
