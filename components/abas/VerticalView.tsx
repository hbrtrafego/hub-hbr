'use client'

import { useState } from 'react'
import { RECHARTS_TOOLTIP } from '@/components/ui/DarkTooltip'
import { ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Cell } from 'recharts'
import type { MetaResult, GoogleResult, LeadsResult, DailyRow, GroupedMetrics } from '@/types/index'
import TemporalMetrics from '@/components/abas/TemporalMetrics'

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

type TableTab = 'campanhas' | 'publicos' | 'anuncios'

function TablesTabs({ byCampaign, byAdset, byAd, cor, isGoogle }: {
  byCampaign: GroupedMetrics[]
  byAdset: GroupedMetrics[]
  byAd: GroupedMetrics[]
  cor: string
  isGoogle?: boolean
}) {
  const [tab, setTab]       = useState<TableTab>('campanhas')
  const [search, setSearch] = useState('')

  const tabDefs: Array<{ key: TableTab; label: string; data: GroupedMetrics[] }> = [
    { key: 'campanhas', label: 'Campanhas', data: byCampaign },
    { key: 'publicos',  label: 'Públicos',  data: byAdset    },
    { key: 'anuncios',  label: 'Anúncios',  data: byAd       },
  ]

  const currentData  = tabDefs.find(t => t.key === tab)?.data ?? []
  const filtered     = search
    ? currentData.filter(m => m.name.toLowerCase().includes(search.toLowerCase()))
    : currentData

  // Google pmax/search não retorna nível de anúncio individual
  const googleNoAdLevel = isGoogle && tab === 'anuncios' &&
    (byAd.length === 0 || byAd.every(m => !m.name || m.name === '(sem nome)'))

  const COLS = isGoogle ? 8 : 9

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
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Buscar..."
          className="px-2.5 py-1.5 text-xs border border-edge rounded-lg focus:outline-none focus:ring-1 focus:ring-accent w-36 my-2"
        />
      </div>

      {/* Aviso Google sem nível de anúncio */}
      {googleNoAdLevel && (
        <div className="px-4 py-2 text-xs text-amber-400 bg-amber-500/10 border-b border-amber-500/20">
          Google Ads não reporta nível de anúncio individual nesses GIDs (pmax/search reportam até Ad Group).
          Exibindo dados por Grupo de Anúncios.
        </div>
      )}

      {/* Tabela */}
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-edge text-faint">
              <th className="px-4 py-2 text-left font-medium">Nome</th>
              <th className="px-4 py-2 text-right font-medium">Invest.</th>
              <th className="px-4 py-2 text-right font-medium">Leads †</th>
              <th className="px-4 py-2 text-right font-medium">CPL †</th>
              <th className="px-4 py-2 text-right font-medium">CPM</th>
              <th className="px-4 py-2 text-right font-medium">CTR</th>
              <th className="px-4 py-2 text-right font-medium">CPC</th>
              {!isGoogle && <th className="px-4 py-2 text-right font-medium">Connect Rate</th>}
              <th className="px-4 py-2 text-right font-medium">Conv. LP</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map(m => (
              <tr key={m.name} className="border-b border-edge hover:bg-elevated transition">
                <td className="px-4 py-2 text-dim max-w-xs truncate" title={m.name}>{m.name || '(sem nome)'}</td>
                <td className="px-4 py-2 text-right font-medium text-ink">{fmtBRL(m.spend)}</td>
                <td className="px-4 py-2 text-right text-dim">{fmtNum(m.leads)}</td>
                <td className="px-4 py-2 text-right text-dim">{fmtBRL(m.cpl)}</td>
                <td className="px-4 py-2 text-right text-faint">{fmtBRL(m.cpm)}</td>
                <td className="px-4 py-2 text-right text-faint">{fmtPct(m.ctr)}</td>
                <td className="px-4 py-2 text-right text-faint">{fmtBRL(m.cpc)}</td>
                {!isGoogle && <td className="px-4 py-2 text-right text-faint">{fmtPct(m.connectRate)}</td>}
                <td className="px-4 py-2 text-right text-faint">{fmtPct(m.conversaoLP)}</td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={COLS} className="px-4 py-8 text-center text-faint">
                  {search ? 'Nenhum resultado para essa busca.' : 'Sem dados para este período.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Nota sobre fonte de Leads nas tabelas */}
      <p className="px-4 py-2 text-[10px] text-faint border-t border-edge">
        † Leads e CPL baseados nos dados do gerenciador (coluna Results/Conversions do relatório de anúncios) — não na planilha de leads.
      </p>
    </div>
  )
}

// ── Painel Meta Ads / Google Ads ───────────────────────────────────────────────

function PerformancePanel({ rows, totals, byCampaign, byGroup, byAd, cor, isGoogle }: {
  rows: DailyRow[]
  totals: MetaResult['totals']
  byCampaign: GroupedMetrics[]
  byGroup: GroupedMetrics[]
  byAd: GroupedMetrics[]
  cor: string
  isGoogle?: boolean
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

      {/* Tabela diária */}
      <div className="bg-card border border-edge rounded-xl overflow-hidden">
        <p className="text-xs font-medium text-faint px-4 pt-4 pb-2">Evolução diária</p>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-edge text-faint">
                {['Data','Invest.','Leads','CPL','Impressões','Cliques','CTR','CPC'].map(h => (
                  <th key={h} className={`px-3 py-2 font-medium ${h === 'Data' ? 'text-left' : 'text-right'}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(r => {
                const cpl = r.leads > 0 ? r.spend / r.leads : null
                const ctr = r.impressions > 0 ? r.linkClicks / r.impressions : null
                const cpc = r.linkClicks > 0 ? r.spend / r.linkClicks : null
                return (
                  <tr key={r.date} className="border-b border-edge hover:bg-elevated transition">
                    <td className="px-3 py-2 text-dim">{r.date}</td>
                    <td className="px-3 py-2 text-right font-medium text-ink">{fmtBRL(r.spend)}</td>
                    <td className="px-3 py-2 text-right text-dim">{fmtNum(r.leads)}</td>
                    <td className="px-3 py-2 text-right text-dim">{fmtBRL(cpl)}</td>
                    <td className="px-3 py-2 text-right text-faint">{fmtNum(r.impressions)}</td>
                    <td className="px-3 py-2 text-right text-faint">{fmtNum(r.linkClicks)}</td>
                    <td className="px-3 py-2 text-right text-faint">{fmtPct(ctr)}</td>
                    <td className="px-3 py-2 text-right text-faint">{fmtBRL(cpc)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Campanhas | Públicos | Anúncios */}
      <TablesTabs
        byCampaign={byCampaign}
        byAdset={byGroup}
        byAd={isGoogle ? (byAd.every(m => !m.name || m.name === '(sem nome)') ? byGroup : byAd) : byAd}
        cor={cor}
        isGoogle={isGoogle}
      />
    </div>
  )
}

// ── Painel Leads ───────────────────────────────────────────────────────────────

function LeadsPanel({ leads, cor }: { leads: LeadsResult; cor: string }) {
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
}

export default function VerticalView({ nome, cor, meta, google, leads }: Props) {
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
        />
      )}

      {activeFonte === 'leads' && leads && <LeadsPanel leads={leads} cor={cor} />}
    </div>
  )
}
