import { useEffect, useRef, useState } from 'react'
import { GALLERY, GALLERY_ENTRIES } from '../data/gallery.js'

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const frames = (n = 2) =>
  new Promise((r) => {
    const step = (k) => (k <= 0 ? r() : requestAnimationFrame(() => step(k - 1)))
    step(n)
  })
const toBlob = (canvas, quality) => new Promise((r) => canvas.toBlob(r, 'image/webp', quality))

function scaled(canvas, width, height) {
  const out = document.createElement('canvas')
  out.width = width
  out.height = height
  const ctx = out.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(canvas, 0, 0, width, height)
  return out
}

async function save(path, blob) {
  const res = await fetch(`/__expandy/renders/${path}`, { method: 'POST', body: blob })
  if (!res.ok) throw new Error(`Saving ${path} failed (${res.status})`)
}

/**
 * Dev-only render studio: with ?renders=1 (or ?renders=missing), steps the
 * configurator through every gallery look, renders each from the Front view
 * and saves it (and a thumbnail) into public/renders through the dev server.
 * Progress is shown in a small banner; the page reloads when done.
 */
export function useRenderStudio({ studioRef, configurator, config }) {
  const [state, setState] = useState(null)
  const started = useRef(false)
  const mode = import.meta.env.DEV && typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('renders') : null

  useEffect(() => {
    if (!mode || started.current) return
    started.current = true
    const { setColor, setCurtainStyle, setPattern } = configurator
    const run = async () => {
      setState({ done: 0, total: 0, status: 'Waiting for the 3D model…' })
      while (!studioRef.current?.ready()) await wait(300)
      await wait(1500)
      const jobs = GALLERY_ENTRIES.filter((e) => mode !== 'missing' || !config.availableRenders?.has?.(`${e.name}.webp`))
      for (let i = 0; i < jobs.length; i++) {
        const { name, selection } = jobs[i]
        setState({ done: i, total: jobs.length, status: `Rendering ${name}` })
        setColor(selection.color)
        setCurtainStyle(selection.curtainStyle)
        if (selection.patternId) setPattern(selection.patternId)
        // Let the option transitions and texture loads finish.
        await wait(1300)
        await frames(3)
        const canvas = studioRef.current.shot({ width: GALLERY.width, height: GALLERY.height, view: GALLERY.view })
        await save(`${name}.webp`, await toBlob(canvas, 0.88))
        await save(`thumbs/${name}.webp`, await toBlob(scaled(canvas, GALLERY.thumbWidth, GALLERY.thumbHeight), 0.82))
      }
      await fetch('/__expandy/renders/done', { method: 'POST' })
      setState({ done: jobs.length, total: jobs.length, status: 'Done. Reloading…' })
      await wait(800)
      window.location.href = window.location.pathname
    }
    run().catch((e) => setState({ done: 0, total: 0, status: `Render studio failed: ${e.message}` }))
    // Runs once; the setters are stable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode])

  return state
}
