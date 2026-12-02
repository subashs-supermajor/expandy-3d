/**
 * The rest of the bathroom around the v03 alcove, added by
 * `npm run model:bathroom` (scripts/build-bathroom.mjs) into
 * public/models/expandy-bathroom.glb.
 *
 * Same space as EXPANDY_configurator_v03.glb: metres, floor y = 0, the alcove
 * wall at z = 0.03, the room towards +z. v03 already has the tub alcove, the
 * front wall, floor, ceiling, vanity, shelf, plant, towel bar, basket and
 * ceiling light. This adds:
 *   - the west, east and south walls (with skirting), so the room is closed;
 *   - a toilet and toilet-paper holder, and a frosted window above it (west);
 *   - a mirror above the vanity, a vessel sink and a faucet (east);
 *   - a door (south) and a bath mat in front of the tub;
 *   - a snake plant (Sansevieria) in v03's pot on the vanity, in place of
 *     v03's flat-leaf plant (the build removes that one).
 *
 *   - a solid building shell (walls and a flat roof) around it all.
 *
 * Things fixed to a wall are its children. The viewer shows the room as an
 * open dollhouse: wall_south (with the door) is hidden (SCENE.openNodes);
 * mirrors still reflect it.
 *
 * Materials named "USE:<name>" are replaced by the v03 material of that name
 * when the GLB is built, so the new walls match the existing paint exactly.
 * Node-safe: no DOM or canvas.
 */
import {
  BoxGeometry,
  CatmullRomCurve3,
  BufferAttribute,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Group,
  LatheGeometry,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {
  buildBasket,
  buildBathMat,
  buildPaperHolder,
  buildRolledTowel,
  buildRoomSpray,
  buildTowelBar,
  propMaterials,
} from './bathroomProps.js'

export const ROOM = {
  west: -1.45,
  east: 1.505, // the vanity's back (x 0.87-1.49) stands against this wall
  south: 2.6,
  front: 0.03, // v03's wall with the alcove opening
  height: 2.5,
}

function materials() {
  const m = (name, params) => new MeshStandardMaterial({ name, ...params })
  return {
    paint: m('USE:M_Wall_Paint', { color: 0xe6e0d6, roughness: 0.9 }),
    chrome: m('USE:M_Rod_Chrome', { color: 0x6b7075, metalness: 1, roughness: 0.22 }),
    towel: m('USE:M_Towel', { color: 0xf2f0eb, roughness: 0.95 }),
    trim: m('M_Trim_White', { color: 0xf3f1ec, roughness: 0.45 }),
    ceramic: m('M_Ceramic', { color: 0xf6f5f2, roughness: 0.12 }),
    // Vitreous china: glazed porcelain, a glass-like clear glaze over white ceramic.
    china: new MeshPhysicalMaterial({
      name: 'M_Vitreous_China',
      color: 0xfbfbf8,
      roughness: 0.18,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      ior: 1.52,
      specularIntensity: 1,
    }),
    leaf: m('M_SnakePlant_Leaf', { color: 0xffffff, vertexColors: true, roughness: 0.42, side: DoubleSide }),
    soil: m('M_Potting_Soil', { color: 0x3a2b20, roughness: 1 }),
    door: m('M_Door_Paint', { color: 0xefebe4, roughness: 0.55 }),
    mirror: m('M_Mirror', { color: 0xdde6ea, metalness: 0.25, roughness: 0.06, envMapIntensity: 1.4 }),
    frame: m('USE:M_Brass', { color: 0xb88940, metalness: 1, roughness: 0.28 }),
    lampGlass: new MeshPhysicalMaterial({
      name: 'M_LampGlass',
      color: 0xfff9ef,
      emissive: 0xffebd0,
      emissiveIntensity: 0.85,
      roughness: 0.22,
      metalness: 0,
      clearcoat: 0.5,
      clearcoatRoughness: 0.15,
    }),
    glass: new MeshPhysicalMaterial({
      name: 'M_Window_Frosted',
      color: 0xffffff,
      vertexColors: true,
      roughness: 0.22,
      metalness: 0,
      clearcoat: 0.85,
      clearcoatRoughness: 0.1,
      ior: 1.5,
      emissive: 0xd6e5ee,
      emissiveIntensity: 0.3,
      envMapIntensity: 1.1,
    }),
    mat: m('M_BathMat', { color: 0x97a88e, vertexColors: true, roughness: 1 }),
    wood: m('USE:M_Wood', { color: 0xc8955a, roughness: 0.8 }),
    // Seat and lid: white thermoset, a softer sheen than the glaze.
    seat: new MeshPhysicalMaterial({
      name: 'M_Toilet_Seat',
      color: 0xf7f6f2,
      roughness: 0.3,
      clearcoat: 0.4,
      clearcoatRoughness: 0.2,
    }),
    skirtingTile: m('M_Skirting_Tile', { color: 0xe9e7e2, roughness: 0.3 }),
    grout: m('M_Grout', { color: 0xbdb7ac, roughness: 0.95 }),
    drawerReveal: m('M_Drawer_Reveal', { color: 0x2b2118, roughness: 0.9 }),
    // Polished chrome for the fittings; the viewer gives it a reflection of the room.
    polished: m('M_Chrome_Polished', { color: 0xe4e7ea, metalness: 1, roughness: 0.08 }),
    drainDark: m('M_Drain_Dark', { color: 0x121212, roughness: 0.7 }),
    props: propMaterials(),
    // The building around the room, seen from outside: matte plaster.
    shell: m('M_Shell', { color: 0xdcd7cf, roughness: 0.95 }),
  }
}

/**
 * The building shell: solid walls and a roof slab around the room, a few
 * millimetres outside its wall planes. From outside the room reads as a
 * closed box with a flat roof (no thin, double-sided planes, and nothing
 * stuck to a wall shows through or flickers on its back). Open to the south,
 * like the room. SHELL.gap keeps the faces clear of the walls inside.
 */
export const SHELL = { gap: 0.004, thickness: 0.15, roof: 0.14, base: 0.1 }

function buildShell(mat) {
  const { west, east, south, height } = ROOM
  const back = -0.78 // v03's alcove back wall (wall_back)
  const { gap, thickness: t, roof, base } = SHELL
  const inner = { x0: west - gap, x1: east + gap, z0: back - gap, y0: -gap, y1: height + gap }
  const bottom = inner.y0 - base
  const top = inner.y1 + roof
  const group = new Group()
  group.name = 'shell'
  const slab = (name, [x0, x1], [y0, y1], [z0, z1]) => {
    const b = box(name, x1 - x0, y1 - y0, z1 - z0, mat.shell)
    b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
    group.add(b)
  }
  // Side walls run the full height and depth; the back wall, roof and base fit between them.
  slab('wall_shell_west', [inner.x0 - t, inner.x0], [bottom, top], [inner.z0 - t, south])
  slab('wall_shell_east', [inner.x1, inner.x1 + t], [bottom, top], [inner.z0 - t, south])
  slab('wall_shell_back', [inner.x0, inner.x1], [bottom, top], [inner.z0 - t, inner.z0])
  slab('wall_shell_roof', [inner.x0, inner.x1], [inner.y1, top], [inner.z0, south])
  slab('wall_shell_base', [inner.x0, inner.x1], [bottom, inner.y0], [inner.z0, south])
  return group
}

/** A wall plane with metre UVs (u along the wall, v = y - 1.5, like v03). */
function wallPlane(name, length, height, material) {
  const geo = new PlaneGeometry(length, height, 1, 1)
  const uv = geo.attributes.uv
  const pos = geo.attributes.position
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, pos.getX(i), pos.getY(i) + height / 2 - 1.5)
  }
  const mesh = new Mesh(geo, material)
  mesh.name = name
  return mesh
}

function box(name, w, h, d, material, radius = 0) {
  const geo = radius > 0 ? new RoundedBoxGeometry(w, h, d, 3, radius) : new BoxGeometry(w, h, d)
  const mesh = new Mesh(geo, material)
  mesh.name = name
  return mesh
}

/** Elliptical lathe: profile points [radius, y], stretched to rx / rz. */
function ellipticLathe(name, profile, rx, rz, material, segments = 48) {
  const geo = new LatheGeometry(
    profile.map(([r, y]) => new Vector2(r, y)),
    segments,
  )
  geo.scale(rx, 1, rz)
  geo.computeVertexNormals()
  const mesh = new Mesh(geo, material)
  mesh.name = name
  return mesh
}

/** Walls are built facing +z at the origin, then turned into place. */
function placeWall(wall, { x, z, rotationY }) {
  wall.position.set(x, ROOM.height / 2, z)
  wall.rotation.y = rotationY
  return wall
}

/**
 * Tiled skirting along a wall (wall space: x along the wall, y up from the
 * wall's centre, z out of the wall): glazed tiles 9 cm high with grout joints
 * on the floor's 60 cm grid, so they line up with the floor tiles.
 * worldAt(x) gives the world coordinate along the wall at wall-space x.
 */
export const SKIRTING = { height: 0.09, thickness: 0.01, grid: 0.6, joint: 0.003 }

function skirting(name, length, mat, worldAt = (x) => x) {
  const { height: h, thickness: t, grid, joint } = SKIRTING
  const g = new Group()
  g.name = name
  const y = -ROOM.height / 2 + h / 2
  const grout = box(`${name}_grout`, length, h - 0.002, t * 0.6, mat.grout)
  grout.position.set(0, y - 0.001, 0.0004 + (t * 0.6) / 2)
  g.add(grout)
  // Joint positions (wall space) where the world coordinate is on the grid.
  const a = worldAt(-length / 2)
  const b = worldAt(length / 2)
  const slope = (b - a) / length
  const cuts = [-length / 2, length / 2]
  for (let k = Math.ceil(Math.min(a, b) / grid); k * grid <= Math.max(a, b); k++) {
    const x = (k * grid - a) / slope - length / 2
    if (x > -length / 2 + 0.04 && x < length / 2 - 0.04) cuts.push(x)
  }
  cuts.sort((p, q) => p - q)
  for (let i = 0; i < cuts.length - 1; i++) {
    const x0 = cuts[i] + (i === 0 ? 0 : joint / 2)
    const x1 = cuts[i + 1] - (i === cuts.length - 2 ? 0 : joint / 2)
    const tile = new Mesh(new RoundedBoxGeometry(x1 - x0, h, t, 2, 0.0016), mat.skirtingTile)
    tile.name = `${name}_tile`
    tile.position.set((x0 + x1) / 2, y, 0.0006 + t / 2)
    g.add(tile)
  }
  return g
}

/**
 * A smooth lofted shell through rounded "egg" sections, bottom to top (or on
 * round a rim and back down inside). Each section: y, cx (centre along x,
 * the toilet's front), a (half-length along x), b (half-width along z), k
 * (narrows the front: 0 = symmetric), n (superellipse: 2 = ellipse, higher =
 * squarer). Sections are joined with smooth (Catmull-Rom) blends.
 */
function loft(name, sections, material, { segments = 72, steps = 6 } = {}) {
  const keys = ['y', 'cx', 'a', 'b', 'k', 'n']
  const S = sections.map((sec, i) => ({ k: 0, n: 2, cx: 0, ...sections[i - 1], ...sec }))
  // Fill k / n / cx forward so a section only states what changes.
  for (let i = 1; i < S.length; i++) for (const key of ['k', 'n', 'cx']) if (sections[i][key] === undefined) S[i][key] = S[i - 1][key]
  const rows = (S.length - 1) * steps
  const at = (v) => {
    const f = v * (S.length - 1)
    const i = Math.min(Math.floor(f), S.length - 2)
    const t = f - i
    const p0 = S[Math.max(i - 1, 0)]
    const p1 = S[i]
    const p2 = S[i + 1]
    const p3 = S[Math.min(i + 2, S.length - 1)]
    const out = {}
    for (const key of keys) {
      const m1 = (p2[key] - p0[key]) / 2
      const m2 = (p3[key] - p1[key]) / 2
      const t2 = t * t
      const t3 = t2 * t
      // Hermite, with tangents damped so blends never overshoot much.
      out[key] =
        (2 * t3 - 3 * t2 + 1) * p1[key] + (t3 - 2 * t2 + t) * m1 * 0.6 + (-2 * t3 + 3 * t2) * p2[key] + (t3 - t2) * m2 * 0.6
    }
    return out
  }
  const pw = (x, e) => Math.sign(x) * Math.abs(x) ** e
  const pos = []
  for (let j = 0; j <= rows; j++) {
    const sec = at(j / rows)
    for (let i = 0; i < segments; i++) {
      const t = (i / segments) * Math.PI * 2
      const ex = pw(Math.cos(t), 2 / sec.n)
      const ez = pw(Math.sin(t), 2 / sec.n)
      pos.push(sec.cx + sec.a * ex, sec.y, -sec.b * ez * (1 - sec.k * ex))
    }
  }
  const idx = []
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < segments; i++) {
      const a = j * segments + i
      const b = j * segments + ((i + 1) % segments)
      const c = (j + 1) * segments + i
      const d = (j + 1) * segments + ((i + 1) % segments)
      idx.push(a, b, c, b, d, c)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const mesh = new Mesh(geo, material)
  mesh.name = name
  return mesh
}

/**
 * Close-coupled toilet in vitreous china, facing +x, its back to the wall at
 * x = -0.36: a sculpted pedestal flaring into an elongated bowl with a rolled
 * rim, the cistern on a rear deck, a soft-close seat and lid on chrome
 * hinges, a dual-flush button and bolt caps at the foot.
 */
function buildToilet(mat) {
  const toilet = new Group()
  toilet.name = 'toilet'
  const RIM = { cx: 0.078, k: 0.15 }

  // Pedestal and bowl in one piece: up the outside, over the rim, down inside.
  toilet.add(
    loft(
      'toilet_bowl',
      [
        { y: 0, cx: 0.0, a: 0.168, b: 0.124, k: 0.08, n: 2.7 },
        { y: 0.012, a: 0.165, b: 0.121 },
        { y: 0.07, cx: 0.012, a: 0.142, b: 0.104 },
        { y: 0.15, cx: 0.022, a: 0.132, b: 0.097 },
        { y: 0.235, cx: 0.042, a: 0.154, b: 0.115, k: 0.1, n: 2.4 },
        { y: 0.3, cx: 0.064, a: 0.202, b: 0.156, k: 0.14, n: 2.2 },
        { y: 0.352, cx: RIM.cx, a: 0.233, b: 0.179, k: RIM.k },
        { y: 0.388, a: 0.24, b: 0.185 },
        { y: 0.401, a: 0.236, b: 0.181 },
        { y: 0.405, a: 0.222, b: 0.168 },
        { y: 0.398, a: 0.207, b: 0.153 },
        { y: 0.372, a: 0.198, b: 0.144 },
        { y: 0.322, cx: 0.09, a: 0.148, b: 0.104 },
        { y: 0.292, cx: 0.1, a: 0.085, b: 0.062 },
        { y: 0.286, cx: 0.1, a: 0.001, b: 0.001 },
      ],
      mat.china,
      { segments: 96, steps: 7 },
    ),
  )

  // Rear deck the cistern sits on, joined to the back of the bowl.
  toilet.add(
    loft(
      'toilet_deck',
      [
        { y: 0.24, cx: -0.225, a: 0.001, b: 0.001, n: 4 },
        { y: 0.24, a: 0.09, b: 0.135 },
        { y: 0.33, a: 0.104, b: 0.165 },
        { y: 0.392, a: 0.106, b: 0.168 },
        { y: 0.404, a: 0.1, b: 0.162 },
        { y: 0.406, a: 0.001, b: 0.001 },
      ],
      mat.china,
      { segments: 64, steps: 5 },
    ),
  )

  // Cistern: a soft squircle, a touch wider at the top, and its lid.
  toilet.add(
    loft(
      'toilet_tank',
      [
        { y: 0.4, cx: -0.247, a: 0.078, b: 0.19, n: 5 },
        { y: 0.42, a: 0.084, b: 0.198 },
        { y: 0.74, a: 0.087, b: 0.205 },
        { y: 0.756, a: 0.082, b: 0.199 },
        { y: 0.757, a: 0.001, b: 0.001 },
      ],
      mat.china,
      { segments: 72, steps: 5 },
    ),
  )
  toilet.add(
    loft(
      'toilet_tank_lid',
      [
        { y: 0.755, cx: -0.245, a: 0.001, b: 0.001, n: 5 },
        { y: 0.755, a: 0.088, b: 0.207 },
        { y: 0.76, a: 0.094, b: 0.213 },
        { y: 0.776, a: 0.094, b: 0.213 },
        { y: 0.786, a: 0.089, b: 0.208 },
        { y: 0.788, a: 0.001, b: 0.001 },
      ],
      mat.china,
      { segments: 72, steps: 5 },
    ),
  )
  // Dual-flush button: chrome ring with two half pads.
  const ring = new Mesh(new CylinderGeometry(0.026, 0.027, 0.004, 40), mat.polished)
  ring.name = 'toilet_flush'
  ring.position.set(-0.245, 0.7895, 0)
  toilet.add(ring)
  for (const side of [-1, 1]) {
    const pad = new Mesh(new CylinderGeometry(0.021, 0.021, 0.004, 24, 1, false, 0, Math.PI), mat.polished)
    pad.name = 'toilet_flush_pad'
    pad.rotation.y = side > 0 ? 0 : Math.PI
    pad.position.set(-0.245, 0.7925, side * 0.0012)
    pad.scale.set(1, 1, 0.94)
    toilet.add(pad)
  }

  // Seat: a rounded ring following the rim, on four little buffers.
  const seatPath = { cx: RIM.cx, a: 0.226, b: 0.173, k: RIM.k, n: 2.2 }
  toilet.add(seatRing('toilet_seat', seatPath, 0.418, mat.seat))
  // Lid, closed: a slightly domed slab over the seat.
  toilet.add(
    loft(
      'toilet_lid',
      [
        { y: 0.428, cx: RIM.cx - 0.004, a: 0.001, b: 0.001, k: RIM.k, n: 2.25 },
        { y: 0.428, a: 0.226, b: 0.173 },
        { y: 0.433, a: 0.234, b: 0.181 },
        { y: 0.442, a: 0.232, b: 0.179 },
        { y: 0.449, a: 0.21, b: 0.158 },
        { y: 0.453, a: 0.001, b: 0.001 },
      ],
      mat.seat,
      { segments: 96, steps: 5 },
    ),
  )
  // Hinges at the back of the seat.
  for (const z of [-0.075, 0.075]) {
    const hinge = new Mesh(new CylinderGeometry(0.011, 0.011, 0.032, 20), mat.polished)
    hinge.name = 'toilet_hinge'
    hinge.rotation.x = Math.PI / 2
    hinge.position.set(-0.158, 0.418, z)
    toilet.add(hinge)
    const plate = box('toilet_hinge_plate', 0.03, 0.006, 0.026, mat.polished, 0.002)
    plate.position.set(-0.165, 0.405, z)
    toilet.add(plate)
  }
  // Bolt caps either side of the foot.
  for (const z of [-1, 1]) {
    const cap = new Mesh(
      new LatheGeometry(
        [
          [0, 0.026],
          [0.008, 0.024],
          [0.0115, 0.016],
          [0.012, 0.0],
        ].map(([r, y]) => new Vector2(r, y)),
        20,
      ),
      mat.china,
    )
    cap.name = 'toilet_bolt_cap'
    cap.position.set(-0.03, 0, z * 0.118)
    toilet.add(cap)
  }
  return toilet
}

/** A seat ring: a rounded cross-section swept round an egg-shaped path. */
function seatRing(name, path, y, material) {
  const nu = 96
  const nv = 20
  const halfW = 0.031
  const halfH = 0.0085
  const pw = (x, e) => Math.sign(x) * Math.abs(x) ** e
  const point = (t) => {
    const ex = pw(Math.cos(t), 2 / path.n)
    const ez = pw(Math.sin(t), 2 / path.n)
    return new Vector2(path.cx + path.a * ex, -path.b * ez * (1 - path.k * ex))
  }
  const pos = []
  for (let i = 0; i < nu; i++) {
    const t = (i / nu) * Math.PI * 2
    const p = point(t)
    const d = point(t + 0.001).sub(point(t - 0.001)).normalize()
    // Outward normal in the x-z plane (path runs clockwise seen from above).
    const out = new Vector2(-d.y, d.x)
    if (out.dot(new Vector2(p.x - path.cx, p.y)) < 0) out.multiplyScalar(-1)
    for (let j = 0; j < nv; j++) {
      const s = (j / nv) * Math.PI * 2
      // Rounded-rectangle section, the top a little fuller than the bottom.
      const w = pw(Math.cos(s), 0.55) * halfW
      const h = pw(Math.sin(s), 0.6) * halfH * (Math.sin(s) > 0 ? 1 : 0.8)
      pos.push(p.x + out.x * w, y + h, p.y + out.y * w)
    }
  }
  const idx = []
  for (let i = 0; i < nu; i++) {
    for (let j = 0; j < nv; j++) {
      const a = i * nv + j
      const b = ((i + 1) % nu) * nv + j
      const c = i * nv + ((j + 1) % nv)
      const d = ((i + 1) % nu) * nv + ((j + 1) % nv)
      idx.push(a, b, c, b, d, c)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  const mesh = new Mesh(geo, material)
  mesh.name = name
  return mesh
}

function buildWindow(mat) {
  const g = new Group()
  g.name = 'window'
  const w = 0.62
  const h = 0.64
  const t = 0.048 // outer casing width

  // Recessed frosted glass with subtle sky-to-frost vertical gradient.
  const glassGeo = new PlaneGeometry(w + 0.01, h + 0.01, 1, 8)
  const gp = glassGeo.attributes.position
  const gcol = new Float32Array(gp.count * 3)
  const topTint = new Color(0xdceaf2)
  const botTint = new Color(0xf4f7f8)
  const gc = new Color()
  for (let i = 0; i < gp.count; i++) {
    const f = (gp.getY(i) / (h + 0.01)) + 0.5
    gc.copy(botTint).lerp(topTint, Math.min(1, Math.max(0, f)))
    gcol[i * 3] = gc.r
    gcol[i * 3 + 1] = gc.g
    gcol[i * 3 + 2] = gc.b
  }
  glassGeo.setAttribute('color', new BufferAttribute(gcol, 3))
  const glass = new Mesh(glassGeo, mat.glass)
  glass.name = 'window_glass'
  glass.position.z = 0.005
  g.add(glass)

  // Outer beveled casing.
  const casing = [
    ['window_frame_top', w + t * 2, t, 0, h / 2 + t / 2],
    ['window_frame_bottom', w + t * 2, t * 0.85, 0, -h / 2 - (t * 0.85) / 2],
    ['window_frame_left', t, h, -w / 2 - t / 2, 0],
    ['window_frame_right', t, h, w / 2 + t / 2, 0],
  ]
  for (const [name, bw, bh, x, y] of casing) {
    const b = box(name, bw, bh, 0.042, mat.trim, 0.004)
    b.position.set(x, y, 0.021)
    g.add(b)
  }

  // Two recessed inner sashes (left & right) + centre meeting stile.
  const sashW = w / 2 - 0.006
  const st = 0.024
  for (const [idx, sx] of [-w / 4, w / 4].entries()) {
    const sashParts = [
      [sashW, st, sx, h / 2 - st / 2],
      [sashW, st, sx, -h / 2 + st / 2],
      [st, h - st * 2, sx - sashW / 2 + st / 2, 0],
      [st, h - st * 2, sx + sashW / 2 - st / 2, 0],
      // Horizontal muntin bar dividing each pane.
      [sashW - st * 2, 0.014, sx, 0],
    ]
    for (const [bw, bh, px, py] of sashParts) {
      const m = box(`window_sash_${idx}`, bw, bh, 0.022, mat.trim, 0.0025)
      m.position.set(px, py, 0.015)
      g.add(m)
    }
  }

  // Centre mullion + small chrome sash latch.
  const mullion = box('window_mullion', 0.024, h, 0.032, mat.trim, 0.003)
  mullion.position.set(0, 0, 0.018)
  g.add(mullion)

  const latch = box('window_latch', 0.012, 0.028, 0.012, mat.polished, 0.003)
  latch.position.set(0, -0.02, 0.036)
  g.add(latch)

  // Beveled window sill + under-sill apron.
  const sill = box('window_sill', w + 0.16, 0.026, 0.1, mat.trim, 0.005)
  sill.position.set(0, -h / 2 - t * 0.85 - 0.012, 0.05)
  g.add(sill)
  const apron = box('window_apron', w + 0.08, 0.028, 0.022, mat.trim, 0.003)
  apron.position.set(0, -h / 2 - t * 0.85 - 0.038, 0.011)
  g.add(apron)

  return g
}

function buildMirror(mat) {
  const g = new Group()
  g.name = 'mirror'
  const w = 0.5
  const h = 0.72
  const frame = box('mirror_frame', w + 0.04, h + 0.04, 0.025, mat.frame, 0.01)
  frame.position.z = 0.0125
  g.add(frame)
  const glass = new Mesh(new PlaneGeometry(w, h), mat.mirror)
  glass.name = 'mirror_glass'
  glass.position.z = 0.026
  g.add(glass)
  return g
}

function buildSink(mat) {
  const g = new Group()
  g.name = 'sink'
  const bowl = new Mesh(
    new LatheGeometry(
      [
        [0.0, 0.0],
        [0.07, 0.0],
        [0.15, 0.035],
        [0.19, 0.1],
        [0.195, 0.13],
        [0.183, 0.132],
        [0.176, 0.1],
        [0.135, 0.045],
        [0.05, 0.02],
        [0.0, 0.018],
      ].map(([r, y]) => new Vector2(r, y)),
      64,
    ),
    mat.ceramic,
  )
  bowl.name = 'sink_bowl'
  g.add(bowl)
  g.add(buildPopUpDrain(mat))
  return g
}

/**
 * Pop-up waste in the bowl: a polished flange ring set into the glaze, the
 * dark throat of the waste just visible round a domed, raised cap.
 */
function buildPopUpDrain(mat) {
  const g = new Group()
  g.name = 'sink_drain'
  const lathe = (name, points, material, segments = 48) => {
    const geo = new LatheGeometry(points.map(([r, y]) => new Vector2(r, y)), segments)
    const mesh = new Mesh(geo, material)
    mesh.name = name
    g.add(mesh)
  }
  // The bowl's floor is at y ~0.0185 here.
  lathe('sink_drain_flange', [
    [0.0196, 0.008],
    [0.0196, 0.0196],
    [0.0212, 0.0212],
    [0.0262, 0.0214],
    [0.0296, 0.0201],
    [0.0306, 0.0189],
  ], mat.polished, 64)
  // Throat: dark inside the flange, under the cap.
  lathe('sink_drain_throat', [
    [0.0197, 0.019],
    [0.0197, 0.009],
    [0, 0.009],
  ], mat.drainDark, 32)
  // Domed cap, raised ~4 mm on its stem (open).
  lathe('sink_drain_cap', [
    [0.0165, 0.0196],
    [0.018, 0.0206],
    [0.0182, 0.0222],
    [0.0165, 0.0241],
    [0.011, 0.0254],
    [0, 0.0259],
  ], mat.polished, 64)
  return g
}

/**
 * Drawer fronts for v03's vanity (a box, front face at x = 0.87, y 0.42-0.82,
 * z 0.1-0.9, with its two pulls at y 0.52 and 0.72): two drawers, one per
 * pull, with a shadow reveal round each. Wood UVs follow v03's front face, so
 * the grain carries on. The build moves the pulls out onto the fronts; the
 * posts here hold them.
 */
export const VANITY = { face: 0.87, y: [0.42, 0.82], z: [0.1, 0.9], split: 0.62, gap: 0.003, depth: 0.017, pullStandoff: 0.009 }

function buildVanityDrawers(mat) {
  const g = new Group()
  g.name = 'vanity_drawers'
  const { face, y: [y0, y1], z: [z0, z1], split, gap, depth } = VANITY
  const front = face - 0.002 // just clear of the reveal backing
  const backing = new Mesh(new PlaneGeometry(z1 - z0, y1 - y0), mat.drawerReveal)
  backing.name = 'vanity_reveal'
  backing.rotation.y = -Math.PI / 2
  backing.position.set(face - 0.0012, (y0 + y1) / 2, (z0 + z1) / 2)
  g.add(backing)
  for (const [name, b0, b1] of [
    ['vanity_drawer_bottom', y0 + gap, split - gap / 2],
    ['vanity_drawer_top', split + gap / 2, y1 - gap],
  ]) {
    const geo = new RoundedBoxGeometry(depth, b1 - b0, z1 - z0 - 2 * gap, 3, 0.0028)
    const cx = front - depth / 2
    const cy = (b0 + b1) / 2
    const cz = (z0 + z1) / 2
    // v03's front-face mapping: u = 0.5 - z, v = 1.62 - y (world).
    const p = geo.attributes.position
    const uv = geo.attributes.uv
    for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 - (p.getZ(i) + cz), 1.62 - (p.getY(i) + cy))
    const drawer = new Mesh(geo, mat.wood)
    drawer.name = name
    drawer.position.set(cx, cy, cz)
    g.add(drawer)
  }
  // Posts for the pulls (bar pulls, standing off the fronts).
  const postLen = VANITY.pullStandoff
  for (const y of [0.52, 0.72]) {
    for (const z of [0.395, 0.605]) {
      const post = new Mesh(new CylinderGeometry(0.0034, 0.0038, postLen + 0.002, 16), mat.chrome)
      post.name = 'vanity_pull_post'
      post.rotation.z = Math.PI / 2
      post.position.set(front - depth - postLen / 2 + 0.0005, y, z)
      g.add(post)
    }
  }
  return g
}

function buildFaucet(mat) {
  // Tall vessel faucet: column up, spout arching over the bowl towards -x.
  const g = new Group()
  g.name = 'faucet'
  const chrome = mat.polished
  const base = new Mesh(
    new LatheGeometry(
      [
        [0, 0.022],
        [0.024, 0.022],
        [0.029, 0.016],
        [0.032, 0.004],
        [0.033, 0],
      ].map(([r, y]) => new Vector2(r, y)),
      48,
    ),
    chrome,
  )
  base.name = 'faucet_base'
  g.add(base)
  const path = new CatmullRomCurve3([
    new Vector3(0, 0.02, 0),
    new Vector3(0, 0.22, 0),
    new Vector3(0, 0.29, 0),
    new Vector3(-0.05, 0.315, 0),
    new Vector3(-0.13, 0.3, 0),
    new Vector3(-0.15, 0.27, 0),
  ])
  const spout = new Mesh(new TubeGeometry(path, 64, 0.014, 24, false), chrome)
  spout.name = 'faucet_spout'
  g.add(spout)
  // Aerator at the spout's tip.
  const aerator = new Mesh(new CylinderGeometry(0.0145, 0.0135, 0.012, 24), chrome)
  aerator.name = 'faucet_aerator'
  aerator.position.set(-0.15, 0.266, 0)
  g.add(aerator)

  // Side lever on its valve body: a hub grows out of the column (towards
  // the room's +z side, on the user's right), the lever rises from its cap.
  const hubY = 0.2
  const hubLen = 0.03
  const hub = new Mesh(new CylinderGeometry(0.0165, 0.0165, hubLen, 32), chrome)
  hub.name = 'faucet_valve'
  hub.rotation.x = Math.PI / 2
  hub.position.set(0, hubY, hubLen / 2)
  g.add(hub)
  const collar = new Mesh(new TorusGeometry(0.0165, 0.0018, 10, 32), chrome)
  collar.name = 'faucet_valve_collar'
  collar.position.set(0, hubY, hubLen)
  g.add(collar)
  const cap = new Mesh(
    new LatheGeometry(
      [
        [0.0165, 0],
        [0.0158, 0.004],
        [0.012, 0.0075],
        [0, 0.009],
      ].map(([r, y]) => new Vector2(r, y)),
      32,
    ),
    chrome,
  )
  cap.name = 'faucet_valve_cap'
  cap.rotation.x = Math.PI / 2
  cap.position.set(0, hubY, hubLen)
  g.add(cap)
  // Lever: tapered, angled up and a little forward, with a rounded tip.
  const leverLen = 0.085
  const lever = new Mesh(new CylinderGeometry(0.0042, 0.0062, leverLen, 20), chrome)
  lever.name = 'faucet_lever'
  const dir = new Vector3(-0.32, 0.5, 0.8).normalize()
  const root = new Vector3(0, hubY + 0.004, hubLen + 0.004)
  lever.position.copy(root).addScaledVector(dir, leverLen / 2)
  lever.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), dir)
  g.add(lever)
  const knob = new Mesh(new SphereGeometry(0.0046, 16, 12), chrome)
  knob.name = 'faucet_lever_tip'
  knob.position.copy(root).addScaledVector(dir, leverLen)
  g.add(knob)
  const boss = new Mesh(new SphereGeometry(0.0085, 20, 14), chrome)
  boss.name = 'faucet_lever_boss'
  boss.position.copy(root)
  g.add(boss)
  return g
}

function buildDoor(mat) {
  const g = new Group()
  g.name = 'door'
  const w = 0.82
  const h = 2.04
  const panel = box('door_panel', w, h, 0.04, mat.door)
  panel.position.set(0, h / 2, 0.02)
  g.add(panel)
  // Two raised panels.
  for (const [name, y, ph] of [
    ['door_inset_top', h * 0.72, h * 0.36],
    ['door_inset_bottom', h * 0.27, h * 0.38],
  ]) {
    const inset = box(name, w - 0.2, ph, 0.012, mat.door, 0.004)
    inset.position.set(0, y, 0.044)
    g.add(inset)
  }
  // Casing.
  const c = 0.07
  for (const [name, bw, bh, x, y] of [
    ['door_casing_left', c, h + c, -w / 2 - c / 2, (h + c) / 2],
    ['door_casing_right', c, h + c, w / 2 + c / 2, (h + c) / 2],
    ['door_casing_top', w + c * 2, c, 0, h + c / 2],
  ]) {
    const b = box(name, bw, bh, 0.02, mat.trim)
    b.position.set(x, y, 0.01)
    g.add(b)
  }
  // Lever handle.
  const rose = new Mesh(new CylinderGeometry(0.026, 0.026, 0.012, 24), mat.chrome)
  rose.name = 'door_rose'
  rose.rotation.x = Math.PI / 2
  rose.position.set(w / 2 - 0.08, 1.0, 0.046)
  g.add(rose)
  const handle = box('door_handle', 0.12, 0.018, 0.018, mat.chrome, 0.008)
  handle.position.set(w / 2 - 0.13, 1.0, 0.075)
  g.add(handle)
  const neck = new Mesh(new CylinderGeometry(0.008, 0.008, 0.03, 12), mat.chrome)
  neck.name = 'door_handle_neck'
  neck.rotation.x = Math.PI / 2
  neck.position.set(w / 2 - 0.08, 1.0, 0.06)
  g.add(neck)
  return g
}


// ---------------------------------------------------------------------------
// Snake plant (Sansevieria trifasciata 'Laurentii'): upright, cupped sword
// leaves with grey-green cross-bands and yellow margins, coloured per vertex
// (no textures, so it builds in Node).

const LEAF_DARK = new Color(0x22381f)
const LEAF_BAND = new Color(0x93a985)
const LEAF_MID = new Color(0x3d5a33)
const LEAF_EDGE = new Color(0xc4b95e)
const LEAF_BASE = new Color(0xb7b48a)

const MathClamp01 = (v) => Math.min(1, Math.max(0, v))

function rng(seed) {
  let s = seed
  return () => ((s = (s * 16807) % 2147483647) / 2147483647)
}

/** One leaf, base at the origin, growing up +y, leaning towards +x. */
function snakeLeaf({ length, width, lean, twist, cup, seed }) {
  const rand = rng(seed)
  const along = 28
  const across = 12
  const pos = []
  const col = []
  const idx = []
  // Irregular band phase per leaf, so no two leaves match.
  const bandFreq = 26 + rand() * 10
  const bandPhase = rand() * 6
  const c = new Color()
  for (let i = 0; i <= along; i++) {
    const t = i / along
    // Narrow at the base, widest a third up, then a long taper to a point.
    const w = width * Math.min(1, 0.45 + t * 2.2) * Math.pow(1 - t, 0.75) * 0.5
    const y = t * length
    const bend = lean * t * t * length // curves outwards towards the tip
    const a = twist * t
    const ca = Math.cos(a)
    const sa = Math.sin(a)
    for (let j = 0; j <= across; j++) {
      const s = (j / across) * 2 - 1
      const x0 = s * w
      const z0 = cup * w * (s * s - 0.35) // cupped (V-shaped) section
      pos.push(bend + x0 * ca - z0 * sa, y, x0 * sa + z0 * ca)

      // Colour: dark green with wavy grey-green bands, yellow margins, pale base.
      const wave = Math.sin(t * bandFreq + bandPhase + Math.sin(s * 3 + t * 9) * 0.9)
      const band = Math.max(0, wave) ** 2
      c.copy(LEAF_DARK).lerp(LEAF_MID, 0.35 + 0.25 * Math.sin(t * 7 + s))
      c.lerp(LEAF_BAND, band * 0.8)
      // Thin margin, fading in over the last vertices of the width.
      const edge = MathClamp01((Math.abs(s) - 0.8) / 0.2)
      if (edge > 0) c.lerp(c.clone().copy(LEAF_EDGE).lerp(LEAF_MID, t > 0.93 ? 0.6 : 0.15), edge)
      if (t < 0.08) c.lerp(LEAF_BASE, (1 - t / 0.08) * 0.7)
      col.push(c.r, c.g, c.b)
    }
  }
  const row = across + 1
  for (let i = 0; i < along; i++) {
    for (let j = 0; j < across; j++) {
      const a = i * row + j
      idx.push(a, a + row, a + 1, a + 1, a + row, a + row + 1)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  geo.setAttribute('color', new BufferAttribute(new Float32Array(col), 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

/** The plant and the soil it stands in, for a pot whose rim is at y = 0. */
function buildSnakePlant(mat, potRadius) {
  const g = new Group()
  g.name = 'snake_plant'
  const soil = new Mesh(new CylinderGeometry(potRadius * 0.72, potRadius * 0.72, 0.008, 32), mat.soil)
  soil.name = 'snake_plant_soil'
  soil.position.y = -0.006
  g.add(soil)
  const rand = rng(23)
  const count = 9
  for (let i = 0; i < count; i++) {
    const inner = i < 3
    const geo = snakeLeaf({
      length: inner ? 0.36 + rand() * 0.08 : 0.24 + rand() * 0.1,
      width: inner ? 0.05 + rand() * 0.012 : 0.042 + rand() * 0.014,
      lean: inner ? 0.05 + rand() * 0.05 : 0.14 + rand() * 0.12,
      twist: (rand() - 0.5) * 1.6,
      cup: 0.35 + rand() * 0.25,
      seed: 101 + i * 37,
    })
    const leaf = new Mesh(geo, mat.leaf)
    leaf.name = `snake_plant_leaf_${i}`
    const angle = (i / count) * Math.PI * 2 + rand() * 0.5
    const r = inner ? potRadius * 0.12 : potRadius * (0.3 + rand() * 0.2)
    leaf.position.set(Math.cos(angle) * r, -0.015, Math.sin(angle) * r)
    // Lean outwards from the centre.
    leaf.rotation.y = -angle
    leaf.rotation.z = -(inner ? 0.04 : 0.1 + rand() * 0.12)
    g.add(leaf)
  }
  return g
}

/** Builds the extra room. Returns { root, dispose }. */
/**
 * Smooth 3-light brushed-brass ceiling fixture, flush-mounted to the ceiling
 * at y = ROOM.height (2.50 m), centred at (0, 2.50, 0.45).
 */
function buildCeilingLight(mat) {
  const g = new Group()
  g.name = 'ceiling_light'
  g.position.set(0, ROOM.height, 0.45)

  // Canopy flush against the ceiling (1 mm overlap into ceiling to prevent any gap).
  const canopy = box('light_canopy', 0.26, 0.026, 0.10, mat.frame, 0.007)
  canopy.position.y = -0.012
  g.add(canopy)

  // Short stem from canopy to horizontal bar.
  const stem = new Mesh(new CylinderGeometry(0.014, 0.016, 0.032, 32), mat.frame)
  stem.name = 'lampstem'
  stem.position.y = -0.038
  g.add(stem)

  // Horizontal brass bar.
  const bar = box('light_bar', 0.74, 0.022, 0.026, mat.frame, 0.005)
  bar.position.y = -0.056
  g.add(bar)

  // 3 smooth spun-brass shades + frosted glass diffusers.
  for (const [i, x] of [-0.30, 0, 0.30].entries()) {
    const suffix = i === 0 ? '' : `.00${i}`
    const neck = new Mesh(new CylinderGeometry(0.014, 0.018, 0.02, 32), mat.frame)
    neck.name = `lampneck${suffix}`
    neck.position.set(x, -0.072, 0)
    g.add(neck)

    const shade = new Mesh(new CylinderGeometry(0.034, 0.042, 0.064, 48), mat.frame)
    shade.name = `light_shade${suffix}`
    shade.position.set(x, -0.106, 0)
    g.add(shade)

    const rim = new Mesh(new TorusGeometry(0.041, 0.0022, 12, 48), mat.frame)
    rim.name = `shaderim${suffix}`
    rim.rotation.x = Math.PI / 2
    rim.position.set(x, -0.138, 0)
    g.add(rim)

    const bulb = new Mesh(new SphereGeometry(0.034, 48, 24), mat.lampGlass)
    bulb.name = `light_bulb${suffix}`
    bulb.scale.set(1, 0.72, 1)
    bulb.position.set(x, -0.144, 0)
    g.add(bulb)
  }
  return g
}

/**
 * Spray plate and 8x8 grid of nozzle holes on the underside of v03's
 * square rain showerhead (centred at x = -0.547, y = 2.0375, z = -0.450).
 */
function buildShowerheadNozzles(mat) {
  const g = new Group()
  g.name = 'showerhead_nozzles'
  const cx = -0.547
  const cy = 2.0375
  const cz = -0.45

  // Satin spray plate on the underside of the showerhead.
  const plate = box('showerhead_plate', 0.082, 0.0016, 0.082, mat.chrome, 0.0006)
  plate.position.set(cx, cy - 0.0004, cz)
  g.add(plate)

  // 8x8 grid of nozzle tips + dark recessed hole openings.
  const count = 8
  const span = 0.068
  const step = span / (count - 1)
  const tipGeo = new CylinderGeometry(0.0021, 0.0025, 0.002, 10)
  const holeGeo = new CylinderGeometry(0.0012, 0.0012, 0.0024, 10)
  for (let ix = 0; ix < count; ix++) {
    for (let iz = 0; iz < count; iz++) {
      const x = cx - span / 2 + ix * step
      const z = cz - span / 2 + iz * step
      const tip = new Mesh(tipGeo, mat.polished)
      tip.name = 'showerhead_nozzle_tip'
      tip.position.set(x, cy - 0.0016, z)
      g.add(tip)

      const hole = new Mesh(holeGeo, mat.drainDark)
      hole.name = 'showerhead_nozzle_hole'
      hole.position.set(x, cy - 0.0017, z)
      g.add(hole)
    }
  }
  return g
}

export function buildBathroomExtras() {
  const mat = materials()
  const root = new Group()
  root.name = 'BathroomExtras'
  const { west, east, south, front, height } = ROOM
  const depth = south - front
  const width = east - west

  // West wall (x = west), facing +x: toilet, holder and window are on it.
  const wallWest = placeWall(wallPlane('wall_west', depth, height, mat.paint), {
    x: west,
    z: front + depth / 2,
    rotationY: Math.PI / 2,
  })
  wallWest.add(skirting('skirting_west', depth, mat, (x) => front + depth / 2 - x))
  // In wall space: +x runs towards -z (the alcove), +z points into the room.
  const toiletZ = 2.18 // near the door wall, out of the Front view
  const win = buildWindow(mat)
  win.position.set(front + depth / 2 - toiletZ, 1.72 - height / 2, 0)
  wallWest.add(win)
  const holder = buildPaperHolder(mat.props)
  holder.position.set(front + depth / 2 - (toiletZ - 0.42), 0.7 - height / 2, 0)
  wallWest.add(holder)
  root.add(wallWest)

  // East wall (x = east), facing -x: mirror above the vanity.
  const wallEast = placeWall(wallPlane('wall_east', depth, height, mat.paint), {
    x: east,
    z: front + depth / 2,
    rotationY: -Math.PI / 2,
  })
  wallEast.add(skirting('skirting_east', depth, mat, (x) => front + depth / 2 + x))
  const mirror = buildMirror(mat)
  // Wall space +x runs towards +z here.
  mirror.position.set(0.6 - (front + depth / 2), 1.46 - height / 2, 0)
  wallEast.add(mirror)
  root.add(wallEast)

  // South wall (z = south), facing -z: the door.
  const wallSouth = placeWall(wallPlane('wall_south', width, height, mat.paint), {
    x: west + width / 2,
    z: south,
    rotationY: Math.PI,
  })
  wallSouth.add(skirting('skirting_south', width, mat, (x) => west + width / 2 - x))

  // Skirting on v03's front wall, either side of the alcove (its returns at
  // x = +-0.792), between the side walls' skirting.
  for (const [name, x0, x1] of [
    ['skirting_front_left', west + SKIRTING.thickness + 0.0006, -0.792],
    ['skirting_front_right', 0.792, east - SKIRTING.thickness - 0.0006],
  ]) {
    const len = x1 - x0
    const cx = (x0 + x1) / 2
    const run = skirting(name, len, mat, (x) => cx + x)
    run.position.set(cx, height / 2, front)
    root.add(run)
  }
  const door = buildDoor(mat)
  // Wall space +x runs towards -x here.
  door.position.set(-(0.85 - (west + width / 2)), -height / 2, 0)
  wallSouth.add(door)
  root.add(wallSouth)

  root.add(buildShell(mat))
  root.add(buildCeilingLight(mat))
  root.add(buildShowerheadNozzles(mat))

  // Free-standing: toilet against the west wall, sink and faucet on the counter, bath mat.
  const toilet = buildToilet(mat)
  toilet.position.set(west + 0.36, 0, toiletZ)
  root.add(toilet)

  root.add(buildVanityDrawers(mat))

  const counterTop = 0.87
  const sink = buildSink(mat)
  sink.position.set(1.15, counterTop, 0.62)
  root.add(sink)
  const faucet = buildFaucet(mat)
  faucet.position.set(1.41, counterTop, 0.62)
  root.add(faucet)

  // v03's pot on the vanity: rim at y 1.01, centre (1.22, 0.30), radius 0.06.
  const plant = buildSnakePlant(mat, 0.055)
  plant.position.set(1.22, 1.005, 0.3)
  root.add(plant)

  const bathMat = buildBathMat(mat.mat)
  bathMat.position.x = 0
  bathMat.position.z = 0.66
  root.add(bathMat)

  // Props in place of v03's simple ones (the build removes those).
  const props = mat.props
  const towelBar = buildTowelBar(props)
  towelBar.position.set(-1.04, 1.25, 0.085) // on v03's front wall (z 0.03), left of the alcove
  root.add(towelBar)
  const basket = buildBasket(props)
  basket.position.set(-1.02, 0, 0.3)
  root.add(basket)
  // Two rolled towels resting on the basket's lid, either side of its handle.
  const lidTop = basket.userData.lidTopAt
  for (const [dx, rotY, tint, seed] of [
    [-0.088, 0.05, 0xf1ede6, 3],
    [0.088, -0.04, 0xece7df, 7],
  ]) {
    const roll = buildRolledTowel(props, { tint: new Color(tint), seed })
    roll.position.set(-1.02 + dx, lidTop(Math.abs(dx)) + 0.045 - 0.002, 0.3)
    roll.rotation.y = rotY
    root.add(roll)
  }
  const spray = buildRoomSpray(props)
  spray.position.set(1.02, 1.567, 0.08) // on the shelf
  spray.rotation.y = -0.35 // label turned a little towards the room's centre
  root.add(spray)

  // Grommet rings along the top header of the expander where the 8 hooks attach.
  const grommets = new Group()
  grommets.name = 'Expander_Grommets'
  const grommetGeo = new TorusGeometry(0.0072, 0.002, 10, 24)
  for (const gx of [-0.6388, -0.4563, -0.2738, -0.0913, 0.0913, 0.2738, 0.4563, 0.6388]) {
    const ring = new Mesh(grommetGeo, mat.chrome)
    ring.name = 'Expander_Grommet'
    ring.position.set(gx, 2.011, 0.0262)
    ring.rotation.x = -0.31
    grommets.add(ring)
  }
  root.add(grommets)

  return {
    root,
    dispose() {
      root.traverse((o) => o.geometry?.dispose())
      Object.values(mat).forEach((m) => (m.isMaterial ? m.dispose() : Object.values(m).forEach((x) => x.dispose())))
    },
  }
}
