/**
 * Materials for the product parts.
 *
 * PRODUCT_MATERIALS defines the Clear and White looks per role (expander,
 * liner, buttonholes). Roles without their own entry use `default`.
 *
 * Clear uses alpha blending with a fresnel edge (parts stay visible at grazing
 * angles instead of disappearing) rather than physical transmission, which
 * costs an extra render pass and is slow on phones.
 */
import { CanvasTexture, Color, DoubleSide, Matrix3, MeshPhysicalMaterial, MeshStandardMaterial, RepeatWrapping } from 'three'

export const PRODUCT_MATERIALS = {
  clear: {
    default: {
      color: '#f4f8fa',
      roughness: 0.05,
      metalness: 0,
      opacity: 0.12,
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      ior: 1.48,
      envMapIntensity: 2.2,
      edge: 0.48,
      // Soft vertical wrinkles of clear vinyl (normal map strength, 0 = none).
      wrinkle: 0.7,
    },
    liner: {
      color: '#eef4f6',
      roughness: 0.08,
      opacity: 0.14,
      envMapIntensity: 2.0,
      edge: 0.45,
      wrinkle: 1.4,
    },
    expander: {
      color: '#eef5f7',
      roughness: 0.06,
      opacity: 0.14,
      envMapIntensity: 2.3,
      edge: 0.52,
      wrinkle: 2.2,
    },
    expanderSeams: {
      color: '#e6eef0',
      roughness: 0.1,
      opacity: 0.38,
      edge: 0.35,
      wrinkle: 0,
    },
    buttonholes: {
      color: '#e8f0f2',
      roughness: 0.1,
      opacity: 0.42,
      edge: 0.5,
    },
  },
  white: {
    default: {
      color: '#f4f3ef',
      roughness: 0.5,
      metalness: 0,
      opacity: 1,
      clearcoat: 0.15,
      clearcoatRoughness: 0.5,
      envMapIntensity: 1,
      edge: 0,
    },
    liner: {
      color: '#f5f4f0',
      roughness: 0.62,
      sheen: 0.4,
      sheenRoughness: 0.8,
    },
    expander: {
      color: '#f7f6f3',
      roughness: 0.32,
      clearcoat: 0.4,
    },
    buttonholes: {
      color: '#ecebe6',
      roughness: 0.4,
    },
  },
}

export const CURTAIN_MATERIAL = {
  color: '#ffffff',
  roughness: 0.88,
  metalness: 0,
  sheen: 0.6,
  sheenRoughness: 0.75,
  sheenColor: '#ffffff',
  envMapIntensity: 0.6,
}

/** Used only by the built-in model (the real GLB keeps its own hardware materials). */
export const HARDWARE_MATERIALS = {
  chrome: { color: '#d7d9dc', metalness: 1, roughness: 0.16, envMapIntensity: 1.2 },
  // Small metal grommets: satin, so they stay silver at any angle.
  satin: { color: '#eceff1', metalness: 0.7, roughness: 0.3, side: DoubleSide },
  ceramic: { color: '#f7f6f3', metalness: 0, roughness: 0.22, envMapIntensity: 0.9 },
}

/**
 * Adds a fresnel edge (so clear vinyl stays visible at grazing angles and from
 * long distances) and/or punches real circular grommet holes in the expander.
 */
function withProductShader(material, { edge = 0, grommetHoles = false } = {}) {
  material.userData.edge = { value: edge }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uEdge = material.userData.edge
    if (grommetHoles) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vExWorldPos;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvExWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;')
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vExWorldPos;')
        .replace(
          '#include <clipping_planes_fragment>',
          `#include <clipping_planes_fragment>
          if (vExWorldPos.y > 1.995 && abs(vExWorldPos.x) < 0.73) {
            float gx = (floor(vExWorldPos.x / 0.1825) + 0.5) * 0.1825;
            if (length(vExWorldPos.xy - vec2(gx, 2.011)) < 0.0062) discard;
          }`,
        )
    }
    if (edge > 0) {
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', 'uniform float uEdge;\nvoid main() {')
        .replace(
          '#include <opaque_fragment>',
          `#include <opaque_fragment>
          float exFresnel = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 1.65);
          float exDistBoost = smoothstep(2.0, 6.5, length(vViewPosition)) * 0.08;
          gl_FragColor.a = clamp(gl_FragColor.a + exFresnel * uEdge + exDistBoost, 0.0, 1.0);
          gl_FragColor.rgb += exFresnel * uEdge * 0.12 + exDistBoost * 0.15;`,
        )
    }
  }
  material.customProgramCacheKey = () => `expandy-product-${edge > 0 ? 'edge' : 'solid'}-${grommetHoles ? 'holes' : 'plain'}`
  return material
}

let vinylNormalMap = null

// Clear vinyl takes the room's reflections at its own strength (envMapIntensity),
// not the scene's: that is what makes a clear film visible, as in the photos.
let productEnvironment = null
const reflective = new Set()

/** Called by the viewer's lighting when the environment map is ready. */
/**
 * Gives a material its own reflection of the room (scene.environment is
 * deliberately dim, which turns polished metal dark grey). Kept up to date
 * by setProductEnvironment. Returns an undo function.
 */
export function reflectRoom(material, intensity = 1) {
  const before = { envMap: material.envMap, envMapIntensity: material.envMapIntensity }
  material.envMapIntensity = intensity
  material.envMap = productEnvironment
  material.needsUpdate = true
  reflective.add(material)
  return () => {
    reflective.delete(material)
    Object.assign(material, before)
    material.needsUpdate = true
  }
}

export function setProductEnvironment(texture) {
  productEnvironment = texture
  reflective.forEach((m) => {
    m.envMap = texture
    m.needsUpdate = true
  })
}

/**
 * Tileable normal map of soft vertical vinyl folds with fine crinkle
 * (generated once). Laid on planar metre UVs, see VINYL_UV_SCALE.
 */
function getVinylNormalMap() {
  if (vinylNormalMap || typeof document === 'undefined') return vinylNormalMap
  const size = 256
  const height = new Float32Array(size * size)
  let seed = 7
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  // Integer frequencies keep the tile seamless.
  const waves = [
    [1, 0, 1.1], [2, 0, 0.9], [3, 0, 1], [4, 1, 0.7], [5, 0, 0.55], [7, 1, 0.4], [9, 2, 0.3], [13, 0, 0.2], [17, 3, 0.12],
  ].map(([fx, fy, a]) => ({ fx, fy, a, p: rand() * Math.PI * 2 }))
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let h = 0
      for (const w of waves) h += w.a * Math.sin(2 * Math.PI * ((w.fx * x) / size + (w.fy * y) / size) + w.p)
      height[y * size + x] = h
    }
  }
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  const img = ctx.createImageData(size, size)
  const at = (x, y) => height[((y + size) % size) * size + ((x + size) % size)]
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * 0.9 + (rand() - 0.5) * 0.08
      const dy = (at(x, y + 1) - at(x, y - 1)) * 0.25 + (rand() - 0.5) * 0.08
      const len = Math.hypot(dx, dy, 1)
      const i = (y * size + x) * 4
      img.data[i] = ((-dx / len) * 0.5 + 0.5) * 255
      img.data[i + 1] = ((-dy / len) * 0.5 + 0.5) * 255
      img.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255
      img.data[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  vinylNormalMap = new CanvasTexture(canvas)
  vinylNormalMap.wrapS = vinylNormalMap.wrapT = RepeatWrapping
  vinylNormalMap.anisotropy = 16
  return vinylNormalMap
}

/** Planar UVs for product meshes that have none: this many tiles per metre. */
export const VINYL_UV_SCALE = 2.2

function createProductMaterial(colorId, roleKey) {
  const preset = PRODUCT_MATERIALS[colorId] ?? PRODUCT_MATERIALS.clear
  const { edge = 0, opacity = 1, wrinkle = 0, ...params } = { ...preset.default, ...(preset[roleKey] ?? {}) }
  const transparent = opacity < 1
  const material = new MeshPhysicalMaterial({
    ...params,
    color: new Color(params.color),
    opacity,
    transparent,
    depthWrite: !transparent,
    side: DoubleSide,
  })
  material.name = `expandy-${colorId}-${roleKey}`
  const normalMap = wrinkle > 0 ? getVinylNormalMap() : null
  if (normalMap) {
    material.normalMap = normalMap
    material.normalScale.set(wrinkle, wrinkle)
  }
  if (transparent) {
    material.envMap = productEnvironment
    reflective.add(material)
    material.addEventListener('dispose', () => reflective.delete(material))
  }
  const grommetHoles = roleKey === 'expander'
  const activeEdge = edge > 0 && transparent ? edge : 0
  return activeEdge > 0 || grommetHoles ? withProductShader(material, { edge: activeEdge, grommetHoles }) : material
}

/**
 * Creates every material the configurator assigns. Call dispose() when the
 * model unmounts.
 */
/**
 * Lets a material cross-fade from a previous map to its current one:
 * material.userData.fade = { prevMap, prevMapTransform, fadeT } (fadeT 0 ->
 * all previous map, 1 -> all current map). Each map keeps its own repeat.
 */
function withMapCrossfade(material) {
  const fade = { prevMap: { value: null }, prevMapTransform: { value: new Matrix3() }, fadeT: { value: 1 } }
  material.userData.fade = fade
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, fade)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat3 prevMapTransform;\nvarying vec2 vPrevUv;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n\tvPrevUv = ( prevMapTransform * vec3( uv, 1.0 ) ).xy;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D prevMap;\nuniform float fadeT;\nvarying vec2 vPrevUv;')
      .replace(
        '#include <map_fragment>',
        `#ifdef USE_MAP
          vec4 sampledDiffuseColor = texture2D( map, vMapUv );
          if ( fadeT < 1.0 ) sampledDiffuseColor = mix( texture2D( prevMap, vPrevUv ), sampledDiffuseColor, fadeT );
          diffuseColor *= sampledDiffuseColor;
        #endif`,
      )
  }
  material.customProgramCacheKey = () => 'map-crossfade'
}

export function createMaterialLibrary() {
  const cache = new Map()
  const curtain = new MeshPhysicalMaterial({
    ...CURTAIN_MATERIAL,
    color: new Color(CURTAIN_MATERIAL.color),
    sheenColor: new Color(CURTAIN_MATERIAL.sheenColor),
    side: DoubleSide,
  })
  curtain.name = 'expandy-curtain'
  withMapCrossfade(curtain)
  const hardware = new Map()

  return {
    curtain,
    hardware(kind) {
      if (!hardware.has(kind)) {
        const m = createHardwareMaterial(kind)
        m.name = `expandy-${kind}`
        hardware.set(kind, m)
      }
      return hardware.get(kind)
    },
    product(colorId, roleKey) {
      const key = `${colorId}:${roleKey}`
      if (!cache.has(key)) cache.set(key, createProductMaterial(colorId, roleKey))
      return cache.get(key)
    },
    dispose() {
      cache.forEach((m) => m.dispose())
      cache.clear()
      curtain.map?.dispose()
      curtain.dispose()
      hardware.forEach((m) => m.dispose())
      hardware.clear()
    },
  }
}

export function createHardwareMaterial(kind) {
  const params = HARDWARE_MATERIALS[kind] ?? HARDWARE_MATERIALS.chrome
  return new MeshStandardMaterial({ ...params, color: new Color(params.color) })
}
