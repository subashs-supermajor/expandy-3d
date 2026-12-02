import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import { EffectComposer, N8AO, SMAA, ToneMapping } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { Object3D, PMREMGenerator } from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { setProductEnvironment } from './ModelMaterials.js'
import { viewerPipeline } from './renderShot.js'

/**
 * Photographic lighting for the bathroom.
 *
 *   - Image-based light from three's RoomEnvironment (an interior with soft
 *     area lights), generated locally: no HDR download, works under a strict
 *     theme CSP.
 *   - A warm "window" key light from the upper left with soft shadows: the
 *     curtain, rod and fittings cast onto the tub, walls and floor.
 *   - A cool, shadowless fill from the right and a sky/floor bounce.
 *   - Post-processing: ambient occlusion (N8AO) for contact shadows in folds
 *     and corners, neutral tone mapping (keeps curtain colours true), SMAA.
 *
 * LIGHTING is the place to tune it. `lowPower` (phones) halves the effects.
 */
export const LIGHTING = {
  environmentIntensity: 0.42,
  key: { position: [-2.6, 4.2, 3.2], target: [0.1, 0.9, -0.3], intensity: 2.1, color: '#fff1dc' },
  fill: { position: [3, 2.2, 3.5], intensity: 0.45, color: '#e8f0ff' },
  // Light bouncing off the floor: lifts the ceiling and the underside of things.
  bounce: { position: [0, 0.5, 1.6], intensity: 2.2, color: '#fff6ea' },
  hemisphere: { sky: '#f4f1ec', ground: '#e8e1d6', intensity: 0.62 },
  shadow: { mapSize: 2048, radius: 6, bias: -0.0003, normalBias: 0.025, area: [-2.6, 2.6, 2.6, -2.6] }, // in light space: covers the room
  ao: { radius: 0.45, distanceFalloff: 0.8, intensity: 2.2 },
}

function RoomLight({ intensity }) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => {
    const pmrem = new PMREMGenerator(gl)
    const room = new RoomEnvironment()
    const env = pmrem.fromScene(room, 0.04).texture
    scene.environment = env
    scene.environmentIntensity = intensity
    setProductEnvironment(env)
    invalidate()
    return () => {
      setProductEnvironment(null)
      scene.environment = null
      env.dispose()
      room.dispose?.()
      pmrem.dispose()
    }
  }, [gl, scene, intensity, invalidate])
  return null
}

export function ViewerEnvironment({ lowPower = false }) {
  const { key, fill, bounce, hemisphere, shadow, ao } = LIGHTING
  const [left, right, top, bottom] = shadow.area
  const mapSize = lowPower ? 1024 : shadow.mapSize
  // The light aims at this; it must be in the scene so its matrix updates.
  const target = useMemo(() => {
    const o = new Object3D()
    o.position.set(...key.target)
    return o
  }, [key.target])

  return (
    <>
      <RoomLight intensity={LIGHTING.environmentIntensity} />
      <hemisphereLight args={[hemisphere.sky, hemisphere.ground, hemisphere.intensity]} />

      <primitive object={target} />
      <directionalLight
        target={target}
        position={key.position}
        intensity={key.intensity}
        color={key.color}
        castShadow
        shadow-mapSize={[mapSize, mapSize]}
        shadow-radius={shadow.radius}
        shadow-bias={shadow.bias}
        shadow-normalBias={shadow.normalBias}
        shadow-camera-left={left}
        shadow-camera-right={right}
        shadow-camera-top={top}
        shadow-camera-bottom={bottom}
        shadow-camera-near={0.5}
        shadow-camera-far={12}
      />
      <directionalLight position={fill.position} intensity={fill.intensity} color={fill.color} />
      <pointLight position={bounce.position} intensity={bounce.intensity} color={bounce.color} decay={2} />

      <EffectComposer ref={(c) => (viewerPipeline.composer = c)} multisampling={0} enableNormalPass={false}>
        <N8AO
          aoRadius={ao.radius}
          distanceFalloff={ao.distanceFalloff}
          intensity={ao.intensity}
          quality={lowPower ? 'performance' : 'high'}
          halfRes={lowPower}
          color="#2b261f"
        />
        <ToneMapping mode={ToneMappingMode.NEUTRAL} />
        <SMAA />
      </EffectComposer>
    </>
  )
}
