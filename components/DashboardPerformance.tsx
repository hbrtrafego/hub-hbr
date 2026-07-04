'use client'

import { useState } from 'react'
import { ComposedChart, Bar, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts'
import type { DashboardAPIResponse, GroupedMetrics } from '@/types/dashboard'

function fmt(n: number | null, type: 'brl' | 'pct' | 'int' | 'dec' | 'x' = 'brl'): string {
  if (n === null || n === undefined || !isFinite(n) || isNaN(n)) return '—'
  if (type === 'brl') return n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 2 })
  if (type === 'pct') return (n * 100).toFixed(2) + '%'
  if (type === 'int') return Math.round(n).toLocaleString('pt-BR')
  if (type === 'x')   return n.toFixed(2) + 'x'
  return n.toFixed(2)
}

function costColor(cpl: number | null): string {
  if (cpl === null || cpl <= 0) return ''
  if (cpl < 25) return 'text-emerald-600'
  if (cpl < 50) return 'text-yellow-600'
  return 'text-red-600'
}
function costBadge(cpl: number | null): string {
  if (cpl === null || cpl <= 0) return ''
  if (cpl < 25) return '🟢'
  if (cpl < 50) return '🟡'
  return '🔴'
}

interface KPICardProps { label: string; value: string; cor: string }
function KPICard({ label, value, cor }: KPICardProps) {
  return (
    <div className="bg-white border border-gray-200 rounded-xl px-4 py-3" style={{ borderTop: `3px solid ${cor}` }}>
      <p className="text-[11px] uppercase tracking-wide text-gray-400 font-medium mb-1">{label}</p>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
    </div>
  )
}

interface CreativosListProps { items: GroupedMetrics[]; label: string; objetivo: 'leads' | 'vendas' }
function CriativosList({ items, label, objetivo }: CreativosListProps) {
  const cost = objetivo === 'leads' ? 'cpl' : 'cpa'
  const volume = objetivo === 'leads' ? 'leads' : 'conversions'
  const costLabel = objetivo === 'leads' ? 'CPL' : 'CPA'
  const volLabel  = objetivo === 'leads' ? 'Leads' : 'Vendas'

  return (
    <div className="space-y-2">
      {items.slice(0, 5).map((item, i) => (
        <div key={i} className="flex items-center gap-3 bg-gray-50 rounded-lg px-3 py-2.5">
          <span className="text-sm">{costBadge(item[cost]) || '⚪'}</span>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-800 truncate">{item.name || '(sem nome)'}</p>
          </div>
          <div className="flex gap-4 text-right flex-shrink-0">
            <div><p className="text-xs text-gray-400">Invest.</p><p className="text-sm font-semibold text-gray-800">{fmt(item.spend)}</p></div>
            <div><p className="text-xs text-gray-400">{volLabel}</p><p className="text-sm font-semibold text-gray-800">{item[volume]}</p></div>
            <div><p className="text-xs text-gray-400">{costLabel}</p><p className={`text-sm font-semibold ${costColor(item[cost])}`}>{fmt(item[cost])}</p></div>
          </div>
        </div>
      ))}
      {items.length === 0 && <p className="text-sm text-gray-400 text-center py-4">Nenhum dado de {label}.</p>}
    </div>
  )
}

interface Props { data: DashboardAPIResponse; cor: string }

export default function DashboardPerformance({ data, cor }: Props) {
  const [criativosTab, setCriativosTab] = useState<'adset' | 'ad'>('adset')
  const { rows, totals, byAdset, byAd, objetivo } = data
  const isLeads = objetivo === 'leads'

  const chartData = rows.map(r => ({
    date: r.date.slice(5),
    volume: isLeads ? r.leads : r.conversions,
    custo: isLeads
      ? (r.leads > 0 ? parseFloat((r.spend / r.leads).toFixed(2)) : 0)
      : (r.conversions > 0 ? parseFloat((r.spend / r.conversions).toFixed(2)) : 0),
    invest: parseFloat(r.spend.toFixed(2)),
  }))

  const tableRows = [...rows].sort((a, b) => b.date.localeCompare(a.date))

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
        <KPICard label="Investimento"  value={fmt(totals.spend)}            cor={cor} />
        {isLeads ? (
          <>
            <KPICard label="Leads"        value={fmt(totals.leads, 'int')}   cor={cor} />
            <KPICard label="CPL"          value={fmt(totals.cpl)}            cor={cor} />
            <KPICard label="Impressões"   value={fmt(totals.impressions, 'int')} cor={cor} />
            <KPICard label="Cliques"      value={fmt(totals.linkClicks, 'int')} cor={cor} />
            <KPICard label="Page Views"   value={fmt(totals.pageViews, 'int')} cor={cor} />
            <KPICard label="CPM"          value={fmt(totals.cpm)}            cor={cor} />
            <KPICard label="CTR"          value={fmt(totals.ctr, 'pct')}    cor={cor} />
            <KPICard label="CPC"          value={fmt(totals.cpc)}            cor={cor} />
            <KPICard label="Connect Rate" value={fmt(totals.connectRate, 'pct')} cor={cor} />
            <KPICard label="Conv. LP"     value={fmt(totals.conversaoLP, 'pct')} cor={cor} />
          </>
        ) : (
          <>
            <KPICard label="Vendas"       value={fmt(totals.conversions, 'int')} cor={cor} />
            <KPICard label="CPA"          value={fmt(totals.cpa)}            cor={cor} />
            <KPICard label="ROAS"         value={fmt(totals.roas, 'x')}     cor={cor} />
            <KPICard label="Impressões"   value={fmt(totals.impressions, 'int')} cor={cor} />
            <KPICard label="Cliques"      value={fmt(totals.linkClicks, 'int')} cor={cor} />
            <KPICard label="CPM"          value={fmt(totals.cpm)}            cor={cor} />
            <KPICard label="CTR"          value={fmt(totals.ctr, 'pct')}    cor={cor} />
            <KPICard label="CPC"          value={fmt(totals.cpc)}            cor={cor} />
          </>
        )}
      </div>

      {/* Gráfico */}
      {chartData.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-xl p-5">
          <h3 className="text-sm font-semibold text-gray-800 mb-4">
            Evolução diária — {isLeads ? 'Leads & CPL' : 'Vendas & CPA'}
          </h3>
          <ResponsiveContainer width="100%" height={260}>
            <ComposedChart data={chartData} margin={{ top: 4, right: 16, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#9ca3af' }} />
              <YAxis yAxisId="left" tick={{ fontSize: 11, fill: '#9ca3af' }} />
              <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: '#ea580c' }} tickFormatter={v => `R$${v}`} />
              <Tooltip contentStyle={{ background: '#1f2937', border: 'none', borderRadius: 8, color: '#f9fafb', fontSize: 12 }} labelStyle={{ color: '#9ca3af' }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Bar yAxisId="left" dataKey="volume" name={isLeads ? 'Leads' : 'Vendas'} fill={cor} fillOpacity={0.75} radius={[3,3,0,0]} />
              <Line yAxisId="right" dataKey="custo" name={isLeads ? 'CPL (R$)' : 'CPA (R$)'} stroke="#ea580c" strokeWidth={2} dot={false} />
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
                  {(isLeads
                    ? ['Data','Invest.','Leads','CPL','Impressões','Cliques','CTR','CPC','Connect','Conv. LP']
                    : ['Data','Invest.','Vendas','CPA','ROAS','Impressões','Cliques','CTR','CPC']
                  ).map(h => <th key={h} className="px-4 py-2.5 text-right first:text-left font-medium whitespace-nowrap">{h}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {tableRows.map((r, i) => {
                  const dayCpl  = r.leads > 0 ? r.spend / r.leads : null
                  const dayCpa  = r.conversions > 0 ? r.spend / r.conversions : null
                  const dayRoas = r.spend > 0 ? r.faturamento / r.spend : null
                  const dayCtr  = r.impressions > 0 ? r.linkClicks / r.impressions : null
                  const dayCpc  = r.linkClicks > 0 ? r.spend / r.linkClicks : null
                  const dayConn = r.linkClicks > 0 ? r.pageViews / r.linkClicks : null
                  const dayConv = r.pageViews > 0 ? r.leads / r.pageViews : null
                  return (
                    <tr key={i} className="hover:bg-gray-50">
                      <td className="px-4 py-2 text-gray-600 tabular-nums">{r.date}</td>
                      <td className="px-4 py-2 text-right tabular-nums">{fmt(r.spend)}</td>
                      {isLeads ? (
                        <>
                          <td className="px-4 py-2 text-right tabular-nums font-medium" style={{ color: cor }}>{r.leads}</td>
                          <td className={`px-4 py-2 text-right tabular-nums font-medium ${costColor(dayCpl)}`}>{fmt(dayCpl)}</td>
                          <td className="px-4 py-2 text-right tabular-nums text-gray-500">{fmt(r.impressions, 'int')}</td>
                          <td className="px-4 py-2 text-right tabular-nums text-gray-500">{fmt(r.linkClicks, 'int')}</td>
                          <td className="px-4 py-2 text-right tabular-nums text-gray-500">{fmt(dayCtr, 'pct')}</td>
                          <td className="px-4 py-2 text-right tabular-nums text-gray-500">{fmt(dayCpc)}</td>
                          <td className="px-4 py-2 text-right tabular-nums text-gray-500">{fmt(dayConn, 'pct')}</td>
                          <td className="px-4 py-2 text-right tabular-nums text-gray-500">{fmt(dayConv, 'pct')}</td>
                        </>
                      ) : (
                        <>
                          <td className="px-4 py-2 text-right tabular-nums font-medium" style={{ color: cor }}>{r.conversions}</td>
                          <td className={`px-4 py-2 text-right tabular-nums font-medium ${costColor(dayCpa)}`}>{fmt(dayCpa)}</td>
                          <td className="px-4 py-2 text-right tabular-nums text-gray-500">{fmt(dayRoas, 'x')}</td>
                          <td className="px-4 py-2 text-right tabular-nums text-gray-500">{fmt(r.impressions, 'int')}</td>
                          <td className="px-4 py-2 text-right tabular-nums text-gray-500">{fmt(r.linkClicks, 'int')}</td>
                          <td className="px-4 py-2 text-right tabular-nums text-gray-500">{fmt(dayCtr, 'pct')}</td>
                          <td className="px-4 py-2 text-right tabular-nums text-gray-500">{fmt(dayCpc)}</td>
                        </>
                      )}
                    </tr>
                  )
                })}
              </tbody>
              <tfoot>
                <tr className="bg-gray-50 font-semibold" style={{ color: cor }}>
                  <td className="px-4 py-2.5">TOTAL</td>
                  <td className="px-4 py-2.5 text-right tabular-nums">{fmt(totals.spend)}</td>
                  {isLeads ? (
                    <>
                      <td className="px-4 py-2.5 text-right tabular-nums">{totals.leads}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{fmt(totals.cpl)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{fmt(totals.impressions, 'int')}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{fmt(totals.linkClicks, 'int')}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{fmt(totals.ctr, 'pct')}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{fmt(totals.cpc)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{fmt(totals.connectRate, 'pct')}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{fmt(totals.conversaoLP, 'pct')}</td>
                    </>
                  ) : (
                    <>
                      <td className="px-4 py-2.5 text-right tabular-nums">{totals.conversions}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{fmt(totals.cpa)}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{fmt(totals.roas, 'x')}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{fmt(totals.impressions, 'int')}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{fmt(totals.linkClicks, 'int')}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{fmt(totals.ctr, 'pct')}</td>
                      <td className="px-4 py-2.5 text-right tabular-nums">{fmt(totals.cpc)}</td>
                    </>
                  )}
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
              {(['adset', 'ad'] as const).map(t => (
                <button key={t} onClick={() => setCriativosTab(t)}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition ${criativosTab === t ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500'}`}>
                  {t === 'adset' ? 'Por Conjunto' : 'Por Criativo'}
                </button>
              ))}
            </div>
          </div>
          <CriativosList
            items={criativosTab === 'adset' ? byAdset : byAd}
            label={criativosTab === 'adset' ? 'conjuntos' : 'criativos'}
            objetivo={objetivo}
          />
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
