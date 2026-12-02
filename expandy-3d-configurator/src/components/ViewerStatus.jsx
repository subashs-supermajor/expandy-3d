import { useEffect, useState } from 'react'
import { useProgress } from '@react-three/drei'
import { AlertCircle, Box, MonitorX } from 'lucide-react'

/** Model state messages shown over the viewer. */
export function ViewerStatus({ status, schematic }) {
  if (status === 'glb') return null

  if (status === 'missing' && !schematic) {
    return (
      <div className="ex-viewer-placeholder" role="status">
        <div className="ex-viewer-placeholder__icon">
          <Box size={26} strokeWidth={1.4} />
        </div>
        <p className="ex-viewer-placeholder__title">3D model will be available soon.</p>
        <p className="ex-viewer-placeholder__text">You can still choose your configuration and add it to the cart.</p>
      </div>
    )
  }

  const error = status === 'error'
  return (
    <div className={`ex-viewer-notice${error ? ' ex-viewer-notice--error' : ''}`} role="status">
      {error ? <AlertCircle size={16} strokeWidth={1.7} /> : <Box size={16} strokeWidth={1.6} />}
      <div>
        <p className="ex-viewer-notice__title">
          {error ? 'The 3D model could not be loaded.' : '3D model will be available soon.'}
        </p>
        {schematic && <p className="ex-viewer-notice__text">Showing the built-in preview of the system.</p>}
      </div>
    </div>
  )
}

/**
 * Loading progress over the viewer until the 3D scene is ready: the download
 * (with its percentage), then "Preparing scene" while the model is processed.
 * It stays up for at least MIN_SHOW ms, so a model that loads instantly from
 * local storage (the Android app) still shows its progress, then fades out.
 */
const MIN_SHOW = 1200
const FADE = 350

export function LoadingOverlay({ enabled, ready }) {
  const { active, progress } = useProgress()
  const [shownAt] = useState(() => Date.now())
  const [phase, setPhase] = useState('show') // show | fade | gone
  const [value, setValue] = useState(0)
  // The download has started at least once (before that: waiting to start).
  const [started, setStarted] = useState(false)
  useEffect(() => {
    if (active) setStarted(true)
  }, [active])

  // Download progress (to 85%), then the processing step fills the rest.
  const downloading = active || !started
  useEffect(() => {
    const target = ready ? 100 : !started ? 3 : active ? Math.min(progress, 99) * 0.85 : 92
    setValue((v) => Math.max(v, target))
  }, [ready, active, started, progress])

  useEffect(() => {
    if (!enabled || !ready) return
    const wait = Math.max(0, MIN_SHOW - (Date.now() - shownAt))
    const t1 = setTimeout(() => setPhase('fade'), wait)
    const t2 = setTimeout(() => setPhase('gone'), wait + FADE)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
    }
  }, [enabled, ready, shownAt])

  if (!enabled || phase === 'gone') return null
  const pct = Math.round(value)
  const label = ready ? 'Ready' : downloading ? 'Loading 3D model' : 'Preparing scene'
  return (
    <div
      className={`ex-viewer-loading${phase === 'fade' ? ' is-leaving' : ''}`}
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={pct}
    >
      <div className="ex-viewer-loading__card">
        <span className="ex-viewer-loading__label">{label}</span>
        <span className="ex-viewer-loading__value">{pct}%</span>
        <span className="ex-viewer-loading__bar">
          <span style={{ transform: `scaleX(${Math.max(value, 4) / 100})` }} />
        </span>
      </div>
    </div>
  )
}

export function WebGLFallback() {
  return (
    <div className="ex-viewer-placeholder" role="status">
      <div className="ex-viewer-placeholder__icon">
        <MonitorX size={26} strokeWidth={1.4} />
      </div>
      <p className="ex-viewer-placeholder__title">3D view is not supported on this device.</p>
      <p className="ex-viewer-placeholder__text">You can still choose your configuration and add it to the cart.</p>
    </div>
  )
}
