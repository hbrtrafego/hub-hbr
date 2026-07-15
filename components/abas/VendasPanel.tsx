'use client'

import { useState } from 'react'
import { RECHARTS_TOOLTIP } from '@/components/ui/DarkTooltip'
import {
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend,
} from 'recharts'
import type { VendasResult, VendaRow, DailyRow } from '@/types/index'

const fmtBRL  = (n: number | null | undefined) =>
  n == null ? '—' : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const fmtNum  = (n: number | null | undefined) =>
  n == null ? '—' : Math.round(n).toLocaleString('pt-BR')
const fmtROAS = (n: number | null | undefined) =>
  n == null ? '—' : `${n.toFixed(2)}x`
const fmtK    = (n: number) =>
  Math.abs(n) >= 1000 ? `R$${(n / 1000).toFixed(1)}k` : `R$${Math.round(n)}`

const CANAL_CORES: Record<string, string> = { meta: '#3b82f6', google: '#22c55e', organico: '#9ca3af' }
const CANAL_LABELS: Record<string, string> = { meta: 'Meta Ads', google: 'Google Ads', organico: 'Orgânico' }

function KpiCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="bg-card border border-edge rounded-xl p-4">
      <p className="text-xs text-faint mb-1">{label}</p>
      <p className="text-xl font-semibold text-ink">{value}</p>
      {sub && <p className="text-xs text-faint mt-0.5">{sub}</p>}
    </div>
  )
}

// ── Helpers de agregação ───────────────────────────────────────────────────────

type DayData = { date: string; vendas: number; faturamento: number; spend: number; lucro: number; roas: number | null }

function buildDailyData(vendaRows: VendaRow[], spendRows: DailyRow[]): DayData[] {
  const vendasMap = new Map<string, { count: number; fat: number }>()
  for (const r of vendaRows) {
    const date = r.dataVenda || r.data
    if (!date) continue
    const cur = vendasMap.get(date) ?? { count: 0, fat: 0 }
    cur.count++
    cur.fat += r.valor ?? 0
    vendasMap.set(date, cur)
  }
  const spendMap = new Map<string, number>()
  for (const r of spendRows) {
    spendMap.set(r.date, (spendMap.get(r.date) ?? 0) + r.spend)
  }
  const allDates = Array.from(new Set([...Array.from(vendasMap.keys()), ...Array.from(spendMap.keys())]))
  return allDates.sort().map(date => {
    const v    = vendasMap.get(date)
    const spend = spendMap.get(date) ?? 0
    const fat   = v?.fat ?? 0
    return { date, vendas: v?.count ?? 0, faturamento: fat, spend, lucro: fat - spend, roas: spend > 0 ? fat / spend : null }
  })
}

function getWeekStart(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00')
  const day = d.getDay()
  d.setDate(d.getDate() - (day === 0 ? 6 : day - 1))
  return d.toISOString().slice(0, 10)
}

function buildWeeklyData(daily: DayData[]): DayData[] {
  const map = new Map<string, { vendas: number; faturamento: number; spend: number }>()
  for (const d of daily) {
    const w   = getWeekStart(d.date)
    const cur = map.get(w) ?? { vendas: 0, faturamento: 0, spend: 0 }
    cur.vendas      += d.vendas
    cur.faturamento += d.faturamento
    cur.spend       += d.spend
    map.set(w, cur)
  }
  return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b)).map(([week, v]) => ({
    date:        week.slice(5),
    vendas:      v.vendas,
    faturamento: v.faturamento,
    spend:       v.spend,
    lucro:       v.faturamento - v.spend,
    roas:        v.spend > 0 ? v.faturamento / v.spend : null,
  }))
}

// ── Gráfico de Evolução ────────────────────────────────────────────────────────

function EvolucaoCharts({ data, totalSpend }: { data: DayData[]; totalSpend: number }) {
  if (data.length < 2) return (
    <div className="py-6 text-center text-faint text-xs">Dados insuficientes para o gráfico.</div>
  )

  const hasSpend = totalSpend > 0

  return (
    <div className="space-y-4">
      {/* Chart 1 — Vendas + Faturamento */}
      <div className="bg-card border border-edge rounded-xl p-4">
        <p className="text-xs font-medium text-faint mb-3">Vendas e Faturamento</p>
        <ResponsiveContainer width="100%" height={200}>
          <ComposedChart data={data} margin={{ top: 4, right: 48, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
            <XAxis dataKey="date" tick={{ fontSize: 10 }} />
            <YAxis yAxisId="left"  tick={{ fontSize: 10 }} allowDecimals={false} />
            <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} tickFormatter={fmtK} />
            <Tooltip {...RECHARTS_TOOLTIP} formatter={(val: unknown, name: unknown) => {
              const n = typeof val === 'number' ? val : null
              return name === 'Vendas' ? fmtNum(n) : fmtBRL(n)
            }} />
            <Bar  yAxisId="left"  dataKey="vendas"      fill="#6366f1" radius={[3,3,0,0]} name="Vendas" />
            <Line yAxisId="right" dataKey="faturamento" stroke="#10b981" dot={false} type="monotone" name="Faturamento" strokeWidth={2} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Chart 2 — Lucro + ROAS (só se houver spend) */}
      {hasSpend && (
        <div className="bg-card border border-edge rounded-xl p-4">
          <p className="text-xs font-medium text-faint mb-3">Lucro e ROAS</p>
          <ResponsiveContainer width="100%" height={200}>
            <ComposedChart data={data} margin={{ top: 4, right: 48, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="date" tick={{ fontSize: 10 }} />
              <YAxis yAxisId="left"  tick={{ fontSize: 10 }} tickFormatter={fmtK} />
              <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} tickFormatter={v => `${(v as number).toFixed(1)}x`} />
              <Tooltip {...RECHARTS_TOOLTIP} formatter={(val: unknown, name: unknown) => {
                const n = typeof val === 'number' ? val : null
                return name === 'ROAS' ? fmtROAS(n) : fmtBRL(n)
              }} />
              <Bar  yAxisId="left"  dataKey="lucro" radius={[3,3,0,0]} name="Lucro">
                {data.map((d, i) => <Cell key={i} fill={d.lucro >= 0 ? '#10b981' : '#f87171'} />)}
              </Bar>
              <Line yAxisId="right" dataKey="roas" stroke="#f97316" dot={false} type="monotone" name="ROAS" strokeWidth={2} connectNulls={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  )
}

// ── Componente principal ───────────────────────────────────────────────────────

interface Props {
  vendas:     VendasResult
  spendRows:  DailyRow[]
  totalSpend: number
}

export default function VendasPanel({ vendas, spendRows, totalSpend }: Props) {
  const { rows, total, valor_total, ticket_medio, por_canal, valor_por_canal } = vendas
  const [granularity, setGranularity] = useState<'diario' | 'semanal'>('diario')

  const dailyData  = buildDailyData(rows, spendRows)
  const weeklyData = buildWeeklyData(dailyData)
  const chartData  = granularity === 'diario' ? dailyData : weeklyData

  const trafegoCount = por_canal.meta + por_canal.google

  const pieData = (['meta', 'google', 'organico'] as const)
    .filter(c => por_canal[c] > 0)
    .map(c => ({ name: CANAL_LABELS[c], value: por_canal[c], cor: CANAL_CORES[c] }))

  return (
    <div className="space-y-5">
      {/* Divider */}
      <div className="flex items-center gap-3 pt-2">
        <div className="h-px flex-1 bg-edge" />
        <span className="text-xs font-semibold text-faint uppercase tracking-widest">Vendas (Tintim)</span>
        <div className="h-px flex-1 bg-edge" />
      </div>

      {total === 0 ? (
        <div className="py-8 text-center text-faint text-sm">Nenhuma venda registrada no período.</div>
      ) : (
        <>
          {/* KPI cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            <KpiCard label="Total de Vendas"    value={fmtNum(total)} />
            <KpiCard label="Faturamento"        value={fmtBRL(valor_total)} />
            <KpiCard label="Ticket Médio"       value={fmtBRL(ticket_medio)} />
            <KpiCard label="Vendas Tráfego"     value={fmtNum(trafegoCount)}
              sub={total > 0 ? `${Math.round((trafegoCount / total) * 100)}%` : undefined} />
            <KpiCard label="Vendas Orgânicas"   value={fmtNum(por_canal.organico)}
              sub={total > 0 ? `${Math.round((por_canal.organico / total) * 100)}%` : undefined} />
          </div>

          {/* Gráficos de evolução */}
          <div className="bg-card border border-edge rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-4 pt-4 pb-0">
              <p className="text-xs font-medium text-faint">Evolução de Vendas</p>
              <div className="flex gap-1">
                {(['diario', 'semanal'] as const).map(g => (
                  <button key={g} onClick={() => setGranularity(g)}
                    className={`px-3 py-1 text-xs rounded-lg transition font-medium ${
                      granularity === g ? 'bg-elevated text-ink' : 'text-faint hover:text-dim'
                    }`}>
                    {g === 'diario' ? 'Diário' : 'Semanal'}
                  </button>
                ))}
              </div>
            </div>
            <div className="p-4">
              <EvolucaoCharts data={chartData} totalSpend={totalSpend} />
            </div>
          </div>

          {/* Pizza + valor por canal */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pieData.length > 0 && (
              <div className="bg-card border border-edge rounded-xl p-4">
                <p className="text-xs font-medium text-faint mb-3">Vendas por origem</p>
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart>
                    <Pie data={pieData} dataKey="value" cx="50%" cy="50%" innerRadius={45} outerRadius={70} paddingAngle={2}>
                      {pieData.map((d, i) => <Cell key={i} fill={d.cor} />)}
                    </Pie>
                    <Tooltip {...RECHARTS_TOOLTIP} formatter={(val: unknown, name: unknown) => {
                      const n = typeof val === 'number' ? val : 0
                      const pct = total > 0 ? ` (${Math.round((n / total) * 100)}%)` : ''
                      return [`${fmtNum(n)}${pct}`, String(name)]
                    }} />
                    <Legend iconSize={8} wrapperStyle={{ fontSize: 11 }} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}

            <div className="bg-card border border-edge rounded-xl p-4 space-y-3">
              <p className="text-xs font-medium text-faint mb-1">Faturamento por origem</p>
              {(['meta', 'google', 'organico'] as const).map(c => (
                por_canal[c] > 0 ? (
                  <div key={c} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: CANAL_CORES[c] }} />
                      <span className="text-sm text-dim">{CANAL_LABELS[c]}</span>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-medium text-ink">{fmtBRL(valor_por_canal[c])}</p>
                      <p className="text-xs text-faint">{fmtNum(por_canal[c])} venda{por_canal[c] !== 1 ? 's' : ''}</p>
                    </div>
                  </div>
                ) : null
              ))}
            </div>
          </div>

          {/* Tabela de vendas */}
          {rows.length > 0 && (
            <div className="bg-card border border-edge rounded-xl overflow-hidden">
              <div className="flex items-center justify-between px-4 pt-4 pb-2">
                <p className="text-xs font-medium text-faint">Registros de venda</p>
                {total > 500 && <p className="text-xs text-faint">Exibindo 500 de {total.toLocaleString('pt-BR')}</p>}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-edge text-faint">
                      <th className="px-4 py-2 text-left font-medium">Nome</th>
                      <th className="px-4 py-2 text-left font-medium">Telefone</th>
                      <th className="px-4 py-2 text-right font-medium">Valor</th>
                      <th className="px-4 py-2 text-left font-medium">Data Venda</th>
                      <th className="px-4 py-2 text-left font-medium">Origem</th>
                      <th className="px-4 py-2 text-left font-medium">Campanha</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((r, i) => (
                      <tr key={i} className="border-b border-edge hover:bg-elevated transition">
                        <td className="px-4 py-2 text-ink max-w-[140px] truncate" title={r.nome}>{r.nome || '—'}</td>
                        <td className="px-4 py-2 text-dim">{r.telefone || '—'}</td>
                        <td className="px-4 py-2 text-right font-medium text-ink">{fmtBRL(r.valor)}</td>
                        <td className="px-4 py-2 text-dim whitespace-nowrap">{r.dataVenda || r.data || '—'}</td>
                        <td className="px-4 py-2">
                          <span className={`px-1.5 py-0.5 rounded text-xs font-medium ${
                            r.canal === 'meta'   ? 'bg-accent/10 text-accent' :
                            r.canal === 'google' ? 'bg-green-500/10 text-green-400' :
                                                   'bg-elevated text-faint'
                          }`}>
                            {CANAL_LABELS[r.canal]}
                          </span>
                        </td>
                        <td className="px-4 py-2 text-faint max-w-[180px] truncate" title={r.campanha || r.utm_campaign}>
                          {r.campanha || r.utm_campaign || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}
