import { useEffect, useState } from 'react'
import { ChevronLeft, ChevronRight, Box, X, Loader2 } from 'lucide-react'
import { renderUrl } from './ImageGallery.jsx'

const ICON = { size: 16, strokeWidth: 1.8 }

/**
 * A gallery image shown large over the 3D viewer, with previous / next
 * (buttons, arrow keys), "Show in 3D" (applies that look) and close (Esc).
 */
export function ShotViewer({ runtimeConfig, list, index, onNavigate, onClose, onApply }) {
  const entry = list[index]
  const [loaded, setLoaded] = useState(null)

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select')) return
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowLeft') onNavigate(-1)
      else if (e.key === 'ArrowRight') onNavigate(1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, onNavigate])

  if (!entry) return null
  const src = renderUrl(runtimeConfig, entry.name)
  const many = list.length > 1

  return (
    <div className="ex-shot" role="dialog" aria-label={`${entry.title}, ${entry.subtitle}`}>
      {/* The thumbnail stands in while the full image loads. */}
      <img className="ex-shot__img ex-shot__img--thumb" src={renderUrl(runtimeConfig, entry.name, true)} alt="" aria-hidden="true" />
      <img
        key={src}
        className={`ex-shot__img${loaded === src ? ' is-loaded' : ''}`}
        src={src}
        alt={`${entry.title}, ${entry.subtitle}`}
        onLoad={() => setLoaded(src)}
      />
      {loaded !== src && (
        <span className="ex-shot__loading" aria-hidden="true">
          <Loader2 {...ICON} className="ex-spin" />
        </span>
      )}

      <button type="button" className="ex-shot__close" onClick={onClose} aria-label="Close image, back to 3D view">
        <X {...ICON} />
      </button>

      {many && (
        <>
          <button type="button" className="ex-shot__nav ex-shot__nav--prev" onClick={() => onNavigate(-1)} aria-label="Previous image">
            <ChevronLeft {...ICON} />
          </button>
          <button type="button" className="ex-shot__nav ex-shot__nav--next" onClick={() => onNavigate(1)} aria-label="Next image">
            <ChevronRight {...ICON} />
          </button>
        </>
      )}

      <div className="ex-shot__bar">
        <div className="ex-shot__caption">
          <strong>{entry.title}</strong>
          <span>
            {entry.subtitle}
            {many && ` · ${index + 1} / ${list.length}`}
          </span>
        </div>
        <button type="button" className="ex-shot__apply" onClick={() => onApply(entry)}>
          <Box {...ICON} />
          Show in 3D
        </button>
      </div>
    </div>
  )
}
