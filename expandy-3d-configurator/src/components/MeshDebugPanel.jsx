import { useState } from 'react'
import { Bug, ChevronDown } from 'lucide-react'

/**
 * Shown with ?debug=1. Lists which GLB nodes matched each role in
 * src/three/ModelConfiguration.js and which meshes matched none.
 */
export function MeshDebugPanel({ report, source }) {
  const [open, setOpen] = useState(true)
  if (!report) return null
  return (
    <div className="ex-debug">
      <button type="button" className="ex-debug__toggle" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <Bug size={14} strokeWidth={1.8} />
        Mesh mapping · {source}
        <ChevronDown size={14} className={open ? 'is-open' : ''} />
      </button>
      {open && (
        <div className="ex-debug__body">
          <table>
            <thead>
              <tr>
                <th>Role</th>
                <th>Matched nodes</th>
                <th>Meshes</th>
              </tr>
            </thead>
            <tbody>
              {report.roles.map((r) => (
                <tr key={r.key} className={r.meshCount ? '' : 'is-missing'}>
                  <td title={r.label}>{r.key}</td>
                  <td>{r.matchedNodes.join(', ') || `none (expects ${r.configuredNames.join(', ') || '-'})`}</td>
                  <td>{r.meshCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="ex-debug__label">Unassigned meshes ({report.unassigned.length})</p>
          <p className="ex-debug__list">{report.unassigned.join(', ') || 'None'}</p>
          <p className="ex-debug__label">All nodes ({report.nodeNames.length})</p>
          <p className="ex-debug__list">{report.nodeNames.join(', ')}</p>
        </div>
      )}
    </div>
  )
}
