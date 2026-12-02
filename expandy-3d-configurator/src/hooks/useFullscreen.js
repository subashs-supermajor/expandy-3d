import { useCallback, useEffect, useState } from 'react'

/**
 * Fullscreen for an element. Uses the Fullscreen API where available and a
 * CSS "fixed overlay" fallback elsewhere (iPhone Safari has no element fullscreen).
 */
export function useFullscreen(ref) {
  const [native, setNative] = useState(false)
  const [fallback, setFallback] = useState(false)

  useEffect(() => {
    const onChange = () => setNative(document.fullscreenElement === ref.current)
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [ref])

  useEffect(() => {
    if (!fallback) return
    const onKey = (e) => e.key === 'Escape' && setFallback(false)
    const previous = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    window.addEventListener('keydown', onKey)
    return () => {
      document.documentElement.style.overflow = previous
      window.removeEventListener('keydown', onKey)
    }
  }, [fallback])

  const toggle = useCallback(async () => {
    const el = ref.current
    if (!el) return
    if (native) {
      await document.exitFullscreen?.().catch(() => {})
      return
    }
    if (fallback) {
      setFallback(false)
      return
    }
    if (el.requestFullscreen && document.fullscreenEnabled) {
      try {
        await el.requestFullscreen()
        return
      } catch {
        // fall through to the CSS fallback
      }
    }
    setFallback(true)
  }, [ref, native, fallback])

  return { isFullscreen: native || fallback, isFallback: fallback, toggle }
}
