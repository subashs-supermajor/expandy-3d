/**
 * ============================================================================
 *  GLB MESH MAPPING: edit this file once the real expandy.glb is added.
 * ============================================================================
 *
 * Every product part is a "role". Each role lists the GLB node names that
 * belong to it. A name can be a mesh, or a group/empty: every mesh inside a
 * matched group belongs to the role.
 *
 * How to find the names in your file:
 *   1. Put the file at public/models/expandy.glb
 *   2. Run `npm run dev` and open http://localhost:5173/?debug=1
 *   3. The debug panel (and the browser console) lists every node name and
 *      shows which role each one matched.
 *
 * Notes:
 *   - Names are matched exactly (case-sensitive). three.js turns spaces in
 *     glTF names into underscores, and both forms are accepted here.
 *   - `patterns` (optional) are regular expressions tested against node names
 *     that no exact name matched. Leave them empty to avoid surprises.
 *   - A mesh belongs to the FIRST role that matches it, in the order below.
 *   - A role with no matching node is simply skipped: nothing crashes.
 *   - Several names per role are fine. The defaults cover both bundled files:
 *     models/expandy.glb (from `npm run model:build`) and
 *     models/EXPANDY_configurator_v03.glb (Expander_White, Liner_White, ...).
 *
 * `material` says what the configurator does with the role:
 *   'product'  Gets the Clear/White material (src/three/ModelMaterials.js).
 *   'curtain'  Gets the decorative curtain material and the selected pattern.
 *   'chrome'   Gets metal hardware (rings, grommets) like the product photos;
 *              `finish` picks one of HARDWARE_MATERIALS (default 'chrome').
 *   'keep'     Keeps the material authored in the GLB (hardware, chrome, ...).
 */
export const MESH_ROLES = {
  expander: {
    label: 'Folding top expander',
    names: ['Expander', 'Expander_White'],
    patterns: [],
    material: 'product',
  },
  expanderSeams: {
    label: 'Expander seams',
    names: ['Expander_Seams_Pegs_1'],
    patterns: [],
    material: 'product',
  },
  grommets: {
    label: 'Expander pegs / grommets',
    names: ['Expander_Seams_Pegs_2', 'Expander_Grommets'],
    patterns: [],
    material: 'chrome',
    finish: 'satin',
  },
  liner: {
    label: 'Shower curtain liner',
    names: ['Liner', 'Liner_White'],
    patterns: [],
    material: 'product',
  },
  buttonholes: {
    label: 'Buttonholes (8)',
    names: ['Buttonholes', 'Liner_Buttonholes'],
    patterns: [],
    material: 'product',
  },
  splashGuards: {
    label: 'Splash guards (2)',
    names: ['SplashGuards'],
    patterns: [],
    material: 'product',
  },
  curtainSemi: {
    label: 'Decorative curtain - SEMI 68"',
    names: ['Curtain_SEMI'],
    patterns: [],
    material: 'curtain',
  },
  curtainFull: {
    label: 'Decorative curtain - FULL 78"',
    names: ['Curtain_FULL'],
    patterns: [],
    material: 'curtain',
  },
  /** Use this instead of curtainSemi/curtainFull if the GLB has a single curtain mesh. */
  curtain: {
    label: 'Decorative curtain (single mesh)',
    names: ['Curtain'],
    patterns: [],
    material: 'curtain',
  },
  rod: {
    label: 'Shower rod',
    names: ['Rod'],
    patterns: [],
    material: 'keep',
  },
  hooks: {
    label: 'Hooks and space-hook clips',
    names: ['Hooks', 'Hoops'],
    patterns: [],
    material: 'chrome',
  },
}

/**
 * Which curtain roles are visible for each curtain style.
 *
 * If the GLB has only ONE curtain (role `curtain`, or only one of
 * curtainSemi / curtainFull), that mesh is shown for both SEMI and FULL and is
 * stretched vertically to `lengthInches`, keeping its hem where it is
 * (the curtain grows upwards towards the rod). CURTAIN_AUTHORED_LENGTH says
 * how long each role is authored.
 */
export const CURTAIN_STYLE_SCENES = {
  'no-curtain': { visible: [], lengthInches: 0 },
  semi: { visible: ['curtainSemi'], lengthInches: 68 },
  full: { visible: ['curtainFull'], lengthInches: 78 },
}

/** Authored length (inches) of each curtain role, for the single-curtain fallback. */
export const CURTAIN_AUTHORED_LENGTH = {
  curtainSemi: 68,
  curtainFull: 78,
  curtain: 78,
}

/** Every role that is a decorative curtain (hidden unless its style is selected). */
export const CURTAIN_ROLES = ['curtainSemi', 'curtainFull', 'curtain']

/**
 * Curtain texture placement, applied on top of each pattern's own repeat.
 * Pattern repeats assume the curtain UVs span 0..1 across its width. If the
 * GLB's curtain UVs differ, correct it here instead of editing all 15 patterns.
 */
export const CURTAIN_TEXTURE = {
  repeatMultiplier: [1, 1],
  anisotropy: 8,
  /** Fabric sheen taken from the GLB's curtain, limited so dark prints stay rich. */
  maxSheen: 0.35,
  sheenTint: 0.45,
}

/**
 * Model placement.
 *
 * The scene uses real-world metres: floor at y = 0, the rod along x centred on
 * x = 0 at about 2.0 m, the shower (inside the tub) towards -z and the
 * bathroom towards +z. The bundled expandy.glb (from `npm run model:build`)
 * is authored in this space, so `normalize` is off.
 *
 * For a GLB exported from another tool, either export it in the same
 * space, or set `normalize: true` to scale it to `targetHeight` and stand it
 * on the floor, and use `offset` / `rotationY` to line the rod up with the room.
 */
export const MODEL_PLACEMENT = {
  normalize: false,
  targetHeight: 2.07,
  rotationY: 0,
  offset: [0, 0, 0],
}

/**
 * Scenery around the product (src/three/bathroomSet.js).
 * `ownRoomNodes`: if a loaded GLB has a node matching this, it brings its own
 * room and the built-in bathroom is hidden.
 */
export const SCENE = {
  showBathroom: true,
  ownRoomNodes: /^(wall_back|wall_left|tubfloor|floor|ceiling)$/i,
  /**
   * Open-front room: these room nodes are always hidden, so the room is open
   * towards the viewer (the door wall). The ceiling and every other wall stay
   * put and are solid from both sides, so orbiting all the way round shows
   * the closed room box, never walls popping in and out. Mirrors still
   * reflect the hidden nodes.
   */
  openNodes: /^wall_south$/,
  /** Room shells drawn on both sides (solid when seen from outside). */
  solidShellNodes: /^(wall|return|ceiling|Wall)/,
  /**
   * Cutaway (off): room nodes matching this would be hidden while they stand
   * between the camera and the product. Set e.g. /^(wall|return)/ to use it.
   */
  cutawayNodes: null,
  cutawayAttached: {},
  /**
   * Where the camera may go (metres, GLB space). `minY` keeps it above the
   * floor. `solid` is the building (walls, ceiling and roof, as one box) and
   * `open` the air inside it: the room (open at the front, +z) and the tub
   * alcove above the tub. The camera can be outside the building or in the
   * open air, never inside a wall or the tub; `margin` keeps it that far from
   * any surface. Moving into a wall, it slides along it (CameraRig).
   * Set `solid: null` to turn this off.
   */
  cameraBounds: {
    minY: 0.12,
    margin: 0.06,
    solid: { min: [-1.604, -0.104, -0.934], max: [1.659, 2.644, 2.6] },
    open: [
      // The room, out through the open front.
      { min: [-1.45, 0, 0.03], max: [1.505, 2.5, Infinity] },
      // The alcove above the tub rim, and its opening into the room.
      { min: [-0.762, 0.44, -0.78], max: [0.762, 2.5, 0.03], joinsMaxZ: true },
      // In front of the tub, below the rim (between the returns).
      { min: [-0.762, 0, -0.04], max: [0.762, 0.44, 0.03], joinsMaxZ: true },
    ],
  },
}

/**
 * Camera views (the Front / Side / Inside / Expander buttons).
 *
 *   target     orbit centre
 *   direction  from the target towards the camera; the distance is fitted to
 *              `framing` (width x height in metres) for the viewer's aspect ratio
 *   position   fixed camera position instead of direction/framing
 *   limits     key of CAMERA_LIMITS
 */
export const CAMERA_VIEWS = {
  front: {
    label: 'Front',
    // Straight on, centred vertically and horizontally.
    target: [0, 1.25, -0.1],
    direction: [0, 0, 1],
    framing: { width: 2.3, height: 2.6 },
    limits: 'outside',
  },
  side: {
    label: 'Side',
    // From the open front, along the left wall: level and centred.
    position: [-1.36, 1.32, 3.9],
    target: [-0.05, 1.24, -0.15],
    limits: 'outside',
  },
  inside: {
    label: 'Inside',
    // Standing in the tub by the back wall, looking at the liner and expander.
    position: [0.6, 1.22, -0.7],
    target: [-0.22, 1.62, 0.06],
    limits: 'inside',
  },
  expander: {
    label: 'Expander',
    target: [0, 1.8, 0.06],
    direction: [-0.3, 0.18, 1],
    framing: { width: 1.8, height: 1.0 },
    limits: 'outside',
  },
}

export const DEFAULT_VIEW = 'front'

export const CAMERA_LIMITS = {
  outside: {
    // Zoom right up to things and into the tub alcove.
    minDistance: 0.06,
    maxDistance: 7.5,
    // Any angle round and from above; allow looking up when inside the tub.
    minPolarAngle: 0.01,
    maxPolarAngle: Math.PI * 0.78,
    minAzimuthAngle: -Infinity,
    maxAzimuthAngle: Infinity,
    enablePan: true,
    zoomToCursor: true,
  },
  inside: {
    minDistance: 0.08,
    maxDistance: 1.1,
    minPolarAngle: Math.PI * 0.12,
    maxPolarAngle: Math.PI * 0.82,
    minAzimuthAngle: -Infinity,
    maxAzimuthAngle: Infinity,
    enablePan: false,
    zoomToCursor: false,
  },
}

export const CAMERA = {
  fov: 32,
  framingMargin: 1.12,
  // Near plane = orbit distance x this (0.02-0.3 m): keeps depth precision far out.
  nearPerMetre: 0.04,
}

/**
 * Live fixtures on the GLB's bathroom (src/three/useBathroomFixtures.js).
 *   mirror: the node whose glass becomes a real reflection (planar
 *           reflector), with its render-texture size (px at 1x, capped) and
 *           height/width ratio of the glass, and a slight silvering tint.
 *   drain:  dropped onto `floorNode` at [x, z] (metres), under the valve end.
 */
export const FIXTURES = {
  mirror: { node: 'mirror_glass', textureSize: 640, maxTextureSize: 1280, aspect: 1.44, tint: 0xdfe5e6, multisample: 4 },
  drain: { floorNode: 'tubfloor', position: [-0.55, -0.38], radius: 0.036 },
  // Lit bulbs in the ceiling fixture, each with a soft short-range halo.
  ceilingLight: { node: 'ceiling_light', bulb: /^light_bulb/, glow: 0xffd9a8, glowIntensity: 1.8, haloIntensity: 0.05, haloDistance: 1.6 },
}
