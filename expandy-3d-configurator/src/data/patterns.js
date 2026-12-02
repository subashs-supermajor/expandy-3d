/**
 * Decorative curtain patterns (exactly 15).
 *
 * Each pattern has:
 *  - id            Stable identifier used in state and URLs.
 *  - name/category Display text.
 *  - shopifyValue  The value of the Shopify "Pattern" option this pattern maps to.
 *                  It must match the variant option value in Shopify exactly
 *                  (spaces and capitals included) once those variants exist.
 *  - texture       The real texture file in /textures/patterns/ and how it is laid
 *                  on the curtain mesh:
 *                    file      file name, resolved against `texturesBaseUrl`
 *                    repeat    [u, v] tiles across a 0..1 UV curtain
 *                    rotation  radians, around the texture centre
 *                    offset    [u, v]
 *                    wrap      'repeat' for tileable patterns, 'clamp' for full-panel
 *                              designs (ombre, block) that must not tile
 *  - preview       Settings for the generated temporary swatch and texture, used
 *                  until the real file is added. Every pattern looks different.
 */

export const PATTERN_CATEGORIES = [
  { id: 'dotted', label: 'Dotted' },
  { id: 'boho', label: 'Boho' },
  { id: 'ombre', label: 'Ombre' },
  { id: 'block', label: 'Block' },
  { id: 'botanical', label: 'Botanical' },
  { id: 'solid', label: 'Solid' },
]

const tile = (file, repeat = [3, 3], extra = {}) => ({
  file,
  repeat,
  rotation: 0,
  offset: [0, 0],
  wrap: 'repeat',
  ...extra,
})

const panel = (file, extra = {}) => ({
  file,
  repeat: [1, 1],
  rotation: 0,
  offset: [0, 0],
  wrap: 'clamp',
  ...extra,
})

export const PATTERNS = [
  // DOTTED
  {
    id: 'dotted-sage',
    name: 'Sage',
    category: 'dotted',
    shopifyValue: 'Dotted Sage',
    texture: tile('dotted-sage.jpg', [4, 4]),
    preview: { type: 'dotted', base: '#f4f1e8', ink: '#93a684' },
  },
  {
    id: 'dotted-peach',
    name: 'Peach',
    category: 'dotted',
    shopifyValue: 'Dotted Peach',
    texture: tile('dotted-peach.jpg', [4, 4]),
    preview: { type: 'dotted', base: '#f7f0e8', ink: '#e1a283' },
  },

  // BOHO
  {
    id: 'boho-grey',
    name: 'Grey',
    category: 'boho',
    shopifyValue: 'Boho Grey',
    texture: tile('boho-grey.jpg', [3, 3]),
    preview: { type: 'boho', base: '#efece6', inks: ['#7f7c77', '#aaa59d', '#d3cdc2'] },
  },
  {
    id: 'boho-blue',
    name: 'Blue',
    category: 'boho',
    shopifyValue: 'Boho Blue',
    texture: tile('boho-blue.jpg', [3, 3]),
    preview: { type: 'boho', base: '#eef0ef', inks: ['#506d88', '#8aa2b6', '#c5d1d9'] },
  },

  // OMBRE
  {
    id: 'ombre-sage',
    name: 'Sage',
    category: 'ombre',
    shopifyValue: 'Ombre Sage',
    texture: panel('ombre-sage.jpg'),
    preview: { type: 'ombre', top: '#f6f4ed', bottom: '#869b7c' },
  },
  {
    id: 'ombre-peach',
    name: 'Peach',
    category: 'ombre',
    shopifyValue: 'Ombre Peach',
    texture: panel('ombre-peach.jpg'),
    preview: { type: 'ombre', top: '#f9f1e9', bottom: '#dc9a7b' },
  },
  {
    id: 'ombre-blue-denim',
    name: 'Blue Denim',
    category: 'ombre',
    shopifyValue: 'Ombre Blue Denim',
    texture: panel('ombre-blue-denim.jpg'),
    preview: { type: 'ombre', top: '#f1f3f5', bottom: '#41607f' },
  },
  {
    id: 'ombre-charcoal',
    name: 'Charcoal',
    category: 'ombre',
    shopifyValue: 'Ombre Charcoal',
    texture: panel('ombre-charcoal.jpg'),
    preview: { type: 'ombre', top: '#f2f1ef', bottom: '#34363a' },
  },

  // BLOCK
  {
    id: 'block-mint-green',
    name: 'Mint / Green',
    category: 'block',
    shopifyValue: 'Block Mint / Green',
    texture: panel('block-mint-green.jpg'),
    preview: { type: 'block', bands: ['#dcebe1', '#3f6e52'] },
  },
  {
    id: 'block-pink-burgundy',
    name: 'Pink / Burgundy',
    category: 'block',
    shopifyValue: 'Block Pink / Burgundy',
    texture: panel('block-pink-burgundy.jpg'),
    preview: { type: 'block', bands: ['#eedfdc', '#5b1d3e'] },
  },

  // BOTANICAL
  {
    id: 'botanical-green',
    name: 'Green',
    category: 'botanical',
    shopifyValue: 'Botanical Green',
    texture: tile('botanical-green.jpg', [2.5, 2.5]),
    preview: { type: 'botanical', base: '#f3f1e9', inks: ['#5a7a55', '#86a27c', '#3c593b'] },
  },
  {
    id: 'botanical-blue',
    name: 'Blue',
    category: 'botanical',
    shopifyValue: 'Botanical Blue',
    texture: tile('botanical-blue.jpg', [2.5, 2.5]),
    preview: { type: 'botanical', base: '#f0f2f2', inks: ['#496883', '#7d99b0', '#2d4861'] },
  },

  // SOLID
  {
    id: 'solid-white',
    name: 'White',
    category: 'solid',
    shopifyValue: 'Solid White',
    texture: tile('solid-white.jpg', [6, 6]),
    preview: { type: 'solid', base: '#f6f5f1' },
  },
  {
    id: 'solid-sage',
    name: 'Sage',
    category: 'solid',
    shopifyValue: 'Solid Sage',
    texture: tile('solid-sage.jpg', [6, 6]),
    preview: { type: 'solid', base: '#a2b192' },
  },
  {
    id: 'solid-charcoal',
    name: 'Charcoal',
    category: 'solid',
    shopifyValue: 'Solid Charcoal',
    texture: tile('solid-charcoal.jpg', [6, 6]),
    preview: { type: 'solid', base: '#3c3e41' },
  },
]

export const PATTERNS_BY_ID = Object.fromEntries(PATTERNS.map((p) => [p.id, p]))

export const CATEGORY_LABELS = Object.fromEntries(PATTERN_CATEGORIES.map((c) => [c.id, c.label]))

export function getPatternsByCategory() {
  return PATTERN_CATEGORIES.map((category) => ({
    ...category,
    patterns: PATTERNS.filter((p) => p.category === category.id),
  }))
}

export function getPatternFullName(pattern) {
  if (!pattern) return ''
  return `${CATEGORY_LABELS[pattern.category]} ${pattern.name}`
}
