import { useEffect, useState } from 'react'
import { getMockProduct } from '../data/shopifyVariants.js'
import { normalizeProduct } from '../services/variantResolver.js'

/**
 * Product + variant data.
 *   mock     -> the local mock catalog
 *   shopify  -> `config.product` (inlined by Liquid), or fetched from
 *               /products/<handle>.js when only a handle is given.
 */
export function useProductData(config) {
  const [state, setState] = useState(() => {
    if (config.mode === 'mock') return { status: 'ready', product: normalizeProduct(getMockProduct(config.mockCatalog)) }
    if (config.product) {
      const product = normalizeProduct(config.product)
      return product
        ? { status: 'ready', product }
        : { status: 'error', product: null, error: 'The Shopify product data has no variants.' }
    }
    if (config.productHandle) return { status: 'loading', product: null }
    return { status: 'error', product: null, error: 'No Shopify product data was provided to the configurator.' }
  })

  useEffect(() => {
    if (state.status !== 'loading') return
    let cancelled = false
    const root = config.routes.root !== '/' ? config.routes.root : window.Shopify?.routes?.root ?? '/'
    fetch(`${root}products/${encodeURIComponent(config.productHandle)}.js`, { headers: { Accept: 'application/json' } })
      .then((r) => {
        if (!r.ok) throw new Error(`Product request failed (${r.status})`)
        return r.json()
      })
      .then((raw) => {
        if (cancelled) return
        const product = normalizeProduct(raw)
        setState(product ? { status: 'ready', product } : { status: 'error', product: null, error: 'The product has no variants.' })
      })
      .catch((error) => {
        if (!cancelled) setState({ status: 'error', product: null, error: error.message })
      })
    return () => {
      cancelled = true
    }
  }, [state.status, config.productHandle, config.routes.root])

  return state
}
