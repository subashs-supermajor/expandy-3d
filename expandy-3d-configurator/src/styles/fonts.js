// Inter (variable, Latin subset), bundled so the configurator does not depend
// on a font CDN. The URL is resolved relative to the built JS file, so it also
// works from Shopify's asset CDN. Disable with `loadFont: false` to inherit
// the theme font instead.
import interLatinUrl from '@fontsource-variable/inter/files/inter-latin-wght-normal.woff2?url'

let loaded = false

export function loadInterFont() {
  if (loaded || typeof document === 'undefined' || !('fonts' in document)) return
  loaded = true
  const face = new FontFace('Inter Variable', `url(${interLatinUrl}) format('woff2')`, {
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
      // Falls back to the system font stack.
    })
}
