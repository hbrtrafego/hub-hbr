'use client'

import type { DashboardDataResponse, VerticalResult, Totals } from '@/types/index'

const fmtBRL = (n: number | null | undefined) => n == null ? '—' : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const fmtNum = (n: number | null | undefined) => n == null ? '—' : Math.round(n).toLocaleString('pt-BR')
const fmtPct = (n: number | null | undefined) => n == null ? '—' : `${(n * 100).toFixed(1)}%`

function calcCombined(v: VerticalResult, dates?: string[]): Totals {
  const rows = [
    ...(v.meta?.rows   ?? []),
    ...(v.google?.rows ?? []),
  ].filter(r => !dates || dates.includes(r.date))

  const spend       = rows.reduce((s, r) => s + r.spend, 0)
  const leads       = rows.reduce((s, r) => s + r.leads, 0)
  const impressions = rows.reduce((s, r) => s + r.impressions, 0)
  const reach       = rows.reduce((s, r) => s + r.reach, 0)
  const linkClicks  = rows.reduce((s, r) => s + r.linkClicks, 0)
  const pageViews   = rows.reduce((s, r) => s + r.pageViews, 0)
  const conversions = rows.reduce((s, r) => s + r.conversions, 0)
  const safeDiv = (a: number, b: number) => b > 0 ? a / b : null
  return {
    spend, leads, impressions, reach, linkClicks, pageViews, conversions,
    cpl: safeDiv(spend, leads), cpm: impressions > 0 ? (spend / impressions) * 1000 : null,
    ctr: safeDiv(linkClicks, impressions), cpc: safeDiv(spend, linkClicks),
    connectRate: safeDiv(pageViews, linkClicks), conversaoLP: safeDiv(leads, pageViews),
  }
}

// Extract the last N distinct dates with spend > 0 from a vertical result
function getActiveDates(v: VerticalResult): string[] {
  const dates = new Set<string>()
  for (const src of [v.meta?.rows, v.google?.rows]) {
    for (const r of src ?? []) {
      if (r.spend > 0 && r.date) dates.add(r.date)
    }
  }
  return Array.from(dates).sort()
}

type MetricDef = { key: keyof Totals; label: string; fmt: (n: number | null | undefined) => string; goodIfLower?: boolean }

const METRICS: MetricDef[] = [
  { key: 'spend',        label: 'Investimento',    fmt: fmtBRL,  goodIfLower: false },
  { key: 'leads',        label: 'Leads',           fmt: fmtNum,  goodIfLower: false },
  { key: 'cpl',         label: 'CPL',             fmt: fmtBRL,  goodIfLower: true  },
  { key: 'cpm',         label: 'CPM',             fmt: fmtBRL,  goodIfLower: true  },
  { key: 'ctr',         label: 'CTR',             fmt: fmtPct,  goodIfLower: false },
  { key: 'cpc',         label: 'CPC',             fmt: fmtBRL,  goodIfLower: true  },
  { key: 'connectRate', label: 'Connect Rate',    fmt: fmtPct,  goodIfLower: false },
  { key: 'conversaoLP', label: 'Conv. LP',        fmt: fmtPct,  goodIfLower: false },
]

function Pill({ pct, goodIfLower }: { pct: number | null; goodIfLower?: boolean }) {
  if (pct == null) return <span className="text-faint">—</span>
  const isUp  = pct > 0
  const isGood = goodIfLower ? !isUp : isUp
  const color = isGood ? 'text-emerald-400 bg-emerald-500/10' : 'text-red-400 bg-red-500/10'
  const arrow = isUp ? '▲' : '▼'
  return (
    <span className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-xs font-medium ${color}`}>
      {arrow} {Math.abs(pct).toFixed(0)}%
    </span>
  )
}

interface Props {
  data: DashboardDataResponse
}

export default function Comparativos({ data }: Props) {
  const { verticais } = data

  if (verticais.length === 0) {
    return <div className="py-16 text-center text-faint text-sm">Nenhuma vertical com dados.</div>
  }

  // ── SEÇÃO 1: Comparativo entre verticais ──────────────────────────────────
  const allTotals: Record<string, Totals> = {}
  for (const v of verticais) {
    allTotals[v.slug] = calcCombined(v)
  }

  // For each metric, find best/worst vertical
  function getBestWorst(metricKey: keyof Totals, goodIfLower = false): { best: string; worst: string } {
    const values = verticais.map(v => ({ slug: v.slug, val: allTotals[v.slug][metricKey] as number | null }))
      .filter(x => x.val != null && x.val > 0)
    if (values.length < 2) return { best: '', worst: '' }
    const sorted = values.sort((a, b) => (a.val! - b.val!))
    return goodIfLower
      ? { best: sorted[0].slug, worst: sorted[sorted.length - 1].slug }
      : { best: sorted[sorted.length - 1].slug, worst: sorted[0].slug }
  }

  // ── SEÇÃO 2: Evolução semanal por vertical ────────────────────────────────
  const weeklyData = verticais.map(v => {
    const activeDates = getActiveDates(v)
    const n = activeDates.length
    // semana atual = últimos 7 dias com spend; semana anterior = 7 anteriores
    const semanaAtualDates     = activeDates.slice(Math.max(n - 7, 0))
    const semanaAnteriorDates  = activeDates.slice(Math.max(n - 14, 0), Math.max(n - 7, 0))

    const atual    = calcCombined(v, semanaAtualDates)
    const anterior = calcCombined(v, semanaAnteriorDates.length > 0 ? semanaAnteriorDates : undefined)

    return { v, atual, anterior }
  })

  function pctChange(cur: number | null, prev: number | null): number | null {
    if (cur == null || prev == null || prev === 0) return null
    return ((cur - prev) / prev) * 100
  }

  return (
    <div className="space-y-8">
      {/* SEÇÃO 1 */}
      <div>
        <h3 className="text-sm font-semibold text-dim mb-4">Comparativo entre verticais</h3>
        <div className="bg-card border border-edge rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-edge text-faint">
                  <th className="px-4 py-2.5 text-left font-medium w-36">Métrica</th>
                  {verticais.map(v => (
                    <th key={v.slug} className="px-4 py-2.5 text-right font-medium">
                      <div className="flex items-center justify-end gap-1.5">
                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: v.cor }} />
                        {v.nome}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {METRICS.map(m => {
                  const { best, worst } = getBestWorst(m.key, m.goodIfLower)
                  return (
                    <tr key={m.key} className="border-b border-edge">
                      <td className="px-4 py-2.5 text-faint font-medium">{m.label}</td>
                      {verticais.map(v => {
                        const val = allTotals[v.slug][m.key] as number | null
                        const isBest  = best  === v.slug && val != null && val > 0
                        const isWorst = worst === v.slug && val != null && val > 0
                        return (
                          <td key={v.slug} className={`px-4 py-2.5 text-right font-medium ${isBest ? 'text-emerald-400' : isWorst ? 'text-red-400' : 'text-dim'}`}>
                            {m.fmt(val)}
                          </td>
                        )
                      })}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* SEÇÃO 2 */}
      <div>
        <h3 className="text-sm font-semibold text-dim mb-4">Evolução semanal por vertical</h3>
        <div className="space-y-4">
          {weeklyData.map(({ v, atual, anterior }) => (
            <div key={v.slug} className="bg-card border border-edge rounded-xl overflow-hidden">
              <div className="flex items-center gap-2 px-4 py-3 border-b border-edge">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: v.cor }} />
                <span className="text-sm font-semibold text-ink">{v.nome}</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-edge text-faint">
                      <th className="px-4 py-2 text-left font-medium">Métrica</th>
                      <th className="px-4 py-2 text-right font-medium">Semana Atual</th>
                      <th className="px-4 py-2 text-right font-medium">Sem. Anterior</th>
                      <th className="px-4 py-2 text-right font-medium">Variação</th>
                    </tr>
                  </thead>
                  <tbody>
                    {METRICS.map(m => {
                      const curVal  = atual[m.key]    as number | null
                      const prevVal = anterior[m.key] as number | null
                      const pct     = pctChange(curVal, prevVal)
                      return (
                        <tr key={m.key} className="border-b border-edge hover:bg-elevated transition">
                          <td className="px-4 py-2 text-faint">{m.label}</td>
                          <td className="px-4 py-2 text-right font-medium text-ink">{m.fmt(curVal)}</td>
                          <td className="px-4 py-2 text-right text-faint">{m.fmt(prevVal)}</td>
                          <td className="px-4 py-2 text-right"><Pill pct={pct} goodIfLower={m.goodIfLower} /></td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
