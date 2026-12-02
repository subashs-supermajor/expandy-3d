import {
  Color,
  HalfFloatType,
  Matrix4,
  Mesh,
  Plane,
  ShaderMaterial,
  UniformsUtils,
  Vector3,
  WebGLRenderTarget,
} from 'three'

/**
 * A planar mirror, after three.js's Reflector (MIT), with one change: the
 * part of the room behind the mirror is cut away with a renderer clipping
 * plane instead of an oblique near plane. The oblique projection clips the
 * whole reflection to black when the camera is far from the mirror (the Side
 * view stands outside the room); a clipping plane holds at any distance.
 *
 * The mirror faces +z of its own space, like a PlaneGeometry.
 * onBeforeReflect / onAfterReflect run around the reflection render.
 */
export class MirrorReflector extends Mesh {
  constructor(geometry, { textureWidth = 512, textureHeight = 512, color = 0xc9cfd1, multisample = 4, clipOffset = 0.002, onBeforeReflect, onAfterReflect } = {}) {
    super(geometry)
    this.isMirror = true
    this.type = 'MirrorReflector'

    const renderTarget = new WebGLRenderTarget(textureWidth, textureHeight, { samples: multisample, type: HalfFloatType })
    const textureMatrix = new Matrix4()
    const virtualCamera = new Map()
    const normal = new Vector3()
    const mirrorPos = new Vector3()
    const cameraPos = new Vector3()
    const rotation = new Matrix4()
    const lookAt = new Vector3()
    const target = new Vector3()
    const view = new Vector3()
    const plane = new Plane()

    this.material = new ShaderMaterial({
      name: 'MirrorReflector',
      uniforms: UniformsUtils.merge([
        { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
      ]),
      vertexShader: /* glsl */ `
        uniform mat4 textureMatrix;
        varying vec4 vUv;
        void main() {
          vUv = textureMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 color;
        uniform sampler2D tDiffuse;
        varying vec4 vUv;
        void main() {
          vec4 base = texture2DProj(tDiffuse, vUv);
          // Silvered glass: a touch darker and cooler than the room.
          gl_FragColor = vec4(base.rgb * color, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    })
    this.material.uniforms.color.value = new Color(color)
    this.material.uniforms.tDiffuse.value = renderTarget.texture
    this.material.uniforms.textureMatrix.value = textureMatrix

    this.onBeforeRender = (renderer, scene, camera) => {
      mirrorPos.setFromMatrixPosition(this.matrixWorld)
      cameraPos.setFromMatrixPosition(camera.matrixWorld)
      rotation.extractRotation(this.matrixWorld)
      normal.set(0, 0, 1).applyMatrix4(rotation)
      view.subVectors(mirrorPos, cameraPos)
      if (view.dot(normal) > 0) return // seen from behind

      let mirrorCamera = virtualCamera.get(camera)
      if (!mirrorCamera) {
        mirrorCamera = camera.clone()
        virtualCamera.set(camera, mirrorCamera)
      }

      view.reflect(normal).negate().add(mirrorPos)
      rotation.extractRotation(camera.matrixWorld)
      lookAt.set(0, 0, -1).applyMatrix4(rotation).add(cameraPos)
      target.subVectors(mirrorPos, lookAt).reflect(normal).negate().add(mirrorPos)

      mirrorCamera.position.copy(view)
      mirrorCamera.up.set(0, 1, 0).applyMatrix4(rotation).reflect(normal)
      mirrorCamera.lookAt(target)
      mirrorCamera.near = camera.near
      mirrorCamera.far = camera.far
      mirrorCamera.updateMatrixWorld()
      mirrorCamera.projectionMatrix.copy(camera.projectionMatrix)
      mirrorCamera.projectionMatrix.elements[8] *= -1
      mirrorCamera.projectionMatrix.elements[12] *= -1

      textureMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      textureMatrix.multiply(mirrorCamera.projectionMatrix)
      textureMatrix.multiply(mirrorCamera.matrixWorldInverse)
      textureMatrix.multiply(this.matrixWorld)

      // Keep only what is in front of the mirror.
      plane.setFromNormalAndCoplanarPoint(normal, mirrorPos)
      plane.constant -= clipOffset

      const previous = {
        target: renderer.getRenderTarget(),
        // A cube-map face being drawn (e.g. a 360 panorama) must be restored too.
        face: renderer.getActiveCubeFace(),
        mip: renderer.getActiveMipmapLevel(),
        planes: renderer.clippingPlanes,
        xr: renderer.xr.enabled,
        shadows: renderer.shadowMap.autoUpdate,
      }
      this.visible = false
      renderer.xr.enabled = false
      renderer.shadowMap.autoUpdate = false
      renderer.clippingPlanes = [plane]
      renderer.setRenderTarget(renderTarget)
      renderer.state.buffers.depth.setMask(true)
      if (renderer.autoClear === false) renderer.clear()
      onBeforeReflect?.()
      renderer.render(scene, mirrorCamera)
      onAfterReflect?.()
      renderer.setRenderTarget(previous.target, previous.face, previous.mip)
      renderer.clippingPlanes = previous.planes
      renderer.xr.enabled = previous.xr
      renderer.shadowMap.autoUpdate = previous.shadows
      if (camera.viewport !== undefined) renderer.state.viewport(camera.viewport)
      this.visible = true
    }

    this.dispose = () => {
      renderTarget.dispose()
      this.material.dispose()
    }
  }
}
