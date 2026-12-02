/**
 * Pattern textures.
 *
 * Until the real pattern files are added to /textures/patterns, every pattern
 * gets a temporary texture drawn on a canvas from its `preview` settings in
 * src/data/patterns.js. The same drawing is used for the UI swatch and the 3D
 * curtain, so the two always agree. Once a real file exists, both use the file.
 */
import {
  CanvasTexture,
  ClampToEdgeWrapping,
  RepeatWrapping,
  SRGBColorSpace,
  TextureLoader,
} from 'three'
import { isTextureAvailable } from '../config/runtimeConfig.js'

const TILE_SIZE = 512

function seeded(seed) {
  let s = seed >>> 0 || 1
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}

function hashString(str) {
  let h = 2166136261
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619)
  return h >>> 0
}

function createCanvas(width, height = width) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

/** Fine per-pixel fabric grain. Seamless because it has no spatial structure. */
function addGrain(ctx, size, amount, seed) {
  const image = ctx.getImageData(0, 0, size, size)
  const data = image.data
  const rand = seeded(seed)
  for (let i = 0; i < data.length; i += 4) {
    const n = (rand() - 0.5) * amount
    data[i] += n
    data[i + 1] += n
    data[i + 2] += n
  }
  ctx.putImageData(image, 0, 0)
}

/**
 * Linen weave: every thread row and column gets its own slight lightness, with
 * occasional thicker "slub" threads, like the cotton-linen of the product.
 * Seamless: rows and columns wrap with the tile.
 */
function addLinen(ctx, size, amount, seed) {
  const rand = seeded(seed ^ 0x9e3779b9)
  const rows = new Float32Array(size)
  const cols = new Float32Array(size)
  for (let i = 0; i < size; i++) {
    rows[i] = (rand() - 0.5) * amount * (rand() < 0.06 ? 2.6 : 1)
    cols[i] = (rand() - 0.5) * amount * 0.7 * (rand() < 0.05 ? 2.4 : 1)
  }
  const image = ctx.getImageData(0, 0, size, size)
  const data = image.data
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      // Over/under: alternate which thread is on top.
      const n = (x + y) & 1 ? rows[y] : cols[x]
      const i = (y * size + x) * 4
      data[i] += n
      data[i + 1] += n
      data[i + 2] += n
    }
  }
  ctx.putImageData(image, 0, 0)
}

/** Draws `fn(dx, dy)` at every wrap offset so motifs crossing an edge tile seamlessly. */
function drawWrapped(size, fn) {
  for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) fn(dx, dy)
}

const painters = {
  dotted(ctx, s, p) {
    ctx.fillStyle = p.base
    ctx.fillRect(0, 0, s, s)
    const cols = 8
    const step = s / cols
    ctx.fillStyle = p.ink
    for (let row = 0; row < cols; row++) {
      for (let col = 0; col <= cols; col++) {
        const x = col * step + (row % 2 ? step / 2 : 0)
        const y = row * step + step / 2
        drawWrapped(s, (dx, dy) => {
          ctx.beginPath()
          ctx.arc(x + dx, y + dy, step * 0.15, 0, Math.PI * 2)
          ctx.fill()
        })
      }
    }
  },

  boho(ctx, s, p) {
    ctx.fillStyle = p.base
    ctx.fillRect(0, 0, s, s)
    const cells = 4
    const cell = s / cells
    ctx.lineCap = 'round'
    for (let row = 0; row < cells; row++) {
      for (let col = 0; col <= cells; col++) {
        const cx = col * cell + (row % 2 ? cell / 2 : 0)
        const cy = row * cell + cell * 0.78
        drawWrapped(s, (dx, dy) => {
          p.inks.forEach((ink, i) => {
            ctx.strokeStyle = ink
            ctx.lineWidth = cell * 0.075
            ctx.beginPath()
            ctx.arc(cx + dx, cy + dy, cell * (0.36 - i * 0.1), Math.PI, 0)
            ctx.stroke()
          })
          ctx.fillStyle = p.inks[0]
          ctx.beginPath()
          ctx.arc(cx + dx + cell / 2, cy + dy - cell * 0.12, cell * 0.035, 0, Math.PI * 2)
          ctx.fill()
        })
      }
    }
  },

  botanical(ctx, s, p, seed) {
    ctx.fillStyle = p.base
    ctx.fillRect(0, 0, s, s)
    const rand = seeded(seed)
    const sprigs = 9
    for (let i = 0; i < sprigs; i++) {
      const gx = (i % 3) / 3
      const gy = Math.floor(i / 3) / 3
      const x = (gx + 0.06 + rand() * 0.2) * s
      const y = (gy + 0.06 + rand() * 0.2) * s
      const angle = -0.6 + rand() * 1.2 - Math.PI / 2
      const length = s * (0.17 + rand() * 0.06)
      const ink = p.inks[i % p.inks.length]
      drawWrapped(s, (dx, dy) => drawSprig(ctx, x + dx, y + dy, angle, length, ink))
    }
  },

  ombre(ctx, s, p) {
    const gradient = ctx.createLinearGradient(0, 0, 0, s)
    gradient.addColorStop(0, p.top)
    gradient.addColorStop(0.35, p.top)
    gradient.addColorStop(1, p.bottom)
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, s, s)
  },

  block(ctx, s, p) {
    // Like the product (and v03's curtain_block_pink_burgundy): light upper
    // two-thirds, dark lower third. Top of the canvas = top of the curtain.
    const heights = p.bands.length === 2 ? [0.66, 0.34] : p.bands.map(() => 1 / p.bands.length)
    let y = 0
    p.bands.forEach((color, i) => {
      const h = heights[i] * s
      ctx.fillStyle = color
      ctx.fillRect(0, Math.floor(y), s, Math.ceil(h) + 1)
      y += h
    })
  },

  solid(ctx, s, p) {
    ctx.fillStyle = p.base
    ctx.fillRect(0, 0, s, s)
    // Subtle woven texture: very faint, evenly spaced threads (512 / 4 is whole, so it tiles).
    ctx.globalAlpha = 0.035
    ctx.fillStyle = '#000'
    for (let i = 0; i < s; i += 4) {
      ctx.fillRect(0, i, s, 1)
      ctx.fillRect(i, 0, 1, s)
    }
    ctx.globalAlpha = 1
  },
}

function drawSprig(ctx, x, y, angle, length, ink) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(angle)
  ctx.strokeStyle = ink
  ctx.fillStyle = ink
  ctx.lineWidth = 2.2
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.quadraticCurveTo(length * 0.5, length * 0.08, length, 0)
  ctx.stroke()
  const leaves = 6
  for (let i = 1; i <= leaves; i++) {
    const t = i / (leaves + 0.5)
    const lx = length * t
    const side = i % 2 ? 1 : -1
    const size = length * (0.2 - t * 0.07)
    ctx.save()
    ctx.translate(lx, length * 0.04 * t)
    ctx.rotate(side * 0.75)
    ctx.beginPath()
    ctx.ellipse(size * 0.55, 0, size * 0.6, size * 0.24, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }
  ctx.beginPath()
  ctx.ellipse(length + length * 0.08, 0, length * 0.11, length * 0.045, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

const tileCache = new Map()

/** The generated tile for a pattern (cached). */
export function getProceduralTile(pattern) {
  if (tileCache.has(pattern.id)) return tileCache.get(pattern.id)
  const canvas = createCanvas(TILE_SIZE)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const seed = hashString(pattern.id)
  const paint = painters[pattern.preview?.type] ?? painters.solid
  paint(ctx, TILE_SIZE, pattern.preview, seed)
  addLinen(ctx, TILE_SIZE, 14, seed)
  addGrain(ctx, TILE_SIZE, pattern.preview?.type === 'solid' ? 6 : 4, seed)
  tileCache.set(pattern.id, canvas)
  return canvas
}

/** How many tiles a swatch shows, so its scale reads like the curtain. */
const SWATCH_TILES = { dotted: 1.6, boho: 1.3, botanical: 1.1, solid: 1 }

const swatchCache = new Map()

/** A data URL for the pattern's generated swatch. */
export function getProceduralSwatch(pattern, size = 200) {
  const key = `${pattern.id}@${size}`
  if (swatchCache.has(key)) return swatchCache.get(key)
  const tile = getProceduralTile(pattern)
  const canvas = createCanvas(size)
  const ctx = canvas.getContext('2d')
  const tiles = SWATCH_TILES[pattern.preview?.type]
  if (pattern.texture?.wrap === 'clamp' || !tiles) {
    ctx.drawImage(tile, 0, 0, size, size)
  } else {
    const fill = ctx.createPattern(tile, 'repeat')
    const scale = size / (TILE_SIZE * tiles)
    ctx.setTransform(scale, 0, 0, scale, 0, 0)
    ctx.fillStyle = fill
    ctx.fillRect(0, 0, TILE_SIZE * tiles, TILE_SIZE * tiles)
  }
  const url = canvas.toDataURL('image/jpeg', 0.9)
  swatchCache.set(key, url)
  return url
}

export function getTextureUrl(pattern, config) {
  const file = pattern?.texture?.file
  return isTextureAvailable(config, file) ? `${config.texturesBaseUrl}${file}` : null
}

/** Swatch image source: the real texture when it exists, else the generated swatch. */
export function getSwatchSource(pattern, config) {
  return getTextureUrl(pattern, config) ?? getProceduralSwatch(pattern)
}

/**
 * `flipY`: false for meshes with glTF-convention UVs (v = 0 at the top of the
 * image, like the v03 curtain), true for three.js-convention UVs.
 */
function configureTexture(texture, pattern, { repeatMultiplier = [1, 1], anisotropy = 8, flipY = true } = {}) {
  const t = pattern.texture ?? {}
  const wrap = t.wrap === 'clamp' ? ClampToEdgeWrapping : RepeatWrapping
  texture.wrapS = wrap
  texture.wrapT = wrap
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = anisotropy
  texture.flipY = flipY
  const [ru, rv] = t.repeat ?? [1, 1]
  texture.repeat.set(ru * repeatMultiplier[0], rv * repeatMultiplier[1])
  const [ou, ov] = t.offset ?? [0, 0]
  texture.offset.set(ou, ov)
  texture.center.set(0.5, 0.5)
  texture.rotation = t.rotation ?? 0
  texture.needsUpdate = true
  return texture
}

const loader = new TextureLoader()

/**
 * Loads the curtain texture for a pattern. Uses the real file when it is
 * available, otherwise (or if loading fails) the generated texture.
 * The caller owns the returned texture and must dispose of it.
 */
export async function loadPatternTexture(pattern, config, options) {
  const url = getTextureUrl(pattern, config)
  if (url) {
    try {
      const texture = await loader.loadAsync(url)
      return configureTexture(texture, pattern, options)
    } catch {
      console.warn(`[EXPANDY] Could not load texture "${url}". Using the generated pattern instead.`)
    }
  }
  return configureTexture(new CanvasTexture(getProceduralTile(pattern)), pattern, options)
}
