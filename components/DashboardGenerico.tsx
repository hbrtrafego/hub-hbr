'use client'

import { useState, useEffect, useCallback } from 'react'
import { RECHARTS_TOOLTIP } from '@/components/ui/DarkTooltip'
import {
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, BarChart, Cell,
} from 'recharts'
import type { DashboardConfig, IADataOverview, IADataDetail, IADataLeads, VerticalConfig } from '@/types/dashboard'

// ── Formatters ────────────────────────────────────────────────────────────────

const fmtBRL = (n: number | null | undefined) =>
  n == null ? '—' : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

const fmtNum = (n: number | null | undefined) =>
  n == null ? '—' : Math.round(n).toLocaleString('pt-BR')

const fmtPct = (n: number | null | undefined) =>
  n == null ? '—' : `${(n * 100).toFixed(1)}%`

// ── Period helpers ────────────────────────────────────────────────────────────

type PeriodFilter = 'all' | 'today' | 'yesterday' | '7d' | '30d' | 'custom'

const PERIODS: { key: PeriodFilter; label: string }[] = [
  { key: 'all',       label: 'Todo período' },
  { key: 'today',     label: 'Hoje' },
  { key: 'yesterday', label: 'Ontem' },
  { key: '7d',        label: '7 dias' },
  { key: '30d',       label: '30 dias' },
  { key: 'custom',    label: 'Personalizado' },
]

function getPeriodDates(filter: PeriodFilter, cs: string, ce: string): { start: string; end: string } | null {
  const today = new Date()
  const fmt = (d: Date) => d.toISOString().slice(0, 10)
  if (filter === 'all') return null
  if (filter === 'today') { const t = fmt(today); return { start: t, end: t } }
  if (filter === 'yesterday') { const y = new Date(today); y.setDate(y.getDate() - 1); const d = fmt(y); return { start: d, end: d } }
  if (filter === '7d')  { const s = new Date(today); s.setDate(s.getDate() - 6);  return { start: fmt(s), end: fmt(today) } }
  if (filter === '30d') { const s = new Date(today); s.setDate(s.getDate() - 29); return { start: fmt(s), end: fmt(today) } }
  if (filter === 'custom' && cs && ce) return { start: cs, end: ce }
  return null
}

// ── KPI Card ─────────────────────────────────────────────────────────────────

function KpiCard({ label, value, cor }: { label: string; value: string; cor: string }) {
  return (
    <div className="bg-card border border-edge rounded-xl p-4" style={{ borderTopWidth: 3, borderTopColor: cor }}>
      <p className="text-xs text-faint mb-1">{label}</p>
      <p className="text-lg font-semibold text-ink">{value}</p>
    </div>
  )
}

// ── Detail View ───────────────────────────────────────────────────────────────

function DetailView({ data, cor }: { data: IADataDetail; cor: string }) {
  const [creativeTab, setCreativeTab] = useState<'adset' | 'ad'>('adset')
  const { totals, rows, byAdset, byAd } = data

  const chartData = rows.map(r => ({
    date:  r.date.slice(5),
    leads: r.leads,
    cpl:   r.leads > 0 ? r.spend / r.leads : null,
  }))

  const kpis = [
    { label: 'Investimento',    value: fmtBRL(totals.spend) },
    { label: 'Leads',           value: fmtNum(totals.leads) },
    { label: 'CPL',             value: fmtBRL(totals.cpl) },
    { label: 'Impressões',      value: fmtNum(totals.impressions) },
    { label: 'Cliques',         value: fmtNum(totals.linkClicks) },
    { label: 'Page Views',      value: fmtNum(totals.pageViews) },
    { label: 'CPM',             value: fmtBRL(totals.cpm) },
    { label: 'CTR',             value: fmtPct(totals.ctr) },
    { label: 'CPC',             value: fmtBRL(totals.cpc) },
    { label: 'Connect Rate',    value: fmtPct(totals.connectRate) },
    { label: 'Conversão LP',    value: fmtPct(totals.conversaoLP) },
  ]

  if (rows.length === 0) {
    return (
      <div className="py-16 text-center text-faint text-sm">
        Sem dados para o período selecionado
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
        {kpis.map(k => <KpiCard key={k.label} label={k.label} value={k.value} cor={cor} />)}
      </div>

      {/* Chart */}
      {chartData.length > 1 && (
        <div className="bg-card border border-edge rounded-xl p-4">
          <p className="text-xs font-medium text-faint mb-3">Leads e CPL por dia</p>
          <ResponsiveContainer width="100%" height={200}>
            <ComposedChart data={chartData} margin={{ top: 4, right: 40, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f5f5f5" />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} />
              <YAxis yAxisId="left" tick={{ fontSize: 10 }} allowDecimals={false} />
              <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }}
                tickFormatter={v => `R$${Math.round(v)}`} />
              <Tooltip {...RECHARTS_TOOLTIP}
                formatter={(value: unknown, name: unknown) => {
                  const n = typeof value === 'number' ? value : null
                  return name === 'CPL' ? fmtBRL(n) : fmtNum(n)
                }}
              />
              <Bar yAxisId="left" dataKey="leads" fill={cor} radius={[3, 3, 0, 0]} name="Leads" />
              <Line yAxisId="right" dataKey="cpl" stroke="#f97316" dot={false} type="monotone" name="CPL" />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Daily table */}
      <div className="bg-card border border-edge rounded-xl overflow-hidden">
        <p className="text-xs font-medium text-faint px-4 pt-4 pb-2">Evolução diária</p>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-edge text-faint">
                <th className="px-4 py-2 text-left font-medium">Data</th>
                <th className="px-4 py-2 text-right font-medium">Invest.</th>
                <th className="px-4 py-2 text-right font-medium">Leads</th>
                <th className="px-4 py-2 text-right font-medium">CPL</th>
                <th className="px-4 py-2 text-right font-medium">Impressões</th>
                <th className="px-4 py-2 text-right font-medium">Cliques</th>
                <th className="px-4 py-2 text-right font-medium">PV</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.date} className="border-b border-gray-50 hover:bg-elevated transition">
                  <td className="px-4 py-2 text-dim">{r.date}</td>
                  <td className="px-4 py-2 text-right text-ink font-medium">{fmtBRL(r.spend)}</td>
                  <td className="px-4 py-2 text-right text-dim">{fmtNum(r.leads)}</td>
                  <td className="px-4 py-2 text-right text-dim">{r.leads > 0 ? fmtBRL(r.spend / r.leads) : '—'}</td>
                  <td className="px-4 py-2 text-right text-faint">{fmtNum(r.impressions)}</td>
                  <td className="px-4 py-2 text-right text-faint">{fmtNum(r.linkClicks)}</td>
                  <td className="px-4 py-2 text-right text-faint">{fmtNum(r.pageViews)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Creatives */}
      {(byAdset.length > 0 || byAd.length > 0) && (
        <div className="bg-card border border-edge rounded-xl overflow-hidden">
          <div className="flex border-b border-edge">
            <button
              onClick={() => setCreativeTab('adset')}
              className={`px-4 py-2.5 text-xs font-medium transition ${creativeTab === 'adset' ? 'text-ink border-b-2 -mb-px' : 'text-faint'}`}
              style={creativeTab === 'adset' ? { borderColor: cor } : {}}
            >
              Por Conjunto
            </button>
            <button
              onClick={() => setCreativeTab('ad')}
              className={`px-4 py-2.5 text-xs font-medium transition ${creativeTab === 'ad' ? 'text-ink border-b-2 -mb-px' : 'text-faint'}`}
              style={creativeTab === 'ad' ? { borderColor: cor } : {}}
            >
              Por Criativo
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-edge text-faint">
                  <th className="px-4 py-2 text-left font-medium">Nome</th>
                  <th className="px-4 py-2 text-right font-medium">Invest.</th>
                  <th className="px-4 py-2 text-right font-medium">Leads</th>
                  <th className="px-4 py-2 text-right font-medium">CPL</th>
                </tr>
              </thead>
              <tbody>
                {(creativeTab === 'adset' ? byAdset : byAd).map(m => (
                  <tr key={m.name} className="border-b border-gray-50 hover:bg-elevated transition">
                    <td className="px-4 py-2 text-dim max-w-[280px] truncate" title={m.name}>{m.name}</td>
                    <td className="px-4 py-2 text-right text-ink font-medium">{fmtBRL(m.spend)}</td>
                    <td className="px-4 py-2 text-right text-dim">{fmtNum(m.leads)}</td>
                    <td className="px-4 py-2 text-right text-dim">{fmtBRL(m.cpl)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

// ── Leads View ────────────────────────────────────────────────────────────────

function LeadsView({ data }: { data: IADataLeads }) {
  const { rows, total } = data
  if (rows.length === 0) {
    return <div className="py-16 text-center text-faint text-sm">Nenhum lead encontrado para este filtro</div>
  }

  const headers = Object.keys(rows[0]).slice(0, 8)

  return (
    <div className="space-y-4">
      <p className="text-sm text-faint">
        <span className="font-semibold text-ink">{total.toLocaleString('pt-BR')}</span> leads encontrados
        {total > 200 && <span className="text-faint"> (exibindo primeiros 200)</span>}
      </p>
      <div className="bg-card border border-edge rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-edge text-faint">
                {headers.map(h => (
                  <th key={h} className="px-4 py-2 text-left font-medium whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, i) => (
                <tr key={i} className="border-b border-gray-50 hover:bg-elevated transition">
                  {headers.map(h => (
                    <td key={h} className="px-4 py-2 text-dim max-w-[200px] truncate" title={row[h]}>{row[h] || '—'}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

// ── Overview View ─────────────────────────────────────────────────────────────

function OverviewView({ data }: { data: IADataOverview }) {
  const { verticais } = data

  const totalSpend  = verticais.reduce((s, v) => s + v.totals.spend, 0)
  const totalLeads  = verticais.reduce((s, v) => s + v.totals.leads, 0)
  const avgCpl      = totalLeads > 0 ? totalSpend / totalLeads : null

  const chartData = verticais.map(v => ({ nome: v.nome, invest: v.totals.spend, cor: v.cor }))

  return (
    <div className="space-y-6">
      {/* Summary KPIs */}
      <div className="grid grid-cols-3 gap-4">
        <div className="bg-card border border-edge rounded-xl p-4">
          <p className="text-xs text-faint mb-1">Investimento Total</p>
          <p className="text-xl font-semibold text-ink">{fmtBRL(totalSpend)}</p>
        </div>
        <div className="bg-card border border-edge rounded-xl p-4">
          <p className="text-xs text-faint mb-1">Leads Total</p>
          <p className="text-xl font-semibold text-ink">{fmtNum(totalLeads)}</p>
        </div>
        <div className="bg-card border border-edge rounded-xl p-4">
          <p className="text-xs text-faint mb-1">CPL Geral</p>
          <p className="text-xl font-semibold text-ink">{fmtBRL(avgCpl)}</p>
        </div>
      </div>

      {/* Bar chart */}
      {chartData.length > 0 && totalSpend > 0 && (
        <div className="bg-card border border-edge rounded-xl p-4">
          <p className="text-xs font-medium text-faint mb-3">Investimento por vertical</p>
          <ResponsiveContainer width="100%" height={180}>
            <BarChart data={chartData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f5f5f5" />
              <XAxis dataKey="nome" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} tickFormatter={v => `R$${Math.round(v / 1000)}k`} />
              <Tooltip {...RECHARTS_TOOLTIP} formatter={(v: unknown) => fmtBRL(typeof v === 'number' ? v : null)} />
              <Bar dataKey="invest" radius={[3, 3, 0, 0]} name="Investimento">
                {chartData.map((entry, i) => (
                  <Cell key={i} fill={entry.cor} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Table */}
      <div className="bg-card border border-edge rounded-xl overflow-hidden">
        <p className="text-xs font-medium text-faint px-4 pt-4 pb-2">Por vertical</p>
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-edge text-faint">
              <th className="px-4 py-2 text-left font-medium">Vertical</th>
              <th className="px-4 py-2 text-right font-medium">Investimento</th>
              <th className="px-4 py-2 text-right font-medium">Leads</th>
              <th className="px-4 py-2 text-right font-medium">CPL</th>
            </tr>
          </thead>
          <tbody>
            {verticais.map(v => (
              <tr key={v.slug} className="border-b border-gray-50 hover:bg-elevated transition">
                <td className="px-4 py-2.5">
                  <div className="flex items-center gap-2">
                    <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: v.cor }} />
                    <span className="text-dim font-medium">{v.nome}</span>
                  </div>
                </td>
                <td className="px-4 py-2.5 text-right text-ink font-medium">{fmtBRL(v.totals.spend)}</td>
                <td className="px-4 py-2.5 text-right text-dim">{fmtNum(v.totals.leads)}</td>
                <td className="px-4 py-2.5 text-right text-dim">{fmtBRL(v.totals.cpl)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ── Main Component ─────────────────────────────────────────────────────────────

type TabId = 'overview' | string
type Fonte = 'meta' | 'google' | 'leads'

interface Props {
  config: DashboardConfig
  clienteNome: string
}

export default function DashboardGenerico({ config, clienteNome }: Props) {
  const [activeTab, setActiveTab]       = useState<TabId>('overview')
  const [activeFonte, setActiveFonte]   = useState<Fonte>('meta')
  const [period, setPeriod]             = useState<PeriodFilter>('all')
  const [customStart, setCustomStart]   = useState('')
  const [customEnd, setCustomEnd]       = useState('')
  const [cache, setCache]               = useState<Record<string, IADataOverview | IADataDetail | IADataLeads>>({})
  const [loading, setLoading]           = useState(false)
  const [error, setError]               = useState('')

  const activeVertical: VerticalConfig | undefined = config.verticais.find(v => v.slug === activeTab)

  // Available fontes for the active vertical
  const availableFontes: Fonte[] = []
  if (activeVertical?.meta)   availableFontes.push('meta')
  if (activeVertical?.google) availableFontes.push('google')
  if (config.leads)            availableFontes.push('leads')

  const periodKey = (() => {
    const dates = getPeriodDates(period, customStart, customEnd)
    return dates ? `${dates.start}-${dates.end}` : 'all'
  })()

  const cacheKey = activeTab === 'overview'
    ? `overview-${periodKey}`
    : activeFonte === 'leads'
      ? `leads-${activeTab}-${periodKey}`
      : `${activeTab}-${activeFonte}-${periodKey}`

  const currentData = cache[cacheKey]

  const fetchData = useCallback(async (tab: TabId, fonte: Fonte, p: PeriodFilter, cs: string, ce: string) => {
    const dates = getPeriodDates(p, cs, ce)
    const pk    = dates ? `${dates.start}-${dates.end}` : 'all'
    const key   = tab === 'overview'
      ? `overview-${pk}`
      : fonte === 'leads'
        ? `leads-${tab}-${pk}`
        : `${tab}-${fonte}-${pk}`

    if (cache[key]) return

    setLoading(true)
    setError('')
    try {
      const body: Record<string, unknown> = {
        config,
        mode:  tab === 'overview' ? 'overview' : fonte === 'leads' ? 'leads' : 'detail',
        start: dates?.start,
        end:   dates?.end,
      }
      if (tab !== 'overview') {
        body.vertical = tab
        if (fonte !== 'leads') body.fonte = fonte
      }

      const res = await fetch('/api/ia/dashboard-data', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? 'Erro ao carregar dados')
      setCache(prev => ({ ...prev, [key]: data }))
    } catch (e: any) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [cache, config])

  useEffect(() => {
    fetchData(activeTab, activeFonte, period, customStart, customEnd)
  }, [activeTab, activeFonte, period, customStart, customEnd]) // eslint-disable-line

  function handleTabChange(tab: TabId) {
    setActiveTab(tab)
    setError('')
    if (tab !== 'overview') {
      const v = config.verticais.find(v => v.slug === tab)
      if (v) {
        const first: Fonte = v.meta ? 'meta' : v.google ? 'google' : 'leads'
        setActiveFonte(first)
      }
    }
  }

  const fonteLabel: Record<Fonte, string> = { meta: 'Meta Ads', google: 'Google Ads', leads: 'Leads' }

  return (
    <div className="space-y-5">
      {/* Period filter */}
      <div className="flex flex-wrap items-center gap-2">
        {PERIODS.map(p => (
          <button
            key={p.key}
            onClick={() => setPeriod(p.key)}
            className={`px-3 py-1.5 rounded-full text-xs font-medium transition border ${
              period === p.key ? 'text-white border-transparent' : 'bg-card text-dim border-edge-strong hover:border-gray-400'
            }`}
            style={period === p.key ? { backgroundColor: activeVertical?.cor ?? '#3b82f6' } : {}}
          >
            {p.label}
          </button>
        ))}
        {period === 'custom' && (
          <div className="flex items-center gap-2">
            <input type="date" value={customStart} onChange={e => setCustomStart(e.target.value)}
              className="px-2 py-1 border border-edge-strong rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-500" />
            <span className="text-faint text-xs">até</span>
            <input type="date" value={customEnd} onChange={e => setCustomEnd(e.target.value)}
              className="px-2 py-1 border border-edge-strong rounded text-xs focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
        )}
      </div>

      {/* Main tabs */}
      <div className="flex gap-0 border-b border-edge overflow-x-auto">
        <button
          onClick={() => handleTabChange('overview')}
          className={`px-4 py-2.5 text-sm font-medium whitespace-nowrap transition ${
            activeTab === 'overview'
              ? 'text-ink border-b-2 border-gray-900 -mb-px'
              : 'text-faint hover:text-dim'
          }`}
        >
          Visão Geral
        </button>
        {config.verticais.map(v => (
          <button
            key={v.slug}
            onClick={() => handleTabChange(v.slug)}
            className="px-4 py-2.5 text-sm font-medium whitespace-nowrap transition -mb-px"
            style={{
              color:        activeTab === v.slug ? v.cor : '#9ca3af',
              borderBottom: activeTab === v.slug ? `2px solid ${v.cor}` : '2px solid transparent',
            }}
          >
            {v.nome}
          </button>
        ))}
      </div>

      {/* Fonte sub-tabs (vertical only) */}
      {activeTab !== 'overview' && availableFontes.length > 1 && (
        <div className="flex gap-1">
          {availableFontes.map(f => (
            <button
              key={f}
              onClick={() => setActiveFonte(f)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition ${
                activeFonte === f
                  ? 'text-white'
                  : 'bg-elevated text-dim hover:bg-elevated'
              }`}
              style={activeFonte === f ? { backgroundColor: activeVertical?.cor ?? '#3b82f6' } : {}}
            >
              {fonteLabel[f]}
            </button>
          ))}
        </div>
      )}

      {/* Content */}
      {loading && (
        <div className="flex items-center justify-center py-20">
          <div className="w-6 h-6 border-2 border-t-transparent rounded-full animate-spin"
            style={{ borderColor: activeVertical?.cor ?? '#3b82f6', borderTopColor: 'transparent' }} />
        </div>
      )}

      {error && !loading && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-3 text-sm text-red-400">
          {error}
        </div>
      )}

      {!loading && !error && currentData && (
        <>
          {currentData.type === 'overview' && <OverviewView data={currentData as IADataOverview} />}
          {currentData.type === 'detail'   && <DetailView   data={currentData as IADataDetail}   cor={activeVertical?.cor ?? '#3b82f6'} />}
          {currentData.type === 'leads'    && <LeadsView    data={currentData as IADataLeads} />}
        </>
      )}
    </div>
  )
}
