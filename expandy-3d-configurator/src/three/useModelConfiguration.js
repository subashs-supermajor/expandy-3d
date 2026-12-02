import { useEffect, useMemo, useRef } from 'react'
import { useThree } from '@react-three/fiber'
import { Box3, BufferAttribute, Matrix4, Vector3 } from 'three'
import {
  MESH_ROLES,
  CURTAIN_STYLE_SCENES,
  CURTAIN_ROLES,
  CURTAIN_TEXTURE,
  CURTAIN_AUTHORED_LENGTH,
} from './ModelConfiguration.js'
import { createMaterialLibrary, VINYL_UV_SCALE } from './ModelMaterials.js'
import { buildMeshRegistry, describeRegistry } from './meshRegistry.js'
import { TRANSITION, useTweens } from './useTweens.js'
import { loadPatternTexture } from './patternTextures.js'
import { PATTERNS_BY_ID } from '../data/patterns.js'

/**
 * True when the curtain's UVs follow the glTF convention (v = 0 at the top of
 * the image): the top of the mesh has the smaller v. Textures then need
 * flipY = false to appear the right way up.
 */
function usesGltfUvConvention(meshes) {
  for (const mesh of meshes) {
    const pos = mesh.geometry?.attributes.position
    const uv = mesh.geometry?.attributes.uv
    if (!pos || !uv) continue
    let top = 0
    let bottom = 0
    for (let i = 1; i < pos.count; i++) {
      if (pos.getY(i) > pos.getY(top)) top = i
      if (pos.getY(i) < pos.getY(bottom)) bottom = i
    }
    if (uv.getY(top) !== uv.getY(bottom)) return uv.getY(top) < uv.getY(bottom)
  }
  return false
}

/** Room surfaces that receive shadows but never cast them (they would black out the room). */
const NO_CAST = /^(wall|ceiling|floor|return|skirting|tubfloor)/

/** Lowest point of a node, in its parent's space, at its authored transform. */
function localTopY(node) {
  node.updateWorldMatrix(true, true)
  const box = new Box3().setFromObject(node)
  if (box.isEmpty()) return node.position.y
  const toParent = node.parent ? new Matrix4().copy(node.parent.matrixWorld).invert() : new Matrix4()
  return box.applyMatrix4(toParent).max.y
}

function localBottomY(node) {
  node.updateWorldMatrix(true, true)
  const box = new Box3().setFromObject(node)
  if (box.isEmpty()) return node.position.y
  const toParent = node.parent ? new Matrix4().copy(node.parent.matrixWorld).invert() : new Matrix4()
  return box.applyMatrix4(toParent).min.y
}

/**
 * Applies the configurator selection to a model:
 *   colour        -> product materials (expander, liner, buttonholes)
 *   curtain style -> curtain visibility (one curtain mesh can serve SEMI and FULL)
 *   pattern       -> curtain texture
 *
 * Works with any root object (a GLB scene or the built-in model).
 * Missing roles are skipped, never an error.
 */

/** Planar UVs (x, y in metres) for a mesh without any, so the vinyl wrinkle map can be laid on. */
function ensurePlanarUv(mesh) {
  const geo = mesh.geometry
  if (!geo?.attributes.position || geo.attributes.uv) return
  // World space: quantized meshes store normalised local positions.
  mesh.updateWorldMatrix(true, false)
  const pos = geo.attributes.position
  const uv = new Float32Array(pos.count * 2)
  const v = new Vector3()
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld)
    uv[i * 2] = (v.x + v.z) * VINYL_UV_SCALE
    uv[i * 2 + 1] = v.y * VINYL_UV_SCALE
  }
  geo.setAttribute('uv', new BufferAttribute(uv, 2))
}

export function useModelConfiguration(root, { color, curtainStyle, patternId }, runtimeConfig, onReport) {
  const invalidate = useThree((s) => s.invalidate)
  const gl = useThree((s) => s.gl)

  const registry = useMemo(() => buildMeshRegistry(root), [root])
  const materials = useMemo(() => createMaterialLibrary(), [])
  const textureCache = useRef(new Map())
  const tweens = useTweens()
  // The first application of the curtain style is instant; later changes animate.
  const styleApplied = useRef(false)
  const patternRequest = useRef(0)

  // Mesh report (debug panel + console).
  useEffect(() => {
    const report = describeRegistry(registry)
    onReport?.(report)
    if (runtimeConfig.debug) {
      console.groupCollapsed('[EXPANDY] Model mesh mapping')
      console.table(report.roles.map((r) => ({ role: r.key, matched: r.matchedNodes.join(', ') || '-', meshes: r.meshCount })))
      console.info('Unassigned meshes:', report.unassigned)
      console.info('All nodes:', report.nodeNames)
      console.groupEnd()
    }
  }, [registry, onReport, runtimeConfig.debug])

  const curtainMeshes = useMemo(
    () => CURTAIN_ROLES.flatMap((k) => registry.roles[k]?.meshes ?? []),
    [registry],
  )
  const flipY = useMemo(() => !usesGltfUvConvention(curtainMeshes), [curtainMeshes])

  // Shadows: everything receives; room shells do not cast.
  useEffect(() => {
    registry.allMeshes.forEach((m) => {
      m.receiveShadow = true
      let noCast = false
      for (let o = m; o && o !== root; o = o.parent) if (NO_CAST.test(o.name)) noCast = true
      m.castShadow = !noCast
    })
    invalidate()
  }, [registry, root, invalidate])

  // Curtain material on every curtain mesh, once. It keeps the fabric detail
  // the GLB authored for its curtain (weave normal map, sheen), so the
  // pattern is printed on real-looking cloth.
  useEffect(() => {
    const authored = curtainMeshes.map((m) => m.userData.expandyOriginalMaterial).find((m) => m?.normalMap)
    const c = materials.curtain
    if (authored) {
      c.normalMap = authored.normalMap
      c.normalScale.copy(authored.normalScale)
      if (authored.sheen > 0) {
        // A soft, grey sheen: a bright white one washes out dark prints (burgundy, charcoal).
        c.sheen = Math.min(authored.sheen, CURTAIN_TEXTURE.maxSheen)
        c.sheenRoughness = authored.sheenRoughness
        c.sheenColor.copy(authored.sheenColor).multiplyScalar(CURTAIN_TEXTURE.sheenTint)
      }
      c.needsUpdate = true
    }
    curtainMeshes.forEach((m) => {
      m.material = c
    })
    invalidate()
    return () => {
      // The normal map belongs to the GLB: never dispose it with our material.
      if (authored) c.normalMap = null
    }
  }, [curtainMeshes, materials, invalidate])

  // Chrome hardware: rings and grommets, polished like the product photos.
  useEffect(() => {
    for (const [key, role] of Object.entries(MESH_ROLES)) {
      if (role.material !== 'chrome') continue
      const material = materials.hardware(role.finish ?? 'chrome')
      registry.roles[key]?.meshes.forEach((m) => {
        m.material = material
      })
    }
    invalidate()
  }, [registry, materials, invalidate])

  // Colour -> product materials, cross-faded: the new material starts from
  // the old one's colour, opacity and gloss and eases to its own.
  useEffect(() => {
    for (const [key, role] of Object.entries(MESH_ROLES)) {
      if (role.material !== 'product') continue
      const meshes = registry.roles[key]?.meshes ?? []
      if (!meshes.length) continue
      const material = materials.product(color, key)
      const base = (material.userData.base ??= {
        color: material.color.clone(),
        opacity: material.opacity,
        roughness: material.roughness,
        transparent: material.transparent,
        depthWrite: material.depthWrite,
      })
      const previous = meshes[0].material
      const finish = () => {
        material.color.copy(base.color)
        material.opacity = base.opacity
        material.roughness = base.roughness
        if (material.transparent !== base.transparent || material.depthWrite !== base.depthWrite) {
          material.transparent = base.transparent
          material.depthWrite = base.depthWrite
          material.needsUpdate = true
        }
        meshes.forEach((m) => {
          m.renderOrder = base.transparent ? 2 : 0
          // A clear liner should not throw a solid shadow.
          m.castShadow = !base.transparent
        })
      }
      meshes.forEach((m) => {
        if (material.normalMap) ensurePlanarUv(m)
        m.material = material
      })
      // Only animate from another product material (not from the GLB's own on load).
      if (previous === material || !previous?.userData.base) {
        finish()
        continue
      }
      const from = {
        color: previous.color.clone(),
        opacity: previous.transparent ? previous.opacity : 1,
        roughness: previous.roughness,
      }
      material.transparent = true
      material.depthWrite = false
      material.needsUpdate = true
      meshes.forEach((m) => {
        m.renderOrder = 2
        m.castShadow = false
      })
      tweens.start(
        `color:${key}`,
        TRANSITION.color,
        (e) => {
          material.color.lerpColors(from.color, base.color, e)
          material.opacity = from.opacity + (base.opacity - from.opacity) * e
          material.roughness = from.roughness + (base.roughness - from.roughness) * e
        },
        finish,
        finish,
      )
    }
    invalidate()
  }, [registry, materials, color, invalidate, tweens])

  // Curtain style -> visibility (and the single-curtain fallback). Changes
  // animate: a curtain unrolls down from the rod, rolls back up to go, and a
  // single curtain stretches smoothly between SEMI and FULL.
  useEffect(() => {
    const scene = CURTAIN_STYLE_SCENES[curtainStyle] ?? CURTAIN_STYLE_SCENES['no-curtain']
    const present = CURTAIN_ROLES.filter((k) => registry.roles[k]?.nodes.length)
    const dedicated = present.filter((k) => k !== 'curtain')
    // Both lengths modelled -> plain visibility. Otherwise one mesh serves both styles.
    const single = dedicated.length === 2 ? null : (dedicated[0] ?? (present.includes('curtain') ? 'curtain' : null))

    const moves = []
    for (const key of CURTAIN_ROLES) {
      registry.roles[key]?.nodes.forEach((node) => {
        const o = node.userData.expandyOriginal
        if (!o) {
          node.visible = key === single ? scene.lengthInches > 0 : !single && scene.visible.includes(key)
          return
        }
        // Top and bottom of the curtain at its authored size (parent space), measured once.
        if (o.bottomY === undefined || o.topY === undefined) {
          const sy = node.scale.y
          const py = node.position.y
          node.scale.y = o.scale.y
          node.position.y = o.position.y
          o.bottomY = localBottomY(node)
          o.topY = localTopY(node)
          node.scale.y = sy
          node.position.y = py
        }
        const target = { visible: false, sy: o.scale.y, py: o.position.y }
        if (key !== single) {
          target.visible = !single && scene.visible.includes(key)
        } else {
          target.visible = scene.lengthInches > 0
          const k = scene.lengthInches / (CURTAIN_AUTHORED_LENGTH[key] ?? scene.lengthInches)
          if (target.visible && Math.abs(k - 1) > 1e-3) {
            // Stretch about the hem: the bottom edge stays put, the top moves.
            target.sy = o.scale.y * k
            target.py = o.bottomY + (o.position.y - o.bottomY) * k
          }
        }
        moves.push({ node, o, target })
      })
    }

    // A state rolled up to (almost) nothing under its own top edge.
    const rolledUp = (o, st) => {
      const top = st.py + (o.topY - o.position.y) * (st.sy / o.scale.y)
      const k = 0.002
      return { sy: st.sy * k, py: top + (st.py - top) * k }
    }
    const plan = moves.map(({ node, o, target }) => {
      const current = { sy: node.scale.y, py: node.position.y }
      const from = node.visible ? current : rolledUp(o, target)
      const to = target.visible ? target : node.visible ? rolledUp(o, current) : null
      return { node, o, target, from, to }
    })
    const settle = () => {
      plan.forEach(({ node, o, target }) => {
        node.visible = target.visible
        node.scale.y = target.visible ? target.sy : o.scale.y
        node.position.y = target.visible ? target.py : o.position.y
      })
    }
    tweens.start(
      'curtain',
      styleApplied.current ? TRANSITION.curtain : 0,
      (e) => {
        plan.forEach(({ node, from, to }) => {
          if (!to) return
          node.visible = true
          node.scale.y = from.sy + (to.sy - from.sy) * e
          node.position.y = from.py + (to.py - from.py) * e
        })
      },
      settle,
    )
    styleApplied.current = true
    invalidate()
  }, [registry, curtainStyle, invalidate, tweens])

  // Pattern -> curtain texture (async; stale requests are discarded).
  useEffect(() => {
    const pattern = PATTERNS_BY_ID[patternId]
    if (!pattern) return
    const request = ++patternRequest.current
    const cache = textureCache.current

    const apply = (texture) => {
      if (request !== patternRequest.current) return
      const curtain = materials.curtain
      const fade = curtain.userData.fade
      const previous = curtain.map
      if (!previous || previous === texture || !fade) {
        curtain.map = texture
        curtain.needsUpdate = true
        invalidate()
        return
      }
      // Cross-fade from the old print to the new one.
      previous.updateMatrix()
      fade.prevMap.value = previous
      fade.prevMapTransform.value.copy(previous.matrix)
      curtain.map = texture
      const done = () => {
        fade.fadeT.value = 1
        fade.prevMap.value = null
      }
      tweens.start('pattern', TRANSITION.pattern, (e) => (fade.fadeT.value = e), done, done)
    }

    if (cache.has(pattern.id)) {
      apply(cache.get(pattern.id))
      return
    }
    const anisotropy = Math.min(CURTAIN_TEXTURE.anisotropy, gl.capabilities.getMaxAnisotropy())
    loadPatternTexture(pattern, runtimeConfig, { repeatMultiplier: CURTAIN_TEXTURE.repeatMultiplier, anisotropy, flipY }).then(
      (texture) => {
        cache.set(pattern.id, texture)
        apply(texture)
      },
    )
  }, [patternId, materials, runtimeConfig, gl, invalidate, flipY, tweens])

  // Free GPU resources and restore the model when it unmounts.
  useEffect(() => {
    const cache = textureCache.current
    return () => {
      tweens.finishAll()
      registry.allMeshes.forEach((m) => {
        if (m.userData.expandyOriginalMaterial) m.material = m.userData.expandyOriginalMaterial
      })
      materials.curtain.map = null
      cache.forEach((t) => t.dispose())
      cache.clear()
      materials.dispose()
    }
  }, [registry, materials, tweens])

  return registry
}
