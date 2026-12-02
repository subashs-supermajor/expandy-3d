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
 *                                                expandy-inter-latin.woff2
 *
 * `base: './'` keeps every asset URL relative to the JS/CSS file, so the bundle
 * works from Shopify's CDN without knowing the store URL.
 */
export default defineConfig(({ mode }) => {
  const shopify = mode === 'shopify'

  return {
    base: './',
    plugins: [react(), expandyAssetManifest()],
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
                if (name.endsWith('.woff2')) return 'expandy-inter-latin.woff2'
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
