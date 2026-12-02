/**
 * Realistic small props for the bathroom, built into expandy-bathroom.glb by
 * scripts/build-bathroom.mjs (through bathroomExtras.js): a towel draped over
 * a chrome towel bar, a coiled seagrass basket with rolled towels, a tufted
 * bath mat, a toilet roll with a hanging sheet, and an amber-glass room spray.
 *
 * Node-safe (no DOM, no textures): shape comes from the geometry, colour
 * from vertex colours. In the browser, useBathroomFixtures gives the fabric
 * materials (M_Terry, M_BathMat) a terry-loop / pile normal map and sheen.
 *
 * UVs of the fabric props are in metres, so one texture scale fits all.
 */
import {
  BufferAttribute,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export function propMaterials() {
  const m = (name, params) => new MeshStandardMaterial({ name, ...params })
  return {
    terry: m('M_Terry', { color: 0xffffff, vertexColors: true, roughness: 1, side: DoubleSide }),
    wicker: m('M_Wicker', { color: 0xffffff, vertexColors: true, roughness: 0.82, side: DoubleSide }),
    paper: m('M_Toilet_Paper', { color: 0xffffff, vertexColors: true, roughness: 0.95, side: DoubleSide }),
    cardboard: m('M_Cardboard', { color: 0xa98257, roughness: 0.9, side: DoubleSide }),
    // Room spray: dark amber glass, a printed paper label, black plastic sprayer.
    amberGlass: new MeshPhysicalMaterial({
      name: 'M_Amber_Glass',
      color: 0x7a3c12,
      roughness: 0.05,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.02,
      ior: 1.5,
      specularIntensity: 1,
    }),
    label: m('M_Label', { color: 0xffffff, vertexColors: true, roughness: 0.72 }),
    blackPlastic: m('M_Plastic_Black', { color: 0x1e1d1c, roughness: 0.38 }),
    chrome: m('USE:M_Rod_Chrome', { color: 0x6b7075, metalness: 1, roughness: 0.22 }),
  }
}

// ---------------------------------------------------------------------------
// Geometry helpers

const fract = (x) => x - Math.floor(x)
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

function rng(seed) {
  let s = seed
  return () => ((s = (s * 16807) % 2147483647) / 2147483647)
}

/**
 * A grid surface: fn(u, v) -> { p: [x, y, z], c?: Color, uv?: [a, b] } for
 * u, v in 0..1. wrapU joins the last column to the first (closed round).
 */
function surface(nu, nv, fn, { wrapU = false } = {}) {
  const cols = wrapU ? nu : nu + 1
  const pos = []
  const col = []
  const uvs = []
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i < cols; i++) {
      const { p, c, uv } = fn(i / nu, j / nv)
      pos.push(...p)
      col.push(...(c ? [c.r, c.g, c.b] : [1, 1, 1]))
      uvs.push(...(uv ?? [i / nu, j / nv]))
    }
  }
  const idx = []
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = j * cols + i
      const b = j * cols + ((i + 1) % cols)
      const c = (j + 1) * cols + i
      const d = (j + 1) * cols + ((i + 1) % cols)
      idx.push(a, b, c, b, d, c)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  geo.setAttribute('color', new BufferAttribute(new Float32Array(col), 3))
  geo.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

/**
 * A cloth with thickness: fn(u, v) -> { p, c, uv } gives the middle surface;
 * both faces and the four edges are built, so it reads as a soft, thick
 * fabric rather than a sheet of paper.
 */
function thickSheet(nu, nv, fn, thickness) {
  const P = []
  const C = []
  const UV = []
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const r = fn(i / nu, j / nv)
      P.push(new Vector3(...r.p))
      C.push(r.c ?? new Color(1, 1, 1))
      UV.push(r.uv ?? [i / nu, j / nv])
    }
  }
  const at = (i, j) => P[j * (nu + 1) + i]
  const du = new Vector3()
  const dv = new Vector3()
  const N = P.map((_, k) => {
    const i = k % (nu + 1)
    const j = Math.floor(k / (nu + 1))
    du.subVectors(at(Math.min(i + 1, nu), j), at(Math.max(i - 1, 0), j))
    dv.subVectors(at(i, Math.min(j + 1, nv)), at(i, Math.max(j - 1, 0)))
    return new Vector3().crossVectors(du, dv).normalize()
  })
  const pos = []
  const col = []
  const uvs = []
  const push = (p, c, uv) => {
    pos.push(p.x, p.y, p.z)
    col.push(c.r, c.g, c.b)
    uvs.push(uv[0], uv[1])
    return pos.length / 3 - 1
  }
  const n = P.length
  const outer = P.map((p, k) => push(p.clone().addScaledVector(N[k], thickness / 2), C[k], UV[k]))
  const inner = P.map((p, k) => push(p.clone().addScaledVector(N[k], -thickness / 2), C[k], UV[k]))
  const idx = []
  const id = (i, j) => j * (nu + 1) + i
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const a = id(i, j)
      const b = id(i + 1, j)
      const c = id(i, j + 1)
      const d = id(i + 1, j + 1)
      idx.push(outer[a], outer[b], outer[c], outer[b], outer[d], outer[c])
      idx.push(inner[a], inner[c], inner[b], inner[b], inner[c], inner[d])
    }
  }
  // Edges: quads joining the faces, wound to face outwards.
  const centre = P.reduce((s, p) => s.add(p), new Vector3()).multiplyScalar(1 / n)
  const edge = (k1, k2) => {
    const a = outer[k1]
    const b = outer[k2]
    const c = inner[k2]
    const d = inner[k1]
    const pa = P[k1]
    const pb = P[k2]
    const e = new Vector3().subVectors(pb, pa)
    const out = new Vector3().addVectors(pa, pb).multiplyScalar(0.5).sub(centre)
    const normal = new Vector3().crossVectors(e, N[k1])
    if (normal.dot(out) >= 0) idx.push(a, d, b, b, d, c)
    else idx.push(a, b, d, b, c, d)
  }
  for (let i = 0; i < nu; i++) {
    edge(id(i, 0), id(i + 1, 0))
    edge(id(i, nv), id(i + 1, nv))
  }
  for (let j = 0; j < nv; j++) {
    edge(id(0, j), id(0, j + 1))
    edge(id(nu, j), id(nu, j + 1))
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  geo.setAttribute('color', new BufferAttribute(new Float32Array(col), 3))
  geo.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

const mesh = (name, geometry, material) => {
  const m = new Mesh(geometry, material)
  m.name = name
  return m
}

// ---------------------------------------------------------------------------
// Towel bar with a towel draped over it

const TOWEL_CREAM = new Color(0xf1ede6)
const TOWEL_BAND = new Color(0xd9d2c6)
const TOWEL_HEM = new Color(0xe4ded4)
const TOWEL_SHADE = new Color(0xc9c0b2)

/**
 * Chrome bar on two posts, the bar along x at the origin, the wall at
 * z = -wallGap. The towel hangs over it, longer at the front, with soft folds
 * that deepen towards the hems and a woven band near each hem.
 */
export function buildTowelBar(mat, { length = 0.44, wallGap = 0.055, towelWidth = 0.31 } = {}) {
  const g = new Group()
  g.name = 'towel_bar'
  const barR = 0.0095
  const rod = mesh('towel_bar_rod', new CylinderGeometry(barR, barR, length, 24), mat.chrome)
  rod.rotation.z = Math.PI / 2
  g.add(rod)
  for (const side of [-1, 1]) {
    const x = side * (length / 2 - 0.012)
    const post = mesh('towel_bar_post', new CylinderGeometry(0.0075, 0.0085, wallGap, 16), mat.chrome)
    post.rotation.x = Math.PI / 2
    post.position.set(x, 0, -wallGap / 2)
    g.add(post)
    const rose = mesh('towel_bar_rose', new CylinderGeometry(0.02, 0.021, 0.01, 32), mat.chrome)
    rose.rotation.x = Math.PI / 2
    rose.position.set(x, 0, -wallGap + 0.005)
    g.add(rose)
    const cap = mesh('towel_bar_cap', new CylinderGeometry(barR * 1.15, barR * 1.15, 0.012, 20), mat.chrome)
    cap.rotation.z = Math.PI / 2
    cap.position.set(side * (length / 2 + 0.004), 0, 0)
    g.add(cap)
  }

  // Path over the bar in the y-z plane: back drop, arc, front drop.
  const thickness = 0.0085
  const R = barR + thickness * 0.75
  const back = 0.4
  const front = 0.52
  const arc = Math.PI * R
  const total = back + arc + front
  const rand = rng(5)
  const phase = [rand() * 6, rand() * 6, rand() * 6]
  const path = (s) => {
    if (s < back) return { y: -(back - s), z: -R, nz: -1, depth: back - s, len: back }
    if (s < back + arc) {
      const a = Math.PI - ((s - back) / arc) * Math.PI // from the back (pi) over the top to the front (0)
      return { y: Math.sin(a) * R, z: Math.cos(a) * R, nz: Math.cos(a), depth: 0, len: 1 }
    }
    const d = s - back - arc
    return { y: -d, z: R, nz: 1, depth: d, len: front }
  }
  const geo = thickSheet(
    32,
    80,
    (u, v) => {
      const x = (u - 0.5) * towelWidth
      const s = v * total
      const q = path(s)
      let y = q.y
      let z = q.z
      // Folds: soft vertical waves, bunched where the towel goes over the bar,
      // deeper and wider towards the hem.
      const k = q.depth / Math.max(q.len, 1e-3)
      const amp = 0.0022 + 0.011 * k ** 1.5 + 0.0016 * Math.max(0, 1 - q.depth / 0.06)
      const fold =
        Math.sin((x / 0.092) * Math.PI * 2 + phase[q.nz > 0 ? 0 : 1]) +
        0.45 * Math.sin((x / 0.043) * Math.PI * 2 + phase[2]) +
        0.18 * Math.sin((x / 0.019) * Math.PI * 2 + phase[0] * 1.7)
      z += q.nz * amp * fold
      // Folded side edges: thick and rounded, turning back slightly.
      const edgeDist = Math.min(u, 1 - u) * towelWidth
      z -= q.nz * 0.004 * smooth(0.016, 0, edgeDist) ** 2
      // The front swings out a little at the bottom; the hem waves.
      if (q.nz > 0) z += 0.012 * k * k
      if (q.nz < 0) z -= 0.004 * k * k
      y += 0.004 * k * Math.sin((x / 0.07) * Math.PI * 2 + phase[1])
      // Woven (dobby) band 5-9 cm from each hem, with fine ridges in relief,
      // and a flat stitched hem at the very edge.
      const fromHem = q.depth > 0 ? q.len - q.depth : 1
      const c = TOWEL_CREAM.clone()
      if (fromHem > 0.05 && fromHem < 0.09) {
        const ridge = 0.5 + 0.5 * Math.sin(((fromHem - 0.05) / 0.0032) * Math.PI * 2)
        z += q.nz * 0.0008 * ridge
        c.copy(TOWEL_BAND).lerp(TOWEL_CREAM, ridge * 0.45)
        if (fromHem < 0.053 || fromHem > 0.087) c.copy(TOWEL_HEM)
      }
      if (fromHem < 0.012) {
        c.copy(TOWEL_HEM)
        z -= q.nz * 0.0012 // the hem is flatter than the pile
      }
      if (edgeDist < 0.006) c.copy(TOWEL_HEM)
      // Shade the fold valleys a touch (soft ambient occlusion in the cloth).
      const valley = smooth(0, -1.4, fold) * Math.min(1, amp / 0.01)
      c.lerp(TOWEL_SHADE, valley * 0.35)
      return { p: [x, y, z], c, uv: [x, s] }
    },
    thickness,
  )
  g.add(mesh('towel_hanging', geo, mat.terry))
  return g
}

// ---------------------------------------------------------------------------
// Coiled seagrass basket and rolled towels

const STRAW_A = new Color(0xc49a5c)
const STRAW_B = new Color(0xae8146)
const STRAW_GROOVE = new Color(0x6f4f28)
const STRAW_STITCH = new Color(0xe0c48f)

/** Basket standing on y = 0: coils of seagrass, stitched, open at the top. */
export function buildBasket(mat, { height = 0.31, bottomRadius = 0.142, topRadius = 0.168 } = {}) {
  const g = new Group()
  g.name = 'basket'
  const coil = 0.022
  const stitches = 34
  const rand = rng(17)
  const rowTint = Array.from({ length: 40 }, () => rand())
  const radius = (y) => bottomRadius + ((topRadius - bottomRadius) * y) / height
  const c = new Color()
  const outer = surface(
    120,
    Math.round(height / coil) * 6,
    (u, v) => {
      const a = u * Math.PI * 2
      const y = v * height
      const row = Math.floor(y / coil)
      const f = fract(y / coil)
      const bulge = Math.sqrt(Math.max(0, Math.sin(Math.PI * f)))
      // Stitches binding each coil to the one below, offset row to row.
      const sp = fract((a / (Math.PI * 2)) * stitches + (row % 2) * 0.5)
      const stitch = Math.exp(-((sp - 0.5) ** 2) / 0.0025) * smooth(0.0, 0.35, f) * smooth(1.0, 0.65, f)
      const r = radius(y) + 0.0045 * bulge + 0.0012 * stitch
      c.copy(STRAW_A).lerp(STRAW_B, rowTint[row % rowTint.length] * 0.8)
      c.lerp(STRAW_GROOVE, (1 - bulge) * 0.75)
      c.lerp(STRAW_STITCH, stitch * 0.14)
      return { p: [Math.cos(a) * r, y, Math.sin(a) * r], c: c.clone() }
    },
    { wrapU: true },
  )
  g.add(mesh('basket_outer', outer, mat.wicker))
  // Inside wall and bottom, a shade darker (in the shadow of the rim).
  const inner = surface(
    96,
    12,
    (u, v) => {
      const a = u * Math.PI * 2
      const y = 0.012 + v * (height - 0.012)
      const r = radius(y) - 0.006
      c.copy(STRAW_B).lerp(STRAW_GROOVE, 0.55 + 0.3 * (1 - v))
      return { p: [Math.cos(a) * r, y, Math.sin(a) * r], c: c.clone() }
    },
    { wrapU: true },
  )
  g.add(mesh('basket_inner', inner, mat.wicker))
  const base = surface(
    96,
    10,
    (u, v) => {
      const a = u * Math.PI * 2
      const r = v * (bottomRadius - 0.004)
      const ring = Math.sqrt(Math.max(0, Math.sin(Math.PI * fract(r / coil))))
      c.copy(STRAW_B).lerp(STRAW_GROOVE, 0.3 + (1 - ring) * 0.4)
      return { p: [Math.cos(a) * r, 0.012, Math.sin(a) * r], c: c.clone() }
    },
    { wrapU: true },
  )
  g.add(mesh('basket_base', base, mat.wicker))
  // Rolled rim.
  const rimGeo = new TorusGeometry(topRadius + 0.001, 0.0085, 12, 96)
  const rimCol = []
  const rp = rimGeo.attributes.position
  for (let i = 0; i < rp.count; i++) {
    const a = Math.atan2(rp.getY(i), rp.getX(i))
    const s = Math.exp(-((fract((a / (Math.PI * 2)) * 60) - 0.5) ** 2) / 0.01)
    c.copy(STRAW_A).lerp(STRAW_STITCH, s * 0.45)
    rimCol.push(c.r, c.g, c.b)
  }
  rimGeo.setAttribute('color', new BufferAttribute(new Float32Array(rimCol), 3))
  const rim = mesh('basket_rim', rimGeo, mat.wicker)
  rim.rotation.x = Math.PI / 2
  rim.position.y = height
  g.add(rim)
  g.add(buildBasketLid(mat, { height, topRadius, coil }))
  // Height of the lid's top at a distance r from the centre (to rest things on it).
  g.userData.lidTopAt = (r) => LID.top(height) + LID.dome * Math.max(0, 1 - (r / topRadius) ** 2)
  return g
}

const LID = { top: (h) => h + 0.0175, dome: 0.006 }

/**
 * Woven lid sitting on the basket's rim: a slightly domed coiled top, a
 * rolled edge, a skirt over the rim and a braided loop handle in the middle
 * (running along z).
 */
function buildBasketLid(mat, { height, topRadius, coil }) {
  const g = new Group()
  g.name = 'basket_lid'
  const R = topRadius + 0.011
  const top = LID.top(height)
  const c = new Color()
  const rand = rng(41)
  const ringTint = Array.from({ length: 24 }, () => rand())
  const disc = surface(
    120,
    28,
    (u, v) => {
      const a = u * Math.PI * 2
      const r = (1 - v) * R // v = 0 at the edge: winding faces up
      const f = fract(r / coil)
      const bulge = Math.sqrt(Math.max(0, Math.sin(Math.PI * f)))
      const y = top + LID.dome * Math.max(0, 1 - (r / topRadius) ** 2) + 0.0035 * bulge
      const ring = Math.floor(r / coil)
      c.copy(STRAW_A).lerp(STRAW_B, ringTint[ring % ringTint.length] * 0.8)
      c.lerp(STRAW_GROOVE, (1 - bulge) * 0.6)
      return { p: [Math.cos(a) * r, y, Math.sin(a) * r], c: c.clone() }
    },
    { wrapU: true },
  )
  g.add(mesh('basket_lid_top', disc, mat.wicker))
  // Skirt over the basket's rim, coiled like the basket.
  const skirt = surface(
    120,
    12,
    (u, v) => {
      const a = u * Math.PI * 2
      const y = top - 0.03 + v * 0.03
      const f = fract((y - (top - 0.03)) / coil)
      const bulge = Math.sqrt(Math.max(0, Math.sin(Math.PI * f)))
      c.copy(STRAW_A).lerp(STRAW_GROOVE, (1 - bulge) * 0.7)
      const r = R + 0.003 * bulge
      return { p: [Math.cos(a) * r, y, Math.sin(a) * r], c: c.clone() }
    },
    { wrapU: true },
  )
  g.add(mesh('basket_lid_skirt', skirt, mat.wicker))
  const edgeGeo = new TorusGeometry(R, 0.0075, 12, 120)
  const ec = []
  const ep = edgeGeo.attributes.position
  for (let i = 0; i < ep.count; i++) {
    const a = Math.atan2(ep.getY(i), ep.getX(i))
    const s = Math.exp(-((fract((a / (Math.PI * 2)) * 70) - 0.5) ** 2) / 0.01)
    c.copy(STRAW_A).lerp(STRAW_STITCH, s * 0.45)
    ec.push(c.r, c.g, c.b)
  }
  edgeGeo.setAttribute('color', new BufferAttribute(new Float32Array(ec), 3))
  const edge = mesh('basket_lid_edge', edgeGeo, mat.wicker)
  edge.rotation.x = Math.PI / 2
  edge.position.y = top
  g.add(edge)
  // Braided loop handle: two twisted strands arching along z.
  const base = top + LID.dome
  const arch = (t) => {
    const s = t * 2 - 1 // -1..1
    return new Vector3(0, base + 0.032 * Math.cos((s * Math.PI) / 2) ** 1.4, s * 0.042)
  }
  for (const strand of [0, 1]) {
    const pts = []
    for (let i = 0; i <= 40; i++) {
      const t = i / 40
      const p = arch(t)
      const twist = t * Math.PI * 12 + strand * Math.PI
      p.x += Math.cos(twist) * 0.0032
      p.y += Math.sin(twist) * 0.0032 * 0.6
      pts.push(p)
    }
    const geo = new TubeGeometry(new CatmullRomCurve3(pts), 80, 0.0036, 10, false)
    const cols = []
    for (let i = 0; i < geo.attributes.position.count; i++) {
      c.copy(STRAW_A).lerp(STRAW_B, strand * 0.5 + 0.15 * Math.sin(i * 0.7))
      cols.push(c.r, c.g, c.b)
    }
    geo.setAttribute('color', new BufferAttribute(new Float32Array(cols), 3))
    g.add(mesh('basket_lid_handle', geo, mat.wicker))
  }
  // Knots where the handle goes into the lid.
  for (const z of [-0.042, 0.042]) {
    const knotGeo = new TorusGeometry(0.0065, 0.0034, 8, 20)
    const kc = new Float32Array(knotGeo.attributes.position.count * 3)
    for (let i = 0; i < kc.length; i += 3) [kc[i], kc[i + 1], kc[i + 2]] = [STRAW_B.r, STRAW_B.g, STRAW_B.b]
    knotGeo.setAttribute('color', new BufferAttribute(kc, 3))
    const knot = mesh('basket_lid_knot', knotGeo, mat.wicker)
    knot.rotation.x = Math.PI / 2
    knot.position.set(0, base + 0.001, z)
    g.add(knot)
  }
  return g
}

const ROLL_GROOVE = new Color(0xc9c1b4)

/**
 * A rolled towel along z: soft rounded body, a spiral of towel layers on
 * both ends and the step of the outer layer's edge.
 */
export function buildRolledTowel(mat, { length = 0.2, radius = 0.045, tint = TOWEL_CREAM, seed = 1 } = {}) {
  const e = 0.012 // rounded end
  const pitch = 0.0075 // towel thickness per turn
  const rand = rng(seed)
  const start = rand()
  const c = new Color()
  const geo = surface(
    64,
    56,
    (u, v) => {
      const a = u * Math.PI * 2
      // Outer layer winds outwards: a step where its edge lies.
      const turn = fract(u + start)
      const rOut = radius + pitch * 0.55 * turn
      // Profile: end cap (v 0..0.3), rounded corner, body, corner, end cap.
      let r
      let z
      let groove = 0
      if (v < 0.3 || v > 0.7) {
        const t = v < 0.3 ? v / 0.3 : (1 - v) / 0.3 // 0 at the axis, 1 at the corner
        const rr = t * (rOut - e)
        const corner = Math.max(0, t * 1.0)
        r = rr
        z = (v < 0.3 ? -1 : 1) * (length / 2)
        // Spiral of layers on the end face.
        const phaseSp = rr / pitch - a / (Math.PI * 2) - start
        groove = Math.exp(-((fract(phaseSp) - 0.5) ** 2) / 0.02) * smooth(0.004, 0.012, rr)
        z -= (v < 0.3 ? -1 : 1) * 0.0022 * groove
        z -= (v < 0.3 ? -1 : 1) * 0.002 * corner * corner // ends bulge softly
      } else {
        const w = (v - 0.3) / 0.4 // 0..1 along the body including corners
        const zz = (w - 0.5) * length
        const fromEnd = length / 2 - Math.abs(zz)
        const round = fromEnd < e ? Math.sqrt(Math.max(0, 1 - ((e - fromEnd) / e) ** 2)) : 1
        r = rOut - e + e * round
        z = zz
        // Soft lengthwise texture of the pile.
        r += 0.00018 * Math.sin(a * 23 + zz * 90)
      }
      c.copy(tint).lerp(ROLL_GROOVE, groove * 0.85)
      const onEnd = v < 0.3 || v > 0.7
      const uv = onEnd ? [Math.cos(a) * r, Math.sin(a) * r] : [a * radius, z]
      return { p: [Math.cos(a) * r, Math.sin(a) * r, z], c: c.clone(), uv }
    },
    { wrapU: true },
  )
  return mesh('towel_roll', geo, mat.terry)
}

// ---------------------------------------------------------------------------
// Bath mat

/**
 * Soft tufted cotton bath mat lying on the floor, centred on the origin:
 * pillowed edges, a stitched border seam inset from the rim, and gentle
 * organic loft across the pile.
 */
export function buildBathMat(material, { width = 0.8, depth = 0.52, h = 0.022 } = {}) {
  const geo = new RoundedBoxGeometry(width, h, depth, 14, h * 0.48)
  const p = geo.attributes.position
  const n = geo.attributes.normal
  const uv = geo.attributes.uv
  const col = new Float32Array(p.count * 3)
  const hw = width / 2
  const hd = depth / 2
  const border = 0.045
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    let y = p.getY(i)
    const z = p.getZ(i)
    const nx = n.getX(i)
    const ny = n.getY(i)
    const nz = n.getZ(i)
    // Distance inward from the nearest outer edge.
    const edgeDist = Math.min(hw - Math.abs(x), hd - Math.abs(z))
    // Stitched cotton border seam ~4.5 cm from the rim, plus gentle pile loft.
    const seam = Math.exp(-((edgeDist - border) ** 2) / 0.000045)
    const loft =
      0.0009 * Math.sin(x * 38 + z * 23) +
      0.0006 * Math.cos(x * 61 - z * 47) +
      0.0004 * Math.sin(x * 97 + z * 89)
    if (ny > 0.2) {
      y += (loft - 0.0028 * seam) * smooth(0.2, 0.9, ny)
      p.setY(i, y)
    }
    // Unwrapped metre UVs so sides don't stretch.
    uv.setXY(i, x + ny * 0 + (1 - Math.abs(ny)) * y * Math.sign(nx || 1), z + (1 - Math.abs(ny)) * y * Math.sign(nz || 1))
    // Subtle AO in the stitched seam and along the floor contact edge.
    const floorShade = smooth(-h * 0.5, h * 0.15, y)
    const shade = (1 - 0.14 * seam) * (0.86 + 0.14 * floorShade)
    col[i * 3] = shade
    col[i * 3 + 1] = shade
    col[i * 3 + 2] = shade
  }
  geo.setAttribute('color', new BufferAttribute(col, 3))
  geo.computeVertexNormals()
  const m = mesh('bathmat', geo, material)
  m.position.y = h / 2
  return m
}

// ---------------------------------------------------------------------------
// Toilet roll on a single-post holder (wall space: +z out of the wall)

const PAPER = new Color(0xf7f5f0)
const PAPER_LINE = new Color(0xe3dfd6)

export function buildPaperHolder(mat) {
  const g = new Group()
  g.name = 'paper_holder'
  const plate = mesh('paper_holder_plate', new CylinderGeometry(0.03, 0.03, 0.012, 32), mat.chrome)
  plate.rotation.x = Math.PI / 2
  plate.position.z = 0.006
  g.add(plate)
  const arm = mesh('paper_holder_arm', new CylinderGeometry(0.007, 0.007, 0.13, 16), mat.chrome)
  arm.rotation.x = Math.PI / 2
  arm.position.z = 0.07
  g.add(arm)
  const tip = mesh('paper_holder_tip', new CylinderGeometry(0.0095, 0.0095, 0.008, 16), mat.chrome)
  tip.rotation.x = Math.PI / 2
  tip.position.z = 0.137
  g.add(tip)

  const R = 0.055
  const core = 0.021
  const w = 0.1
  const roll = new Group()
  roll.name = 'paper_roll'
  roll.position.set(0, -0.012, 0.075)
  const c = new Color()
  // Body, with faint embossing.
  roll.add(
    mesh(
      'paper_roll_body',
      surface(
        72,
        12,
        (u, v) => {
          const a = u * Math.PI * 2
          const z = (v - 0.5) * w
          const emboss = Math.sin(a * 60) * Math.sin(z * 380)
          c.copy(PAPER).lerp(PAPER_LINE, Math.max(0, emboss) * 0.35)
          return { p: [Math.cos(a) * R, Math.sin(a) * R, z], c: c.clone() }
        },
        { wrapU: true },
      ),
      mat.paper,
    ),
  )
  // End faces: rings of sheets, and the cardboard core.
  for (const side of [-1, 1]) {
    roll.add(
      mesh(
        'paper_roll_end',
        surface(
          72,
          14,
          (u, v) => {
            const a = u * Math.PI * 2
            const r = core + v * (R - core)
            const ring = Math.exp(-((fract(r / 0.0024) - 0.5) ** 2) / 0.03)
            c.copy(PAPER).lerp(PAPER_LINE, ring * 0.5)
            return { p: [Math.cos(a) * r, Math.sin(a) * r, (side * w) / 2], c: c.clone() }
          },
          { wrapU: true },
        ),
        mat.paper,
      ),
    )
  }
  const tube = mesh('paper_roll_core', new CylinderGeometry(core, core, w, 32, 1, true), mat.cardboard)
  tube.rotation.x = Math.PI / 2
  roll.add(tube)
  // The loose sheet, hanging from the side towards the toilet (-x), with a perforation.
  const hang = 0.11
  roll.add(
    mesh(
      'paper_sheet',
      surface(10, 24, (u, v) => {
        const z = (u - 0.5) * w * 0.99
        const y = -v * hang
        const x = -R - 0.0006 - 0.004 * v * v + 0.0015 * Math.sin(u * Math.PI)
        const perf = Math.abs(y + 0.07) < 0.0012 ? 1 : 0
        c.copy(PAPER).lerp(PAPER_LINE, perf * 0.9)
        return { p: [x, y, z], c: c.clone() }
      }),
      mat.paper,
    ),
  )
  g.add(roll)
  return g
}

// ---------------------------------------------------------------------------
// Room spray: amber glass bottle, printed label, metal crimp and a black
// fine-mist sprayer. Standing on y = 0, the label facing +z.

const LABEL_PAPER = new Color(0xf1ebde)
const LABEL_INK = new Color(0x2f2b27)
const LABEL_GREY = new Color(0x8f877c)
const LABEL_ACCENT = new Color(0x8c6a3f)

export function buildRoomSpray(mat) {
  const g = new Group()
  g.name = 'room_spray'
  const R = 0.029
  const bottle = new LatheGeometry(
    [
      [0, 0.001],
      [0.024, 0],
      [0.0278, 0.0025],
      [0.029, 0.009],
      [0.029, 0.098],
      [0.0284, 0.104],
      [0.0255, 0.111],
      [0.019, 0.1175],
      [0.0125, 0.1215],
      [0.0108, 0.1235],
      [0.0108, 0.131],
      [0, 0.131],
    ].map(([r, y]) => new Vector2(r, y)),
    64,
  )
  g.add(mesh('room_spray_bottle', bottle, mat.amberGlass))

  // Label round the front 300 degrees, with printed "text": a name, a rule,
  // two lines of small print and a band at each edge.
  const y0 = 0.028
  const y1 = 0.088
  const span = (Math.PI * 5) / 3
  const rand = rng(23)
  const glyphs = Array.from({ length: 64 }, () => rand())
  const c = new Color()
  // Letters as short strokes between word gaps, centred on the front.
  const ink = (a, width, density) => {
    const t = (a - Math.PI / 2) / width // -0.5..0.5 across the printed width
    if (Math.abs(t) > 0.5) return 0
    const n = (t + 0.5) * density
    const gap = glyphs[Math.floor(n / 5) % glyphs.length] < 0.18
    return !gap && fract(n) < 0.55 ? 1 : 0
  }
  const label = surface(220, 60, (u, v) => {
    const a = Math.PI / 2 - span / 2 + u * span
    const y = y0 + v * (y1 - y0)
    c.copy(LABEL_PAPER)
    if (v < 0.06 || v > 0.94) c.copy(LABEL_ACCENT)
    else if (v > 0.58 && v < 0.74) c.lerp(LABEL_INK, ink(a, 0.9, 52))
    else if (v > 0.5 && v < 0.52) c.lerp(LABEL_ACCENT, Math.abs(a - Math.PI / 2) < 0.4 ? 1 : 0)
    else if (v > 0.36 && v < 0.42) c.lerp(LABEL_GREY, ink(a, 0.95, 70) * 0.85)
    else if (v > 0.25 && v < 0.31) c.lerp(LABEL_GREY, ink(a, 0.7, 70) * 0.85)
    const r = R + 0.0004
    // -z = sin: keeps the surface winding facing outwards.
    return { p: [Math.cos(a) * r, y, -Math.sin(a) * r], c: c.clone() }
  })
  const labelMesh = mesh('room_spray_label', label, mat.label)
  labelMesh.scale.z = -1 // mirror back so the print is centred on +z
  g.add(labelMesh)

  const crimp = mesh('room_spray_crimp', new CylinderGeometry(0.0128, 0.0128, 0.011, 40), mat.chrome)
  crimp.position.y = 0.1355
  g.add(crimp)
  const sprayer = new LatheGeometry(
    [
      [0, 0.141],
      [0.0112, 0.141],
      [0.0112, 0.153],
      [0.0104, 0.1575],
      [0.0085, 0.1595],
      [0, 0.1602],
    ].map(([r, y]) => new Vector2(r, y)),
    48,
  )
  g.add(mesh('room_spray_sprayer', sprayer, mat.blackPlastic))
  // Fine-mist orifice on the front of the sprayer.
  const orifice = mesh('room_spray_orifice', new CylinderGeometry(0.0022, 0.0026, 0.0016, 20), mat.chrome)
  orifice.rotation.x = Math.PI / 2
  orifice.position.set(0, 0.1508, 0.0113)
  g.add(orifice)
  return g
}
