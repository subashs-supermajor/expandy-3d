import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { NeutralToneMapping, PCFShadowMap } from 'three'
import { Rotate3d } from 'lucide-react'
import { BathroomSet, ModelLoader } from '../three/ModelLoader.jsx'
import { ViewerEnvironment } from '../three/ViewerEnvironment.jsx'
import { CameraRig } from '../three/CameraRig.jsx'
import { CAMERA, DEFAULT_VIEW } from '../three/ModelConfiguration.js'
import { useFullscreen } from '../hooks/useFullscreen.js'
import { PANORAMA_VIEW, ViewerControls, ViewSwitcher } from './ViewerControls.jsx'
import { PanoramaPanel } from './PanoramaPanel.jsx'
import { PanoramaCapture } from '../three/PanoramaCapture.jsx'
import { ShotViewer } from './ShotViewer.jsx'
import { ImageGallery } from './ImageGallery.jsx'
import { LoadingOverlay, ViewerStatus, WebGLFallback } from './ViewerStatus.jsx'
import { MeshDebugPanel } from './MeshDebugPanel.jsx'

function detectLowPower() {
  if (typeof window === 'undefined') return false
  const narrow = window.matchMedia?.('(max-width: 768px)').matches
  const coarse = window.matchMedia?.('(pointer: coarse)').matches
  const fewCores = (navigator.hardwareConcurrency ?? 8) <= 4
  return !!(narrow || coarse || fewCores)
}

/**
 * The 3D viewer. Memoised: it re-renders only when the selection or config
 * changes, never for price/cart updates. Renders on demand (no constant
 * 60 fps loop), which keeps phones cool.
 */
export const ProductViewer = memo(function ProductViewer({ runtimeConfig, selection, caption, studioRef, shot, activeShot = null, onOpenShot, onShotNavigate, onShotClose, onShotApply }) {
  const containerRef = useRef(null)
  const cameraApi = useRef(null)
  const [glbFailed, setGlbFailed] = useState(false)
  // A failed download is tried once more (fresh request) before falling back.
  const [glbAttempt, setGlbAttempt] = useState(0)
  const [report, setReport] = useState(null)
  const [hint, setHint] = useState(true)
  const [view, setView] = useState(DEFAULT_VIEW)
  const [panoramaOpen, setPanoramaOpen] = useState(false)
  const panoramaApi = useRef(null)
  const configKey = useMemo(() => JSON.stringify(selection), [selection])
  const onViewChange = useCallback(
    (key) => {
      onShotClose?.()
      setPanoramaOpen(key === PANORAMA_VIEW)
      if (key !== PANORAMA_VIEW) setView(key)
    },
    [onShotClose],
  )
  // A gallery image opened from the panel replaces the 360° view.
  useEffect(() => {
    if (shot) setPanoramaOpen(false)
  }, [shot])
  const { isFullscreen, isFallback, toggle } = useFullscreen(containerRef)
  const lowPower = useMemo(detectLowPower, [])

  const status = !runtimeConfig.modelAvailable ? 'missing' : glbFailed ? 'error' : 'glb'
  const showsModel = status === 'glb' || runtimeConfig.schematicPreview
  // The built-in bathroom is only scenery for a GLB without its own room, or
  // the fallback. While the GLB is still loading nothing is drawn (the loading
  // bar shows), so the placeholder room never flashes up before the real one.
  const glbReady = status === 'glb' && !!report
  const showBathroom = runtimeConfig.showBathroom && (status === 'glb' ? glbReady && !report.hasOwnRoom : true)
  const modelConfig = useMemo(
    () =>
      glbAttempt === 0
        ? runtimeConfig
        : { ...runtimeConfig, modelUrl: `${runtimeConfig.modelUrl}${runtimeConfig.modelUrl.includes('?') ? '&' : '?'}retry=${glbAttempt}` },
    [runtimeConfig, glbAttempt],
  )

  // Stills of the live scene for the dev render studio (useRenderStudio).
  const glbReadyRef = useRef(false)
  glbReadyRef.current = glbReady
  useEffect(() => {
    if (!studioRef) return
    studioRef.current = {
      ready: () => glbReadyRef.current && !!panoramaApi.current,
      shot: (options) => panoramaApi.current.shot(options),
    }
  }, [studioRef])

  const hideHint = useCallback(() => setHint(false), [])
  const glbAttempts = useRef(0)
  const onGlbError = useCallback(() => {
    if (glbAttempts.current >= 1) {
      setGlbFailed(true)
      return
    }
    glbAttempts.current += 1
    setGlbAttempt(glbAttempts.current)
  }, [])

  useEffect(() => {
    const t = setTimeout(hideHint, 7000)
    return () => clearTimeout(t)
  }, [hideHint])

  return (
    <div
      ref={containerRef}
      className={`ex-viewer${isFullscreen ? ' is-fullscreen' : ''}${isFallback ? ' is-fullscreen-fallback' : ''}`}
    >
      <Canvas
        className="ex-viewer__canvas"
        frameloop="demand"
        shadows={{ type: PCFShadowMap }}
        dpr={lowPower ? [1, 1.5] : [1, 2]}
        camera={{ fov: CAMERA.fov, near: 0.02, far: 60, position: [0, 1.25, 4.5] }}
        gl={{ antialias: false, alpha: true, toneMapping: NeutralToneMapping, powerPreference: 'high-performance' }}
        fallback={<WebGLFallback />}
        aria-label="Interactive 3D view of the EXPANDY shower curtain liner system"
      >
        <ViewerEnvironment lowPower={lowPower} />
        {showsModel && <BathroomSet enabled={showBathroom} />}
        <ModelLoader
          key={glbAttempt}
          runtimeConfig={modelConfig}
          selection={selection}
          glbFailed={glbFailed}
          onGlbError={onGlbError}
          onReport={setReport}
        />
        {/* Orbit limits are set per view by CameraRig (CAMERA_LIMITS). */}
        <OrbitControls makeDefault enableDamping dampingFactor={0.08} rotateSpeed={0.7} zoomSpeed={0.8} panSpeed={0.6} screenSpacePanning />
        <CameraRig apiRef={cameraApi} view={view} onInteract={hideHint} />
        <PanoramaCapture apiRef={panoramaApi} lowPower={lowPower} />
      </Canvas>

      {showsModel && (
        <ViewSwitcher value={shot ? null : panoramaOpen ? PANORAMA_VIEW : view} onChange={onViewChange} panorama={glbReady} />
      )}
      {panoramaOpen && glbReady && !shot && <PanoramaPanel captureApi={panoramaApi} configKey={configKey} caption={caption} />}
      {shot && (
        <ShotViewer
          runtimeConfig={runtimeConfig}
          list={shot.list}
          index={shot.index}
          onNavigate={onShotNavigate}
          onClose={onShotClose}
          onApply={onShotApply}
        />
      )}

      <ViewerStatus status={status} schematic={runtimeConfig.schematicPreview} />
      <LoadingOverlay key={glbAttempt} enabled={status === 'glb'} ready={glbReady} />

      {showsModel && !panoramaOpen && !shot && (
        <>
          <ViewerControls
            onZoomIn={() => cameraApi.current?.zoom(0.8)}
            onZoomOut={() => cameraApi.current?.zoom(1.25)}
            onReset={() => cameraApi.current?.reset()}
            onToggleFullscreen={toggle}
            isFullscreen={isFullscreen}
          />
          {onOpenShot && (
            <ImageGallery runtimeConfig={runtimeConfig} selection={selection} activeName={activeShot} onOpen={onOpenShot} />
          )}
          <div
            className={`ex-viewer-hint${hint ? '' : ' is-hidden'}${selection.curtainStyle === 'semi' || selection.curtainStyle === 'full' ? ' has-strip' : ''}`}
            aria-hidden={!hint}
          >
            <Rotate3d size={15} strokeWidth={1.6} />
            <span>
              Drag to rotate<span className="ex-viewer-hint__long"> · Scroll or pinch to zoom</span>
            </span>
          </div>
          {caption && <div className="ex-viewer-caption">{caption}</div>}
        </>
      )}

      {runtimeConfig.debug && <MeshDebugPanel report={report} source={status === 'glb' ? String(runtimeConfig.modelUrl).split(/[?#]/)[0].split('/').pop() : 'built-in model'} />}
    </div>
  )
})
