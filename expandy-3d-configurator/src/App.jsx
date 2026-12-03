import { useCallback, useMemo, useRef, useState } from 'react'
import { useConfigurator } from './hooks/useConfigurator.js'
import { useProductData } from './hooks/useProductData.js'
import { useCart } from './hooks/useCart.js'
import { Header } from './components/Header.jsx'
import { ProductViewer } from './components/ProductViewer.jsx'
import { ConfigurationPanel } from './components/ConfigurationPanel.jsx'
import { CartNotification } from './components/CartNotification.jsx'
import { MockCartDrawer } from './components/MockCartDrawer.jsx'
import { MobileBuyBar } from './components/MobileBuyBar.jsx'
import { useRenderStudio } from './hooks/useRenderStudio.js'

export default function App({ config }) {
  const productData = useProductData(config)
  const configurator = useConfigurator({ initial: config.initial, product: productData.product })
  const cart = useCart(config)
  const addToCartRef = useRef(null)
  const studioRef = useRef(null)
  const studio = useRenderStudio({ studioRef, configurator, config })

  // Gallery image shown in the viewer: { list, index } or null.
  const [shot, setShot] = useState(null)
  const openShot = useCallback((list, index) => setShot({ list, index }), [])
  const closeShot = useCallback(() => setShot(null), [])
  const navigateShot = useCallback(
    (step) => setShot((s) => s && { ...s, index: (s.index + step + s.list.length) % s.list.length }),
    [],
  )
  const { setColor, setCurtainStyle, setPattern } = configurator
  const applyShot = useCallback(
    (entry) => {
      setColor(entry.selection.color)
      setCurtainStyle(entry.selection.curtainStyle)
      if (entry.selection.patternId) setPattern(entry.selection.patternId)
      setShot(null)
    },
    [setColor, setCurtainStyle, setPattern],
  )

  const money = useMemo(() => ({ currency: config.currency, locale: config.locale }), [config.currency, config.locale])

  const { resolution, summary, price, selection } = configurator
  const properties = useMemo(
    () => ({
      Color: summary.color,
      'Curtain Style': summary.curtainStyle,
      Pattern: summary.pattern,
      // Leading underscore: Shopify keeps this on the line item for the
      // admin order view but hides it from the customer-facing cart/checkout.
      _configuratorSelection: `${selection.color}/${selection.curtainStyle}/${selection.patternId}`,
    }),
    [summary, selection],
  )
  const { add } = cart
  const onAdd = useCallback(() => {
    if (resolution.status !== 'ok') return
    add({ variant: resolution.variant, summary, price, properties })
  }, [add, resolution, summary, price, properties])

  // Product data failures block the cart but never the viewer or the options.
  const effectiveConfigurator =
    productData.status === 'ready'
      ? configurator
      : {
          ...configurator,
          canAddToCart: false,
          resolution: {
            status: 'no-product',
            variant: null,
            expected: [],
            message: productData.status === 'loading' ? 'Loading product availability…' : productData.error,
          },
        }

  const caption = `${summary.color} · ${configurator.style.lengthInches ? `${configurator.style.label} ${configurator.style.lengthInches}"` : configurator.style.label}`

  return (
    <div className={`ex-root${config.showHeader ? '' : ' ex-root--embedded'}`}>
      {config.showHeader && (
        <Header mode={cart.mode} itemCount={cart.itemCount} onOpenCart={cart.openDrawer} cartUrl={config.routes.cart} />
      )}

      <main className="ex-layout">
        <section className="ex-layout__viewer" aria-label="3D product viewer">
          <ProductViewer
            runtimeConfig={config}
            selection={configurator.selection}
            caption={caption}
            studioRef={studioRef}
            shot={shot}
            activeShot={shot ? shot.list[shot.index].name : null}
            onOpenShot={openShot}
            onShotNavigate={navigateShot}
            onShotClose={closeShot}
            onShotApply={applyShot}
          />
        </section>
        <section className="ex-layout__panel" aria-label="Configure your EXPANDY system">
          <ConfigurationPanel
            ref={addToCartRef}
            configurator={effectiveConfigurator}
            cart={cart}
            runtimeConfig={config}
            money={money}
            onAdd={onAdd}
            headingLevel={config.showHeader ? 'h1' : 'h2'}
          />
        </section>
      </main>

      {studio && (
        <div className="ex-studio" role="status">
          Render studio · {studio.total ? `${studio.done} / ${studio.total} · ` : ''}
          {studio.status}
        </div>
      )}

      <MobileBuyBar
        targetRef={addToCartRef}
        price={configurator.price}
        money={money}
        summary={summary}
        status={cart.status}
        disabled={!effectiveConfigurator.canAddToCart}
        onAdd={onAdd}
        mode={cart.mode}
      />

      <CartNotification
        notification={cart.notification}
        money={money}
        onDismiss={cart.dismissNotification}
        onViewCart={cart.viewCart}
      />

      {cart.mode === 'mock' && (
        <MockCartDrawer
          open={cart.drawerOpen}
          cart={cart.mockCart}
          money={money}
          onClose={cart.closeDrawer}
          onSetQuantity={cart.updateMockLine}
          onClear={cart.clearMockCart}
        />
      )}
    </div>
  )
}
