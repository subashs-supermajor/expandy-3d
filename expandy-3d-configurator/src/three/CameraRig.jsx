import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { MathUtils, Vector3 } from 'three'
import { CAMERA, CAMERA_LIMITS, CAMERA_VIEWS, DEFAULT_VIEW, SCENE } from './ModelConfiguration.js'

// How far the orbit centre may move from the view's own (pan, zoom to pointer).
const PAN_LIMIT = new Vector3(1.5, 1.2, 1.9)
const tmp = new Vector3()
const tmp2 = new Vector3()

/**
 * Is `p` a place the camera may be (SCENE.cameraBounds)? Outside the building,
 * or in its open air (room, alcove), at least `margin` from every surface.
 * An open box with `joinsMaxZ` runs on into the next one in +z (no margin
 * there), so the camera can pass from the room into the alcove.
 */
function isFree(p) {
  const b = SCENE.cameraBounds
  if (!b) return true
  if (p.y < b.minY) return false
  if (!b.solid) return true
  const m = b.margin ?? 0
  const { min, max } = b.solid
  if (p.x < min[0] - m || p.x > max[0] + m || p.y < min[1] - m || p.y > max[1] + m || p.z < min[2] - m || p.z > max[2]) return true
  return b.open.some(
    (o) =>
      p.x >= o.min[0] + m &&
      p.x <= o.max[0] - m &&
      p.y >= o.min[1] + m &&
      p.y <= o.max[1] - m &&
      p.z >= o.min[2] + m &&
      p.z <= (o.joinsMaxZ ? o.max[2] + m : o.max[2] - m),
  )
}

/** Free all along the way from `a` to `b` (in steps of a few cm: no tunnelling through a wall). */
function pathFree(a, b) {
  const steps = Math.max(1, Math.ceil(a.distanceTo(b) / 0.03))
  for (let i = 1; i <= steps; i++) {
    if (!isFree(tmp.lerpVectors(a, b, i / steps))) return false
  }
  return true
}

const slide = new Vector3()
const AXES = ['x', 'y', 'z']

/**
 * Moves the camera from `from` towards `to` as far as the walls allow: the
 * whole way if the path is clear, otherwise sliding along the wall (each
 * axis on its own). Returns true when the camera could not go all the way.
 */
function moveCamera(from, fromTarget, to, toTarget, out) {
  if (pathFree(from, to)) {
    out.copy(to)
    return false
  }
  // A zoom (the distance to the orbit centre changes) just stops at the wall;
  // orbiting (same distance) slides along it.
  const travel = from.distanceTo(to)
  const zoom = Math.abs(to.distanceTo(toTarget) - from.distanceTo(fromTarget)) > travel * 0.3
  if (zoom) {
    const steps = Math.max(1, Math.ceil(from.distanceTo(to) / 0.01))
    out.copy(from)
    for (let i = 1; i <= steps; i++) {
      slide.lerpVectors(from, to, i / steps)
      if (!isFree(slide)) break
      out.copy(slide)
    }
    return true
  }
  slide.copy(from)
  for (const axis of AXES) {
    const keep = slide[axis]
    const start = slide.clone()
    slide[axis] = to[axis]
    if (!pathFree(start, slide)) slide[axis] = keep
  }
  out.copy(slide)
  return true
}

/**
 * Camera views, framing and the imperative API used by the viewer buttons:
 * reset(), zoom(factor). The active view (Front / Side / Inside / Expander)
 * comes in as `view`; switching eases the camera there and applies that
 * view's orbit limits. User input cancels a move. Until the user interacts,
 * the camera re-frames on resize so the product always fits.
 */
export function CameraRig({ apiRef, view = DEFAULT_VIEW, onInteract }) {
  const camera = useThree((s) => s.camera)
  const scene = useThree((s) => s.scene)
  const controls = useThree((s) => s.controls)
  const gl = useThree((s) => s.gl)
  const width = useThree((s) => s.size.width)
  const height = useThree((s) => s.size.height)
  const invalidate = useThree((s) => s.invalidate)

  const animation = useRef(null)
  const touched = useRef(false)
  const first = useRef(true)
  const home = useRef(new Vector3())
  // The last camera position (and orbit centre) known to be clear of the walls.
  const lastFree = useRef({ valid: false, position: new Vector3(), target: new Vector3() }).current

  const computeView = useCallback(
    (key) => {
      const v = CAMERA_VIEWS[key] ?? CAMERA_VIEWS[DEFAULT_VIEW]
      const target = new Vector3(...v.target)
      if (v.position) return { position: new Vector3(...v.position), target }
      const aspect = width / Math.max(height, 1)
      const vfov = MathUtils.degToRad(camera.fov)
      const fitHeight = v.framing.height / 2 / Math.tan(vfov / 2)
      const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect)
      const fitWidth = v.framing.width / 2 / Math.tan(hfov / 2)
      const limits = CAMERA_LIMITS[v.limits] ?? CAMERA_LIMITS.outside
      const distance = MathUtils.clamp(
        Math.max(fitHeight, fitWidth) * CAMERA.framingMargin,
        limits.minDistance,
        limits.maxDistance,
      )
      return { position: target.clone().addScaledVector(new Vector3(...v.direction).normalize(), distance), target }
    },
    [camera, width, height],
  )

  const applyLimits = useCallback(
    (key) => {
      if (!controls) return
      const limits = CAMERA_LIMITS[CAMERA_VIEWS[key]?.limits] ?? CAMERA_LIMITS.outside
      // Widen first so the eased move is never clamped half-way.
      Object.assign(controls, {
        minDistance: Math.min(limits.minDistance, CAMERA_LIMITS.inside.minDistance),
        maxDistance: Math.max(limits.maxDistance, CAMERA_LIMITS.outside.maxDistance),
        minPolarAngle: 0,
        maxPolarAngle: Math.PI,
        minAzimuthAngle: -Infinity,
        maxAzimuthAngle: Infinity,
        enablePan: limits.enablePan,
        zoomToCursor: limits.zoomToCursor,
      })
      return limits
    },
    [controls],
  )

  const pendingLimits = useRef(null)

  // Dev only: window.__expandyCamera lets you read camera/target to tune CAMERA_VIEWS.
  useEffect(() => {
    if (!import.meta.env.DEV || !controls) return
    window.__expandyCamera = { camera, controls, scene }
    return () => delete window.__expandyCamera
  }, [camera, controls, scene])

  // Initial placement and resize re-framing.
  useLayoutEffect(() => {
    if (!controls || touched.current) return
    const { position, target } = computeView(view)
    if (first.current) {
      first.current = false
      camera.position.copy(position)
      controls.target.copy(target)
      home.current.copy(target)
      lastFree.valid = false
      Object.assign(controls, CAMERA_LIMITS[CAMERA_VIEWS[view].limits])
      controls.update()
      invalidate()
    } else if (!animation.current) {
      camera.position.copy(position)
      controls.target.copy(target)
      lastFree.valid = false
      controls.update()
      invalidate()
    }
    // computeView changes with size; `view` changes are handled below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controls, computeView])

  // View switching.
  useEffect(() => {
    if (!controls || first.current) return
    touched.current = false
    pendingLimits.current = applyLimits(view)
    animation.current = { ...computeView(view), view: true }
    home.current.copy(animation.current.target)
    invalidate()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view])

  useEffect(() => {
    if (!controls) return
    const onStart = () => {
      if (animation.current) {
        animation.current = null
        if (pendingLimits.current) Object.assign(controls, pendingLimits.current)
        pendingLimits.current = null
      }
      touched.current = true
      onInteract?.()
    }
    const onChange = () => {
      const p = camera.position
      // Walls and the tub are solid: zooming and orbiting stop at (and slide
      // along) them. View changes are eased moves between free spots and go
      // straight there.
      if (animation.current?.view || !lastFree.valid || !isFree(lastFree.position)) {
        lastFree.valid = true
        lastFree.position.copy(p)
        lastFree.target.copy(controls.target)
      } else if (!p.equals(lastFree.position)) {
        tmp2.copy(p)
        if (moveCamera(lastFree.position, lastFree.target, tmp2, controls.target, p)) {
          // Blocked: the orbit centre stays where it was, and a zoom-button move stops here.
          controls.target.copy(lastFree.target)
          if (animation.current) animation.current = null
          camera.lookAt(controls.target)
        }
        lastFree.position.copy(p)
        lastFree.target.copy(controls.target)
      } else lastFree.target.copy(controls.target)
      if (!controls.enablePan) return
      const t = controls.target
      tmp.copy(home.current).sub(PAN_LIMIT)
      t.max(tmp)
      tmp.copy(home.current).add(PAN_LIMIT)
      t.min(tmp)
    }
    controls.addEventListener('start', onStart)
    controls.addEventListener('change', onChange)
    // Allow zooming past controls.target into the bathtub alcove when scrolling in.
    const onWheel = (e) => {
      if (e.deltaY >= 0 || !controls.enablePan) return
      const dist = camera.position.distanceTo(controls.target)
      if (dist > controls.minDistance + 0.25) return
      const dir = new Vector3()
      camera.getWorldDirection(dir)
      const step = Math.min(0.18, Math.max(0.06, dist * 0.5))
      controls.target.addScaledVector(dir, step)
      controls.target.x = MathUtils.clamp(controls.target.x, -1.3, 1.35)
      controls.target.y = MathUtils.clamp(controls.target.y, 0.15, 2.35)
      controls.target.z = MathUtils.clamp(controls.target.z, -0.72, 2.4)
      camera.position.addScaledVector(dir, step * 0.5)
      controls.update()
      invalidate()
    }
    const dom = gl.domElement
    dom.addEventListener('wheel', onWheel, { passive: true })
    return () => {
      controls.removeEventListener('start', onStart)
      controls.removeEventListener('change', onChange)
      dom.removeEventListener('wheel', onWheel)
    }
  }, [camera, controls, gl, invalidate, onInteract])

  useImperativeHandle(
    apiRef,
    () => ({
      reset() {
        touched.current = false
        pendingLimits.current = applyLimits(view)
        animation.current = { ...computeView(view), view: true }
        invalidate()
      },
      zoom(factor) {
        if (!controls) return
        const offset = camera.position.clone().sub(controls.target)
        const desired = offset.length() * factor
        if (factor < 1 && desired < controls.minDistance + 0.15 && controls.enablePan) {
          const dir = new Vector3()
          camera.getWorldDirection(dir)
          const step = Math.max(0.12, controls.minDistance - desired + 0.1)
          const nextTarget = controls.target.clone().addScaledVector(dir, step)
          nextTarget.x = MathUtils.clamp(nextTarget.x, -1.3, 1.35)
          nextTarget.y = MathUtils.clamp(nextTarget.y, 0.15, 2.35)
          nextTarget.z = MathUtils.clamp(nextTarget.z, -0.72, 2.4)
          animation.current = {
            position: camera.position.clone().addScaledVector(dir, step * 0.5),
            target: nextTarget,
          }
        } else {
          const distance = MathUtils.clamp(desired, controls.minDistance, controls.maxDistance)
          animation.current = {
            position: controls.target.clone().add(offset.setLength(distance)),
            target: controls.target.clone(),
          }
        }
        touched.current = true
        invalidate()
      },
    }),
    [camera, controls, computeView, applyLimits, invalidate, view],
  )

  // Near plane scaled with the orbit distance: from far outside the room the
  // depth buffer keeps its precision (no flicker between close surfaces);
  // inside the room the camera can still get close to things.
  useFrame(() => {
    if (!controls) return
    const near = MathUtils.clamp(camera.position.distanceTo(controls.target) * CAMERA.nearPerMetre, 0.02, 0.3)
    if (Math.abs(near - camera.near) > camera.near * 0.02) {
      camera.near = near
      camera.updateProjectionMatrix()
    }
  })

  // Fixed-duration eased move: the same speed whatever the frame rate.
  useFrame(() => {
    const a = animation.current
    if (!a || !controls) return
    if (!a.from) {
      a.from = { position: camera.position.clone(), target: controls.target.clone() }
      a.start = performance.now()
      const travel = Math.max(a.from.position.distanceTo(a.position), a.from.target.distanceTo(a.target))
      a.duration = MathUtils.clamp(500 + travel * 180, 500, 1200)
    }
    const t = Math.min((performance.now() - a.start) / a.duration, 1)
    const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2
    camera.position.lerpVectors(a.from.position, a.position, e)
    controls.target.lerpVectors(a.from.target, a.target, e)
    controls.update()
    if (t >= 1) {
      animation.current = null
      if (pendingLimits.current) Object.assign(controls, pendingLimits.current)
      pendingLimits.current = null
      controls.update()
    }
    invalidate()
  })

  return null
}
