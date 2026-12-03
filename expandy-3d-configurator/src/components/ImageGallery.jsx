import { useMemo, useRef } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { GALLERY_ENTRIES } from '../data/gallery.js'

export function renderUrl(runtimeConfig, name, thumb = false) {
  return `${thumb ? runtimeConfig.rendersThumbsUrl : runtimeConfig.rendersBaseUrl}${name}.webp`
}

function isAvailable(runtimeConfig, name) {
  const a = runtimeConfig.availableRenders
  return a === 'all' || !!a?.has?.(`${name}.webp`)
}

/**
 * Horizontal image strip inside the bottom of the 3D viewer.
 * Shown only when a decorative curtain style (SEMI 68" or FULL 78") is selected;
 * clicking an image opens it large in the viewer (onOpen(list, index)).
 */
export function ImageGallery({ runtimeConfig, selection, activeName, onOpen }) {
  const listRef = useRef(null)
  const isCurtainStyle = selection.curtainStyle === 'semi' || selection.curtainStyle === 'full'
  const available = useMemo(() => GALLERY_ENTRIES.filter((e) => isAvailable(runtimeConfig, e.name)), [runtimeConfig])
  const list = useMemo(
    () =>
      isCurtainStyle
        ? available.filter(
            (e) => e.selection.curtainStyle === selection.curtainStyle && e.selection.color === selection.color,
          )
        : [],
    [available, isCurtainStyle, selection.curtainStyle, selection.color],
  )
  if (!isCurtainStyle || !list.length) return null

  const step = (dir) => {
    const currentIdx = list.findIndex((e) => e.name === activeName)
    const fallbackIdx = list.findIndex((e) => e.selection.patternId === selection.patternId)
    const baseIdx = currentIdx >= 0 ? currentIdx : fallbackIdx
    const nextIdx =
      baseIdx >= 0
        ? (baseIdx + dir + list.length) % list.length
        : dir > 0
          ? 0
          : list.length - 1
    const el = listRef.current?.children?.[nextIdx]
    el?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
    onOpen(list, nextIdx)
  }

  return (
    <div className="ex-gallery-strip" role="region" aria-label="Decorative curtain images">
      <button
        type="button"
        className="ex-gallery-strip__arrow"
        onClick={() => step(-1)}
        aria-label="Previous image"
        title="Previous"
      >
        <ChevronLeft size={16} strokeWidth={1.8} />
      </button>
      <ul ref={listRef} className="ex-gallery-strip__list">
        {list.map((e, i) => (
          <li key={e.name} className="ex-gallery-strip__li">
            <button
              type="button"
              className={`ex-gallery__item ex-gallery-strip__item${activeName === e.name ? ' is-active' : ''}`}
              onClick={() => onOpen(list, i)}
              aria-label={`${e.title}, ${e.subtitle}: view image`}
            >
              <span className="ex-gallery__thumb">
                <img src={renderUrl(runtimeConfig, e.name, true)} alt="" loading="lazy" decoding="async" width="480" height="300"
                  onError={(ev) => { const li = ev.currentTarget.closest('li'); if (li) li.hidden = true }} />
              </span>
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="ex-gallery-strip__arrow"
        onClick={() => step(1)}
        aria-label="Next image"
        title="Next"
      >
        <ChevronRight size={16} strokeWidth={1.8} />
      </button>
    </div>
  )
}
