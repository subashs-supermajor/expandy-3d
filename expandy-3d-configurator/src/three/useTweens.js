import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'

/** How long option changes take to play out in the viewer (ms). */
export const TRANSITION = {
  color: 520,
  curtain: 700,
  pattern: 480,
}

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

/**
 * Small keyed tween runner for the scene. start(key, duration, update, done,
 * cancel) runs update(easedT) every frame from 0 to 1, then done(). Starting
 * a key again cancels the running tween for it (cancel() runs, done() does
 * not), so the new one can carry on from wherever things are. With "reduce
 * motion" on, changes are instant.
 */
export function useTweens() {
  const invalidate = useThree((s) => s.invalidate)
  const tweens = useRef(new Map())

  useFrame(() => {
    if (!tweens.current.size) return
    const now = performance.now()
    for (const [key, tw] of tweens.current) {
      const t = tw.duration > 0 ? Math.min((now - tw.start) / tw.duration, 1) : 1
      tw.update(easeInOut(t))
      if (t >= 1) {
        tweens.current.delete(key)
        tw.done?.()
      }
    }
    invalidate()
  })

  return useMemo(
    () => ({
      start(key, duration, update, done, cancel) {
        const running = tweens.current.get(key)
        if (running) {
          tweens.current.delete(key)
          running.cancel?.()
        }
        if (reducedMotion() || duration <= 0) {
          update(1)
          done?.()
          invalidate()
          return
        }
        update(0)
        tweens.current.set(key, { start: performance.now(), duration, update, done, cancel })
        invalidate()
      },
      /** Ends every tween at once (unmount). */
      finishAll() {
        for (const tw of tweens.current.values()) {
          tw.update(1)
          tw.done?.()
        }
        tweens.current.clear()
      },
    }),
    [invalidate],
  )
}
