'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import NovoDashboardModal from '@/components/NovoDashboardModal'
import DashboardPerformance from '@/components/DashboardPerformance'
import type { Dashboard, DashboardAPIResponse } from '@/types/dashboard'
import type { Cliente } from '@/types/database'

type PeriodFilter = 'all' | 'today' | 'yesterday' | '7d' | '30d' | 'custom'

function getPeriodDates(filter: PeriodFilter, customStart: string, customEnd: string): { start: string; end: string } | null {
  const today = new Date()
  const fmt = (d: Date) => d.toISOString().slice(0, 10)
  if (filter === 'all') return null
  if (filter === 'today') { const t = fmt(today); return { start: t, end: t } }
  if (filter === 'yesterday') {
    const y = new Date(today); y.setDate(y.getDate() - 1); const d = fmt(y); return { start: d, end: d }
  }
  if (filter === '7d') { const s = new Date(today); s.setDate(s.getDate() - 6); return { start: fmt(s), end: fmt(today) } }
  if (filter === '30d') { const s = new Date(today); s.setDate(s.getDate() - 29); return { start: fmt(s), end: fmt(today) } }
  if (filter === 'custom' && customStart && customEnd) return { start: customStart, end: customEnd }
  return null
}

const PERIOD_LABELS: Record<PeriodFilter, string> = {
  all: 'Todo período', today: 'Hoje', yesterday: 'Ontem', '7d': '7 dias', '30d': '30 dias', custom: 'Personalizado'
}

interface Props {
  cliente: Cliente
  initialDashboards: Dashboard[]
}

export default function DashboardsClient({ cliente, initialDashboards }: Props) {
  const router = useRouter()
  const supabase = createClient()
  const [dashboards, setDashboards] = useState<Dashboard[]>(initialDashboards)
  const [showModal, setShowModal] = useState(false)
  const [selectedDash, setSelectedDash] = useState<Dashboard | null>(null)
  const [period, setPeriod] = useState<PeriodFilter>('all')
  const [customStart, setCustomStart] = useState('')
  const [customEnd, setCustomEnd] = useState('')
  const [apiData, setApiData] = useState<DashboardAPIResponse | null>(null)
  const [apiLoading, setApiLoading] = useState(false)
  const [apiError, setApiError] = useState('')
  const [menuOpen, setMenuOpen] = useState<string | null>(null)

  const temMeta = dashboards.some(d => d.meta_account_id)

  const fetchData = useCallback(async (dash: Dashboard, p: PeriodFilter, cs: string, ce: string) => {
    setApiLoading(true)
    setApiError('')
    setApiData(null)
    const dates = getPeriodDates(p, cs, ce)
    const params = new URLSearchParams()
    if (dates) { params.set('start', dates.start); params.set('end', dates.end) }
    try {
      const res = await fetch(`/api/dashboard/${dash.id}${params.toString() ? '?' + params.toString() : ''}`)
      if (!res.ok) throw new Error('Erro ao carregar dados')
      const data = await res.json()
      setApiData(data)
    } catch (e: any) {
      setApiError(e.message)
    } finally {
      setApiLoading(false)
    }
  }, [])

  useEffect(() => {
    if (selectedDash) fetchData(selectedDash, period, customStart, customEnd)
  }, [selectedDash, period, customStart, customEnd, fetchData])

  async function handleDelete(id: string) {
    if (!confirm('Excluir este dashboard?')) return
    await (supabase.from('dashboards') as any).delete().eq('id', id)
    setDashboards(prev => prev.filter(d => d.id !== id))
    setMenuOpen(null)
  }

  function handleSaved() {
    setShowModal(false)
    router.refresh()
  }

  function openDash(dash: Dashboard) {
    setSelectedDash(dash)
    setPeriod('all')
    setApiData(null)
  }

  function closeDash() {
    setSelectedDash(null)
    setApiData(null)
  }

  // ── Dashboard inline view ──
  if (selectedDash) {
    return (
      <div className="px-6 py-6">
        {/* Breadcrumb */}
        <button onClick={closeDash} className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 mb-4 transition">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          Voltar para Dashboards
        </button>

        {/* Título */}
        <div className="flex items-center justify-between mb-5">
          <div>
            <h1 className="text-lg font-semibold text-gray-900">{cliente.nome} <span className="text-gray-400 font-normal">|</span> {selectedDash.titulo}</h1>
            <p className="text-sm text-gray-400 mt-0.5">Captação de Leads</p>
          </div>
        </div>

        {/* Filtros de período */}
        <div className="flex flex-wrap items-center gap-2 mb-6">
          {(Object.keys(PERIOD_LABELS) as PeriodFilter[]).map(p => (
            <button key={p} onClick={() => setPeriod(p)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition border ${period === p ? 'bg-orange-500 text-white border-orange-500' : 'bg-white text-gray-600 border-gray-300 hover:border-orange-300'}`}>
              {PERIOD_LABELS[p]}
            </button>
          ))}
          {period === 'custom' && (
            <div className="flex items-center gap-2">
              <input type="date" value={customStart} onChange={e => setCustomStart(e.target.value)}
                className="px-2 py-1 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-orange-400" />
              <span className="text-gray-400 text-xs">até</span>
              <input type="date" value={customEnd} onChange={e => setCustomEnd(e.target.value)}
                className="px-2 py-1 border border-gray-300 rounded text-xs focus:outline-none focus:ring-2 focus:ring-orange-400" />
            </div>
          )}
        </div>

        {apiLoading && (
          <div className="flex items-center justify-center py-20">
            <div className="w-6 h-6 border-2 border-orange-400 border-t-transparent rounded-full animate-spin" />
          </div>
        )}
        {apiError && <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-700">{apiError}</div>}
        {apiData && !apiLoading && <DashboardPerformance data={apiData} />}
      </div>
    )
  }

  // ── Lista de dashboards ──
  return (
    <div className="px-6 py-6">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-gray-500 mb-5">
        <Link href="/clientes" className="hover:text-gray-700 transition">Clientes</Link>
        <span>/</span>
        <Link href={`/clientes/${cliente.id}`} className="hover:text-gray-700 transition">{cliente.nome}</Link>
        <span>/</span>
        <span className="text-gray-900">Dashboards</span>
      </div>

      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Dashboards</h1>
          <p className="text-sm text-gray-500 mt-0.5">{dashboards.length} dashboard{dashboards.length !== 1 ? 's' : ''}</p>
        </div>
        <button onClick={() => setShowModal(true)}
          className="flex items-center gap-2 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white text-sm font-medium rounded-lg transition">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
          Novo dashboard
        </button>
      </div>

      {/* Aviso Meta não conectado */}
      {!temMeta && dashboards.length > 0 && (
        <div className="flex items-center gap-3 bg-yellow-50 border border-yellow-200 rounded-xl px-4 py-3 mb-5">
          <svg className="w-5 h-5 text-yellow-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M12 3a9 9 0 100 18A9 9 0 0012 3z" /></svg>
          <p className="text-sm text-yellow-700">Meta Ads não conectado — configure o ID da conta em pelo menos um dashboard.</p>
        </div>
      )}

      {/* Empty state */}
      {dashboards.length === 0 && (
        <div className="bg-white border border-gray-200 rounded-xl py-16 text-center">
          <div className="w-12 h-12 bg-orange-50 rounded-xl flex items-center justify-center mx-auto mb-3">
            <svg className="w-6 h-6 text-orange-400" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
          </div>
          <p className="text-gray-800 font-medium">Nenhum dashboard ainda</p>
          <p className="text-gray-400 text-sm mt-1">Crie o primeiro dashboard de lançamento para este cliente</p>
          <button onClick={() => setShowModal(true)}
            className="mt-4 px-4 py-2 bg-orange-500 hover:bg-orange-600 text-white text-sm font-medium rounded-lg transition">
            Criar dashboard
          </button>
        </div>
      )}

      {/* Grid */}
      {dashboards.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {dashboards.map(dash => {
            const conectada = !!dash.stract_gid
            return (
              <div key={dash.id} className="bg-white border border-gray-200 rounded-xl p-5 hover:shadow-md transition relative">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 bg-orange-50 rounded-xl flex items-center justify-center flex-shrink-0">
                    <svg className="w-5 h-5 text-orange-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="font-semibold text-gray-900 text-sm">{dash.titulo}</h3>
                      <span className="px-2 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-medium rounded-full">Captação de Leads</span>
                    </div>
                    {dash.meta_periodo_inicio && dash.meta_periodo_fim && (
                      <p className="text-xs text-gray-400 mt-1">
                        {new Date(dash.meta_periodo_inicio + 'T12:00:00').toLocaleDateString('pt-BR')} – {new Date(dash.meta_periodo_fim + 'T12:00:00').toLocaleDateString('pt-BR')}
                      </p>
                    )}
                    <div className="flex items-center gap-1.5 mt-2">
                      <span className={`w-1.5 h-1.5 rounded-full ${conectada ? 'bg-emerald-500' : 'bg-red-400'}`} />
                      <span className={`text-xs font-medium ${conectada ? 'text-emerald-600' : 'text-red-500'}`}>
                        {conectada ? 'Conectada' : 'Não configurada'}
                      </span>
                    </div>
                  </div>

                  {/* Menu */}
                  <div className="relative">
                    <button onClick={() => setMenuOpen(menuOpen === dash.id ? null : dash.id)}
                      className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition">
                      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20"><path d="M6 10a2 2 0 11-4 0 2 2 0 014 0zM12 10a2 2 0 11-4 0 2 2 0 014 0zM16 12a2 2 0 100-4 2 2 0 000 4z" /></svg>
                    </button>
                    {menuOpen === dash.id && (
                      <div className="absolute right-0 top-8 w-44 bg-white border border-gray-200 rounded-lg shadow-lg z-10">
                        <button className="w-full text-left px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 rounded-t-lg">Editar configurações</button>
                        <button onClick={() => handleDelete(dash.id)} className="w-full text-left px-4 py-2.5 text-sm text-red-600 hover:bg-red-50 rounded-b-lg">Excluir</button>
                      </div>
                    )}
                  </div>
                </div>

                <button onClick={() => openDash(dash)}
                  className="w-full mt-4 py-2 bg-gray-900 hover:bg-gray-700 text-white text-xs font-medium rounded-lg transition">
                  Abrir dashboard
                </button>
              </div>
            )
          })}
        </div>
      )}

      {showModal && (
        <NovoDashboardModal
          clienteId={cliente.id}
          onSave={handleSaved}
          onCancel={() => setShowModal(false)}
        />
      )}
    </div>
  )
}
