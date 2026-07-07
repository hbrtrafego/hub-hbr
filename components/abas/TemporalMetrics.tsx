'use client'

import { LineChart, Line, ResponsiveContainer, Tooltip } from 'recharts'
import { RECHARTS_TOOLTIP } from '@/components/ui/DarkTooltip'
import type { DailyRow, Totals } from '@/types/index'

const fmtBRL = (n: number | null | undefined) =>
  n == null ? '—' : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const fmtPct = (n: number | null | undefined) =>
  n == null ? '—' : `${(n * 100).toFixed(1)}%`

function ddmm(date: string): string {
  if (!date || date.length < 10) return date
  return `${date.slice(8)}/${date.slice(5, 7)}`
}

function SparkCard({ label, value, cor, sparkData, rows, fmtValue, firstDate, lastDate }: {
  label: string
  value: string
  cor: string
  sparkData: Array<{ date: string; v: number | null }>
  rows: DailyRow[]
  fmtValue: (n: number) => string
  firstDate: string
  lastDate: string
}) {
  return (
    // AJUSTE 1: fundo usa var(--card) (mesmo dos outros cards), não #0F1623 (cor da sidebar)
    <div className="rounded-xl p-3 flex flex-col gap-1.5 bg-card" style={{ borderLeft: `3px solid ${cor}` }}>
      <p className="text-[10px] uppercase tracking-wider font-semibold text-faint">{label}</p>
      <p className="text-base font-bold leading-tight" style={{ color: cor }}>{value}</p>
      <div>
        {/* AJUSTE 2: Tooltip dark reutilizando RECHARTS_TOOLTIP */}
        <ResponsiveContainer width="100%" height={36}>
          <LineChart data={sparkData} margin={{ top: 2, right: 2, left: 2, bottom: 2 }}>
            <Tooltip
              {...RECHARTS_TOOLTIP}
              formatter={(val: unknown) => {
                const n = typeof val === 'number' ? val : null
                return n != null ? [fmtValue(n), label] : ['—', label]
              }}
              labelFormatter={(lbl: unknown) => String(lbl || '')}
            />
            <Line type="monotone" dataKey="v" stroke={cor} dot={false} strokeWidth={1.5} connectNulls={false} />
          </LineChart>
        </ResponsiveContainer>
        <div className="flex justify-between mt-0.5" style={{ fontSize: 9, color: 'var(--text-faint)' }}>
          <span>{firstDate}</span>
          <span>{lastDate}</span>
        </div>
      </div>
    </div>
  )
}

interface Props {
  rows: DailyRow[]
  totals: Totals
  showConnectRate?: boolean
}

export default function TemporalMetrics({ rows, totals, showConnectRate = true }: Props) {
  if (rows.length < 2) return null

  const firstDate = ddmm(rows[0].date)
  const lastDate  = ddmm(rows[rows.length - 1].date)

  // Spark data includes date label for tooltip
  const spark = (fn: (r: DailyRow) => number | null) =>
    rows.map(r => ({ date: ddmm(r.date), v: fn(r) }))

  const metrics = [
    {
      label: 'CPM',
      value: fmtBRL(totals.cpm),
      cor:   '#3b82f6',
      fmt:   fmtBRL,
      data:  spark(r => r.impressions > 0 ? (r.spend / r.impressions) * 1000 : null),
    },
    {
      label: 'CTR',
      value: fmtPct(totals.ctr),
      cor:   '#10b981',
      fmt:   fmtPct,
      data:  spark(r => r.impressions > 0 ? r.linkClicks / r.impressions : null),
    },
    {
      label: 'CPC',
      value: fmtBRL(totals.cpc),
      cor:   '#f97316',
      fmt:   fmtBRL,
      data:  spark(r => r.linkClicks > 0 ? r.spend / r.linkClicks : null),
    },
    ...(showConnectRate ? [{
      label: 'Connect Rate',
      value: fmtPct(totals.connectRate),
      cor:   '#8b5cf6',
      fmt:   fmtPct,
      data:  spark(r => r.linkClicks > 0 ? r.pageViews / r.linkClicks : null),
    }] : []),
    {
      label: 'Conv. LP',
      value: fmtPct(totals.conversaoLP),
      cor:   '#06b6d4',
      fmt:   fmtPct,
      data:  spark(r => r.pageViews > 0 ? r.leads / r.pageViews : null),
    },
    {
      label: 'CPL',
      value: fmtBRL(totals.cpl),
      cor:   '#ef4444',
      fmt:   fmtBRL,
      data:  spark(r => r.leads > 0 ? r.spend / r.leads : null),
    },
  ]

  const cols = metrics.length === 6 ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'

  return (
    <div>
      <p className="text-xs font-medium text-faint mb-2">Temporal de Métricas</p>
      <div className={`grid gap-3 ${cols}`}>
        {metrics.map(m => (
          <SparkCard
            key={m.label}
            label={m.label}
            value={m.value}
            cor={m.cor}
            sparkData={m.data}
            rows={rows}
            fmtValue={m.fmt}
            firstDate={firstDate}
            lastDate={lastDate}
          />
        ))}
      </div>
    </div>
  )
}
