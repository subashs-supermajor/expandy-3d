import { Vector3 } from 'three'
import { renderShot } from './renderShot.js'

/**
 * 360° panoramas of the configured bathroom, rendered from the live scene.
 *
 * VIEWPOINTS are eye-height positions inside the room (metres, GLB space).
 * `yaw` is the direction at the centre of the image, in radians from -z (the
 * tub), turning right (towards +x). Each capture is a standard
 * equirectangular image (2:1, the centre looking along `yaw`), so it also
 * works in any 360° photo viewer.
 *
 * The room is shown exactly as in the 3D view: same lighting, shadows,
 * ambient occlusion and tone mapping, and open at the front (no door wall).
 */
export const VIEWPOINTS = {
  room: { label: 'Room', position: [0, 1.25, 1.35], yaw: 0 },
  entrance: { label: 'Entrance', position: [0.35, 1.25, 2.2], yaw: 0.14 },
  shower: { label: 'In the shower', position: [0, 1.25, -0.4], yaw: Math.PI },
}

export const PANORAMA = {
  /** Cube face size in px; the image is 4 faces wide and 2 high. */
  faceSize: 1536,
  lowPowerFaceSize: 1024,
}

// Cube faces: look direction and up. Screen right = forward x up.
const FACES = [
  [new Vector3(1, 0, 0), new Vector3(0, 1, 0)],
  [new Vector3(-1, 0, 0), new Vector3(0, 1, 0)],
  [new Vector3(0, 1, 0), new Vector3(0, 0, 1)],
  [new Vector3(0, -1, 0), new Vector3(0, 0, -1)],
  [new Vector3(0, 0, 1), new Vector3(0, 1, 0)],
  [new Vector3(0, 0, -1), new Vector3(0, 1, 0)],
].map(([f, u]) => ({ f, u, r: new Vector3().crossVectors(f, u) }))

/**
 * Renders a panorama from `position` and returns it on a 2D canvas.
 */
export function renderPanorama({ gl, scene, camera, position, yaw = 0, faceSize = PANORAMA.faceSize }) {
  const eye = new Vector3(...position)
  const faces = FACES.map(({ f, u }) => {
    const canvas = renderShot({
      gl,
      scene,
      camera,
      width: faceSize,
      height: faceSize,
      pose: (cam) => {
        cam.fov = 90
        cam.near = 0.03
        cam.up.copy(u)
        cam.position.copy(eye)
        cam.lookAt(eye.clone().add(f))
      },
    })
    return canvas.getContext('2d').getImageData(0, 0, faceSize, faceSize).data
  })

  // Cube faces -> equirectangular, bilinear.
  const W = faceSize * 4
  const H = faceSize * 2
  const out = document.createElement('canvas')
  out.width = W
  out.height = H
  const ctx = out.getContext('2d')
  const image = ctx.createImageData(W, H)
  const dst = image.data
  const S = faceSize
  const max = S - 1
  const fx = FACES.map((F) => [F.f.x, F.f.y, F.f.z, F.u.x, F.u.y, F.u.z, F.r.x, F.r.y, F.r.z])
  for (let j = 0; j < H; j++) {
    const lat = Math.PI / 2 - ((j + 0.5) / H) * Math.PI
    const cl = Math.cos(lat)
    const dy = Math.sin(lat)
    for (let i = 0; i < W; i++) {
      const lon = ((i + 0.5) / W) * Math.PI * 2 - Math.PI + yaw
      const dx = Math.sin(lon) * cl
      const dz = -Math.cos(lon) * cl
      // Face = the major axis of the direction.
      const ax = Math.abs(dx)
      const ay = Math.abs(dy)
      const az = Math.abs(dz)
      const k = ax >= ay && ax >= az ? (dx > 0 ? 0 : 1) : ay >= az ? (dy > 0 ? 2 : 3) : dz > 0 ? 4 : 5
      const F = fx[k]
      const along = dx * F[0] + dy * F[1] + dz * F[2]
      const sx = (dx * F[6] + dy * F[7] + dz * F[8]) / along
      const sy = (dx * F[3] + dy * F[4] + dz * F[5]) / along
      const px = Math.min(max, Math.max(0, ((sx + 1) / 2) * S - 0.5))
      const py = Math.min(max, Math.max(0, ((1 - sy) / 2) * S - 0.5))
      const x0 = px | 0
      const y0 = py | 0
      const x1 = Math.min(max, x0 + 1)
      const y1 = Math.min(max, y0 + 1)
      const tx = px - x0
      const ty = py - y0
      const src = faces[k]
      const a = (y0 * S + x0) * 4
      const b = (y0 * S + x1) * 4
      const c = (y1 * S + x0) * 4
      const d = (y1 * S + x1) * 4
      const o = (j * W + i) * 4
      for (let ch = 0; ch < 3; ch++) {
        const top = src[a + ch] + (src[b + ch] - src[a + ch]) * tx
        const bottom = src[c + ch] + (src[d + ch] - src[c + ch]) * tx
        dst[o + ch] = top + (bottom - top) * ty
      }
      dst[o + 3] = 255
    }
  }
  ctx.putImageData(image, 0, 0)
  return out
}
