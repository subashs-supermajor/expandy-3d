import { useImperativeHandle } from 'react'
import { useThree } from '@react-three/fiber'
import { PANORAMA, VIEWPOINTS, renderPanorama } from './panorama.js'
import { renderShot, viewPose } from './renderShot.js'

/**
 * Lives in the main 3D canvas and renders stills of the live scene (current
 * colour, style and pattern) through the viewer's own pipeline:
 *   capture(viewpointKey) -> 360° panorama canvas (PanoramaPanel)
 *   shot({ width, height, view }) -> still canvas (gallery renders)
 */
export function PanoramaCapture({ apiRef, lowPower = false }) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const invalidate = useThree((s) => s.invalidate)
  useImperativeHandle(
    apiRef,
    () => ({
      capture(key) {
        const v = VIEWPOINTS[key] ?? VIEWPOINTS.room
        const canvas = renderPanorama({
          gl,
          scene,
          camera,
          position: v.position,
          yaw: v.yaw,
          faceSize: lowPower ? PANORAMA.lowPowerFaceSize : PANORAMA.faceSize,
        })
        invalidate()
        return canvas
      },
      shot({ width, height, view = 'front' }) {
        const canvas = renderShot({ gl, scene, camera, width, height, pose: viewPose(view, width / height) })
        invalidate()
        return canvas
      },
    }),
    [gl, scene, camera, lowPower, invalidate],
  )
  return null
}
