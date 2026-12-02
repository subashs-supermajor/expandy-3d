/**
 * Bathroom alcove around the product: tiled back and end wall, built-in tub,
 * floor, and chrome fixtures. Scenery only: it is not part of expandy.glb and is
 * never touched by the configurator. The right-hand end wall is left out
 * (a cutaway) so the Side view shows how the liner curves.
 *
 * Same coordinates as expandyModel.js: metres, floor y = 0, shower is -z.
 */
import {
  BoxGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  TorusGeometry,
} from 'three'
import { DIMENSIONS } from './expandyModel.js'

export const ROOM = {
  wallHeight: 2.45,
  tile: { width: 0.3, height: 0.15 }, // subway tile
}

function tileTexture() {
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#d9d6d0' // grout
  ctx.fillRect(0, 0, size, size)
  const cols = 2
  const rows = 4
  const tw = size / cols
  const th = size / rows
  const g = 3
  for (let r = 0; r < rows; r++) {
    for (let c = -1; c <= cols; c++) {
      const x = c * tw + (r % 2 ? tw / 2 : 0)
      const grad = ctx.createLinearGradient(0, r * th, 0, r * th + th)
      grad.addColorStop(0, '#fbfaf8')
      grad.addColorStop(1, '#f2f0ec')
      ctx.fillStyle = grad
      ctx.fillRect(x + g, r * th + g, tw - g * 2, th - g * 2)
    }
  }
  const t = new CanvasTexture(canvas)
  t.colorSpace = SRGBColorSpace
  t.wrapS = t.wrapT = RepeatWrapping
  t.anisotropy = 8
  return t
}

function floorTexture() {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#cdc8c0'
  ctx.fillRect(0, 0, size, size)
  ctx.fillStyle = '#e4e0d9'
  const g = 2
  ctx.fillRect(g, g, size / 2 - g * 2, size / 2 - g * 2)
  ctx.fillRect(size / 2 + g, g, size / 2 - g * 2, size / 2 - g * 2)
  ctx.fillRect(g, size / 2 + g, size / 2 - g * 2, size / 2 - g * 2)
  ctx.fillRect(size / 2 + g, size / 2 + g, size / 2 - g * 2, size / 2 - g * 2)
  const t = new CanvasTexture(canvas)
  t.colorSpace = SRGBColorSpace
  t.wrapS = t.wrapT = RepeatWrapping
  t.anisotropy = 8
  return t
}

export function buildBathroomSet() {
  const half = DIMENSIONS.alcoveWidth / 2
  const { height: tubH, depth: tubD, wall: tubW, floor: tubF } = DIMENSIONS.tub
  const back = -tubD
  const H = ROOM.wallHeight

  const textures = [tileTexture(), floorTexture()]
  const [tiles, floorTiles] = textures
  const wallTiles = (w, h) => {
    const t = tiles.clone()
    t.repeat.set(w / (ROOM.tile.width * 2), h / (ROOM.tile.height * 4))
    t.needsUpdate = true
    textures.push(t)
    return t
  }

  const mats = {
    backWall: new MeshStandardMaterial({ map: wallTiles(DIMENSIONS.alcoveWidth, H), roughness: 0.32 }),
    endWall: new MeshStandardMaterial({ map: wallTiles(-back + 0.08, H), roughness: 0.32 }),
    floor: new MeshStandardMaterial({ map: floorTiles, roughness: 0.7 }),
    porcelain: new MeshStandardMaterial({ color: new Color('#fbfaf7'), roughness: 0.16 }),
    basin: new MeshStandardMaterial({ color: new Color('#eeece7'), roughness: 0.2 }),
    chrome: new MeshStandardMaterial({ color: new Color('#d6d8db'), metalness: 1, roughness: 0.14 }),
  }
  floorTiles.repeat.set(10, 8)

  const group = new Group()
  group.name = 'BathroomSet'
  const add = (geometry, material, [x, y, z], rot) => {
    const m = new Mesh(geometry, material)
    m.position.set(x, y, z)
    if (rot) m.rotation.set(...rot)
    group.add(m)
    return m
  }

  // Walls
  add(new PlaneGeometry(DIMENSIONS.alcoveWidth, H), mats.backWall, [0, H / 2, back])
  add(new PlaneGeometry(-back + 0.08, H), mats.endWall, [-half, H / 2, (back + 0.08) / 2], [0, Math.PI / 2, 0])

  // Floor
  add(new PlaneGeometry(6, 5), mats.floor, [0, 0, 1], [-Math.PI / 2, 0, 0])

  // Tub (hollow so the liner can hang inside)
  const zMid = back / 2
  add(new BoxGeometry(DIMENSIONS.alcoveWidth, tubH, tubW), mats.porcelain, [0, tubH / 2, -tubW / 2]) // apron
  add(new BoxGeometry(DIMENSIONS.alcoveWidth, tubH, tubW), mats.porcelain, [0, tubH / 2, back + tubW / 2])
  add(new BoxGeometry(tubW, tubH, tubD), mats.porcelain, [-half + tubW / 2, tubH / 2, zMid])
  add(new BoxGeometry(tubW, tubH, tubD), mats.porcelain, [half - tubW / 2, tubH / 2, zMid])
  add(new BoxGeometry(DIMENSIONS.alcoveWidth - tubW * 2, tubF, tubD - tubW * 2), mats.basin, [0, tubF / 2, zMid])

  // Fixtures on the left end wall
  const wx = -half
  add(new CylinderGeometry(0.018, 0.02, 0.16, 20), mats.chrome, [wx + 0.08, 0.6, zMid], [0, 0, Math.PI / 2]) // spout
  add(new CylinderGeometry(0.05, 0.05, 0.02, 32), mats.chrome, [wx + 0.01, 0.98, zMid], [0, 0, Math.PI / 2]) // valve plate
  add(new CylinderGeometry(0.012, 0.012, 0.08, 16), mats.chrome, [wx + 0.05, 0.98, zMid], [0, 0, Math.PI / 2]) // handle
  add(new CylinderGeometry(0.011, 0.011, 0.2, 16), mats.chrome, [wx + 0.09, 1.96, zMid], [0, 0, Math.PI / 2 + 0.35]) // arm
  add(new CylinderGeometry(0.06, 0.035, 0.05, 32), mats.chrome, [wx + 0.18, 1.92, zMid], [0, 0, Math.PI / 2 + 0.6]) // head
  add(new TorusGeometry(0.035, 0.006, 10, 32), mats.chrome, [wx + 0.007, 1.96, zMid], [0, Math.PI / 2, 0]) // flange

  return {
    group,
    dispose() {
      group.traverse((o) => o.geometry?.dispose())
      Object.values(mats).forEach((m) => m.dispose())
      textures.forEach((t) => t.dispose())
    },
  }
}
