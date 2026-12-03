/**
 * Copies the dist-shopify/ build output into the EXPANDY Shopify app's theme
 * app extension assets folder, so `shopify app dev` / `shopify app deploy`
 * (run from ../expandy-shopify-app/) picks up the latest build.
 *
 *   npm run build:extension   ->  vite build --mode shopify, then this script
 *
 * Run `npm run build:shopify` first if calling this script on its own.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const projectRoot = path.resolve(here, '..')
const sourceDir = path.join(projectRoot, 'dist-shopify')
const targetDir = path.resolve(projectRoot, '..', 'expandy-shopify-app', 'extensions', 'expandy-configurator', 'assets')

const FILES = ['expandy-configurator.js', 'expandy-configurator.css']

if (!fs.existsSync(sourceDir)) {
  console.error(`[sync-extension-assets] ${sourceDir} does not exist. Run "npm run build:shopify" first.`)
  process.exit(1)
}

fs.mkdirSync(targetDir, { recursive: true })

for (const name of FILES) {
  const from = path.join(sourceDir, name)
  if (!fs.existsSync(from)) {
    console.warn(`[sync-extension-assets] Skipping missing file: ${name}`)
    continue
  }
  fs.copyFileSync(from, path.join(targetDir, name))
  console.log(`[sync-extension-assets] Copied ${name} -> ${path.relative(projectRoot, targetDir)}`)
}

// Gallery images (public/renders). Extension assets are one flat folder, so
// they go in as expandy-render-<name>.webp and expandy-thumb-<name>.webp; the
// app block points rendersBaseUrl / rendersThumbsUrl at those prefixes.
const rendersDir = path.join(projectRoot, 'public', 'renders')
const webp = (dir) => (fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('.webp')) : [])
for (const f of fs.readdirSync(targetDir)) {
  if (/^expandy-(render|thumb)-.*\.webp$/.test(f)) fs.rmSync(path.join(targetDir, f))
}
const fulls = webp(rendersDir)
const thumbs = new Set(webp(path.join(rendersDir, 'thumbs')))
let copied = 0
for (const f of fulls) {
  if (!thumbs.has(f)) continue
  fs.copyFileSync(path.join(rendersDir, f), path.join(targetDir, `expandy-render-${f}`))
  fs.copyFileSync(path.join(rendersDir, 'thumbs', f), path.join(targetDir, `expandy-thumb-${f}`))
  copied++
}
console.log(`[sync-extension-assets] Copied ${copied} gallery images (+ thumbnails)`)
