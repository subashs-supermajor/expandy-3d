import { PropertyBinding } from 'three'
import { MESH_ROLES, SCENE } from './ModelConfiguration.js'

function nameMatches(objectName, role) {
  if (!objectName) return false
  for (const name of role.names ?? []) {
    if (objectName === name || objectName === PropertyBinding.sanitizeNodeName(name)) return true
  }
  return false
}

function patternMatches(objectName, role) {
  return !!objectName && (role.patterns ?? []).some((re) => re.test(objectName))
}

/**
 * Finds every role's nodes and meshes in a loaded scene.
 * Exact names are resolved first for all roles, then regex patterns, so a
 * loose pattern can never steal a mesh another role names explicitly.
 */
export function buildMeshRegistry(root, roles = MESH_ROLES) {
  const allMeshes = []
  const allNodes = []
  root.traverse((o) => {
    if (o !== root) allNodes.push(o)
    if (o.isMesh) allMeshes.push(o)
  })

  const assigned = new Map() // mesh -> roleKey
  const result = {}
  for (const key of Object.keys(roles)) result[key] = { nodes: [], meshes: [] }

  const claim = (matcher) => {
    for (const [key, role] of Object.entries(roles)) {
      const nodes = allNodes.filter((o) => matcher(o.name, role) && !result[key].nodes.includes(o))
      for (const node of nodes) {
        result[key].nodes.push(node)
        node.traverse((m) => {
          if (m.isMesh && !assigned.has(m)) {
            assigned.set(m, key)
            result[key].meshes.push(m)
          }
        })
      }
    }
  }
  claim(nameMatches)
  claim(patternMatches)

  // Remember authored transforms and materials so they can be restored.
  for (const { nodes, meshes } of Object.values(result)) {
    nodes.forEach((n) => {
      n.userData.expandyOriginal ??= {
        position: n.position.clone(),
        scale: n.scale.clone(),
        visible: n.visible,
      }
    })
    meshes.forEach((m) => {
      m.userData.expandyOriginalMaterial ??= m.material
    })
  }

  return {
    roles: result,
    unassigned: allMeshes.filter((m) => !assigned.has(m)),
    allMeshes,
    allNodes,
  }
}

/** Plain-data summary for the debug panel and console. */
export function describeRegistry(registry, roles = MESH_ROLES) {
  return {
    roles: Object.entries(registry.roles).map(([key, r]) => ({
      key,
      label: roles[key]?.label ?? key,
      configuredNames: roles[key]?.names ?? [],
      matchedNodes: r.nodes.map((n) => n.name),
      meshCount: r.meshes.length,
    })),
    unassigned: registry.unassigned.map((m) => m.name || '(unnamed mesh)'),
    nodeNames: registry.allNodes.map((n) => `${n.name || '(unnamed)'}${n.isMesh ? '' : ' [group]'}`),
    /** The model includes walls/floor of its own (see SCENE.ownRoomNodes). */
    hasOwnRoom: !!SCENE.ownRoomNodes && registry.allNodes.some((n) => SCENE.ownRoomNodes.test(n.name)),
  }
}
