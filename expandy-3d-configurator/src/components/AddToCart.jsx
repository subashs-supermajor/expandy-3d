import { forwardRef } from 'react'
import { Check, Loader2, ShoppingBag } from 'lucide-react'

export const AddToCart = forwardRef(function AddToCart(
  { status, error, disabled, mode, onAdd, compact = false },
  ref,
) {
  const adding = status === 'adding'
  const added = status === 'added'

  let content
  if (adding) {
    content = (
      <>
        <Loader2 size={18} strokeWidth={2} className="ex-spin" />
        <span>Adding…</span>
      </>
    )
  } else if (added) {
    content = (
      <>
        <Check size={18} strokeWidth={2.2} />
        <span>Added to cart</span>
      </>
    )
  } else {
    content = (
      <>
        {compact && <ShoppingBag size={18} strokeWidth={1.8} />}
        <span>{disabled ? 'Unavailable' : 'Add to cart'}</span>
      </>
    )
  }

  return (
    <div className={`ex-atc${compact ? ' ex-atc--compact' : ''}`} ref={ref}>
      <button
        type="button"
        className={`ex-atc__button${added ? ' is-added' : ''}`}
        onClick={onAdd}
        disabled={disabled || adding}
        aria-busy={adding}
      >
        {content}
      </button>
      {!compact && error && (
        <p className="ex-atc__error" role="alert">
          {error}
        </p>
      )}
      {!compact && mode === 'mock' && (
        <p className="ex-atc__note">
          Sample data: variant IDs are mock values and items go to a local mock cart. On the live store they come from
          the product JSON.
        </p>
      )}
    </div>
  )
})
