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

const FILES = ['expandy-configurator.js', 'expandy-configurator.css', 'expandy-inter-latin.woff2']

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
