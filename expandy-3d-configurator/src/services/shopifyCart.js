/**
 * Cart services.
 *
 *   mode 'mock'     Local development. A cart kept in localStorage. It only
 *                   accepts the mock variants (IDs "MOCK-...") and never
 *                   pretends to be Shopify.
 *   mode 'shopify'  Shopify Ajax Cart API: POST {root}cart/add.js with the
 *                   real variant ID. Refuses mock IDs.
 *
 * Both return { cart, itemCount, openedDrawer }.
 */

export class CartError extends Error {
  constructor(message, details) {
    super(message)
    this.name = 'CartError'
    this.details = details
  }
}

const isMockId = (id) => String(id ?? '').startsWith('MOCK-')

// ---------------------------------------------------------------------------
// Mock cart
// ---------------------------------------------------------------------------

const MOCK_STORAGE_KEY = 'expandy:mock-cart:v1'
const memoryFallback = { lines: [] }

function readMock() {
  try {
    const raw = window.localStorage.getItem(MOCK_STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : null
    return parsed && Array.isArray(parsed.lines) ? parsed : { lines: [] }
  } catch {
    return memoryFallback
  }
}

function writeMock(cart) {
  try {
    window.localStorage.setItem(MOCK_STORAGE_KEY, JSON.stringify(cart))
  } catch {
    memoryFallback.lines = cart.lines
  }
  return cart
}

const countItems = (cart) => cart.lines.reduce((n, l) => n + l.quantity, 0)

function createMockCart() {
  return {
    mode: 'mock',
    read: readMock,
    itemCount: () => countItems(readMock()),

    async add({ variant, quantity = 1, summary, price }) {
      if (!variant || !isMockId(variant.id)) {
        throw new CartError('No matching variant for this configuration, so it was not added.')
      }
      await new Promise((r) => setTimeout(r, 450)) // let the loading state show
      const cart = readMock()
      const existing = cart.lines.find((l) => l.variantId === variant.id)
      if (existing) existing.quantity += quantity
      else
        cart.lines.push({
          key: `${variant.id}-${Date.now()}`,
          variantId: variant.id,
          title: variant.title,
          price: price ?? variant.price,
          quantity,
          summary,
        })
      writeMock(cart)
      return { cart, itemCount: countItems(cart), openedDrawer: false }
    },

    async setQuantity(key, quantity) {
      const cart = readMock()
      cart.lines = cart.lines
        .map((l) => (l.key === key ? { ...l, quantity } : l))
        .filter((l) => l.quantity > 0)
      return writeMock(cart)
    },

    async clear() {
      return writeMock({ lines: [] })
    },
  }
}

// ---------------------------------------------------------------------------
// Shopify Ajax Cart API
// ---------------------------------------------------------------------------

/** Dawn and Dawn-based themes expose <cart-drawer> / <cart-notification> with renderContents(). */
function findThemeCartUI() {
  const candidates = [document.querySelector('cart-drawer'), document.querySelector('cart-notification')]
  return candidates.find((el) => el && typeof el.renderContents === 'function' && typeof el.getSectionsToRender === 'function') ?? null
}

function createShopifyCart(config) {
  const root = config.routes.root !== '/' ? config.routes.root : window.Shopify?.routes?.root ?? '/'
  const json = { 'Content-Type': 'application/json', Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' }

  return {
    mode: 'shopify',
    root,

    async add({ variant, quantity = 1, properties }) {
      if (!variant?.id || isMockId(variant.id)) {
        throw new CartError('No valid Shopify variant matches this configuration, so it was not added.')
      }

      const themeUI = config.afterAdd === 'drawer' ? findThemeCartUI() : null
      const item = { id: Number(variant.id) || variant.id, quantity }
      if (properties && Object.keys(properties).length) item.properties = properties
      const body = { items: [item] }
      if (themeUI) {
        body.sections = themeUI.getSectionsToRender().map((s) => s.id)
        body.sections_url = window.location.pathname
      }

      let response
      try {
        response = await fetch(`${root}cart/add.js`, { method: 'POST', headers: json, body: JSON.stringify(body) })
      } catch (error) {
        throw new CartError('Could not reach the store. Check your connection and try again.', error)
      }
      const data = await response.json().catch(() => ({}))
      if (!response.ok || data.status) {
        // Shopify returns { status, message, description } on 422 (e.g. sold out, quantity limits).
        throw new CartError(data.description || data.message || `Could not add to cart (error ${response.status}).`, data)
      }

      const cart = await fetch(`${root}cart.js`, { headers: { Accept: 'application/json' } })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null)

      let openedDrawer = false
      if (config.afterAdd === 'redirect') {
        window.location.assign(config.routes.cart)
      } else if (themeUI && data.sections) {
        try {
          themeUI.classList.remove('is-empty')
          themeUI.renderContents({ ...data, id: data.items?.[0]?.variant_id ?? variant.id })
          openedDrawer = true
        } catch (error) {
          console.warn('[EXPANDY] Theme cart drawer could not be opened:', error)
        }
      }

      document.dispatchEvent(
        new CustomEvent('expandy:cart:added', { detail: { variantId: variant.id, quantity, cart, response: data } }),
      )
      // Many themes listen for this to refresh their cart count.
      document.dispatchEvent(new CustomEvent('cart:refresh', { bubbles: true }))

      return { cart, itemCount: cart?.item_count ?? null, openedDrawer }
    },
  }
}

export function createCartService(config) {
  return config.mode === 'shopify' ? createShopifyCart(config) : createMockCart()
}
