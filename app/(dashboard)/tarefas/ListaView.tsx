'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase'
import type { Tarefa, MembroEquipe, TarefaStatus, TarefaPrioridade } from '@/types/tarefas'
import { COLUNAS_KANBAN, COR_AREA, COR_PRIORIDADE, COR_STATUS } from '@/types/tarefas'

type SortKey = 'titulo' | 'area' | 'prioridade' | 'prazo' | 'status' | 'data_criacao'
const PRIORIDADE_ORD: Record<string, number> = { Baixa: 0, Média: 1, Alta: 2, Urgente: 3 }
const STATUS_ORD:     Record<string, number> = { 'A Fazer': 0, 'Em Andamento': 1, 'Em Revisão': 2, 'Concluído': 3 }

interface Props {
  tarefas: Tarefa[]
  membros: MembroEquipe[]
  clientes: Array<{ id: string; nome: string }>
  onOpenTask: (t: Tarefa) => void
  onTasksChange: (tarefas: Tarefa[]) => void
}

function PrazoBadge({ prazo }: { prazo: string | null }) {
  if (!prazo) return <span className="text-faint">—</span>
  const d    = new Date(prazo + 'T00:00:00')
  const hoje = new Date(); hoje.setHours(0,0,0,0)
  const diff = Math.ceil((d.getTime() - hoje.getTime()) / 86400000)
  const cls  = diff < 0 ? 'text-red-400 font-medium' : diff <= 2 ? 'text-yellow-600 font-medium' : 'text-dim'
  return <span className={`text-xs ${cls}`}>{prazo.slice(5).replace('-','/')}</span>
}

export default function ListaView({ tarefas, membros, clientes, onOpenTask, onTasksChange }: Props) {
  const supabase              = createClient()
  const [sortBy, setSortBy]   = useState<SortKey>('data_criacao')
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc')

  function toggleSort(key: SortKey) {
    if (sortBy === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc')
    else { setSortBy(key); setSortDir('asc') }
  }

  const sorted = [...tarefas].sort((a, b) => {
    let av: any, bv: any
    if (sortBy === 'prioridade')  { av = PRIORIDADE_ORD[a.prioridade] ?? 0; bv = PRIORIDADE_ORD[b.prioridade] ?? 0 }
    else if (sortBy === 'status') { av = STATUS_ORD[a.status] ?? 0; bv = STATUS_ORD[b.status] ?? 0 }
    else { av = (a[sortBy] ?? '') as string; bv = (b[sortBy] ?? '') as string }
    if (av < bv) return sortDir === 'asc' ? -1 : 1
    if (av > bv) return sortDir === 'asc' ? 1 : -1
    return 0
  })

  const clienteNome = (t: Tarefa) => {
    if (t.cliente_id) return clientes.find(c => c.id === t.cliente_id)?.nome ?? ''
    return t.cliente_texto ?? ''
  }

  async function updateField(id: string, field: 'status' | 'prioridade', value: string) {
    const update: Partial<Tarefa> = { [field]: value }
    if (field === 'status' && value === 'Concluído') update.data_conclusao = new Date().toISOString()
    if (field === 'status' && value !== 'Concluído') update.data_conclusao = null
    await (supabase.from('tarefas') as any).update(update).eq('id', id)
    onTasksChange(tarefas.map(t => t.id === id ? { ...t, ...update } : t))
  }

  const Th = ({ label, sortKey }: { label: string; sortKey?: SortKey }) => (
    <th className={`px-4 py-2.5 text-left text-xs font-medium text-faint uppercase tracking-wide ${sortKey ? 'cursor-pointer hover:text-dim select-none' : ''}`}
      onClick={sortKey ? () => toggleSort(sortKey) : undefined}>
      {label}
      {sortKey && sortBy === sortKey && <span className="ml-1 text-faint">{sortDir === 'asc' ? '↑' : '↓'}</span>}
    </th>
  )

  return (
    <div className="bg-card border border-edge rounded-xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-edge bg-canvas">
              <Th label="Título"          sortKey="titulo" />
              <Th label="Área"            sortKey="area" />
              <Th label="Responsáveis" />
              <Th label="Prioridade"      sortKey="prioridade" />
              <Th label="Prazo"           sortKey="prazo" />
              <Th label="Status"          sortKey="status" />
              <Th label="Cliente/Projeto" />
            </tr>
          </thead>
          <tbody>
            {sorted.map(t => (
              <tr key={t.id} className="border-b border-gray-50 hover:bg-elevated transition group cursor-pointer"
                onClick={e => { if ((e.target as HTMLElement).tagName !== 'SELECT') onOpenTask(t) }}>

                {/* Título */}
                <td className="px-4 py-2.5 max-w-[240px]">
                  <span className="font-medium text-ink truncate block">{t.titulo}</span>
                  {(t.checklist?.length ?? 0) > 0 && (
                    <span className="text-faint text-[10px]">{t.checklist.filter(c => c.concluido).length}/{t.checklist.length} itens</span>
                  )}
                </td>

                {/* Área */}
                <td className="px-4 py-2.5 whitespace-nowrap">
                  {t.area
                    ? <span className="px-2 py-0.5 rounded-full text-white text-[10px] font-medium" style={{ backgroundColor: COR_AREA[t.area] ?? '#9ca3af' }}>{t.area}</span>
                    : <span className="text-faint">—</span>
                  }
                </td>

                {/* Responsáveis */}
                <td className="px-4 py-2.5">
                  <div className="flex -space-x-1">
                    {(t.responsaveis ?? []).slice(0, 3).map(id => {
                      const m = membros.find(m => m.id === id)
                      if (!m) return null
                      return (
                        <div key={id} title={m.nome}
                          className="w-5 h-5 rounded-full border border-white flex items-center justify-center text-[9px] font-bold text-white"
                          style={{ backgroundColor: m.cor }}>
                          {m.nome[0]?.toUpperCase()}
                        </div>
                      )
                    })}
                    {(t.responsaveis ?? []).length > 3 && (
                      <div className="w-5 h-5 rounded-full border border-white bg-gray-300 flex items-center justify-center text-[9px] text-dim">
                        +{t.responsaveis.length - 3}
                      </div>
                    )}
                  </div>
                </td>

                {/* Prioridade — inline edit */}
                <td className="px-4 py-2.5" onClick={e => e.stopPropagation()}>
                  <select value={t.prioridade}
                    onChange={e => updateField(t.id, 'prioridade', e.target.value)}
                    className="text-[11px] font-medium text-white rounded-full px-2 py-0.5 border-0 outline-none cursor-pointer appearance-none"
                    style={{ backgroundColor: COR_PRIORIDADE[t.prioridade] ?? '#9ca3af' }}>
                    {['Baixa','Média','Alta','Urgente'].map(p => <option key={p} style={{ color: '#1f2937', backgroundColor: '#fff' }}>{p}</option>)}
                  </select>
                </td>

                {/* Prazo */}
                <td className="px-4 py-2.5 whitespace-nowrap"><PrazoBadge prazo={t.prazo} /></td>

                {/* Status — inline edit */}
                <td className="px-4 py-2.5" onClick={e => e.stopPropagation()}>
                  <select value={t.status}
                    onChange={e => updateField(t.id, 'status', e.target.value)}
                    className="text-[11px] font-medium text-white rounded-full px-2 py-0.5 border-0 outline-none cursor-pointer appearance-none"
                    style={{ backgroundColor: COR_STATUS[t.status as TarefaStatus] ?? '#9ca3af' }}>
                    {COLUNAS_KANBAN.map(s => <option key={s} style={{ color: '#1f2937', backgroundColor: '#fff' }}>{s}</option>)}
                  </select>
                </td>

                {/* Cliente */}
                <td className="px-4 py-2.5 text-faint max-w-[140px] truncate">{clienteNome(t) || <span className="text-faint">—</span>}</td>
              </tr>
            ))}
            {sorted.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-12 text-center text-faint text-sm">Nenhuma tarefa para os filtros selecionados.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
