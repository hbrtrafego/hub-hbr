'use client'

import { useState } from 'react'
import { RECHARTS_TOOLTIP } from '@/components/ui/DarkTooltip'
import { ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Cell } from 'recharts'
import type { MetaResult, GoogleResult, LeadsResult, DailyRow, GroupedMetrics, VerticalResult } from '@/types/index'
import TemporalMetrics from '@/components/abas/TemporalMetrics'

// ── Componente de debug colapsável ────────────────────────────────────────────

const fmtBRLDebug = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

function DebugBlock({ title, warn, children }: { title: string; warn?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="rounded-xl overflow-hidden border font-mono text-xs"
      style={{ borderColor: warn ? '#ef4444' : '#374151', backgroundColor: '#0a0f1a' }}>
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full px-4 py-2 flex items-center justify-between transition hover:opacity-80"
        style={{ color: warn ? '#f87171' : '#6b7280' }}>
        <span>🔍 Debug — {title}{warn ? ' ⚠️' : ''}</span>
        <span className="text-[10px]">{open ? '▲ ocultar' : '▼ mostrar'}</span>
      </button>
      {open && (
        <div className="px-4 pb-3 pt-1 space-y-1 border-t" style={{ borderColor: '#1f2937' }}>
          {children}
        </div>
      )}
    </div>
  )
}

function DR({ label, value, warn, mono }: { label: string; value: string; warn?: boolean; mono?: boolean }) {
  return (
    <div className="flex gap-2 leading-relaxed">
      <span className="text-gray-500 shrink-0" style={{ minWidth: 180 }}>{label}</span>
      <span className={`${warn ? 'text-red-400' : 'text-gray-300'} ${mono ? 'font-mono' : ''} break-all`}>{value}</span>
    </div>
  )
}

function DebugMeta({ debug }: { debug: VerticalResult['_debug'] }) {
  if (!debug) return null
  const hasConflict = !!debug.gidConflict
  return (
    <DebugBlock title="Meta Ads" warn={hasConflict}>
      <DR label="Planilha (ID)" value={debug.spreadsheetId ?? '—'} mono />
      <DR label="GID" value={debug.metaGid ?? '—'} mono />
      <DR label="Linhas lidas (período)" value={String(debug.metaRowCount)} />
      <DR
        label="Investimento calculado"
        value={debug.metaSpend != null ? fmtBRLDebug(debug.metaSpend) + ' (deve bater com o card acima)' : '—'}
      />
      {hasConflict && <DR label="CONFLITO" value={debug.gidConflict!} warn />}
      {debug.metaHeaders.length > 0 && (
        <DR label="Colunas detectadas" value={debug.metaHeaders.join(', ')} />
      )}
    </DebugBlock>
  )
}

function DebugGoogle({ debug }: { debug: VerticalResult['_debug'] }) {
  if (!debug) return null
  const hasConflict = !!debug.gidConflict
  const breakdown = debug.googleGidBreakdown ?? []
  const totalSpend = breakdown.reduce((s, g) => s + g.spend, 0)
  return (
    <DebugBlock title="Google Ads" warn={hasConflict}>
      <DR label="Planilha (ID)" value={debug.spreadsheetId ?? '—'} mono />
      {breakdown.length > 0 ? (
        <>
          <div className="text-gray-500 mt-1">GIDs lidos (após filtro de período):</div>
          {breakdown.map(g => (
            <div key={g.gid} className="pl-4 flex gap-2 flex-wrap">
              <span className="text-gray-500 shrink-0" style={{ minWidth: 100 }}>GID {g.gid}</span>
              <span className={g.excelDateRows ? 'text-yellow-400' : 'text-gray-300'}>
                {g.rows} linhas · {fmtBRLDebug(g.spend)}
                {g.excelDateRows ? ` ⚠️ ${g.excelDateRows} células c/ custo formatado como data — valor convertido de serial Excel` : ''}
              </span>
            </div>
          ))}
          <DR
            label="TOTAL combinado"
            value={`${debug.googleRowCount} dias após agregação · ${fmtBRLDebug(totalSpend)} (deve bater com o card acima)`}
          />
        </>
      ) : (
        <DR label="GIDs" value={(debug.googleGids ?? []).join(', ') || '—'} mono />
      )}
      {hasConflict && <DR label="CONFLITO" value={debug.gidConflict!} warn />}
      {debug.googleHeaders.length > 0 && (
        <DR label="Colunas detectadas" value={debug.googleHeaders.join(', ')} />
      )}
    </DebugBlock>
  )
}

function DebugLeads({ leads, debug }: { leads: LeadsResult; debug?: VerticalResult['_debug'] }) {
  const d = leads._debug_leads
  if (!d) return null

  const ORIGENS_CONHECIDAS = /meta|facebook|instagram|ads_fb|ads_ig|google|pmax|search|trafego_search|trafego_pmax|organic|organico/i
  const temSujeira = Object.keys(d.origemBreakdown ?? {}).some(
    o => o !== '(vazio)' && !ORIGENS_CONHECIDAS.test(o)
  )

  return (
    <DebugBlock title="Leads" warn={temSujeira || Object.keys(d.origemBreakdown ?? {}).includes('(vazio)')}>
      <DR label="Planilha de leads (ID)" value={debug?.leadsSpreadsheetId ?? '—'} mono />
      <DR label="GID da planilha de leads" value={debug?.leadsGid ?? '—'} mono />
      <DR label="Coluna de origem usada" value={d.origemCol || '(não encontrada)'} warn={!d.origemCol} />
      <DR label="Coluna de vertical" value={d.fluxoCol || '(não filtrada)'} />
      <DR label="Substring filtro" value={d.substring || '(sem filtro)'} />
      <div className="border-t border-gray-800 my-1.5" />
      <DR label="Linhas brutas na planilha" value={String(d.raw)} />
      <DR label="Após filtro de vertical" value={String(d.filtrado_vertical)} />
      <DR label="Após filtro de período" value={String(d.filtrado_periodo) + ' (base para os contadores abaixo)'} />
      <div className="border-t border-gray-800 my-1.5" />
      <div className="text-gray-500">Distribuição por &quot;Origem do Lead&quot; (período):</div>
      {Object.entries(d.origemBreakdown ?? {})
        .sort((a, b) => b[1] - a[1])
        .map(([origem, count]) => {
          const isVazio = origem === '(vazio)'
          const isDesconhecido = !isVazio && !ORIGENS_CONHECIDAS.test(origem)
          return (
            <div key={origem} className="pl-4 flex gap-2">
              <span className="shrink-0" style={{ minWidth: 200, color: isVazio || isDesconhecido ? '#f87171' : '#6b7280' }}>
                {origem}{isVazio ? ' ⚠️ vazio' : isDesconhecido ? ' ⚠️ desconhecido' : ''}
              </span>
              <span className="text-gray-300">{count}</span>
            </div>
          )
        })
      }
      {Object.keys(d.origemBreakdown ?? {}).length === 0 && (
        <div className="pl-4 text-gray-600">— nenhum lead no período —</div>
      )}
    </DebugBlock>
  )
}

const fmtBRL = (n: number | null | undefined) => n == null ? '—' : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const fmtNum = (n: number | null | undefined) => n == null ? '—' : Math.round(n).toLocaleString('pt-BR')
const fmtPct = (n: number | null | undefined) => n == null ? '—' : `${(n * 100).toFixed(1)}%`

function KpiCard({ label, value, cor }: { label: string; value: string; cor: string }) {
  return (
    <div className="bg-card border border-edge rounded-xl p-4" style={{ borderTopWidth: 3, borderTopColor: cor }}>
      <p className="text-xs text-faint mb-1">{label}</p>
      <p className="text-ink font-semibold text-ink">{value}</p>
    </div>
  )
}

// ── Tabelas: Campanhas | Públicos | Anúncios ───────────────────────────────────

type TableTab   = 'campanhas' | 'publicos' | 'anuncios'
type SortDir    = 'asc' | 'desc'
type GroupedKey = keyof Pick<GroupedMetrics, 'spend'|'leads'|'cpl'|'cpm'|'ctr'|'cpc'|'connectRate'|'conversaoLP'>

function SortTh({ label, col, current, dir, onSort, right = true }: {
  label: string; col: GroupedKey
  current: GroupedKey; dir: SortDir
  onSort: (col: GroupedKey) => void
  right?: boolean
}) {
  const active = current === col
  return (
    <th
      className={`px-4 py-2 font-medium select-none cursor-pointer whitespace-nowrap
        ${right ? 'text-right' : 'text-left'}
        ${active ? 'text-ink' : 'text-faint hover:text-dim'} transition`}
      onClick={() => onSort(col)}>
      {label}
      <span className="ml-1 inline-block w-3 text-center">
        {active ? (dir === 'desc' ? '↓' : '↑') : ''}
      </span>
    </th>
  )
}

function sortMetrics(data: GroupedMetrics[], col: GroupedKey, dir: SortDir): GroupedMetrics[] {
  return [...data].sort((a, b) => {
    const av = a[col] ?? -Infinity
    const bv = b[col] ?? -Infinity
    return dir === 'desc' ? (bv as number) - (av as number) : (av as number) - (bv as number)
  })
}

function TablesTabs({ byCampaign, byAdset, byAd, cor, isGoogle }: {
  byCampaign: GroupedMetrics[]
  byAdset: GroupedMetrics[]
  byAd: GroupedMetrics[]
  cor: string
  isGoogle?: boolean
}) {
  const [tab, setTab]           = useState<TableTab>('campanhas')
  const [search, setSearch]     = useState('')
  const [sortCol, setSortCol]   = useState<GroupedKey>('spend')
  const [sortDir, setSortDir]   = useState<SortDir>('desc')

  function handleSort(col: GroupedKey) {
    if (col === sortCol) setSortDir(d => d === 'desc' ? 'asc' : 'desc')
    else { setSortCol(col); setSortDir('desc') }
  }

  const tabDefs: Array<{ key: TableTab; label: string; data: GroupedMetrics[] }> = [
    { key: 'campanhas', label: 'Campanhas', data: byCampaign },
    { key: 'publicos',  label: 'Públicos',  data: byAdset    },
    { key: 'anuncios',  label: 'Anúncios',  data: byAd       },
  ]

  const currentData = tabDefs.find(t => t.key === tab)?.data ?? []
  const filtered    = search
    ? currentData.filter(m => m.name.toLowerCase().includes(search.toLowerCase()))
    : currentData
  const sorted      = sortMetrics(filtered, sortCol, sortDir)

  const googleNoAdLevel = isGoogle && tab === 'anuncios' &&
    (byAd.length === 0 || byAd.every(m => !m.name || m.name === '(sem nome)'))

  const COLS = isGoogle ? 8 : 9
  const thProps = { current: sortCol, dir: sortDir, onSort: handleSort }

  return (
    <div className="bg-card border border-edge rounded-xl overflow-hidden">
      {/* Tab bar + busca */}
      <div className="flex items-center justify-between px-4 border-b border-edge">
        <div className="flex">
          {tabDefs.map(t => (
            <button key={t.key} onClick={() => setTab(t.key)}
              className={`px-4 py-2.5 text-xs font-medium transition ${tab === t.key ? 'text-ink border-b-2 -mb-px' : 'text-faint hover:text-dim'}`}
              style={tab === t.key ? { borderColor: cor } : {}}>
              {t.label}
            </button>
          ))}
        </div>
        <input
          type="text" value={search} onChange={e => setSearch(e.target.value)}
          placeholder="Buscar..."
          className="px-2.5 py-1.5 text-xs border border-edge rounded-lg focus:outline-none focus:ring-1 focus:ring-accent w-36 my-2"
        />
      </div>

      {googleNoAdLevel && (
        <div className="px-4 py-2 text-xs text-amber-400 bg-amber-500/10 border-b border-amber-500/20">
          Google Ads não reporta nível de anúncio individual nesses GIDs (pmax/search reportam até Ad Group).
          Exibindo dados por Grupo de Anúncios.
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-edge">
              <th className="px-4 py-2 text-left font-medium text-faint">Nome</th>
              <SortTh label="Invest."      col="spend"       {...thProps} />
              <SortTh label="Leads †"      col="leads"       {...thProps} />
              <SortTh label="CPL †"        col="cpl"         {...thProps} />
              <SortTh label="CPM"          col="cpm"         {...thProps} />
              <SortTh label="CTR"          col="ctr"         {...thProps} />
              <SortTh label="CPC"          col="cpc"         {...thProps} />
              {!isGoogle && <SortTh label="Connect Rate" col="connectRate" {...thProps} />}
              <SortTh label="Conv. LP"     col="conversaoLP" {...thProps} />
            </tr>
          </thead>
          <tbody>
            {sorted.map(m => (
              <tr key={m.name} className="border-b border-edge hover:bg-elevated transition">
                <td className="px-4 py-2 text-ink max-w-xs" title={m.name}>
                  {tab === 'anuncios' && !isGoogle && m.instagramUrl ? (
                    <a href={m.instagramUrl} target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-1.5 hover:text-accent transition truncate">
                      <svg className="w-3 h-3 flex-shrink-0 opacity-60" viewBox="0 0 24 24" fill="currentColor">
                        <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/>
                      </svg>
                      <span className="truncate">{m.name || '(sem nome)'}</span>
                    </a>
                  ) : (
                    <span className="truncate block">{m.name || '(sem nome)'}</span>
                  )}
                </td>
                <td className="px-4 py-2 text-right font-medium text-ink">{fmtBRL(m.spend)}</td>
                <td className="px-4 py-2 text-right text-ink">{fmtNum(m.leads)}</td>
                <td className="px-4 py-2 text-right text-ink">{fmtBRL(m.cpl)}</td>
                <td className="px-4 py-2 text-right text-dim">{fmtBRL(m.cpm)}</td>
                <td className="px-4 py-2 text-right text-dim">{fmtPct(m.ctr)}</td>
                <td className="px-4 py-2 text-right text-dim">{fmtBRL(m.cpc)}</td>
                {!isGoogle && <td className="px-4 py-2 text-right text-dim">{fmtPct(m.connectRate)}</td>}
                <td className="px-4 py-2 text-right text-dim">{fmtPct(m.conversaoLP)}</td>
              </tr>
            ))}
            {sorted.length === 0 && (
              <tr>
                <td colSpan={COLS} className="px-4 py-8 text-center text-faint">
                  {search ? 'Nenhum resultado para essa busca.' : 'Sem dados para este período.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <p className="px-4 py-2 text-[10px] text-faint border-t border-edge">
        † Leads e CPL baseados nos dados do gerenciador (coluna Results/Conversions do relatório de anúncios) — não na planilha de leads.
      </p>
    </div>
  )
}

// ── Tabela diária ordenável ────────────────────────────────────────────────────

type DailyKey = 'date' | 'spend' | 'leads' | 'cpl' | 'impressions' | 'linkClicks' | 'ctr' | 'cpc'

function DailyTh({ label, col, current, dir, onSort, left }: {
  label: string; col: DailyKey; current: DailyKey; dir: SortDir
  onSort: (c: DailyKey) => void; left?: boolean
}) {
  const active = current === col
  return (
    <th
      className={`px-3 py-2 font-medium select-none cursor-pointer whitespace-nowrap
        ${left ? 'text-left' : 'text-right'}
        ${active ? 'text-ink' : 'text-faint hover:text-dim'} transition`}
      onClick={() => onSort(col)}>
      {label}
      <span className="ml-1 inline-block w-3 text-center">
        {active ? (dir === 'desc' ? '↓' : '↑') : ''}
      </span>
    </th>
  )
}

function DailyTable({ rows }: { rows: DailyRow[] }) {
  const [sortCol, setSortCol] = useState<DailyKey>('date')
  const [sortDir, setSortDir] = useState<SortDir>('asc')

  function handleSort(col: DailyKey) {
    if (col === sortCol) setSortDir(d => d === 'desc' ? 'asc' : 'desc')
    else { setSortCol(col); setSortDir(col === 'date' ? 'asc' : 'desc') }
  }

  const enriched = rows.map(r => ({
    ...r,
    cpl: r.leads > 0 ? r.spend / r.leads : null,
    ctr: r.impressions > 0 ? r.linkClicks / r.impressions : null,
    cpc: r.linkClicks > 0 ? r.spend / r.linkClicks : null,
  }))

  const sorted = [...enriched].sort((a, b) => {
    const av = sortCol === 'date' ? a.date : (a[sortCol as keyof typeof a] ?? -Infinity)
    const bv = sortCol === 'date' ? b.date : (b[sortCol as keyof typeof b] ?? -Infinity)
    if (typeof av === 'string' && typeof bv === 'string')
      return sortDir === 'asc' ? av.localeCompare(bv) : bv.localeCompare(av)
    return sortDir === 'desc' ? (bv as number) - (av as number) : (av as number) - (bv as number)
  })

  const th = { current: sortCol, dir: sortDir, onSort: handleSort }

  return (
    <div className="bg-card border border-edge rounded-xl overflow-hidden">
      <p className="text-xs font-medium text-faint px-4 pt-4 pb-2">Evolução diária</p>
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-edge">
              <DailyTh label="Data"      col="date"        {...th} left />
              <DailyTh label="Invest."   col="spend"       {...th} />
              <DailyTh label="Leads"     col="leads"       {...th} />
              <DailyTh label="CPL"       col="cpl"         {...th} />
              <DailyTh label="Impressões" col="impressions" {...th} />
              <DailyTh label="Cliques"   col="linkClicks"  {...th} />
              <DailyTh label="CTR"       col="ctr"         {...th} />
              <DailyTh label="CPC"       col="cpc"         {...th} />
            </tr>
          </thead>
          <tbody>
            {sorted.map(r => (
              <tr key={r.date} className="border-b border-edge hover:bg-elevated transition">
                <td className="px-3 py-2 text-dim">{r.date}</td>
                <td className="px-3 py-2 text-right font-medium text-ink">{fmtBRL(r.spend)}</td>
                <td className="px-3 py-2 text-right text-ink">{fmtNum(r.leads)}</td>
                <td className="px-3 py-2 text-right text-ink">{fmtBRL(r.cpl)}</td>
                <td className="px-3 py-2 text-right text-dim">{fmtNum(r.impressions)}</td>
                <td className="px-3 py-2 text-right text-dim">{fmtNum(r.linkClicks)}</td>
                <td className="px-3 py-2 text-right text-dim">{fmtPct(r.ctr)}</td>
                <td className="px-3 py-2 text-right text-dim">{fmtBRL(r.cpc)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

// ── Painel Meta Ads / Google Ads ───────────────────────────────────────────────

function PerformancePanel({ rows, totals, byCampaign, byGroup, byAd, cor, isGoogle, debug }: {
  rows: DailyRow[]
  totals: MetaResult['totals']
  byCampaign: GroupedMetrics[]
  byGroup: GroupedMetrics[]
  byAd: GroupedMetrics[]
  cor: string
  isGoogle?: boolean
  debug?: VerticalResult['_debug']
}) {
  const chartData = rows.map(r => ({
    date: r.date.slice(5),
    leads: r.leads,
    cpl: r.leads > 0 ? r.spend / r.leads : null,
  }))

  const kpis = [
    { label: 'Investimento',  value: fmtBRL(totals.spend) },
    { label: 'Leads',         value: fmtNum(totals.leads) },
    { label: 'CPL',           value: fmtBRL(totals.cpl) },
    { label: 'Impressões',    value: fmtNum(totals.impressions) },
    { label: 'Cliques',       value: fmtNum(totals.linkClicks) },
    ...(!isGoogle ? [{ label: 'Page Views', value: fmtNum(totals.pageViews) }] : []),
    { label: 'CPM',           value: fmtBRL(totals.cpm) },
    { label: 'CTR',           value: fmtPct(totals.ctr) },
    { label: 'CPC',           value: fmtBRL(totals.cpc) },
    ...(!isGoogle ? [{ label: 'Connect Rate', value: fmtPct(totals.connectRate) }] : []),
    { label: 'Conv. LP',      value: fmtPct(totals.conversaoLP) },
  ]

  if (rows.length === 0) {
    return <div className="py-12 text-center text-faint text-sm">Sem dados para este período.</div>
  }

  return (
    <div className="space-y-5">
      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
        {kpis.map(k => <KpiCard key={k.label} label={k.label} value={k.value} cor={cor} />)}
      </div>

      {/* Temporal de Métricas (dark sparklines) */}
      <TemporalMetrics rows={rows} totals={totals} showConnectRate={!isGoogle} />

      {/* Gráfico Leads e CPL por dia */}
      {chartData.length > 1 && (
        <div className="bg-card border border-edge rounded-xl p-4">
          <p className="text-xs font-medium text-faint mb-3">Leads e CPL por dia</p>
          <ResponsiveContainer width="100%" height={200}>
            <ComposedChart data={chartData} margin={{ top: 4, right: 44, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f5f5f5" />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} />
              <YAxis yAxisId="left"  tick={{ fontSize: 10 }} allowDecimals={false} />
              <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} tickFormatter={(v: number) => `R$${Math.round(v)}`} />
              <Tooltip {...RECHARTS_TOOLTIP} formatter={(value: unknown, name: unknown) => {
                const n = typeof value === 'number' ? value : null
                return name === 'CPL' ? fmtBRL(n) : fmtNum(n)
              }} />
              <Bar  yAxisId="left"  dataKey="leads" fill={cor} radius={[3, 3, 0, 0]} name="Leads" />
              <Line yAxisId="right" dataKey="cpl" stroke="#f97316" dot={false} type="monotone" name="CPL" />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Tabela diária — com ordenação clicável */}
      <DailyTable rows={rows} />

      {/* Campanhas | Públicos | Anúncios */}
      <TablesTabs
        byCampaign={byCampaign}
        byAdset={byGroup}
        byAd={isGoogle ? (byAd.every(m => !m.name || m.name === '(sem nome)') ? byGroup : byAd) : byAd}
        cor={cor}
        isGoogle={isGoogle}
      />

      {/* Painel de debug */}
      {isGoogle ? <DebugGoogle debug={debug} /> : <DebugMeta debug={debug} />}
    </div>
  )
}

// ── Painel Leads ───────────────────────────────────────────────────────────────

function LeadsPanel({ leads, cor, debug }: { leads: LeadsResult; cor: string; debug?: VerticalResult['_debug'] }) {
  const { rows, total, por_fonte } = leads

  const leadsChartData = [
    { fonte: 'Meta',     count: por_fonte.meta,     cor: '#3b82f6' },
    { fonte: 'Google',   count: por_fonte.google,   cor: '#22c55e' },
    { fonte: 'Orgânico', count: por_fonte.organico, cor: '#9ca3af' },
  ].filter(d => d.count > 0)

  return (
    <div className="space-y-5">
      {/* KPI boxes */}
      <div className="grid grid-cols-4 gap-4">
        <KpiCard label="Total Leads"     value={fmtNum(total)}              cor={cor} />
        <KpiCard label="Leads Meta"      value={fmtNum(por_fonte.meta)}     cor="#3b82f6" />
        <KpiCard label="Leads Google"    value={fmtNum(por_fonte.google)}   cor="#22c55e" />
        <KpiCard label="Leads Orgânicos" value={fmtNum(por_fonte.organico)} cor="#9ca3af" />
      </div>

      {/* Bar chart por fonte */}
      {leadsChartData.length > 0 && (
        <div className="bg-card border border-edge rounded-xl p-4">
          <p className="text-xs font-medium text-faint mb-3">Distribuição por fonte</p>
          <ResponsiveContainer width="100%" height={140}>
            <BarChart data={leadsChartData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
              <XAxis dataKey="fonte" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 10 }} allowDecimals={false} />
              <Tooltip {...RECHARTS_TOOLTIP} formatter={(v: unknown) => fmtNum(typeof v === 'number' ? v : null)} />
              <Bar dataKey="count" radius={[4, 4, 0, 0]} name="Leads">
                {leadsChartData.map((d, i) => <Cell key={i} fill={d.cor} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Painel de debug de leads */}
      <DebugLeads leads={leads} debug={debug} />

      {/* Tabela de leads */}
      {rows.length > 0 && (
        <div className="bg-card border border-edge rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-4 pt-4 pb-2">
            <p className="text-xs font-medium text-faint">Registros</p>
            {total > 200 && <p className="text-xs text-faint">Exibindo 200 de {total.toLocaleString('pt-BR')}</p>}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-edge text-faint">
                  <th className="px-4 py-2 text-left font-medium">Data</th>
                  <th className="px-4 py-2 text-left font-medium">Nome</th>
                  <th className="px-4 py-2 text-left font-medium">Fluxo</th>
                  <th className="px-4 py-2 text-left font-medium">Origem</th>
                  <th className="px-4 py-2 text-left font-medium">UTM Source</th>
                  <th className="px-4 py-2 text-left font-medium">UTM Medium</th>
                  <th className="px-4 py-2 text-left font-medium">UTM Campaign</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => {
                  const isMeta   = /facebook|instagram|meta|ads_fb|ads_ig/i.test(r.source_combined)
                  const isGoogle = /google|adwords|trafego_search|trafego_pmax|pmax/i.test(r.source_combined)
                  const badgeCls = isMeta ? 'bg-accent/10 text-accent' : isGoogle ? 'bg-green-500/10 text-green-400' : 'bg-elevated text-faint'
                  const badgeTxt = isMeta ? 'Meta' : isGoogle ? 'Google' : r.origem || 'Org.'
                  return (
                    <tr key={i} className="border-b border-edge hover:bg-elevated transition">
                      <td className="px-4 py-2 text-dim whitespace-nowrap">{r.data || '—'}</td>
                      <td className="px-4 py-2 text-dim max-w-[120px] truncate" title={r.nome}>{r.nome || '—'}</td>
                      <td className="px-4 py-2 text-dim max-w-[160px] truncate" title={r.nome_fluxo}>{r.nome_fluxo || '—'}</td>
                      <td className="px-4 py-2"><span className={`px-1.5 py-0.5 rounded text-xs font-medium ${badgeCls}`}>{badgeTxt}</span></td>
                      <td className="px-4 py-2 text-faint">{r.utm_source || '—'}</td>
                      <td className="px-4 py-2 text-faint">{r.utm_medium || '—'}</td>
                      <td className="px-4 py-2 text-faint max-w-[180px] truncate" title={r.utm_campaign}>{r.utm_campaign || '—'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}

// ── Componente principal ───────────────────────────────────────────────────────

interface Props {
  nome: string
  cor: string
  meta: MetaResult | null
  google: GoogleResult | null
  leads: LeadsResult | null
  debug?: VerticalResult['_debug']
}

export default function VerticalView({ nome, cor, meta, google, leads, debug }: Props) {
  const fontes: Array<{ id: string; label: string }> = []
  if (meta)   fontes.push({ id: 'meta',   label: 'Meta Ads' })
  if (google) fontes.push({ id: 'google', label: 'Google Ads' })
  if (leads)  fontes.push({ id: 'leads',  label: 'Leads' })

  const [activeFonte, setActiveFonte] = useState(fontes[0]?.id ?? 'meta')

  if (fontes.length === 0) {
    return <div className="py-12 text-center text-faint text-sm">Nenhuma fonte de dados configurada para esta vertical.</div>
  }

  return (
    <div className="space-y-4">
      {/* Sub-tabs */}
      {fontes.length > 1 && (
        <div className="flex gap-1">
          {fontes.map(f => (
            <button key={f.id} onClick={() => setActiveFonte(f.id)}
              className={`px-4 py-2 text-sm font-medium rounded-lg transition ${activeFonte === f.id ? 'text-white' : 'bg-elevated text-dim hover:bg-elevated'}`}
              style={activeFonte === f.id ? { backgroundColor: cor } : {}}>
              {f.label}
            </button>
          ))}
        </div>
      )}

      {activeFonte === 'meta' && meta && (
        <PerformancePanel
          rows={meta.rows}
          totals={meta.totals}
          byCampaign={meta.byCampaign}
          byGroup={meta.byAdset}
          byAd={meta.byAd}
          cor={cor}
          isGoogle={false}
          debug={debug}
        />
      )}

      {activeFonte === 'google' && google && (
        <PerformancePanel
          rows={google.rows}
          totals={google.totals}
          byCampaign={google.byCampaign}
          byGroup={google.byAdset}
          byAd={google.byAd}
          cor={cor}
          isGoogle={true}
          debug={debug}
        />
      )}

      {activeFonte === 'leads' && leads && <LeadsPanel leads={leads} cor={cor} debug={debug} />}
    </div>
  )
}
