import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { Box3, DoubleSide, Ray, Vector3 } from 'three'
import { MESH_ROLES, SCENE } from './ModelConfiguration.js'

const ray = new Ray()
const hit = new Vector3()
const point = new Vector3()
const lastCamera = new Vector3(Infinity, 0, 0)
const lastTarget = new Vector3(Infinity, 0, 0)

/** Objects the cutaway currently hides (a mirror shows them: it sees the room whole). */
export const cutawayHidden = new Set()
// (also the open-dollhouse nodes, SCENE.openNodes)

/**
 * Hides room walls (SCENE.cutawayNodes) that stand between the camera and
 * the product, so the product is never hidden behind a wall: the side
 * view opens up like a room diagram. Runs only when the camera moves.
 */
export function useCutaway(root) {
  const { walls, samples } = useMemo(() => {
    const list = []
    lastCamera.set(Infinity, 0, 0) // re-evaluate for a new model
    cutawayHidden.clear()
    // Room shells solid from both sides (the room box seen from outside).
    if (SCENE.solidShellNodes) {
      root.traverse((o) => {
        if (!o.isMesh) return
        for (let n = o; n && n !== root; n = n.parent) {
          if (SCENE.solidShellNodes.test(n.name)) {
            for (const m of [o.material].flat()) if (m.side !== DoubleSide) {
              m.side = DoubleSide
              m.needsUpdate = true
            }
            break
          }
        }
      })
    }
    // Open front: always-hidden nodes (the door wall).
    if (SCENE.openNodes) {
      root.traverse((o) => {
        if (o !== root && SCENE.openNodes.test(o.name)) {
          o.visible = false
          cutawayHidden.add(o)
        }
      })
    }
    if (!SCENE.cutawayNodes) return { walls: list, samples: [] }
    root.updateWorldMatrix(true, true)
    // Points spread through the product (every mapped role), shrunk 15%.
    const productNames = new Set(Object.values(MESH_ROLES).flatMap((r) => r.names ?? []))
    const product = new Box3()
    root.traverse((o) => productNames.has(o.name) && product.expandByObject(o))
    const samples = []
    if (!product.isEmpty()) {
      const c = product.getCenter(new Vector3())
      const h = product.getSize(new Vector3()).multiplyScalar(0.425)
      for (const fx of [-1, 0, 1]) for (const fy of [-1, -0.5, 0, 0.5, 1]) for (const fz of [-1, 0, 1]) {
        samples.push(new Vector3(c.x + fx * h.x, c.y + fy * h.y, c.z + fz * h.z))
      }
    }

    const byName = new Map()
    root.traverse((o) => o.name && byName.set(o.name, o))
    // A wall can be a mesh, or a group (a wall with things mounted on it):
    // either way the whole object hides. Walls inside a wall are not separate.
    const isWall = (o) => o !== root && SCENE.cutawayNodes.test(o.name)
    root.traverse((o) => {
      if (!isWall(o)) return
      for (let p = o.parent; p && p !== root; p = p.parent) if (isWall(p)) return
      const box = new Box3().setFromObject(o)
      if (box.isEmpty()) return
      // Walls are often zero-thickness planes: give them some depth, and
      // shrink the other sides a little so a wall merely touching the line of
      // sight stays.
      const size = box.getSize(new Vector3())
      for (const axis of ['x', 'y', 'z']) {
        const d = size[axis] < 0.02 ? 0.01 : -0.005
        box.min[axis] -= d
        box.max[axis] += d
      }
      const attached = (SCENE.cutawayAttached?.[o.name] ?? []).map((n) => byName.get(n)).filter(Boolean)
      list.push({ mesh: o, box, attached })
    })
    return { walls: list, samples }
  }, [root])

  useFrame(({ camera, controls }) => {
    if (!walls.length) return
    const target = controls?.target
    if (!target) return
    if (camera.position.equals(lastCamera) && target.equals(lastTarget)) return
    lastCamera.copy(camera.position)
    lastTarget.copy(target)

    // Lines of sight to points spread through the product, plus the target.
    const blocked = new Set()
    for (const p of [target, ...samples]) {
      point.copy(p)
      const distance = camera.position.distanceTo(point)
      ray.origin.copy(camera.position)
      ray.direction.subVectors(point, camera.position).normalize()
      for (const wall of walls) {
        if (!blocked.has(wall) && ray.intersectBox(wall.box, hit) && hit.distanceTo(camera.position) < distance) blocked.add(wall)
      }
    }
    for (const wall of walls) {
      const visible = !blocked.has(wall)
      for (const o of [wall.mesh, ...wall.attached]) {
        o.visible = visible
        if (visible) cutawayHidden.delete(o)
        else cutawayHidden.add(o)
      }
    }
  })
}
