import fs from 'node:fs'
import path from 'node:path'

/**
 * Exposes `virtual:expandy-asset-manifest`: the list of model and pattern
 * texture files that actually exist in /public. The app uses it to decide
 * whether to load /models/expandy.glb (or a texture) or show the fallback,
 * without firing 404 requests for files that have not been added yet.
 *
 * In dev the page reloads automatically when you drop a file into
 * public/models or public/textures/patterns.
 */
const VIRTUAL_ID = 'virtual:expandy-asset-manifest'
const RESOLVED_ID = '\0' + VIRTUAL_ID

const MODEL_EXT = /\.(glb|gltf)$/i
const IMAGE_EXT = /\.(jpe?g|png|webp|avif|ktx2)$/i

function listFiles(dir, pattern) {
  try {
    return fs.readdirSync(dir).filter((f) => pattern.test(f))
  } catch {
    return []
  }
}

export default function expandyAssetManifest() {
  let publicDir = ''

  // A model's version (size + modified time) goes on its URL, so a rebuilt
  // model is never served from a stale browser cache.
  const version = (file) => {
    try {
      const st = fs.statSync(path.join(publicDir, 'models', file))
      return `${st.size.toString(36)}${Math.round(st.mtimeMs).toString(36)}`
    } catch {
      return ''
    }
  }
  const buildManifest = () => ({
    models: listFiles(path.join(publicDir, 'models'), MODEL_EXT),
    modelVersions: Object.fromEntries(listFiles(path.join(publicDir, 'models'), MODEL_EXT).map((f) => [f, version(f)])),
    patterns: listFiles(path.join(publicDir, 'textures', 'patterns'), IMAGE_EXT),
    // Gallery renders (public/renders, thumbnails in public/renders/thumbs).
    renders: listFiles(path.join(publicDir, 'renders'), IMAGE_EXT),
    renderThumbs: listFiles(path.join(publicDir, 'renders', 'thumbs'), IMAGE_EXT),
  })

  return {
    name: 'expandy-asset-manifest',
    configResolved(config) {
      publicDir = config.publicDir
    },
    resolveId(id) {
      if (id === VIRTUAL_ID) return RESOLVED_ID
      return null
    },
    load(id) {
      if (id !== RESOLVED_ID) return null
      return `export default ${JSON.stringify(buildManifest())}`
    },
    configureServer(server) {
      const watched = [
        path.join(publicDir, 'models'),
        path.join(publicDir, 'textures', 'patterns'),
      ]
      server.watcher.add(watched)
      // A model or texture added, removed or rebuilt: new manifest (and model
      // version), then one reload once the files have settled, so the page
      // never reads a half-written file.
      let timer = null
      const onChange = (file) => {
        const normalized = path.normalize(file)
        if (!watched.some((dir) => normalized.startsWith(dir))) return
        if (!MODEL_EXT.test(normalized) && !IMAGE_EXT.test(normalized)) return
        clearTimeout(timer)
        timer = setTimeout(() => {
          const graph = server.environments?.client?.moduleGraph ?? server.moduleGraph
          const mod = graph?.getModuleById?.(RESOLVED_ID)
          if (mod) graph.invalidateModule(mod)
          server.ws.send({ type: 'full-reload' })
        }, 500)
      }
      server.watcher.on('add', onChange)
      server.watcher.on('change', onChange)
      server.watcher.on('unlink', onChange)

      // Dev only: the gallery render studio (?renders=1) saves its images
      // here. POST /__expandy/renders/<name>.webp or .../thumbs/<name>.webp,
      // then POST /__expandy/renders/done to refresh the manifest.
      server.middlewares.use('/__expandy/renders', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405
          return res.end()
        }
        const rel = decodeURIComponent((req.url || '').split('?')[0]).replace(/^\/+/, '')
        if (rel === 'done') {
          const graph = server.environments?.client?.moduleGraph ?? server.moduleGraph
          const mod = graph?.getModuleById?.(RESOLVED_ID)
          if (mod) graph.invalidateModule(mod)
          res.statusCode = 204
          return res.end()
        }
        if (!/^(thumbs\/)?[a-z0-9-]+\.webp$/.test(rel)) {
          res.statusCode = 400
          return res.end('bad name')
        }
        const file = path.join(publicDir, 'renders', ...rel.split('/'))
        const chunks = []
        req.on('data', (c) => chunks.push(c))
        req.on('end', () => {
          fs.mkdirSync(path.dirname(file), { recursive: true })
          fs.writeFileSync(file, Buffer.concat(chunks))
          res.statusCode = 201
          res.end()
        })
      })
    },
  }
}
