import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  PointLight,
  Raycaster,
  TorusGeometry,
  Vector3,
} from 'three'
import { MirrorReflector } from './MirrorReflector.js'
import { cutawayHidden } from './useCutaway.js'
import { FIXTURES } from './ModelConfiguration.js'
import { applyFabricSurfaces } from './fabricSurfaces.js'
import { reflectRoom } from './ModelMaterials.js'

const POLISHED_METAL = /^(M_Chrome_Polished|M_Brass)$/

/**
 * Live bathroom fixtures on a loaded GLB:
 *
 *   - Mirror: the mirror glass (FIXTURES.mirror.node) becomes a real planar
 *     reflector. It renders the room from the mirrored camera every frame the
 *     view changes, so it shows what is opposite at any angle you orbit to.
 *   - Tub drain: a chrome drain with a slotted grate, dropped onto the tub
 *     floor (FIXTURES.drain) wherever its surface is.
 *   - Fabric and paint detail: terry loops on the towels, pile on the bath
 *     mat, a smooth paint finish on the walls (src/three/fabricSurfaces.js).
 *
 * Both are optional: nothing happens if the GLB has no such nodes.
 */
export function useBathroomFixtures(root) {
  const gl = useThree((s) => s.gl)
  const invalidate = useThree((s) => s.invalidate)

  // Towels, bath mat and wall paint.
  useEffect(() => {
    const undo = applyFabricSurfaces(root)
    invalidate()
    return undo
  }, [root, invalidate])

  // Polished chrome on the fittings (drain, faucet, toilet hardware): a real
  // reflection of the room, so it reads as bright chrome, not dark grey.
  useEffect(() => {
    const undo = []
    const done = new Set()
    root.traverse((o) => {
      const m = o.material
      if (!o.isMesh || !m || done.has(m) || !POLISHED_METAL.test(m.name)) return
      done.add(m)
      undo.push(reflectRoom(m, 1.1))
    })
    invalidate()
    return () => undo.forEach((u) => u())
  }, [root, invalidate])

  // Ceiling light: the frosted bulbs glow warm, and each casts a soft halo
  // on the ceiling and walls around the fixture (no shadows, short range).
  useEffect(() => {
    const cfg = FIXTURES.ceilingLight
    const fixture = cfg && root.getObjectByName(cfg.node)
    if (!fixture) return
    const undo = []
    const done = new Set()
    fixture.traverse((o) => {
      if (!o.isMesh || !cfg.bulb.test(o.name)) return
      const m = o.material
      if (m && !done.has(m)) {
        done.add(m)
        const before = { emissive: m.emissive.clone(), emissiveIntensity: m.emissiveIntensity }
        m.emissive.set(cfg.glow)
        m.emissiveIntensity = cfg.glowIntensity
        undo.push(() => {
          m.emissive.copy(before.emissive)
          m.emissiveIntensity = before.emissiveIntensity
        })
      }
      const light = new PointLight(cfg.glow, cfg.haloIntensity, cfg.haloDistance, 2)
      light.name = `${o.name}_halo`
      light.position.copy(o.position)
      o.parent.add(light)
      undo.push(() => light.removeFromParent())
    })
    invalidate()
    return () => undo.forEach((u) => u())
  }, [root, invalidate])

  // Mirror.
  useEffect(() => {
    const cfg = FIXTURES.mirror
    const glass = cfg && root.getObjectByName(cfg.node)
    if (!glass?.isMesh || !glass.parent) return
    const size = Math.min(cfg.maxTextureSize, Math.round(cfg.textureSize * gl.getPixelRatio()))
    const mirror = new MirrorReflector(glass.geometry, {
      textureWidth: size,
      textureHeight: Math.round(size * cfg.aspect),
      color: cfg.tint,
      multisample: cfg.multisample,
      // The mirror sees the whole room, walls the cutaway opened included.
      // Show what the cutaway hides, then put back exactly what was there.
      onBeforeReflect: () =>
        cutawayHidden.forEach((o) => {
          o.userData.visibleBeforeReflect = o.visible
          o.visible = true
        }),
      onAfterReflect: () => cutawayHidden.forEach((o) => (o.visible = o.userData.visibleBeforeReflect ?? false)),
    })
    mirror.name = `${glass.name}_reflector`
    mirror.position.copy(glass.position)
    mirror.quaternion.copy(glass.quaternion)
    mirror.scale.copy(glass.scale)
    // Glass faces +z of its own space, as the reflector does. Stand it a few
    // millimetres proud of the glass: the frame sits just behind the glass, and
    // it must not fill the reflection.
    mirror.translateZ(0.004)
    glass.parent.add(mirror)
    glass.visible = false
    invalidate()
    return () => {
      mirror.removeFromParent()
      mirror.dispose()
      glass.visible = true
    }
  }, [root, gl, invalidate])

  // Tub drain.
  useEffect(() => {
    const cfg = FIXTURES.drain
    const floor = cfg && root.getObjectByName(cfg.floorNode)
    if (!floor) return
    root.updateWorldMatrix(true, true)
    const [x, z] = cfg.position
    const ray = new Raycaster(new Vector3(x, 1.5, z), new Vector3(0, -1, 0))
    const hit = ray.intersectObject(floor, true)[0]
    if (!hit) return
    const drain = buildDrain(cfg.radius)
    drain.position.copy(hit.point)
    drain.position.y += 0.001
    // Into the root's space (the GLB may be placed / scaled).
    root.worldToLocal(drain.position)
    root.add(drain)
    invalidate()
    return () => {
      drain.removeFromParent()
      drain.traverse((o) => o.isMesh && o.geometry.dispose())
      drain.userData.materials.forEach((m) => m.dispose())
    }
  }, [root, invalidate])
}

/** Chrome flange, dark drain hole, and a cross of chrome grate bars. */
function buildDrain(r) {
  const chrome = new MeshStandardMaterial({ color: '#dfe2e5', metalness: 1, roughness: 0.18 })
  const hole = new MeshStandardMaterial({ color: '#1c1d1f', metalness: 0.2, roughness: 0.7 })
  const g = new Group()
  g.name = 'tub_drain'
  g.userData.materials = [chrome, hole]

  const flange = new Mesh(new TorusGeometry(r * 0.88, r * 0.12, 12, 48), chrome)
  flange.rotation.x = -Math.PI / 2
  flange.scale.z = 0.45
  flange.position.y = r * 0.04
  g.add(flange)

  const opening = new Mesh(new CylinderGeometry(r * 0.8, r * 0.8, 0.002, 48), hole)
  opening.position.y = 0.001
  g.add(opening)

  // Grate: concentric ring plus radial bars.
  const ring = new Mesh(new TorusGeometry(r * 0.42, r * 0.06, 8, 40), chrome)
  ring.rotation.x = -Math.PI / 2
  ring.scale.z = 0.5
  ring.position.y = r * 0.04
  g.add(ring)
  for (let i = 0; i < 4; i++) {
    const bar = new Mesh(new BoxGeometry(r * 1.6, r * 0.06, r * 0.1), chrome)
    bar.rotation.y = (i * Math.PI) / 4
    bar.position.y = r * 0.04
    g.add(bar)
  }
  const cap = new Mesh(new CylinderGeometry(r * 0.16, r * 0.16, r * 0.1, 24), chrome)
  cap.position.y = r * 0.05
  g.add(cap)

  g.traverse((o) => {
    if (o.isMesh) o.receiveShadow = true
  })
  return g
}
