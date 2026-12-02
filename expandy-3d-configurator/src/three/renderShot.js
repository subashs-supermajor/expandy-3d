import { MathUtils, Vector2, Vector3 } from 'three'
import { CAMERA, CAMERA_VIEWS } from './ModelConfiguration.js'

/** The viewer's post-processing composer, registered by ViewerEnvironment. */
export const viewerPipeline = { composer: null }

/** Behind anything the room leaves open (the dollhouse front): the viewer's backdrop. */
export const SHOT_BACKGROUND = '#f1ede6'

const size = new Vector2()

/**
 * Renders one still through the same pipeline as the live view (shadows,
 * ambient occlusion, tone mapping, anti-aliasing) at an exact pixel size,
 * and returns it on a 2D canvas. `pose(camera)` places the camera; the
 * camera, renderer and composer are put back exactly as they were.
 */
export function renderShot({ gl, scene, camera, width, height, pose, background = SHOT_BACKGROUND }) {
  const composer = viewerPipeline.composer
  const before = {
    position: camera.position.clone(),
    quaternion: camera.quaternion.clone(),
    up: camera.up.clone(),
    fov: camera.fov,
    aspect: camera.aspect,
    near: camera.near,
    dpr: gl.getPixelRatio(),
    size: gl.getSize(size).clone(),
  }
  const out = document.createElement('canvas')
  out.width = width
  out.height = height
  const ctx = out.getContext('2d')
  try {
    gl.setPixelRatio(1)
    gl.setSize(width, height, false)
    composer?.setSize(width, height)
    camera.aspect = width / height
    pose(camera)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld(true)
    gl.shadowMap.needsUpdate = true
    if (composer) composer.render(0)
    else gl.render(scene, camera)
    // Copied in the same task as the render, while the drawing buffer is intact.
    ctx.fillStyle = background
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(gl.domElement, 0, 0, width, height, 0, 0, width, height)
  } finally {
    camera.position.copy(before.position)
    camera.quaternion.copy(before.quaternion)
    camera.up.copy(before.up)
    camera.fov = before.fov
    camera.aspect = before.aspect
    camera.near = before.near
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld(true)
    gl.setPixelRatio(before.dpr)
    gl.setSize(before.size.x, before.size.y, false)
    composer?.setSize(before.size.x, before.size.y)
  }
  return out
}

/** Camera pose of one of CAMERA_VIEWS framed for a given aspect ratio. */
export function viewPose(key, aspect) {
  const v = CAMERA_VIEWS[key] ?? CAMERA_VIEWS.front
  const target = new Vector3(...v.target)
  return (camera) => {
    let position
    if (v.position) {
      position = new Vector3(...v.position)
    } else {
      const vfov = MathUtils.degToRad(CAMERA.fov)
      const fitHeight = v.framing.height / 2 / Math.tan(vfov / 2)
      const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect)
      const fitWidth = v.framing.width / 2 / Math.tan(hfov / 2)
      const distance = Math.max(fitHeight, fitWidth) * CAMERA.framingMargin
      position = target.clone().addScaledVector(new Vector3(...v.direction).normalize(), distance)
    }
    camera.fov = CAMERA.fov
    camera.near = 0.05
    camera.up.set(0, 1, 0)
    camera.position.copy(position)
    camera.lookAt(target)
  }
}
