import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { readRuntimeConfig } from './config/runtimeConfig.js'
import { loadInterFont } from './styles/fonts.js'
import './styles/global.css'
import './styles/configurator.css'
import './styles/responsive.css'

/**
 * Mounts the configurator into every element with [data-expandy-configurator]
 * (or #expandy-configurator). Safe to load once per page in a Shopify theme.
 * Also exposes window.ExpandyConfigurator.mount(element) for themes that render
 * sections dynamically (e.g. the theme editor).
 */
const mounted = new WeakMap()

function mount(element) {
  if (!element || mounted.has(element)) return mounted.get(element)
  const config = readRuntimeConfig(element)
  if (config.loadFont) loadInterFont()
  // Keep the config <script> block: React only owns the new child node.
  const host = document.createElement('div')
  host.className = 'ex-host'
  element.appendChild(host)
  const root = createRoot(host)
  root.render(
    <StrictMode>
      <App config={config} />
    </StrictMode>,
  )
  mounted.set(element, root)
  return root
}

function mountAll() {
  const elements = document.querySelectorAll('[data-expandy-configurator], #expandy-configurator')
  elements.forEach(mount)
}

if (typeof window !== 'undefined') {
  window.ExpandyConfigurator = { mount, mountAll }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountAll, { once: true })
  else mountAll()
  // Shopify theme editor: re-mount when the section is re-rendered.
  document.addEventListener('shopify:section:load', mountAll)
}
