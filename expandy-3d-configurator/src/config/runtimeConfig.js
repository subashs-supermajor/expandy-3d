/**
 * Runtime configuration.
 *
 * Merged in this order (later wins):
 *   1. DEFAULTS below (local development)
 *   2. window.EXPANDY_CONFIG (optional global set by the theme)
 *   3. <script type="application/json" data-expandy-config> inside the mount element
 *      (this is what the Shopify Liquid section renders)
 *   4. data-* attributes on the mount element (data-mode, data-model-url, ...)
 *   5. URL query flags for testing: ?debug=1  ?mockCatalog=current  ?schematic=0
 *
 * Nothing here depends on the local dev URL: every path can be replaced
 * by the theme.
 */
import assetManifest from 'virtual:expandy-asset-manifest'
import { DEFAULT_SELECTION, PRICING } from '../data/productOptions.js'

const BASE = import.meta.env.BASE_URL // './' with the relative base used in vite.config.js

const DEFAULTS = {
  /** 'mock' = local mock product + mock cart. 'shopify' = real product data + Ajax Cart API. */
  mode: 'mock',

  /** GLB location. Shopify: pass the Files/CDN URL from Liquid. */
  modelUrl: `${BASE}models/expandy-bathroom.glb`,
  /**
   * Whether the model file exists. `null` = detect: local builds check the
   * asset manifest; any other URL is assumed present and falls back if it fails.
   */
  modelAvailable: null,
  /** Draco decoder location for compressed GLBs (self-host it for a strict CSP). */
  dracoDecoderPath: 'https://www.gstatic.com/draco/versioned/decoders/1.5.7/',

  /**
   * Gallery renders (src/data/gallery.js): <rendersBaseUrl><name>.webp and
   * <rendersBaseUrl>thumbs/<name>.webp. `renderFiles`: null = detect from the
   * local asset manifest; Shopify: true (all uploaded) or a list of names.
   */
  rendersBaseUrl: `${BASE}renders/`,
  /** Thumbnails: `<rendersThumbsUrl><name>.webp`. null = `<rendersBaseUrl>thumbs/`. May be a file-name prefix, not only a folder. */
  rendersThumbsUrl: null,
  renderFiles: null,

  /** Folder holding the pattern texture files named in src/data/patterns.js. */
  texturesBaseUrl: `${BASE}textures/patterns/`,
  /**
   * Which texture files exist. `null` = detect from the local asset manifest.
   * Shopify: `true` (all uploaded) or a list of file names.
   */
  textureFiles: null,

  /** Show the built-in procedural model while the GLB is missing or fails. */
  schematicPreview: false,
  /** Show the bathroom alcove around the product. Turn off for GLBs that bring their own room. */
  showBathroom: true,

  /** Layout. Turn the header off inside a Shopify product page. */
  showHeader: true,
  /** Load the bundled Inter font. Turn off to inherit the theme font. */
  loadFont: true,

  currency: PRICING.currency,
  locale: PRICING.locale,

  /** Shopify product JSON (`{{ product | json }}`). */
  product: null,
  /** Or a handle to fetch from `/products/<handle>.js` when `product` is not inlined. */
  productHandle: null,

  routes: {
    root: '/',
    cart: '/cart',
  },
  /** After adding: 'drawer' (open the theme cart drawer when one is found), 'notification', or 'redirect' (go to the cart). */
  afterAdd: 'drawer',

  /** Initial selection. */
  initial: { ...DEFAULT_SELECTION },

  /** Mock catalog: 'target' (all 62 variants) or 'current' (the 12 dev-store variants). */
  mockCatalog: 'target',

  /** Show the mesh-mapping debug panel. */
  debug: false,
}

function readJsonConfig(element) {
  const script = element?.querySelector('script[type="application/json"][data-expandy-config]')
  if (!script) return {}
  try {
    return JSON.parse(script.textContent || '{}')
  } catch (error) {
    console.warn('[EXPANDY] Ignoring invalid JSON in data-expandy-config.', error)
    return {}
  }
}

function readDataAttributes(element) {
  if (!element) return {}
  const d = element.dataset
  const out = {}
  if (d.mode) out.mode = d.mode
  if (d.modelUrl) out.modelUrl = d.modelUrl
  if (d.texturesBaseUrl) out.texturesBaseUrl = d.texturesBaseUrl
  if (d.productHandle) out.productHandle = d.productHandle
  if (d.showHeader) out.showHeader = d.showHeader !== 'false'
  return out
}

function readQueryFlags() {
  if (typeof window === 'undefined') return {}
  const params = new URLSearchParams(window.location.search)
  const out = {}
  if (params.has('debug')) out.debug = params.get('debug') !== '0'
  if (params.get('mockCatalog')) out.mockCatalog = params.get('mockCatalog')
  if (params.has('schematic')) out.schematicPreview = params.get('schematic') !== '0'
  if (params.get('model')) out.modelUrl = params.get('model')
  if (params.has('room')) out.showBathroom = params.get('room') !== '0'
  return out
}

function merge(target, source) {
  const out = { ...target }
  for (const [key, value] of Object.entries(source ?? {})) {
    if (value === undefined) continue
    const isPlainObject = value && typeof value === 'object' && !Array.isArray(value)
    out[key] =
      isPlainObject && key !== 'product' && target[key] && typeof target[key] === 'object'
        ? { ...target[key], ...value }
        : value
  }
  return out
}

function fileName(url) {
  return String(url).split(/[?#]/)[0].split('/').pop()
}

function isDefaultLocalPath(url, folder) {
  const clean = String(url).split(/[?#]/)[0]
  return clean.startsWith(`${BASE}${folder}`) || clean.startsWith(`/${folder}`)
}

export function readRuntimeConfig(element) {
  let config = DEFAULTS
  config = merge(config, typeof window !== 'undefined' ? window.EXPANDY_CONFIG : null)
  config = merge(config, readJsonConfig(element))
  config = merge(config, readDataAttributes(element))
  config = merge(config, readQueryFlags())

  if (config.mode !== 'shopify') config.mode = 'mock'

  // Model availability
  if (typeof config.modelAvailable !== 'boolean') {
    config.modelAvailable = !config.modelUrl
      ? false
      : isDefaultLocalPath(config.modelUrl, 'models/')
        ? assetManifest.models.includes(fileName(config.modelUrl))
        : true
  }
  // Local models carry their version, so a rebuilt one is never served stale.
  const modelVersion = config.modelUrl && assetManifest.modelVersions?.[fileName(config.modelUrl)]
  if (modelVersion && isDefaultLocalPath(config.modelUrl, 'models/') && !config.modelUrl.includes('?')) {
    config.modelUrl = `${config.modelUrl}?v=${modelVersion}`
  }

  // Texture availability -> a Set of available file names (or 'all')
  if (config.textureFiles === true) {
    config.availableTextures = 'all'
  } else if (Array.isArray(config.textureFiles)) {
    config.availableTextures = new Set(config.textureFiles)
  } else if (isDefaultLocalPath(config.texturesBaseUrl, 'textures/')) {
    config.availableTextures = new Set(assetManifest.patterns)
  } else {
    config.availableTextures = new Set()
  }

  // Gallery renders available -> a Set of file names (or 'all').
  if (config.renderFiles === true) config.availableRenders = 'all'
  else if (Array.isArray(config.renderFiles)) config.availableRenders = new Set(config.renderFiles)
  // The bundled renders/ folder exists only in the standalone site and the app,
  // never next to the Shopify bundle: there, renderFiles must be set.
  else if (import.meta.env.MODE !== 'shopify' && isDefaultLocalPath(config.rendersBaseUrl, 'renders/')) {
    const thumbs = new Set(assetManifest.renderThumbs ?? [])
    config.availableRenders = new Set((assetManifest.renders ?? []).filter((f) => thumbs.has(f)))
  } else config.availableRenders = new Set()
  // A folder URL gets its slash; a file-name prefix (".../expandy-render-") is kept as is.
  if (!/[/-]$/.test(config.rendersBaseUrl)) config.rendersBaseUrl += '/'
  if (!config.rendersThumbsUrl) config.rendersThumbsUrl = `${config.rendersBaseUrl}thumbs/`

  if (!config.texturesBaseUrl.endsWith('/')) config.texturesBaseUrl += '/'
  if (!config.routes.root.endsWith('/')) config.routes.root += '/'

  return config
}

export function isTextureAvailable(config, file) {
  if (!file) return false
  return config.availableTextures === 'all' || config.availableTextures.has(file)
}
