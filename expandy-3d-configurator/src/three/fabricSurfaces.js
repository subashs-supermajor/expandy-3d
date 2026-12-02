import { CanvasTexture, Color, MeshPhysicalMaterial, RepeatWrapping, SRGBColorSpace } from 'three'

/**
 * Surface detail for the room's soft furnishings and paint, added in the
 * browser (the GLB carries no textures for them):
 *
 *   - terry towelling: dense little loops (normal map) and a soft sheen;
 *   - bath-mat pile: finer, deeper tufts and a velvety sheen;
 *   - wall paint: v03's strong stucco texture toned down to a smooth,
 *     lightly rolled emulsion finish.
 *
 * Normal maps are generated tileable on a canvas, once per kind.
 */

const maps = new Map()

function rng(seed) {
  let s = seed
  return () => ((s = (s * 16807) % 2147483647) / 2147483647)
}

/**
 * Tileable cotton/terry fibre maps: returns { normalMap, albedoMap } from a
 * shared seamless heightfield of soft cotton loops/tufts + fine woven threads.
 */
function fibreTextures(kind, { count, rMin, rMax, blur, strength, seed, weaveStrength = 0.08, albedoContrast = 0.14 }) {
  if (maps.has(kind)) return maps.get(kind)
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, size, size)
  ctx.filter = `blur(${blur}px)`
  const rand = rng(seed)
  for (let i = 0; i < count; i++) {
    const x = rand() * size
    const y = rand() * size
    const r = rMin + rand() * (rMax - rMin)
    const v = Math.round(115 + rand() * 140)
    ctx.fillStyle = `rgb(${v},${v},${v})`
    // Drawn wrapped, so the tile is seamless.
    for (const dx of [-size, 0, size]) {
      for (const dy of [-size, 0, size]) {
        ctx.beginPath()
        ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2)
        ctx.fill()
      }
    }
  }
  const height = ctx.getImageData(0, 0, size, size).data
  const h = (x, y) => {
    const wx = (x + size) % size
    const wy = (y + size) % size
    const base = height[(wy * size + wx) * 4] / 255
    const weave = weaveStrength * (Math.sin((wx / size) * Math.PI * 2 * 32) * Math.sin((wy / size) * Math.PI * 2 * 32))
    return base + weave
  }
  const normalData = ctx.createImageData(size, size)
  const albedoCanvas = document.createElement('canvas')
  albedoCanvas.width = albedoCanvas.height = size
  const albedoCtx = albedoCanvas.getContext('2d')
  const albedoData = albedoCtx.createImageData(size, size)

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const hv = h(x, y)
      const dx = (h(x + 1, y) - h(x - 1, y)) * strength
      const dy = (h(x, y + 1) - h(x, y - 1)) * strength
      const len = Math.hypot(dx, dy, 1)
      const i = (y * size + x) * 4
      normalData.data[i] = (-dx / len) * 127.5 + 127.5
      normalData.data[i + 1] = (-dy / len) * 127.5 + 127.5
      normalData.data[i + 2] = (1 / len) * 127.5 + 127.5
      normalData.data[i + 3] = 255

      // Cotton loop albedo: soft micro-shadowing between loops, neutral tint.
      const lum = Math.round(Math.min(255, Math.max(195, (1 - albedoContrast + hv * albedoContrast) * 255)))
      albedoData.data[i] = lum
      albedoData.data[i + 1] = lum
      albedoData.data[i + 2] = Math.max(190, lum - 2)
      albedoData.data[i + 3] = 255
    }
  }
  ctx.filter = 'none'
  ctx.putImageData(normalData, 0, 0)
  albedoCtx.putImageData(albedoData, 0, 0)

  const normalMap = new CanvasTexture(canvas)
  normalMap.wrapS = normalMap.wrapT = RepeatWrapping
  normalMap.anisotropy = 8

  const albedoMap = new CanvasTexture(albedoCanvas)
  albedoMap.wrapS = albedoMap.wrapT = RepeatWrapping
  albedoMap.colorSpace = SRGBColorSpace
  albedoMap.anisotropy = 8

  const result = { normalMap, albedoMap }
  maps.set(kind, result)
  return result
}

export const FABRICS = {
  // Material name in the GLB -> look. `repeat`: tiles per metre (UVs are metres).
  M_Terry: {
    map: { count: 2800, rMin: 1.1, rMax: 2.2, blur: 0.9, strength: 2.6, seed: 3, weaveStrength: 0.09, albedoContrast: 0.14 },
    repeat: 16,
    normalScale: 0.65,
    sheen: 1,
    sheenRoughness: 0.85,
    sheenColor: '#faf6ee',
    roughness: 1,
  },
  M_BathMat: {
    map: { count: 3200, rMin: 1.2, rMax: 2.6, blur: 1.1, strength: 2.8, seed: 9, weaveStrength: 0.06, albedoContrast: 0.18 },
    repeat: 14,
    normalScale: 0.9,
    sheen: 1,
    sheenRoughness: 0.85,
    sheenColor: '#dce5d6',
    roughness: 1,
  },
}

/** How much of v03's paint texture to keep (its normal map strength). */
export const WALL_PAINT = { material: 'M_Wall_Paint', normalScale: 0.18, roughness: 0.88 }

/**
 * Applies FABRICS and WALL_PAINT to a loaded model. Returns an undo function
 * that restores the original materials.
 */
export function applyFabricSurfaces(root) {
  if (typeof document === 'undefined') return () => {}
  const swapped = []
  const made = new Map()
  const paint = new Map()
  root.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material)) return
    const original = o.material
    const look = FABRICS[original.name]
    if (look) {
      if (!made.has(original.name)) {
        const base = fibreTextures(original.name, look.map)
        const normalMap = base.normalMap.clone()
        normalMap.repeat.set(look.repeat, look.repeat)
        normalMap.needsUpdate = true
        const map = base.albedoMap.clone()
        map.repeat.set(look.repeat, look.repeat)
        map.needsUpdate = true
        const m = new MeshPhysicalMaterial({
          name: `${original.name}-fabric`,
          color: original.color.clone(),
          vertexColors: original.vertexColors,
          side: original.side,
          roughness: look.roughness,
          metalness: 0,
          map,
          normalMap,
          sheen: look.sheen,
          sheenRoughness: look.sheenRoughness,
          sheenColor: new Color(look.sheenColor),
        })
        m.normalScale.set(look.normalScale, look.normalScale)
        made.set(original.name, m)
      }
      o.material = made.get(original.name)
      swapped.push([o, original])
      return
    }
    if (original.name === WALL_PAINT.material && !paint.has(original)) {
      paint.set(original, { normalScale: original.normalScale.clone(), roughness: original.roughness })
      original.normalScale.multiplyScalar(WALL_PAINT.normalScale)
      original.roughness = WALL_PAINT.roughness
    }
  })
  return () => {
    swapped.forEach(([o, m]) => (o.material = m))
    made.forEach((m) => {
      m.map?.dispose()
      m.normalMap?.dispose()
      m.dispose()
    })
    paint.forEach((v, m) => {
      m.normalScale.copy(v.normalScale)
      m.roughness = v.roughness
    })
  }
}
