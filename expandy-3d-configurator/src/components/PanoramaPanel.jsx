import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { BackSide, CanvasTexture, SRGBColorSpace } from 'three'
import { Download, Loader2 } from 'lucide-react'
import { VIEWPOINTS } from '../three/panorama.js'

const ICON = { size: 15, strokeWidth: 1.8 }
const FOV = { start: 75, min: 35, max: 95 }

/** The panorama on the inside of a sphere; the camera sits at its centre. */
function PanoramaSphere({ image }) {
  const texture = useMemo(() => {
    const t = new CanvasTexture(image)
    t.colorSpace = SRGBColorSpace
    t.anisotropy = 16
    t.needsUpdate = true
    return t
  }, [image])
  useEffect(() => () => texture.dispose(), [texture])
  return (
    <mesh scale={[-1, 1, 1]}>
      <sphereGeometry args={[10, 96, 64]} />
      <meshBasicMaterial map={texture} side={BackSide} toneMapped={false} />
    </mesh>
  )
}

/** Wheel / pinch changes the field of view (zoom) instead of moving. */
function FovZoom() {
  const camera = useThree((s) => s.camera)
  const gl = useThree((s) => s.gl)
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => {
    const el = gl.domElement
    const onWheel = (e) => {
      e.preventDefault()
      camera.fov = Math.min(FOV.max, Math.max(FOV.min, camera.fov * (1 + Math.sign(e.deltaY) * 0.08)))
      camera.updateProjectionMatrix()
      invalidate()
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [camera, gl, invalidate])
  return null
}

/**
 * 360° view: real renders of the configured bathroom as equirectangular
 * panoramas, from a few spots in the room. Drag to look around, scroll to
 * zoom, download the image to use in any 360° photo viewer. A capture is
 * redone when the configuration changes.
 *
 * capture(viewpointKey) -> HTMLCanvasElement comes from the main 3D canvas
 * (PanoramaCapture), so the panorama shows exactly the current setup.
 */
export function PanoramaPanel({ captureApi, configKey, caption }) {
  const [viewpoint, setViewpoint] = useState('room')
  const [images, setImages] = useState({})
  const [error, setError] = useState(null)
  const [spinning, setSpinning] = useState(true)
  const first = useRef(true)
  const key = `${viewpoint}|${configKey}`
  const image = images[key]

  useEffect(() => {
    if (image) return
    setError(null)
    // First capture right away; after an option change, let its transition play out.
    const delay = first.current ? 80 : 800
    first.current = false
    const t = setTimeout(() => {
      try {
        const canvas = captureApi.current?.capture(viewpoint)
        if (!canvas) throw new Error('The 3D view is not ready yet.')
        // Only the latest configuration is worth keeping.
        setImages((all) => ({
          ...Object.fromEntries(Object.entries(all).filter(([k]) => k.endsWith(`|${configKey}`))),
          [key]: canvas,
        }))
      } catch (e) {
        setError(e.message || 'Could not render the 360° view.')
      }
    }, delay)
    return () => clearTimeout(t)
  }, [image, key, viewpoint, configKey, captureApi])

  const download = () => {
    image?.toBlob(
      (blob) => {
        if (!blob) return
        const url = URL.createObjectURL(blob)
        const a = document.createElement('a')
        a.href = url
        a.download = `expandy-360-${viewpoint}.jpg`
        document.body.appendChild(a)
        a.click()
        a.remove()
        setTimeout(() => URL.revokeObjectURL(url), 1000)
      },
      'image/jpeg',
      0.97,
    )
  }

  return (
    <div className="ex-pano" role="region" aria-label="360° renders of your configuration">
      {image && (
        <Canvas
          className="ex-pano__canvas"
          dpr={[1, 2]}
          camera={{ fov: FOV.start, near: 0.1, far: 50, position: [0.01, 0, 0] }}
          gl={{ antialias: true }}
          aria-label={`360° render: ${VIEWPOINTS[viewpoint].label}. Drag to look around.`}
        >
          <PanoramaSphere image={image} />
          <OrbitControls
            target={[0, 0, 0]}
            enableZoom={false}
            enablePan={false}
            enableDamping
            dampingFactor={0.08}
            rotateSpeed={-0.3}
            autoRotate={spinning}
            autoRotateSpeed={-0.35}
            minPolarAngle={0.08}
            maxPolarAngle={Math.PI - 0.08}
            onStart={() => setSpinning(false)}
          />
          <FovZoom />
        </Canvas>
      )}

      {!image && !error && (
        <div className="ex-pano__status" role="status">
          <Loader2 size={18} className="ex-spin" />
          <span>Rendering 360° view…</span>
        </div>
      )}
      {error && (
        <div className="ex-pano__status" role="alert">
          <span>{error}</span>
        </div>
      )}

      <div className="ex-pano__bar">
        <div className="ex-pano__spots" role="radiogroup" aria-label="360° viewpoint">
          {Object.entries(VIEWPOINTS).map(([k, v]) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={viewpoint === k}
              className={`ex-pano__spot${viewpoint === k ? ' is-active' : ''}`}
              onClick={() => {
                setViewpoint(k)
                setSpinning(true)
              }}
            >
              {v.label}
            </button>
          ))}
        </div>
        {/* <button type="button" className="ex-pano__download" onClick={download} disabled={!image} title="Download this 360° image (JPEG)">
          <Download {...ICON} />
          <span>Download 360°</span>
        </button> */}
      </div>

      <div className="ex-pano__badge" aria-hidden="true">
        360° · {caption}
      </div>
    </div>
  )
}
