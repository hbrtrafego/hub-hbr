'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import DashboardModal from '@/components/DashboardModal'
import DashboardPerformance from '@/components/DashboardPerformance'
import type { Dashboard, Campanha, DashboardAPIResponse } from '@/types/dashboard'
import type { Cliente } from '@/types/database'

type PeriodFilter = 'all' | 'today' | 'yesterday' | '7d' | '30d' | 'custom'

function getPeriodDates(filter: PeriodFilter, customStart: string, customEnd: string) {
  const today = new Date()
  const fmt = (d: Date) => d.toISOString().slice(0, 10)
  if (filter === 'all') return null
  if (filter === 'today') { const t = fmt(today); return { start: t, end: t } }
  if (filter === 'yesterday') { const y = new Date(today); y.setDate(y.getDate() - 1); const d = fmt(y); return { start: d, end: d } }
  if (filter === '7d') { const s = new Date(today); s.setDate(s.getDate() - 6); return { start: fmt(s), end: fmt(today) } }
  if (filter === '30d') { const s = new Date(today); s.setDate(s.getDate() - 29); return { start: fmt(s), end: fmt(today) } }
  if (filter === 'custom' && customStart && customEnd) return { start: customStart, end: customEnd }
  return null
}

const PERIODS: { key: PeriodFilter; label: string }[] = [
  { key: 'all', label: 'Todo período' },
  { key: 'today', label: 'Hoje' },
  { key: 'yesterday', label: 'Ontem' },
  { key: '7d', label: '7 dias' },
  { key: '30d', label: '30 dias' },
  { key: 'custom', label: 'Personalizado' },
]

interface Props {
  cliente: Cliente
  initialDashboards: Dashboard[]
  initialCampanhas: Record<string, Campanha[]>
}

export default function DashboardsClient({ cliente, initialDashboards, initialCampanhas }: Props) {
  const router = useRouter()
  const supabase = createClient()
  const [dashboards, setDashboards] = useState<Dashboard[]>(initialDashboards)
  const [campanhasMap, setCampanhasMap] = useState<Record<string, Campanha[]>>(initialCampanhas)

  // Modal state
  const [showModal, setShowModal] = useState(false)
  const [editingDash, setEditingDash] = useState<Dashboard | null>(null)
  const [editingCamps, setEditingCamps] = useState<Campanha[]>([])

  // View state
  const [viewDash, setViewDash] = useState<Dashboard | null>(null)
  const [activeCampId, setActiveCampId] = useState<string | null>(null)
  const [period, setPeriod] = useState<PeriodFilter>('all')
  const [customStart, setCustomStart] = useState('')
  const [customEnd, setCustomEnd] = useState('')
  const [apiCache, setApiCache] = useState<Record<string, DashboardAPIResponse>>({})
  const [apiLoading, setApiLoading] = useState(false)
  const [apiError, setApiError] = useState('')

  const fetchCampData = useCallback(async (dashId: string, campId: string, p: PeriodFilter, cs: string, ce: string) => {
    const dates = getPeriodDates(p, cs, ce)
    const params = new URLSearchParams()
    if (dates) { params.set('start', dates.start); params.set('end', dates.end) }
    const key = `${campId}-${p}-${dates?.start ?? ''}-${dates?.end ?? ''}`
    if (apiCache[key]) return

    setApiLoading(true)
    setApiError('')
    try {
      const res = await fetch(`/api/dashboard/${dashId}/${campId}${params.toString() ? '?' + params : ''}`)
      if (!res.ok) throw new Error('Erro ao carregar dados')
      const data: DashboardAPIResponse = await res.json()
      setApiCache(prev => ({ ...prev, [key]: data }))
    } catch (e: any) {
      setApiError(e.message)
    } finally {
      setApiLoading(false)
    }
  }, [apiCache])

  useEffect(() => {
    if (viewDash && activeCampId) {
      fetchCampData(viewDash.id, activeCampId, period, customStart, customEnd)
    }
  }, [viewDash, activeCampId, period, customStart, customEnd, fetchCampData])

  function openView(dash: Dashboard) {
    const camps = campanhasMap[dash.id] ?? []
    setViewDash(dash)
    setActiveCampId(camps[0]?.id ?? null)
    setPeriod('all')
    setApiCache({})
    setApiError('')
  }

  function openEdit(dash: Dashboard) {
    setEditingDash(dash)
    setEditingCamps(campanhasMap[dash.id] ?? [])
    setShowModal(true)
  }

  async function handleDelete(dashId: string) {
    if (!confirm('Excluir este dashboard?')) return
    await (supabase.from('dashboards') as any).delete().eq('id', dashId)
    setDashboards(prev => prev.filter(d => d.id !== dashId))
  }

  function handleSaved() {
    setShowModal(false)
    setEditingDash(null)
    setEditingCamps([])
    router.refresh()
  }

  const activeCampanhas = viewDash ? (campanhasMap[viewDash.id] ?? []) : []
  const activeCamp = activeCampanhas.find(c => c.id === activeCampId) ?? activeCampanhas[0] ?? null

  const cacheKey = activeCampId
    ? `${activeCampId}-${period}-${getPeriodDates(period, customStart, customEnd)?.start ?? ''}-${getPeriodDates(period, customStart, customEnd)?.end ?? ''}`
    : ''
  const currentData = cacheKey ? apiCache[cacheKey] : undefined

  // ── Dashboard inline view ──
  if (viewDash) {
    return (
      <div className="px-6 py-6">
        <button onClick={() => setViewDash(null)}
          className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 mb-4 transition">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          Voltar para Dashboards
        </button>

        <div className="mb-5">
          <h1 className="text-lg font-semibold text-gray-900">
            {cliente.nome} <span className="text-gray-400 font-normal">|</span> {viewDash.titulo}
          </h1>
        </div>

        {/* Campaign tabs */}
        {activeCampanhas.length > 1 && (
          <div className="flex gap-0 border-b border-gray-200 mb-5 overflow-x-auto">
            {activeCampanhas.map(c => {
              const isActive = c.id === activeCampId
              return (
                <button key={c.id} onClick={() => { setActiveCampId(c.id); setApiError('') }}
                  className="px-4 py-2.5 text-sm font-medium whitespace-nowrap transition"
                  style={{
                    color: isActive ? c.cor : '#9ca3af',
                    borderBottom: isActive ? `2px solid ${c.cor}` : '2px solid transparent',
                  }}>
                  {c.nome}
                </button>
              )
            })}
          </div>
        )}
        {activeCampanhas.length === 1 && activeCamp && (
          <div className="flex items-center gap-2 mb-5">
            <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: activeCamp.cor }} />
            <span className="text-sm font-medium text-gray-700">{activeCamp.nome}</span>
          </div>
        )}

        {/* Period filter */}
        <div className="flex flex-wrap items-center gap-2 mb-6">
          {PERIODS.map(p => (
            <button key={p.key} onClick={() => setPeriod(p.key)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition border ${period === p.key ? 'text-white border-transparent' : 'bg-white text-gray-600 border-gray-300 hover:border-gray-400'}`}
              style={period === p.key ? { backgroundColor: activeCamp?.cor ?? '#3b82f6', borderColor: activeCamp?.cor ?? '#3b82f6' } : {}}>
              {p.label}
            </button>
          ))}
          {period === 'custom' && (
            <div className="flex items-center gap-2">
              <input type="date" value={customStart} onChange={e => setCustomStart(e.target.value)}
                className="px-2 py-1 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-brand-500" />
              <span className="text-gray-400 text-xs">até</span>
              <input type="date" value={customEnd} onChange={e => setCustomEnd(e.target.value)}
                className="px-2 py-1 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-brand-500" />
            </div>
          )}
        </div>

        {apiLoading && (
          <div className="flex items-center justify-center py-20">
            <div className="w-6 h-6 border-2 border-t-transparent rounded-full animate-spin" style={{ borderColor: activeCamp?.cor ?? '#3b82f6', borderTopColor: 'transparent' }} />
          </div>
        )}
        {apiError && <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700">{apiError}</div>}
        {currentData && !apiLoading && <DashboardPerformance data={currentData} cor={activeCamp?.cor ?? '#3b82f6'} />}
      </div>
    )
  }

  // ── Lista de dashboards ──
  return (
    <div className="px-6 py-6">
      <div className="flex items-center gap-2 text-sm text-gray-500 mb-5">
        <Link href="/clientes" className="hover:text-gray-700 transition">Clientes</Link>
        <span>/</span>
        <Link href={`/clientes/${cliente.id}`} className="hover:text-gray-700 transition">{cliente.nome}</Link>
        <span>/</span>
        <span className="text-gray-900">Dashboards</span>
      </div>

      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Dashboards</h1>
          <p className="text-sm text-gray-500 mt-0.5">{dashboards.length} dashboard{dashboards.length !== 1 ? 's' : ''}</p>
        </div>
        <button onClick={() => { setEditingDash(null); setEditingCamps([]); setShowModal(true) }}
          className="flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium rounded-lg transition">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          Novo dashboard
        </button>
      </div>

      {dashboards.length === 0 && (
        <div className="bg-white border border-gray-200 rounded-xl py-16 text-center">
          <div className="w-12 h-12 bg-gray-50 rounded-xl flex items-center justify-center mx-auto mb-3">
            <svg className="w-6 h-6 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
          </div>
          <p className="text-gray-800 font-medium">Nenhum dashboard ainda</p>
          <p className="text-gray-400 text-sm mt-1">Crie o primeiro dashboard de lançamento para este cliente</p>
          <button onClick={() => setShowModal(true)}
            className="mt-4 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium rounded-lg transition">
            + Novo dashboard
          </button>
        </div>
      )}

      {dashboards.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {dashboards.map(dash => {
            const camps = campanhasMap[dash.id] ?? []
            const conectado = camps.some(c => c.stract_gid || c.acomp_gid)
            return (
              <div key={dash.id} className="bg-white border border-gray-200 rounded-xl p-5 hover:shadow-md transition">
                <div className="flex items-start gap-3 mb-4">
                  <div className="w-10 h-10 bg-gray-50 rounded-xl flex items-center justify-center flex-shrink-0">
                    <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-gray-900 text-sm">{dash.titulo}</h3>
                    <p className="text-xs text-gray-400 mt-0.5">{camps.length} campanha{camps.length !== 1 ? 's' : ''}</p>
                    {/* Campaign color dots */}
                    {camps.length > 0 && (
                      <div className="flex gap-1 mt-2">
                        {camps.map(c => (
                          <div key={c.id} title={c.nome} className="w-2 h-2 rounded-full" style={{ backgroundColor: c.cor }} />
                        ))}
                      </div>
                    )}
                    <div className="flex items-center gap-1.5 mt-2">
                      <span className={`w-1.5 h-1.5 rounded-full ${conectado ? 'bg-emerald-500' : 'bg-red-400'}`} />
                      <span className={`text-xs font-medium ${conectado ? 'text-emerald-600' : 'text-red-500'}`}>
                        {conectado ? 'Planilha conectada' : 'Não configurada'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button onClick={() => openView(dash)}
                    className="flex-1 py-2 bg-gray-900 hover:bg-gray-700 text-white text-xs font-medium rounded-lg transition">
                    Abrir
                  </button>
                  <button onClick={() => openEdit(dash)}
                    className="px-3 py-2 border border-gray-300 text-gray-600 text-xs font-medium rounded-lg hover:bg-gray-50 transition">
                    Editar
                  </button>
                  <button onClick={() => handleDelete(dash.id)}
                    className="px-3 py-2 border border-red-200 text-red-500 text-xs font-medium rounded-lg hover:bg-red-50 transition">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {showModal && (
        <DashboardModal
          clienteId={cliente.id}
          dashboard={editingDash ?? undefined}
          campanhas={editingCamps.length > 0 ? editingCamps : undefined}
          onSave={handleSaved}
          onCancel={() => { setShowModal(false); setEditingDash(null); setEditingCamps([]) }}
        />
      )}
    </div>
  )
}
