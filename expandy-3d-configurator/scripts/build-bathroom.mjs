/**
 * Builds public/models/expandy-bathroom.glb, the configurator's default model:
 *
 *   1. reads public/models/EXPANDY_configurator_v03.glb (never modified),
 *   2. adds the rest of the bathroom from src/three/bathroomExtras.js
 *      (side and back walls, door, window, toilet, mirror, sink, bath mat),
 *      reusing v03's own materials where the extras ask for them ("USE:<name>"),
 *   3. compresses it: textures to WebP (max 1024 px), geometry with Meshopt.
 *
 *   npm run model:bathroom
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { Scene } from 'three'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import {
  dedup,
  mergeDocuments,
  meshopt,
  prune,
  quantize,
  textureCompress,
  unpartition,
  weld,
} from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'
import sharp from 'sharp'
import { buildBathroomExtras, VANITY } from '../src/three/bathroomExtras.js'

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
  }
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const inFile = path.join(root, 'public', 'models', 'EXPANDY_configurator_v03.glb')
const outFile = path.join(root, 'public', 'models', 'expandy-bathroom.glb')
const kb = (n) => `${(n / 1024).toFixed(0)} KB`

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
await MeshoptEncoder.ready

// 1. The v03 model.
const doc = await io.read(inFile)
const mainScene = doc.getRoot().getDefaultScene() ?? doc.getRoot().listScenes()[0]

// 2. The extra room, exported from three.js and merged in.
const extras = buildBathroomExtras()
const scene = new Scene()
scene.add(extras.root)
const raw = await new GLTFExporter().parseAsync(scene, { binary: true, onlyVisible: false })
extras.dispose()
const extrasDoc = await io.readBinary(new Uint8Array(raw))
mergeDocuments(doc, extrasDoc)

for (const s of doc.getRoot().listScenes()) {
  if (s === mainScene) continue
  for (const child of s.listChildren()) mainScene.addChild(child)
  s.dispose()
}
doc.getRoot().setDefaultScene(mainScene)

// v03's simple props give way to the extras' realistic ones: the flat-leaf
// plant (snake plant, same pot), basket and towel rolls, towel and bar, shelf jar,
// and the ceiling light (replaced with a smooth flush-mounted fixture).
const REPLACED = /^(stalk|leafb|weave|roll|towel|bar|jar|lampbase|lampbar|shade|bulb)(\.\d+)?$/
for (const node of doc.getRoot().listNodes()) {
  if (REPLACED.test(node.getName())) node.dispose()
}

// v03's returns (the trim at the alcove opening) share their inner face with
// the tiled side walls (x = +-0.762), which flickers. Set them 2 mm back.
const RETURN_SETBACK = 0.002
for (const node of doc.getRoot().listNodes()) {
  const side = { return: -1, 'return.001': 1, return001: 1 }[node.getName()]
  if (!side) continue
  const [x, y, z] = node.getTranslation()
  node.setTranslation([x + side * RETURN_SETBACK, y, z])
}

// v03's vanity pulls sit on its front face; the extras put drawer fronts
// (17 mm) over it, so the pulls move out onto them, on 9 mm posts.
const PULL_OUT = VANITY.depth + 0.002 + VANITY.pullStandoff
for (const node of doc.getRoot().listNodes()) {
  if (!/^pull(\.?\d+)?$/.test(node.getName())) continue
  const [x, y, z] = node.getTranslation()
  node.setTranslation([x - PULL_OUT, y, z])
}

// "USE:<name>" materials -> the v03 material of that name.
const byName = new Map(
  doc
    .getRoot()
    .listMaterials()
    .filter((m) => !m.getName().startsWith('USE:'))
    .map((m) => [m.getName(), m]),
)
for (const mesh of doc.getRoot().listMeshes()) {
  for (const prim of mesh.listPrimitives()) {
    const name = prim.getMaterial()?.getName() ?? ''
    if (!name.startsWith('USE:')) continue
    const target = byName.get(name.slice(4))
    if (!target) throw new Error(`v03 has no material "${name.slice(4)}"`)
    prim.setMaterial(target)
  }
}

// 3. Compress.
await doc.transform(
  unpartition(),
  dedup(),
  // Keep UVs on untextured props: the viewer lays fabric detail on them.
  prune({ keepAttributes: true }),
  weld(),
  textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [1024, 1024], quality: 82 }),
  quantize(),
  meshopt({ encoder: MeshoptEncoder, level: 'medium' }),
)

const glb = await io.writeBinary(doc)
// Written to a temporary file, then swapped in: a page loading the model
// never sees a half-written file.
const tmpFile = `${outFile}.tmp`
fs.writeFileSync(tmpFile, Buffer.from(glb))
fs.renameSync(tmpFile, outFile)

const tris = doc
  .getRoot()
  .listMeshes()
  .flatMap((m) => m.listPrimitives())
  .reduce((n, p) => n + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0)
console.log(`Read  ${path.relative(root, inFile)} (${kb(fs.statSync(inFile).size)})`)
console.log(`Wrote ${path.relative(root, outFile)} (${kb(glb.byteLength)}, ${Math.round(tris)} triangles)`)
