import { Component, Suspense, useEffect, useMemo } from 'react'
import { useGLTF } from '@react-three/drei'
import { Box3, Vector3 } from 'three'
import { MODEL_PLACEMENT, SCENE } from './ModelConfiguration.js'
import { useModelConfiguration } from './useModelConfiguration.js'
import { useCutaway } from './useCutaway.js'
import { useBathroomFixtures } from './useBathroomFixtures.js'
import { buildExpandyModel } from './expandyModel.js'
import { buildBathroomSet } from './bathroomSet.js'

/** Placement for the GLB (see MODEL_PLACEMENT). */
function computePlacement(scene) {
  const { normalize, targetHeight, rotationY = 0, offset = [0, 0, 0] } = MODEL_PLACEMENT
  if (!normalize) return { position: offset, scale: 1, rotationY }
  const box = new Box3().setFromObject(scene)
  if (box.isEmpty()) return { position: offset, scale: 1, rotationY }
  const size = box.getSize(new Vector3())
  const center = box.getCenter(new Vector3())
  const scale = size.y > 0 ? targetHeight / size.y : 1
  return {
    position: [-center.x * scale + offset[0], -box.min.y * scale + offset[1], -center.z * scale + offset[2]],
    scale,
    rotationY,
  }
}

function GLBModel({ url, dracoDecoderPath, selection, runtimeConfig, onReport }) {
  // useGLTF caches by URL, so the file is fetched and parsed once.
  const { scene } = useGLTF(url, dracoDecoderPath || true, true)
  const placement = useMemo(() => computePlacement(scene), [scene])
  useModelConfiguration(scene, selection, runtimeConfig, onReport)
  useCutaway(scene)
  useBathroomFixtures(scene)
  return (
    <group rotation-y={placement.rotationY}>
      <group position={placement.position} scale={placement.scale}>
        <primitive object={scene} />
      </group>
    </group>
  )
}

/** The same model built in the browser, used when the GLB is missing or fails. */
function BuiltInModel({ selection, runtimeConfig, onReport }) {
  const model = useMemo(() => buildExpandyModel(), [])
  useEffect(() => () => model.dispose(), [model])
  useModelConfiguration(model.root, selection, runtimeConfig, onReport)
  return <primitive object={model.root} />
}

export function BathroomSet({ enabled = true }) {
  const set = useMemo(() => (enabled && SCENE.showBathroom ? buildBathroomSet() : null), [enabled])
  useEffect(() => () => set?.dispose(), [set])
  return set ? <primitive object={set.group} /> : null
}

class ModelErrorBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error) {
    console.warn('[EXPANDY] The 3D model could not be loaded:', error?.message ?? error)
    this.props.onError?.(error)
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

/**
 * Picks what to render:
 *   - the GLB (public/models/expandy.glb or the configured URL) when available,
 *   - otherwise the built-in procedural model (if `schematicPreview` is on).
 */
export function ModelLoader({ runtimeConfig, selection, glbFailed, onGlbError, onReport }) {
  const useGlb = runtimeConfig.modelAvailable && !glbFailed

  if (useGlb) {
    return (
      <ModelErrorBoundary onError={onGlbError}>
        <Suspense fallback={null}>
          <GLBModel
            url={runtimeConfig.modelUrl}
            dracoDecoderPath={runtimeConfig.dracoDecoderPath}
            selection={selection}
            runtimeConfig={runtimeConfig}
            onReport={onReport}
          />
        </Suspense>
      </ModelErrorBoundary>
    )
  }

  if (!runtimeConfig.schematicPreview) return null
  return <BuiltInModel selection={selection} runtimeConfig={runtimeConfig} onReport={onReport} />
}
