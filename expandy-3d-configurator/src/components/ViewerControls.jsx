import { Maximize2, Minimize2, Minus, Plus, RotateCcw } from 'lucide-react'
import { CAMERA_VIEWS } from '../three/ModelConfiguration.js'

/** The ViewSwitcher value for the 360° panel. */
export const PANORAMA_VIEW = '360'

const ICON = { size: 17, strokeWidth: 1.7 }

/** Front / Side / Inside / Expander camera presets, and the 360° renders. */
export function ViewSwitcher({ value, onChange, panorama = false }) {
  return (
    <div className="ex-views" role="radiogroup" aria-label="Camera view">
      {Object.entries(CAMERA_VIEWS).map(([key, v]) => (
        <button
          key={key}
          type="button"
          role="radio"
          aria-checked={value === key}
          className={`ex-views__btn${value === key ? ' is-active' : ''}`}
          onClick={() => onChange(key)}
        >
          {v.label}
        </button>
      ))}
      {panorama && (
        <>
          <span className="ex-views__sep" aria-hidden="true" />
          <button
            type="button"
            role="radio"
            aria-checked={value === PANORAMA_VIEW}
            className={`ex-views__btn ex-views__btn--360${value === PANORAMA_VIEW ? ' is-active' : ''}`}
            onClick={() => onChange(PANORAMA_VIEW)}
            title="360° renders of your configuration"
          >
            360°
          </button>
        </>
      )}
    </div>
  )
}

export function ViewerControls({ onZoomIn, onZoomOut, onReset, onToggleFullscreen, isFullscreen }) {
  return (
    <div className="ex-viewer-controls" role="toolbar" aria-label="3D view controls">
      <button
        type="button"
        className="ex-viewer-btn ex-viewer-btn--solo"
        onClick={onToggleFullscreen}
        aria-label={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
        title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
        aria-pressed={isFullscreen}
      >
        {isFullscreen ? <Minimize2 {...ICON} /> : <Maximize2 {...ICON} />}
      </button>
      <button type="button" className="ex-viewer-btn ex-viewer-btn--solo" onClick={onReset} aria-label="Reset view" title="Reset view">
        <RotateCcw {...ICON} />
      </button>
    </div>
  )
}
