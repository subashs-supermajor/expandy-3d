import { useCallback, useMemo, useRef, useState } from 'react'
import { createCartService } from '../services/shopifyCart.js'

/**
 * Add-to-cart state: status ('idle' | 'adding' | 'added' | 'error'), the last
 * error, the success notification, and (mock mode) the local cart contents.
 */
export function useCart(config) {
  const service = useMemo(() => createCartService(config), [config])
  const [status, setStatus] = useState('idle')
  const [error, setError] = useState(null)
  const [notification, setNotification] = useState(null)
  const [mockCart, setMockCart] = useState(() => (service.mode === 'mock' ? service.read() : null))
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [itemCount, setItemCount] = useState(() => (service.mode === 'mock' ? service.itemCount() : null))
  const resetTimer = useRef(null)

  const add = useCallback(
    async ({ variant, summary, price, properties }) => {
      if (status === 'adding') return
      clearTimeout(resetTimer.current)
      setStatus('adding')
      setError(null)
      try {
        const result = await service.add({ variant, quantity: 1, summary, price, properties })
        if (service.mode === 'mock') setMockCart(result.cart)
        if (result.itemCount != null) setItemCount(result.itemCount)
        setStatus('added')
        // The theme drawer already confirms the add; only notify when it did not open.
        if (!result.openedDrawer) setNotification({ id: Date.now(), summary, price, mode: service.mode })
        resetTimer.current = setTimeout(() => setStatus('idle'), 2600)
      } catch (e) {
        setStatus('error')
        setError(e.message || 'Something went wrong while adding to the cart.')
      }
    },
    [service, status],
  )

  const updateMockLine = useCallback(
    async (key, quantity) => {
      if (service.mode !== 'mock') return
      const cart = await service.setQuantity(key, quantity)
      setMockCart({ ...cart })
      setItemCount(cart.lines.reduce((n, l) => n + l.quantity, 0))
    },
    [service],
  )

  const clearMockCart = useCallback(async () => {
    if (service.mode !== 'mock') return
    const cart = await service.clear()
    setMockCart({ ...cart })
    setItemCount(0)
  }, [service])

  const viewCart = useCallback(() => {
    setNotification(null)
    if (service.mode === 'mock') setDrawerOpen(true)
    else window.location.assign(config.routes.cart)
  }, [service, config.routes.cart])

  const dismissNotification = useCallback(() => setNotification(null), [])
  const openDrawer = useCallback(() => setDrawerOpen(true), [])
  const closeDrawer = useCallback(() => setDrawerOpen(false), [])

  return {
    mode: service.mode,
    status,
    error,
    notification,
    dismissNotification,
    itemCount,
    mockCart,
    drawerOpen,
    openDrawer,
    closeDrawer,
    add,
    viewCart,
    updateMockLine,
    clearMockCart,
  }
}
