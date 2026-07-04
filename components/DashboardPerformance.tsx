'use client'

import { ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts'
import { useState } from 'react'
import type { DashboardAPIResponse, DailyRow, GroupedMetrics } from '@/types/dashboard'

function fmt(n: number, type: 'brl' | 'pct' | 'int' | 'dec' = 'brl'): string {
  if (!isFinite(n) || isNaN(n)) return '—'
  if (type === 'brl') return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 2 })
  if (type === 'pct') return (n * 100).toFixed(2) + '%'
  if (type === 'int') return n.toLocaleString('pt-BR')
  return n.toFixed(2)
}

function cplColor(cpl: number): string {
  if (cpl <= 0) return ''
  if (cpl < 25) return 'text-emerald-600'
  if (cpl < 50) return 'text-yellow-600'
  return 'text-red-600'
}

function cplBadge(cpl: number): string {
  if (cpl <= 0) return ''
  if (cpl < 25) return '🟢'
  if (cpl < 50) return '🟡'
  return '🔴'
}

interface KPICardProps { label: string; value: string; accent: string }
function KPICard({ label, value, accent }: KPICardProps) {
  return (
    <div className={`bg-white border border-gray-200 rounded-xl px-4 py-3 border-t-[3px]`} style={{ borderTopColor: accent }}>
      <p className="text-[11px] uppercase tracking-wide text-gray-400 font-medium mb-1">{label}</p>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
    </div>
  )
}

interface CreativosListProps { items: GroupedMetrics[]; label: string }
function CriativosList({ items, label }: CreativosListProps) {
  return (
    <div className="space-y-2">
      {items.slice(0, 5).map((item, i) => (
        <div key={i} className="flex items-center gap-3 bg-gray-50 rounded-lg px-3 py-2.5">
          <span className="text-sm">{cplBadge(item.cpl) || '⚪'}</span>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-800 truncate">{item.name || '(sem nome)'}</p>
          </div>
          <div className="flex gap-4 text-right flex-shrink-0">
            <div>
              <p className="text-xs text-gray-400">Invest.</p>
              <p className="text-sm font-semibold text-gray-800">{fmt(item.spend)}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400">Leads</p>
              <p className="text-sm font-semibold text-gray-800">{item.leads}</p>
            </div>
            <div>
              <p className="text-xs text-gray-400">CPL</p>
              <p className={`text-sm font-semibold ${cplColor(item.cpl)}`}>{fmt(item.cpl)}</p>
            </div>
          </div>
        </div>
      ))}
      {items.length === 0 && <p className="text-sm text-gray-400 text-center py-4">Nenhum dado de {label}.</p>}
    </div>
  )
}

interface Props {
  data: DashboardAPIResponse
}

export default function DashboardPerformance({ data }: Props) {
  const [criativosTab, setCriativosTab] = useState<'adset' | 'ad'>('adset')
  const { rows, totals, byAdset, byAd } = data

  const chartData = rows.map(r => ({
    date: r.date.slice(5),
    leads: r.leads,
    cpl: r.leads > 0 ? parseFloat((r.spend / r.leads).toFixed(2)) : 0,
    invest: parseFloat(r.spend.toFixed(2)),
  }))

  const tableRows = [...rows].sort((a, b) => b.date.localeCompare(a.date))

  return (
    <div className="space-y-6">
      {/* KPI Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <KPICard label="Investimento" value={fmt(totals.spend)}          accent="#ea580c" />
        <KPICard label="Leads"        value={fmt(totals.leads, 'int')}   accent="#3b82f6" />
        <KPICard label="CPL"          value={fmt(totals.cpl)}            accent="#3b82f6" />
        <KPICard label="Impressões"   value={fmt(totals.impressions, 'int')} accent="#8b5cf6" />
        <KPICard label="Cliques"      value={fmt(totals.linkClicks, 'int')} accent="#8b5cf6" />
        <KPICard label="Page Views"   value={fmt(totals.pageViews, 'int')} accent="#8b5cf6" />
        <KPICard label="CPM"          value={fmt(totals.cpm)}            accent="#06b6d4" />
        <KPICard label="CTR"          value={fmt(totals.ctr, 'pct')}    accent="#06b6d4" />
        <KPICard label="CPC"          value={fmt(totals.cpc)}            accent="#06b6d4" />
        <KPICard label="Connect Rate" value={fmt(totals.connectRate, 'pct')} accent="#10b981" />
        <KPICard label="Conv. LP"     value={fmt(totals.conversaoLP, 'pct')} accent="#10b981" />
      </div>

      {/* Gráfico */}
      {chartData.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-gray-800 mb-4">Evolução diária — Leads & CPL</h3>
          <ResponsiveContainer width="100%" height={260}>
            <ComposedChart data={chartData} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#9ca3af' }} />
              <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#9ca3af' }} />
              <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: '#ea580c' }} tickFormatter={v => `R$${v}`} />
              <Tooltip
                contentStyle={{ background: '#1f2937', border: 'none', borderRadius: 8, color: '#f9fafb', fontSize: 12 }}
                labelStyle={{ color: '#9ca3af' }}
              />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar yAxisId="left" dataKey="leads" name="Leads" fill="#3b82f6" fillOpacity={0.75} radius={[3,3,0,0]} />
              <Line yAxisId="right" dataKey="cpl" name="CPL (R$)" stroke="#ea580c" strokeWidth={2} dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Tabela */}
      {tableRows.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3 border-b border-gray-100">
            <h3 className="text-sm font-semibold text-gray-800">Evolução Diária</h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 text-[11px] text-gray-400 uppercase tracking-wide">
                  {['Data','Invest.','Leads','CPL','Impressões','Cliques','CTR','CPC','Connect','Conv. LP'].map(h => (
                    <th key={h} className="px-4 py-2.5 text-right first:text-left font-medium whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {tableRows.map((r, i) => {
                  const dayCpl       = r.leads > 0 ? r.spend / r.leads : 0
                  const dayCpm       = r.impressions > 0 ? (r.spend / r.impressions) * 1000 : 0
                  const dayCtr       = r.impressions > 0 ? r.linkClicks / r.impressions : 0
                  const dayCpc       = r.linkClicks > 0 ? r.spend / r.linkClicks : 0
                  const dayConnect   = r.linkClicks > 0 ? r.pageViews / r.linkClicks : 0
                  const dayConvLP    = r.pageViews > 0 ? r.leads / r.pageViews : 0
                  return (
                    <tr key={i} className="hover:bg-gray-50">
                      <td className="px-4 py-2 text-gray-600 tabular-nums">{r.date}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{fmt(r.spend)}</td>
                      <td className="px-4 py-2 text-right tabular-nums font-medium text-blue-700">{r.leads}</td>
                      <td className={`px-4 py-2 text-right tabular-nums font-medium ${cplColor(dayCpl)}`}>{fmt(dayCpl)}</td>
                      <td className="px-4 py-2 text-right tabular-nums text-gray-500">{fmt(r.impressions, 'int')}</td>
                      <td className="px-4 py-2 text-right tabular-nums text-gray-500">{fmt(r.linkClicks, 'int')}</td>
                      <td className="px-4 py-2 text-right tabular-nums text-gray-500">{fmt(dayCtr, 'pct')}</td>
                      <td className="px-4 py-2 text-right tabular-nums text-gray-500">{fmt(dayCpc)}</td>
                      <td className="px-4 py-2 text-right tabular-nums text-gray-500">{fmt(dayConnect, 'pct')}</td>
                      <td className="px-4 py-2 text-right tabular-nums text-gray-500">{fmt(dayConvLP, 'pct')}</td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr className="bg-gray-50 font-semibold text-orange-600">
                  <td className="px-4 py-2.5">TOTAL</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{fmt(totals.spend)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{totals.leads}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{fmt(totals.cpl)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{fmt(totals.impressions, 'int')}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{fmt(totals.linkClicks, 'int')}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{fmt(totals.ctr, 'pct')}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{fmt(totals.cpc)}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{fmt(totals.connectRate, 'pct')}</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{fmt(totals.conversaoLP, 'pct')}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* Criativos */}
      {(byAdset.length > 0 || byAd.length > 0) && (
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-gray-800">Criativos</h3>
            <div className="flex gap-1 bg-gray-100 rounded-lg p-1">
              <button onClick={() => setCriativosTab('adset')}
                className={`px-3 py-1 rounded-md text-xs font-medium transition ${criativosTab === 'adset' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'}`}>
                Por Conjunto
              </button>
              <button onClick={() => setCriativosTab('ad')}
                className={`px-3 py-1 rounded-md text-xs font-medium transition ${criativosTab === 'ad' ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'}`}>
                Por Criativo
              </button>
            </div>
          </div>
          <CriativosList items={criativosTab === 'adset' ? byAdset : byAd} label={criativosTab === 'adset' ? 'conjuntos' : 'criativos'} />
        </div>
      )}

      {rows.length === 0 && (
        <div className="bg-white border border-gray-200 rounded-xl py-16 text-center">
          <p className="text-gray-400 text-sm">Nenhum dado encontrado para o período selecionado.</p>
        </div>
      )}
    </div>
  )
}
