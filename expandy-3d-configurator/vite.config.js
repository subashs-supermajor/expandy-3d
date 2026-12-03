import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import expandyAssetManifest from './vite-plugins/assetManifest.js'

/**
 * Two build targets:
 *
 *   npm run build          -> dist/           Standalone site (index.html + assets).
 *   npm run build:shopify  -> dist-shopify/   Flat, fixed-name files for a Shopify theme's
 *                                              /assets folder:
 *                                                expandy-configurator.js
 *                                                expandy-configurator.css
 *                                              (no font file: it uses Inter, Arial, sans-serif)
 *
 * `base: './'` keeps every asset URL relative to the JS/CSS file, so the bundle
 * works from Shopify's CDN without knowing the store URL.
 */
/**
 * Shopify build: no bundled font (it uses Inter, Arial, sans-serif). The font
 * import in src/styles/fonts.js becomes an empty URL, so no .woff2 is written.
 */
function noBundledFont() {
  const ID = '\0expandy-no-font'
  return {
    name: 'expandy-no-bundled-font',
    enforce: 'pre',
    resolveId: (source) => (/\.woff2\?url$/.test(source) ? ID : null),
    load: (id) => (id === ID ? 'export default ""' : null),
  }
}

export default defineConfig(({ mode }) => {
  const shopify = mode === 'shopify'

  return {
    base: './',
    plugins: [react(), expandyAssetManifest(), shopify && noBundledFont()],
    server: { port: 5173 },
    build: shopify
      ? {
          outDir: 'dist-shopify',
          emptyOutDir: true,
          copyPublicDir: false,
          cssCodeSplit: false,
          assetsDir: '',
          assetsInlineLimit: 0,
          chunkSizeWarningLimit: 2000,
          rolldownOptions: {
            input: 'src/main.jsx',
            output: {
              format: 'es',
              codeSplitting: false, // one JS file for the theme

              entryFileNames: 'expandy-configurator.js',
              assetFileNames: (info) => {
                const name = info.names?.[0] ?? info.name ?? ''
                if (name.endsWith('.css')) return 'expandy-configurator.css'
                return 'expandy-[name][extname]'
              },
            },
          },
        }
      : {
          outDir: 'dist',
          chunkSizeWarningLimit: 2000,
        },
  }
})
