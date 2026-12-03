// Inter (variable, Latin subset), bundled in the standalone site and the
// Android app so they do not depend on a font CDN. It is registered as
// "Inter", the first name in --ex-font (Inter, Arial, sans-serif).
//
// The Shopify build (npm run build:shopify) does not load it and ships no
// font file: the configurator uses the store's Inter if it has one, else Arial.
// Disable with `loadFont: false` to use the fallback fonts everywhere.
import interLatinUrl from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url'

const BUNDLED = import.meta.env.MODE !== 'shopify'
let loaded = false

export function loadInterFont() {
  if (!BUNDLED || loaded || typeof document === 'undefined' || !('fonts' in document)) return
  loaded = true
  const face = new FontFace('Inter', `url(${interLatinUrl}) format('woff2')`, {
    weight: '100 900',
    style: 'normal',
    display: 'swap',
  })
  face
    .load()
    .then((f) => {
      document.fonts.add(f)
      document.documentElement.classList.add('ex-font-ready')
    })
    .catch(() => {
      // Falls back to Arial.
    })
}
