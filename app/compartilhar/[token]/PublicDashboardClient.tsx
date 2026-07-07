'use client'

import { useState } from 'react'
import DashboardView from '@/components/DashboardView'
import type { Dashboard, Vertical } from '@/types/index'

interface Props {
  clienteNome:  string
  dashboards:   Dashboard[]
  verticaisMap: Record<string, Vertical[]>
}

export default function PublicDashboardClient({ clienteNome, dashboards, verticaisMap }: Props) {
  const [selectedId, setSelectedId] = useState(dashboards[0]?.id ?? '')

  const dash  = dashboards.find(d => d.id === selectedId) ?? dashboards[0]
  const verts = dash ? (verticaisMap[dash.id] ?? []) : []

  return (
    <div className="space-y-5">
      {/* Dashboard selector (only when > 1) */}
      {dashboards.length > 1 && (
        <div className="flex gap-2 flex-wrap">
          {dashboards.map(d => (
            <button
              key={d.id}
              onClick={() => setSelectedId(d.id)}
              className={`px-4 py-2 text-sm font-medium rounded-lg border transition ${
                d.id === selectedId
                  ? 'border-accent bg-accent/10 text-accent'
                  : 'border-edge text-dim hover:border-edge-strong hover:text-ink'
              }`}
            >
              {d.titulo}
            </button>
          ))}
        </div>
      )}

      {/* DashboardView — same component as internal, read-only by nature (no edit buttons) */}
      {dash && <DashboardView dashboard={dash} verticais={verts} />}
    </div>
  )
}
