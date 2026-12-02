/**
 * Exports the procedural EXPANDY model (src/three/expandyModel.js) to
 * public/models/expandy.glb.
 *
 *   npm run model:build
 *
 * The GLB has the node names the configurator maps (Expander, Liner,
 * Buttonholes, SplashGuards, Curtain_SEMI, Curtain_FULL, Rod, Hooks), real-world
 * metres, and stand-alone PBR materials, so it also displays correctly in other
 * viewers (including Shopify's own 3D media viewer).
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Scene } from 'three'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { meshopt, quantize, weld } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'
import { buildExpandyModel } from '../src/three/expandyModel.js'

// GLTFExporter reads its binary output through FileReader, which Node lacks.
if (typeof globalThis.FileReader === 'undefined') {
  globalThis.FileReader = class FileReader {
    readAsArrayBuffer(blob) {
      blob.arrayBuffer().then((buffer) => {
        this.result = buffer
        this.onload?.({ target: this })
        this.onloadend?.({ target: this })
      })
    }
    readAsDataURL(blob) {
      blob.arrayBuffer().then((buffer) => {
        this.result = `data:${blob.type || 'application/octet-stream'};base64,${Buffer.from(buffer).toString('base64')}`
        this.onload?.({ target: this })
        this.onloadend?.({ target: this })
      })
    }
  }
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outFile = path.join(root, 'public', 'models', 'expandy.glb')

const scene = new Scene()
const model = buildExpandyModel()
scene.add(model.root)

const exporter = new GLTFExporter()
const raw = await exporter.parseAsync(scene, { binary: true, onlyVisible: false })

// Compress: weld + quantize + Meshopt. useGLTF decodes Meshopt out of the box.
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const doc = await io.readBinary(new Uint8Array(raw))
await MeshoptEncoder.ready
await doc.transform(weld(), quantize(), meshopt({ encoder: MeshoptEncoder, level: 'medium' }))
const glb = await io.writeBinary(doc)

fs.mkdirSync(path.dirname(outFile), { recursive: true })
fs.writeFileSync(outFile, Buffer.from(glb))
model.dispose()

const names = []
model.root.traverse((o) => o !== model.root && o.name && names.push(o.name))
console.log(
  `Wrote ${path.relative(root, outFile)} (${(glb.byteLength / 1024).toFixed(0)} KB, uncompressed ${(raw.byteLength / 1024).toFixed(0)} KB)`,
)
console.log(`Nodes: ${names.join(', ')}`)
