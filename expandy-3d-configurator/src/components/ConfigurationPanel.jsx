import { forwardRef } from 'react'
import { PRODUCT } from '../data/productOptions.js'
import { getPatternFullName } from '../data/patterns.js'
import { formatMoney } from '../utils/money.js'
import { ConfigSection } from './ConfigSection.jsx'
import { ColorSelector } from './ColorSelector.jsx'
import { CurtainStyleSelector } from './CurtainStyleSelector.jsx'
import { PatternSelector } from './PatternSelector.jsx'
import { PriceSummary } from './PriceSummary.jsx'
import { AddToCart } from './AddToCart.jsx'

export const ConfigurationPanel = forwardRef(function ConfigurationPanel(
  { configurator, cart, runtimeConfig, money, onAdd, headingLevel = 'h1' },
  addToCartRef,
) {
  const { selection, color, style, pattern, price, stylePrices } = configurator
  const Title = headingLevel

  // "Expander + liner $42.50 + curtain $15.00": the liner-only price is the base.
  const base = stylePrices['no-curtain']
  const curtainPart = style.hasCurtain && Number.isFinite(price) && Number.isFinite(base) ? price - base : null
  const styleValue = style.lengthInches ? `${style.label} ${style.lengthInches}"` : style.label

  return (
    <div className="ex-panel">
      <div className="ex-panel__intro">
        <Title className="ex-title">{PRODUCT.headline}</Title>
        <p className="ex-description">{PRODUCT.tagline}</p>
      </div>

      <div className="ex-price-block">
        <p className="ex-price" key={price} aria-live="polite">
          {formatMoney(price, money)}
        </p>
        <p className="ex-price-breakdown">
          Expander + liner {formatMoney(base, money)}
          {curtainPart !== null && <> + curtain {formatMoney(curtainPart, money)}</>}
        </p>
      </div>

      <ConfigSection id="ex-color" step="1" title="Colour" value={color.label} hint="The expander and liner always match.">
        <ColorSelector value={selection.color} onChange={configurator.setColor} labelledBy="ex-color-heading" />
      </ConfigSection>

      <ConfigSection id="ex-style" step="2" title="Decorative curtain" value={styleValue}>
        <CurtainStyleSelector
          value={selection.curtainStyle}
          onChange={configurator.setCurtainStyle}
          prices={stylePrices}
          money={money}
          labelledBy="ex-style-heading"
        />
      </ConfigSection>

      <ConfigSection
        id="ex-pattern"
        step="3"
        title="Curtain style"
        value={pattern ? getPatternFullName(pattern) : 'Not applicable'}
        muted={!style.hasCurtain}
      >
        <PatternSelector
          value={selection.patternId}
          onChange={configurator.setPattern}
          disabled={!style.hasCurtain}
          onEnableCurtain={() => configurator.setCurtainStyle('semi')}
          runtimeConfig={runtimeConfig}
          labelledBy="ex-pattern-heading"
        />
      </ConfigSection>

      <PriceSummary resolution={configurator.resolution} summary={configurator.summary} />

      <AddToCart
        ref={addToCartRef}
        status={cart.status}
        error={cart.error}
        disabled={!configurator.canAddToCart}
        price={price}
        money={money}
        mode={cart.mode}
        onAdd={onAdd}
      />
    </div>
  )
})
