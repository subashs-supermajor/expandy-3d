/**
 * EXPANDY product model, built procedurally from the real product
 * (moreshowerspace.com photos and diagrams):
 *
 *   Rod          Standard 1" shower rod, wall to wall (60" alcove).
 *   Hooks        Clear plastic clips that pop over the rod (no rings).
 *   Expander     Patented folding top "window": an origami accordion of
 *                triangular facets. It tilts OUT of the shower, which bows the
 *                liner away from the bather ("curve the curtain, not the rod").
 *   Buttonholes  8 buttonholes where the liner joins the expander.
 *   Liner        Machine-washable liner with box pleats. Hangs from the zigzag
 *                points, bows outward at elbow height, returns inside the tub.
 *   SplashGuards 2 splash guards with suction cups at the ends.
 *   Curtain_SEMI 68" decorative curtain (room side), hangs from below the
 *                expander, which stays visible.
 *   Curtain_FULL 78" decorative curtain, covers the rod, clips and expander.
 *
 * Node names match MESH_ROLES in ModelConfiguration.js. This module has no
 * DOM dependency, so `npm run model:build` can export it to
 * public/models/expandy.glb (see scripts/build-model.mjs).
 *
 * Coordinates: metres. Floor y = 0. The rod runs along x, centred at x = 0.
 * The shower (inside the tub) is -z, the bathroom is +z.
 */
import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  TorusGeometry,
  TubeGeometry,
  Vector3,
  BoxGeometry,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

const IN = 0.0254

export const DIMENSIONS = {
  alcoveWidth: 60 * IN, // 1.524 m wall to wall
  rod: { y: 2.0, z: 0, radius: 0.5 * IN },
  expander: { width: 1.44, units: 12, slant: 0.3, tilt: 0.48, foldDepth: 0.022, zigDrop: 0.045, clipDrop: 0.025 },
  liner: { width: 1.44, bottomY: 0.14, bottomZ: -0.12 },
  curtain: { width: 1.5 },
  tub: { height: 0.4, depth: 0.78, wall: 0.07, floor: 0.06 },
}

const D = DIMENSIONS

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const lerp = (a, b, t) => a + (b - a) * t

/** Box pleat profile, -1..1, peaking at the expander's low points. */
function boxPleat(x, period) {
  const s = Math.sin((x / period) * Math.PI * 2 + Math.PI / 2)
  return Math.sign(s) * Math.pow(Math.abs(s), 0.55)
}

/** Indexed grid surface. fn(u, v) -> { p: [x, y, z], uv: [u, v] }. */
function gridSurface(cols, rows, fn) {
  const positions = []
  const uvs = []
  const indices = []
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const { p, uv } = fn(i / cols, j / rows)
      positions.push(...p)
      uvs.push(...uv)
    }
  }
  const row = cols + 1
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = j * row + i
      const b = a + 1
      const c = a + row
      const d = c + 1
      indices.push(a, c, b, b, c, d)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

function profileCurve(points) {
  return new CatmullRomCurve3(
    points.map(([y, z]) => new Vector3(0, y, z)),
    false,
    'centripetal',
  )
}

// ---------------------------------------------------------------------------
// Expander (folding top window)
// ---------------------------------------------------------------------------

/** World transform of the expander: hangs from the clips, tilted outward. */
const EXPANDER_MATRIX = new Matrix4()
  .makeTranslation(0, D.rod.y - D.expander.clipDrop, D.rod.z)
  .multiply(new Matrix4().makeRotationX(-D.expander.tilt))

function expanderRows() {
  const { width: W, units: N, slant: H, foldDepth: a, zigDrop } = D.expander
  const top = []
  const bottom = []
  for (let j = 0; j <= 2 * N; j++) {
    const x = -W / 2 + (j * W) / (2 * N)
    const odd = j % 2 === 1
    top.push(new Vector3(x, 0, odd ? a : -a).applyMatrix4(EXPANDER_MATRIX))
    // Odd points are the low tips of the zigzag, where the liner hangs.
    bottom.push(new Vector3(x, -H - (odd ? zigDrop : 0), odd ? -a * 1.4 : a * 1.4).applyMatrix4(EXPANDER_MATRIX))
  }
  return { top, bottom }
}

const ROWS = expanderRows()

/** Point on the expander's zigzag bottom edge at x (world). */
export function expanderBottomAt(x) {
  const pts = ROWS.bottom
  if (x <= pts[0].x) return pts[0].clone()
  for (let i = 0; i < pts.length - 1; i++) {
    if (x <= pts[i + 1].x) {
      const t = (x - pts[i].x) / (pts[i + 1].x - pts[i].x)
      return pts[i].clone().lerp(pts[i + 1], t)
    }
  }
  return pts[pts.length - 1].clone()
}

function buildExpander() {
  const { top, bottom } = ROWS
  const { width: W } = D.expander
  const positions = []
  const uvs = []
  const pushTri = (...pts) => {
    for (const p of pts) {
      positions.push(p.x, p.y, p.z)
      uvs.push(p.x / W + 0.5, p.y)
    }
  }
  for (let j = 0; j < top.length - 1; j++) {
    const [t0, t1, b0, b1] = [top[j], top[j + 1], bottom[j], bottom[j + 1]]
    // Alternate the diagonal so the facets form the origami triangles.
    if (j % 2 === 0) {
      pushTri(t0, b0, b1)
      pushTri(t0, b1, t1)
    } else {
      pushTri(t0, b0, t1)
      pushTri(t1, b0, b1)
    }
  }
  const sheet = new BufferGeometry()
  sheet.setAttribute('position', new Float32BufferAttribute(positions, 3))
  sheet.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  sheet.computeVertexNormals() // non-indexed -> crisp folds

  // Bound edges (top binding and zigzag hem) give the folds definition.
  const hem = new TubeGeometry(new CatmullRomCurve3(bottom, false, 'catmullrom', 0), bottom.length * 3, 0.0032, 5)
  const binding = new TubeGeometry(new CatmullRomCurve3(top, false, 'catmullrom', 0), top.length * 3, 0.0028, 5)

  const merged = mergeGeometries([sheet, hem.toNonIndexed(), binding.toNonIndexed()])
  hem.dispose()
  binding.dispose()
  sheet.dispose()
  return merged
}

// ---------------------------------------------------------------------------
// Clips (hooks) and rod
// ---------------------------------------------------------------------------

function buildClips() {
  const parts = []
  const { y: rodY, z: rodZ, radius } = D.rod
  ROWS.top.forEach((p, j) => {
    if (j % 2 !== 0) return
    // C-shaped clip around the rod, open at the bottom-front.
    const ring = new TorusGeometry(radius + 0.007, 0.0035, 6, 16, Math.PI * 1.6)
    ring.rotateZ(-Math.PI * 0.3)
    ring.rotateY(Math.PI / 2)
    ring.translate(p.x, rodY, rodZ)
    parts.push(ring.clone())
    ring.dispose()
    // Tab from the clip down to the expander's top binding.
    const from = new Vector3(p.x, rodY - radius - 0.006, rodZ)
    const len = from.distanceTo(p) + 0.012
    const tab = new BoxGeometry(0.028, len, 0.003)
    tab.translate(0, -len / 2, 0)
    const dir = p.clone().sub(from).normalize()
    tab.applyMatrix4(new Matrix4().makeRotationX(Math.atan2(-dir.z, -dir.y)))
    tab.translate(from.x, from.y, from.z)
    parts.push(tab.clone())
    tab.dispose()
  })
  const merged = mergeGeometries(parts)
  parts.forEach((g) => g.dispose())
  return merged
}

function buildRod(chrome) {
  const group = new Group()
  group.name = 'Rod'
  const { y, z, radius } = D.rod
  const half = D.alcoveWidth / 2
  const bar = new Mesh(new CylinderGeometry(radius, radius, D.alcoveWidth - 0.02, 32), chrome)
  bar.name = 'Rod_Bar'
  bar.rotation.z = Math.PI / 2
  bar.position.set(0, y, z)
  group.add(bar)
  for (const side of [-1, 1]) {
    const flange = new Mesh(new CylinderGeometry(0.036, 0.036, 0.014, 32), chrome)
    flange.name = side < 0 ? 'Rod_Flange_L' : 'Rod_Flange_R'
    flange.rotation.z = Math.PI / 2
    flange.position.set(side * (half - 0.007), y, z)
    group.add(flange)
  }
  return group
}

// ---------------------------------------------------------------------------
// Liner, buttonholes, splash guards
// ---------------------------------------------------------------------------

function attachStart() {
  const c = expanderBottomAt(0)
  return [c.y, c.z]
}

function hangingSheet({ width, profile, topFollowsExpander, topOffset = [0, 0], pleatAmp, cols = 112, rows = 52 }) {
  const curve = profileCurve(profile)
  const length = curve.getLength()
  const start = curve.getPointAt(0)
  const period = D.expander.width / D.expander.units
  const samples = []
  for (let j = 0; j <= rows; j++) samples.push(curve.getPointAt(j / rows))

  return gridSurface(cols, rows, (u, v) => {
    const s = v // 0 = top, 1 = bottom
    const x = -width / 2 + u * width
    const base = samples[Math.round(s * rows)]
    let y = base.y
    let z = base.z
    if (topFollowsExpander) {
      const tip = expanderBottomAt(x)
      const w = Math.pow(1 - s, 3)
      y += (tip.y + topOffset[0] - start.y) * w
      z += (tip.z + topOffset[1] - start.z) * w
    }
    z += boxPleat(x, period) * pleatAmp * (0.4 + 0.6 * (1 - s))
    return { p: [x, y, z], uv: [u, ((1 - s) * length) / width] }
  })
}

function buildLiner() {
  const [y0, z0] = attachStart()
  return hangingSheet({
    width: D.liner.width,
    topFollowsExpander: true,
    pleatAmp: 0.016,
    profile: [
      [y0, z0],
      [1.36, 0.155], // bows out at elbow height
      [0.86, 0.065],
      [0.52, -0.1], // clears the tub rim on the inside
      [D.liner.bottomY, D.liner.bottomZ],
    ],
  })
}

function buildButtonholes() {
  const parts = []
  for (let i = 0; i < 8; i++) {
    const x = -0.6 + (1.2 * i) / 7
    const p = expanderBottomAt(x)
    const ring = new TorusGeometry(0.01, 0.0035, 6, 16)
    ring.rotateX(-D.expander.tilt)
    ring.translate(p.x, p.y + 0.03, p.z + 0.03)
    parts.push(ring.clone())
    ring.dispose()
  }
  const merged = mergeGeometries(parts)
  parts.forEach((g) => g.dispose())
  return merged
}

function buildSplashGuards() {
  const parts = []
  const half = D.alcoveWidth / 2 - 0.004
  for (const side of [-1, 1]) {
    const x = side * half
    const tri = new BufferGeometry()
    tri.setAttribute(
      'position',
      new Float32BufferAttribute([x, 0.82, -0.1, x, 0.42, -0.1, x, 0.42, -0.34], 3),
    )
    tri.setAttribute('uv', new Float32BufferAttribute([0, 1, 0, 0, 1, 0], 2))
    tri.computeVertexNormals()
    parts.push(tri)
    const cup = new CylinderGeometry(0.018, 0.022, 0.008, 20)
    cup.rotateZ(Math.PI / 2)
    cup.translate(x - side * 0.004, 0.47, -0.29)
    parts.push(cup.toNonIndexed())
    cup.dispose()
  }
  const merged = mergeGeometries(parts)
  parts.forEach((g) => g.dispose())
  return merged
}

// ---------------------------------------------------------------------------
// Decorative curtains (room side)
// ---------------------------------------------------------------------------

function buildCurtainSemi() {
  const [y0] = attachStart()
  return hangingSheet({
    width: D.curtain.width,
    topFollowsExpander: true,
    topOffset: [-0.012, 0.05],
    pleatAmp: 0.028,
    cols: 120,
    rows: 56,
    profile: [
      [y0 - 0.012, 0.19],
      [1.3, 0.235],
      [0.7, 0.21],
      [0.03, 0.16],
    ],
  })
}

function buildCurtainFull() {
  return hangingSheet({
    width: D.curtain.width,
    topFollowsExpander: false,
    pleatAmp: 0.028,
    cols: 120,
    rows: 60,
    profile: [
      [2.065, 0.04],
      [1.9, 0.15],
      [1.7, 0.235],
      [1.25, 0.245],
      [0.6, 0.21],
      [0.03, 0.16],
    ],
  })
}

// ---------------------------------------------------------------------------
// Default materials (stand-alone GLB look; the configurator replaces them)
// ---------------------------------------------------------------------------

export function createDefaultMaterials() {
  return {
    chrome: new MeshStandardMaterial({ name: 'Chrome', color: new Color('#d8dadd'), metalness: 1, roughness: 0.15 }),
    clearPlastic: new MeshPhysicalMaterial({
      name: 'ClearPlastic',
      color: new Color('#e8f1f4'),
      roughness: 0.1,
      transparent: true,
      opacity: 0.45,
      side: DoubleSide,
    }),
    expander: new MeshPhysicalMaterial({
      name: 'Expander',
      color: new Color('#eef4f6'),
      roughness: 0.08,
      transparent: true,
      opacity: 0.35,
      side: DoubleSide,
    }),
    liner: new MeshStandardMaterial({ name: 'Liner', color: new Color('#f4f3ef'), roughness: 0.7, side: DoubleSide }),
    curtain: new MeshStandardMaterial({ name: 'Curtain', color: new Color('#f2f0ea'), roughness: 0.9, side: DoubleSide }),
  }
}

/**
 * Builds the product. Returns { root, dispose }.
 * Every node is named for the mesh mapping in ModelConfiguration.js.
 */
export function buildExpandyModel() {
  const m = createDefaultMaterials()
  const root = new Group()
  root.name = 'EXPANDY'

  const mesh = (name, geometry, material) => {
    const o = new Mesh(geometry, material)
    o.name = name
    root.add(o)
    return o
  }

  root.add(buildRod(m.chrome))
  mesh('Hooks', buildClips(), m.clearPlastic)
  mesh('Expander', buildExpander(), m.expander)
  mesh('Buttonholes', buildButtonholes(), m.clearPlastic)
  mesh('Liner', buildLiner(), m.liner)
  mesh('SplashGuards', buildSplashGuards(), m.expander)
  mesh('Curtain_SEMI', buildCurtainSemi(), m.curtain)
  mesh('Curtain_FULL', buildCurtainFull(), m.curtain)

  return {
    root,
    dispose() {
      root.traverse((o) => o.geometry?.dispose())
      Object.values(m).forEach((mat) => mat.dispose())
    },
  }
}
