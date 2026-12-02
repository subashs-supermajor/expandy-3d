import { COLORS, COLORS_BY_ID, CURTAIN_STYLES, CURTAIN_STYLES_BY_ID } from './productOptions.js'
import { CATEGORY_LABELS, PATTERNS, PATTERNS_BY_ID } from './patterns.js'

/**
 * Gallery of rendered images: one per product look, taken from the 3D scene
 * (Front view) by the render studio (open the dev app with ?renders=1).
 *
 *   No curtain   one image per liner colour
 *   SEMI 68"     one image per decorative curtain, per liner colour
 *   FULL 78"     one image per decorative curtain, per liner colour
 *
 * Files: <rendersBaseUrl><name>.webp, thumbnails in <rendersBaseUrl>thumbs/.
 */
export const GALLERY = {
  width: 1600,
  height: 1000,
  thumbWidth: 480,
  thumbHeight: 300,
  view: 'front',
}

export function galleryName({ curtainStyle, color, patternId }) {
  return curtainStyle === 'no-curtain' ? `no-curtain-${color}` : `${curtainStyle}-${color}-${patternId}`
}

function entry(curtainStyle, color, patternId = null) {
  const style = CURTAIN_STYLES_BY_ID[curtainStyle]
  const pattern = patternId ? PATTERNS_BY_ID[patternId] : null
  const styleLabel = style.lengthInches ? `${style.label} ${style.lengthInches}"` : 'No curtain'
  const liner = `${COLORS_BY_ID[color].label} liner`
  return {
    name: galleryName({ curtainStyle, color, patternId }),
    selection: { curtainStyle, color, ...(patternId ? { patternId } : {}) },
    title: pattern ? `${CATEGORY_LABELS[pattern.category]} ${pattern.name}` : liner,
    subtitle: pattern ? `${styleLabel} · ${liner}` : styleLabel,
    category: pattern ? CATEGORY_LABELS[pattern.category] : null,
  }
}

/** Every image, in render order (grouped by curtain style). */
export const GALLERY_ENTRIES = CURTAIN_STYLES.flatMap((style) =>
  style.hasCurtain
    ? COLORS.flatMap((c) => PATTERNS.map((p) => entry(style.id, c.id, p.id)))
    : COLORS.map((c) => entry(style.id, c.id)),
)

/** Gallery tabs: the curtain styles. */
export const GALLERY_TABS = CURTAIN_STYLES.map((s) => ({
  id: s.id,
  label: s.lengthInches ? `${s.label} ${s.lengthInches}"` : 'No curtain',
}))
