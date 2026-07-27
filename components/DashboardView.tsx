'use client'

import { useState, useEffect, useCallback, useRef } from 'react'
import VisaoGeral   from '@/components/abas/VisaoGeral'
import VerticalView from '@/components/abas/VerticalView'
import Comparativos from '@/components/abas/Comparativos'
import type { Dashboard, Vertical, DashboardDataResponse } from '@/types/index'

type Periodo = 'all' | '7d' | '30d' | 'custom'

const PERIODOS: { key: Periodo; label: string }[] = [
  { key: 'all',    label: 'Todo período' },
  { key: '7d',     label: '7 dias' },
  { key: '30d',    label: '30 dias' },
  { key: 'custom', label: 'Personalizado' },
]

function buildTabs(dashboard: Dashboard, verticais: Vertical[]): Array<{ id: string; label: string; cor?: string }> {
  const tabs: Array<{ id: string; label: string; cor?: string }> = []
  const h = dashboard.abas_habilitadas ?? ['visao-geral']
  if (h.includes('visao-geral'))  tabs.push({ id: 'visao-geral',  label: 'Visão Geral' })
  if (h.includes('verticais'))    verticais.forEach(v => tabs.push({ id: v.slug, label: v.nome, cor: v.cor }))
  if (h.includes('comparativos')) tabs.push({ id: 'comparativos', label: 'Comparativos' })
  return tabs
}

interface Props {
  dashboard: Dashboard
  verticais: Vertical[]
}

function fmtLocal(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
}

function defaultRange7d() {
  const today = new Date()
  const e = new Date(today); e.setDate(e.getDate() - 1)
  const s = new Date(today); s.setDate(s.getDate() - 7)
  return { inicio: fmtLocal(s), fim: fmtLocal(e) }
}

export default function DashboardView({ dashboard, verticais }: Props) {
  const tabs        = buildTabs(dashboard, verticais)
  const [activeTab, setActiveTab] = useState(tabs[0]?.id ?? 'visao-geral')
  const [periodo, setPeriodo]     = useState<Periodo>('7d')
  const [inicio, setInicio]       = useState(() => defaultRange7d().inicio)
  const [fim, setFim]             = useState(() => defaultRange7d().fim)

  const [data, setData]           = useState<DashboardDataResponse | null>(null)
  const [dataComp, setDataComp]   = useState<DashboardDataResponse | null>(null)
  const [loading, setLoading]     = useState(false)
  const [error, setError]         = useState('')

  const cache = useRef<Record<string, DashboardDataResponse>>({})

  function selecionarPeriodo(p: Periodo) {
    const today = new Date()
    if (p === '7d') {
      const e = new Date(today); e.setDate(e.getDate() - 1)
      const s = new Date(today); s.setDate(s.getDate() - 7)
      setInicio(fmtLocal(s)); setFim(fmtLocal(e))
    } else if (p === '30d') {
      const e = new Date(today); e.setDate(e.getDate() - 1)
      const s = new Date(today); s.setDate(s.getDate() - 30)
      setInicio(fmtLocal(s)); setFim(fmtLocal(e))
    } else if (p === 'all') {
      setInicio(''); setFim('')
    }
    setPeriodo(p)
  }

  const fetchMain = useCallback(async (p: Periodo, i: string, f: string) => {
    const key = (i && f) ? `${p}-${i}-${f}` : p
    if (cache.current[key]) { setData(cache.current[key]); return }

    setLoading(true); setError('')
    try {
      const params = new URLSearchParams({ periodo: p })
      if (i && f) { params.set('inicio', i); params.set('fim', f) }
      const res = await fetch(`/api/dashboard/${dashboard.id}/data?${params}`)
      if (!res.ok) throw new Error('Erro ao carregar dados')
      const json: DashboardDataResponse = await res.json()
      cache.current[key] = json
      setData(json)
    } catch (e: any) {
      setError(e.message)
    } finally { setLoading(false) }
  }, [dashboard.id])

  useEffect(() => { fetchMain(periodo, inicio, fim) }, [fetchMain, periodo, inicio, fim])

  // Comparativos always uses 30d
  useEffect(() => {
    if (!dashboard.abas_habilitadas.includes('comparativos')) return
    const key = '30d'
    if (cache.current[key]) { setDataComp(cache.current[key]); return }
    fetch(`/api/dashboard/${dashboard.id}/data?periodo=30d`)
      .then(r => r.json())
      .then((json: DashboardDataResponse) => { cache.current[key] = json; setDataComp(json) })
      .catch(() => {})
  }, [dashboard.id, dashboard.abas_habilitadas])

  const activeVertical = verticais.find(v => v.slug === activeTab)
  const activeResult   = data?.verticais.find(vr => vr.slug === activeTab)

  return (
    <div className="space-y-5">
      {/* Period filter */}
      <div className="flex flex-wrap items-center gap-2">
        {PERIODOS.map(p => (
          <button key={p.key} onClick={() => selecionarPeriodo(p.key)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition border ${periodo === p.key ? 'text-white border-transparent' : 'bg-card text-dim border-edge-strong hover:border-gray-400'}`}
            style={periodo === p.key ? { backgroundColor: activeVertical?.cor ?? '#ea580c' } : {}}>
            {p.label}
          </button>
        ))}
        {periodo === 'custom' && (
          <div className="flex items-center gap-2">
            <input type="date" value={inicio} onChange={e => setInicio(e.target.value)}
              className="px-2 py-1 border border-edge-strong rounded text-xs focus:outline-none focus:ring-2 focus:ring-accent" />
            <span className="text-faint text-xs">até</span>
            <input type="date" value={fim} onChange={e => setFim(e.target.value)}
              className="px-2 py-1 border border-edge-strong rounded text-xs focus:outline-none focus:ring-2 focus:ring-accent" />
          </div>
        )}
      </div>

      {/* Main tabs */}
      {tabs.length > 1 && (
        <div className="flex gap-0 border-b border-edge overflow-x-auto">
          {tabs.map(tab => {
            const isActive = tab.id === activeTab
            const cor = tab.cor
            return (
              <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                className="px-4 py-2.5 text-sm font-medium whitespace-nowrap transition -mb-px"
                style={{
                  color:        isActive ? (cor ?? '#e0e0de') : '#9ca3af',
                  borderBottom: isActive ? `2px solid ${cor ?? '#e0e0de'}` : '2px solid transparent',
                }}>
                {tab.label}
              </button>
            )
          })}
        </div>
      )}

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-20">
          <div className="w-6 h-6 border-2 border-t-transparent rounded-full animate-spin"
            style={{ borderColor: activeVertical?.cor ?? '#ea580c', borderTopColor: 'transparent' }} />
        </div>
      )}

      {error && !loading && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 text-sm text-red-400">{error}</div>
      )}

      {/* Content */}
      {!loading && !error && data && (
        <>
          {activeTab === 'visao-geral' && (
            <VisaoGeral dashboard={dashboard} verticais={data.verticais} vendas={data.vendas} />
          )}

          {activeTab !== 'visao-geral' && activeTab !== 'comparativos' && activeResult && (
            <>
              <VerticalView
                key={activeTab}
                nome={activeResult.nome}
                cor={activeResult.cor}
                meta={activeResult.meta}
                google={activeResult.google}
                leads={activeResult.leads}
                debug={activeResult._debug}
              />
            </>
          )}
        </>
      )}

      {activeTab === 'comparativos' && (
        dataComp
          ? <Comparativos data={dataComp} />
          : <div className="flex items-center justify-center py-20">
              <div className="w-6 h-6 border-2 border-t-transparent rounded-full animate-spin border-gray-400" />
            </div>
      )}
    </div>
  )
}
