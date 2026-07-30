'use client'

import { useState } from 'react'
import { RECHARTS_TOOLTIP } from '@/components/ui/DarkTooltip'
import { BarChart, Bar, LineChart, Line, PieChart, Pie, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, Legend } from 'recharts'
import type { Dashboard, VerticalResult, Totals, DailyRow, VendasResult } from '@/types/index'
import TemporalMetrics from '@/components/abas/TemporalMetrics'
import VendasPanel from '@/components/abas/VendasPanel'

// ── Painel de debug geral ─────────────────────────────────────────────────────

const fmtBRLDebug = (n: number) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const SHORT = (id: string | null) => id ? `…${id.slice(-8)}` : '—'

function DebugGeral({ verticais }: { verticais: VerticalResult[] }) {
  const [open, setOpen] = useState(false)

  // Detecção de GIDs duplicados ENTRE verticais (planilha::gid como chave)
  type GidUsage = { vertical: string; tipo: 'Meta' | 'Google' }
  const gidMap: Record<string, GidUsage[]> = {}
  for (const v of verticais) {
    const d = v._debug
    if (!d) continue
    const sheetMeta   = d.spreadsheetId       ?? ''
    const sheetGoogle = d.googleSpreadsheetId ?? d.spreadsheetId ?? ''
    if (d.metaGid) {
      const k = `${sheetMeta}::${d.metaGid}`
      gidMap[k] = [...(gidMap[k] ?? []), { vertical: v.nome, tipo: 'Meta' }]
    }
    for (const gid of d.googleGids ?? []) {
      const k = `${sheetGoogle}::${gid}`
      gidMap[k] = [...(gidMap[k] ?? []), { vertical: v.nome, tipo: 'Google' }]
    }
  }
  const crossConflicts = Object.entries(gidMap)
    .filter(([, usages]) => usages.length > 1)
    .map(([key, usages]) => ({ gid: key.split('::')[1], usages }))

  const hasAnyConflict = crossConflicts.length > 0 || verticais.some(v => v._debug?.gidConflict)

  return (
    <div className="rounded-xl overflow-hidden border font-mono text-xs"
      style={{ borderColor: hasAnyConflict ? '#ef4444' : '#374151', backgroundColor: '#0a0f1a' }}>
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full px-4 py-2 flex items-center justify-between transition hover:opacity-80"
        style={{ color: hasAnyConflict ? '#f87171' : '#6b7280' }}>
        <span>🔍 Debug — Configuração do Dashboard{hasAnyConflict ? ' ⚠️ CONFLITO DETECTADO' : ''}</span>
        <span className="text-[10px]">{open ? '▲ ocultar' : '▼ mostrar'}</span>
      </button>
      {open && (
        <div className="px-4 pb-4 pt-2 space-y-4 border-t" style={{ borderColor: '#1f2937' }}>

          {/* Conflitos cross-vertical */}
          {crossConflicts.length > 0 && (
            <div className="space-y-1">
              <div className="text-red-400 font-semibold">⚠️ GIDs duplicados entre verticais — dados possivelmente somados 2x:</div>
              {crossConflicts.map(({ gid, usages }) => (
                <div key={gid} className="pl-4 text-red-300">
                  GID {gid} → {usages.map(u => `${u.vertical} (${u.tipo})`).join(' + ')}
                </div>
              ))}
            </div>
          )}

          {/* Tabela de configuração por vertical */}
          <table className="w-full text-[11px]" style={{ borderCollapse: 'separate', borderSpacing: '0 2px' }}>
            <thead>
              <tr className="text-gray-600">
                <th className="text-left pr-3 pb-1 font-normal">Vertical</th>
                <th className="text-left pr-3 pb-1 font-normal">Meta GID</th>
                <th className="text-left pr-3 pb-1 font-normal">Meta Invest.</th>
                <th className="text-left pr-3 pb-1 font-normal">Google GIDs</th>
                <th className="text-left pr-3 pb-1 font-normal">Google Invest.</th>
                <th className="text-left pr-3 pb-1 font-normal">Leads GID</th>
                <th className="text-left pr-3 pb-1 font-normal">Stract …8</th>
                <th className="text-left pb-1 font-normal">Leads …8</th>
              </tr>
            </thead>
            <tbody>
              {verticais.map(v => {
                const d = v._debug
                if (!d) return (
                  <tr key={v.slug}>
                    <td className="text-gray-400 pr-3">{v.nome}</td>
                    <td colSpan={7} className="text-gray-600">(sem dados de debug)</td>
                  </tr>
                )
                const intraConflict = !!d.gidConflict
                const googleSpend = (d.googleGidBreakdown ?? []).reduce((s, g) => s + g.spend, 0)
                const hasGoogleSpend = (d.googleGidBreakdown ?? []).length > 0
                return (
                  <tr key={v.slug} style={{ color: intraConflict ? '#f87171' : '#9ca3af' }}>
                    <td className="pr-3 font-semibold" style={{ color: v.cor }}>{v.nome}</td>
                    <td className="pr-3">{d.metaGid ?? '—'}</td>
                    <td className="pr-3">{d.metaSpend != null ? fmtBRLDebug(d.metaSpend) : '—'}</td>
                    <td className="pr-3">{(d.googleGids ?? []).join(', ') || '—'}</td>
                    <td className="pr-3">{hasGoogleSpend ? fmtBRLDebug(googleSpend) : '—'}</td>
                    <td className="pr-3">{d.leadsGid ?? '—'}</td>
                    <td className="pr-3">{SHORT(d.spreadsheetId)}</td>
                    <td>{SHORT(d.leadsSpreadsheetId)}</td>
                  </tr>
                )
              })}
            </tbody>
          </table>

          {/* Avisos intra-vertical */}
          {verticais.filter(v => v._debug?.gidConflict).map(v => (
            <div key={v.slug} className="text-red-400">
              ⚠️ {v.nome}: {v._debug!.gidConflict}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

const fmtBRL = (n: number | null | undefined) =>
  n == null ? '—' : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const fmtNum = (n: number | null | undefined) =>
  n == null ? '—' : Math.round(n).toLocaleString('pt-BR')

function KpiBox({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="bg-card border border-edge rounded-xl p-4">
      <p className="text-xs text-faint mb-1">{label}</p>
      <p className="text-xl font-semibold text-ink">{value}</p>
      {sub && <p className="text-xs text-faint mt-0.5">{sub}</p>}
    </div>
  )
}

// Agrega todos os rows diários de todas as verticais em um único array por data
function aggregateAllRows(verticais: VerticalResult[]): DailyRow[] {
  const map = new Map<string, DailyRow>()
  for (const v of verticais) {
    for (const r of [...(v.meta?.rows ?? []), ...(v.google?.rows ?? [])]) {
      const e = map.get(r.date)
      if (e) {
        e.spend += r.spend; e.leads += r.leads; e.impressions += r.impressions
        e.linkClicks += r.linkClicks; e.pageViews += r.pageViews
      } else map.set(r.date, { ...r })
    }
  }
  return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date))
}

function sumTotals(verticais: VerticalResult[], src: 'meta' | 'google' | 'both'): Totals {
  let spend = 0, leads = 0, impressions = 0, reach = 0, linkClicks = 0, pageViews = 0, conversions = 0
  for (const v of verticais) {
    const sources = src === 'both' ? [v.meta, v.google] : src === 'meta' ? [v.meta] : [v.google]
    for (const s of sources) {
      if (!s) continue
      spend += s.totals.spend; leads += s.totals.leads; impressions += s.totals.impressions
      reach += s.totals.reach; linkClicks += s.totals.linkClicks; pageViews += s.totals.pageViews; conversions += s.totals.conversions
    }
  }
  const safeDiv = (a: number, b: number) => b > 0 ? a / b : null
  return {
    spend, leads, impressions, reach, linkClicks, pageViews, conversions,
    cpl: safeDiv(spend, leads), cpm: impressions > 0 ? (spend / impressions) * 1000 : null,
    ctr: safeDiv(linkClicks, impressions), cpc: safeDiv(spend, linkClicks),
    connectRate: safeDiv(pageViews, linkClicks), conversaoLP: safeDiv(leads, pageViews),
  }
}

interface Props {
  dashboard: Dashboard
  verticais: VerticalResult[]
  vendas?: VendasResult | null
}

export default function VisaoGeral({ dashboard, verticais, vendas }: Props) {
  if (verticais.length === 0) {
    return <div className="py-16 text-center text-faint text-sm">Nenhuma vertical configurada.</div>
  }

  const totals      = sumTotals(verticais, 'both')
  const metaTotals  = dashboard.tem_meta   ? sumTotals(verticais, 'meta')   : null
  const googleTotals = dashboard.tem_google ? sumTotals(verticais, 'google') : null
  const ambas = dashboard.tem_meta && dashboard.tem_google

  // Organic leads: from leads sheet, any vertical with leads configured
  const hasLeadsData    = verticais.some(v => v.leads !== null)
  const totalOrganico   = verticais.reduce((s, v) => s + (v.leads?.por_fonte.organico ?? 0), 0)
  const totalLeadsGeral = totals.leads + totalOrganico
  const cplGeral        = totalLeadsGeral > 0 ? totals.spend / totalLeadsGeral : null
  const leadsPagos      = totals.leads
  const cplPago         = leadsPagos > 0 ? totals.spend / leadsPagos : null

  // Chart data: one bar per date, stacked by vertical
  const allDates = Array.from(new Set(
    verticais.flatMap(v => [
      ...(v.meta?.rows.map(r => r.date)   ?? []),
      ...(v.google?.rows.map(r => r.date) ?? []),
    ])
  )).sort()

  const chartData = allDates.map(date => {
    const entry: Record<string, unknown> = { date: date.slice(5) }
    for (const v of verticais) {
      const meta   = v.meta?.rows.find(r => r.date === date)?.spend   ?? 0
      const google = v.google?.rows.find(r => r.date === date)?.spend ?? 0
      entry[v.slug] = meta + google
    }
    return entry
  })

  // Table rows per vertical
  const tableRows = verticais.map(v => {
    const metaSpend   = v.meta?.totals.spend   ?? 0
    const googleSpend = v.google?.totals.spend ?? 0
    const metaLeads   = v.meta?.totals.leads   ?? 0
    const googleLeads = v.google?.totals.leads ?? 0
    const totalSpend  = metaSpend  + googleSpend
    const totalLeads  = metaLeads  + googleLeads
    const cpl = totalLeads > 0 ? totalSpend / totalLeads : null
    return { v, metaSpend, googleSpend, totalSpend, metaLeads, googleLeads, totalLeads, cpl }
  }).sort((a, b) => b.totalSpend - a.totalSpend)

  const aggRows = aggregateAllRows(verticais)

  // ── Vendas / CAC / ROAS (só quando feature ativa) ───────────────────────────
  const showVendas  = dashboard.tem_vendas_tintim && vendas != null
  const vendasTotal    = vendas?.total ?? 0
  const vendasTrafego  = (vendas?.por_canal.meta ?? 0) + (vendas?.por_canal.google ?? 0)
  const faturamento    = vendas?.valor_total ?? 0
  const lucro          = faturamento - totals.spend
  const roas           = totals.spend > 0 ? faturamento / totals.spend : null
  const cacGeral       = vendasTotal   > 0 ? totals.spend / vendasTotal   : null
  const cacTrafego     = vendasTrafego > 0 ? totals.spend / vendasTrafego : null
  const fmtROAS        = (n: number | null) => n == null ? '—' : `${n.toFixed(2)}x`

  return (
    <div className="space-y-6">
      {/* KPI linha 1 — totais */}
      <div className={`grid gap-4 ${hasLeadsData ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5' : 'grid-cols-3'}`}>
        <KpiBox label="Invest. Total"     value={fmtBRL(totals.spend)} />
        <KpiBox label="Leads Total"       value={fmtNum(totalLeadsGeral)} />
        {hasLeadsData && (
          <KpiBox label="Leads Orgânicos" value={fmtNum(totalOrganico)} />
        )}
        <KpiBox label="CPL Geral"         value={fmtBRL(cplGeral)} />
        {hasLeadsData && (
          <KpiBox label="CPL Pago"        value={fmtBRL(cplPago)} />
        )}
      </div>

      {/* KPI linha 2 — por plataforma */}
      {ambas && (
        <div className="grid grid-cols-6 gap-3">
          <KpiBox label="Invest. Meta"   value={fmtBRL(metaTotals?.spend)} />
          <KpiBox label="Leads Meta"     value={fmtNum(metaTotals?.leads)} />
          <KpiBox label="CPL Meta"       value={fmtBRL(metaTotals?.cpl)} />
          <KpiBox label="Invest. Google" value={fmtBRL(googleTotals?.spend)} />
          <KpiBox label="Leads Google"   value={fmtNum(googleTotals?.leads)} />
          <KpiBox label="CPL Google"     value={fmtBRL(googleTotals?.cpl)} />
        </div>
      )}

      {/* KPI linha 3 — Vendas / Faturamento / Lucro / ROAS / CAC (opt-in) */}
      {showVendas && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <KpiBox label="Vendas"       value={fmtNum(vendasTotal)} />
          <KpiBox label="Faturamento"  value={fmtBRL(faturamento)} />
          <KpiBox label="Lucro"        value={fmtBRL(lucro)}
            sub={faturamento > 0 ? `${Math.round((lucro / faturamento) * 100)}% margem` : undefined} />
          <KpiBox label="ROAS"         value={fmtROAS(roas)} />
          <KpiBox label="CAC Geral"    value={fmtBRL(cacGeral)} />
          <KpiBox label="CAC Tráfego"  value={fmtBRL(cacTrafego)} />
        </div>
      )}

      {/* Temporal de Métricas — consolidado de todas as verticais */}
      <TemporalMetrics rows={aggRows} totals={totals} showConnectRate={dashboard.tem_meta} />

      {/* Stacked bar chart */}
      {chartData.length > 1 && (
        <div className="bg-card border border-edge rounded-xl p-4">
          <p className="text-xs font-medium text-faint mb-3">Investimento diário por vertical</p>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={chartData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f5f5f5" />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} />
              <YAxis tick={{ fontSize: 10 }} tickFormatter={(v: number) => `R$${Math.round(v / 1000)}k`} />
              <Tooltip {...RECHARTS_TOOLTIP} formatter={(v: unknown) => fmtBRL(typeof v === 'number' ? v : null)} />
              <Legend iconSize={8} wrapperStyle={{ fontSize: 11 }} />
              {verticais.map(v => (
                <Bar key={v.slug} dataKey={v.slug} stackId="a" fill={v.cor} name={v.nome} radius={[0, 0, 0, 0]} />
              ))}
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* ── CPL Diário por Vertical — gráfico de linhas ────────────────────── */}
      {(() => {
        const safeDiv = (a: number, b: number) => b > 0 ? a / b : null

        // Build per-day per-vertical spend+leads (meta + google combined)
        const dayVertMap: Record<string, Record<string, { spend: number; leads: number }>> = {}
        verticais.forEach(v => {
          ;[...(v.meta?.rows ?? []), ...(v.google?.rows ?? [])].forEach(r => {
            if (!dayVertMap[r.date]) dayVertMap[r.date] = {}
            const cur = dayVertMap[r.date][v.slug] ?? { spend: 0, leads: 0 }
            cur.spend += r.spend; cur.leads += r.leads
            dayVertMap[r.date][v.slug] = cur
          })
        })

        const days = Object.keys(dayVertMap).sort()
        if (days.length < 2) return null

        // Recharts data: one object per day, one key per vertical slug
        const lineData = days.map(d => {
          const point: Record<string, unknown> = { date: d.slice(5).replace('-', '/') }
          verticais.forEach(v => {
            const cell = dayVertMap[d][v.slug]
            point[v.slug] = cell ? safeDiv(cell.spend, cell.leads) : null
          })
          return point
        })

        return (
          <div className="bg-card border border-edge rounded-xl p-4">
            <p className="text-xs font-medium text-faint mb-3">CPL Diário por Vertical</p>
            <ResponsiveContainer width="100%" height={220}>
              <LineChart data={lineData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 10 }} tickFormatter={(v: number) => `R$${Math.round(v)}`} />
                <Tooltip
                  {...RECHARTS_TOOLTIP}
                  formatter={(val: unknown, name: unknown) => {
                    const v = typeof val === 'number' ? val : null
                    const label = verticais.find(vv => vv.slug === name)?.nome ?? String(name)
                    return [v != null ? fmtBRL(v) : '—', label]
                  }}
                />
                <Legend iconSize={8} wrapperStyle={{ fontSize: 11 }} formatter={(val: string) => verticais.find(v => v.slug === val)?.nome ?? val} />
                {verticais.map(v => (
                  <Line key={v.slug} type="monotone" dataKey={v.slug} stroke={v.cor} dot={false} strokeWidth={1.5} connectNulls={false} name={v.slug} />
                ))}
              </LineChart>
            </ResponsiveContainer>
          </div>
        )
      })()}

      {/* ── Pizzas: Leads e Investimento por Vertical ──────────────────────── */}
      {(() => {
        const pieDataLeads  = tableRows.filter(r => r.totalLeads > 0).map(r => ({ name: r.v.nome, value: r.totalLeads,  cor: r.v.cor }))
        const pieDataSpend  = tableRows.filter(r => r.totalSpend > 0).map(r => ({ name: r.v.nome, value: r.totalSpend, cor: r.v.cor }))
        if (pieDataLeads.length === 0 && pieDataSpend.length === 0) return null

        const totalLeadsPie = pieDataLeads.reduce((s, d) => s + d.value, 0)
        const totalSpendPie = pieDataSpend.reduce((s, d) => s + d.value, 0)

        function PieWithLegend({ title, data, total, fmt }: {
          title: string; data: typeof pieDataLeads; total: number; fmt: (n: number) => string
        }) {
          return (
            <div className="bg-card border border-edge rounded-xl p-4 flex-1">
              <p className="text-xs font-medium text-faint mb-3">{title}</p>
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={data} dataKey="value" cx="50%" cy="50%" innerRadius={45} outerRadius={70} paddingAngle={2}>
                    {data.map((d, i) => <Cell key={i} fill={d.cor} />)}
                  </Pie>
                  <Tooltip
                    {...RECHARTS_TOOLTIP}
                    formatter={(val: unknown, name: unknown) => {
                      const n = typeof val === 'number' ? val : 0
                      const pct = total > 0 ? `(${((n / total) * 100).toFixed(0)}%)` : ''
                      return [`${fmt(n)} ${pct}`, String(name)]
                    }}
                  />
                  <Legend iconSize={8} wrapperStyle={{ fontSize: 10 }} formatter={(val: string) => {
                    const d = data.find(dd => dd.name === val)
                    const pct = d && total > 0 ? ` ${((d.value / total) * 100).toFixed(0)}%` : ''
                    return `${val}${pct}`
                  }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )
        }

        return (
          <div className="flex gap-4">
            {pieDataLeads.length > 0 && (
              <PieWithLegend title="Leads por Vertical" data={pieDataLeads} total={totalLeadsPie} fmt={n => fmtNum(Math.round(n))} />
            )}
            {pieDataSpend.length > 0 && (
              <PieWithLegend title="Investimento por Vertical" data={pieDataSpend} total={totalSpendPie} fmt={fmtBRL} />
            )}
          </div>
        )
      })()}

      {/* Tabela por vertical */}
      <div className="bg-card border border-edge rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-edge text-faint">
                <th className="px-4 py-2.5 text-left font-medium">Vertical</th>
                {ambas && <>
                  <th className="px-3 py-2.5 text-right font-medium">Invest. Meta</th>
                  <th className="px-3 py-2.5 text-right font-medium">Invest. Google</th>
                </>}
                <th className="px-3 py-2.5 text-right font-medium">Invest. Total</th>
                {ambas && <>
                  <th className="px-3 py-2.5 text-right font-medium">Leads Meta</th>
                  <th className="px-3 py-2.5 text-right font-medium">Leads Google</th>
                </>}
                <th className="px-3 py-2.5 text-right font-medium">Leads Total</th>
                <th className="px-3 py-2.5 text-right font-medium">CPL</th>
              </tr>
            </thead>
            <tbody>
              {tableRows.map(row => (
                <tr key={row.v.slug} className="border-b border-edge hover:bg-elevated transition">
                  <td className="px-4 py-2.5">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: row.v.cor }} />
                      <span className="font-medium text-ink">{row.v.nome}</span>
                    </div>
                  </td>
                  {ambas && <>
                    <td className="px-3 py-2.5 text-right text-dim">{fmtBRL(row.metaSpend)}</td>
                    <td className="px-3 py-2.5 text-right text-dim">{fmtBRL(row.googleSpend)}</td>
                  </>}
                  <td className="px-3 py-2.5 text-right font-semibold text-ink">{fmtBRL(row.totalSpend)}</td>
                  {ambas && <>
                    <td className="px-3 py-2.5 text-right text-dim">{fmtNum(row.metaLeads)}</td>
                    <td className="px-3 py-2.5 text-right text-dim">{fmtNum(row.googleLeads)}</td>
                  </>}
                  <td className="px-3 py-2.5 text-right font-semibold text-ink">{fmtNum(row.totalLeads)}</td>
                  <td className="px-3 py-2.5 text-right text-dim">{fmtBRL(row.cpl)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-edge bg-canvas font-semibold text-xs">
                <td className="px-4 py-2.5 text-dim">TOTAL</td>
                {ambas && <>
                  <td className="px-3 py-2.5 text-right text-dim">{fmtBRL(metaTotals?.spend)}</td>
                  <td className="px-3 py-2.5 text-right text-dim">{fmtBRL(googleTotals?.spend)}</td>
                </>}
                <td className="px-3 py-2.5 text-right text-ink">{fmtBRL(totals.spend)}</td>
                {ambas && <>
                  <td className="px-3 py-2.5 text-right text-dim">{fmtNum(metaTotals?.leads)}</td>
                  <td className="px-3 py-2.5 text-right text-dim">{fmtNum(googleTotals?.leads)}</td>
                </>}
                <td className="px-3 py-2.5 text-right text-ink">{fmtNum(totals.leads)}</td>
                <td className="px-3 py-2.5 text-right text-ink">{fmtBRL(totals.cpl)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Vendas Tintim — só renderiza quando configurado e com dados */}
      {vendas !== undefined && vendas !== null && (
        <VendasPanel vendas={vendas} spendRows={aggRows} totalSpend={totals.spend} />
      )}

      {/* Painel de debug permanente — mostra config + conflitos entre verticais */}
      <DebugGeral verticais={verticais} />
    </div>
  )
}
