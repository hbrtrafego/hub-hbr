'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase'
import type { Tarefa, MembroEquipe, TarefaStatus } from '@/types/tarefas'
import { COLUNAS_KANBAN, COR_AREA, COR_PRIORIDADE, COR_STATUS } from '@/types/tarefas'

// ── Badge helpers ──────────────────────────────────────────────────────────────

function PrazoBadge({ prazo }: { prazo: string | null }) {
  if (!prazo) return null
  const d    = new Date(prazo + 'T00:00:00')
  const hoje = new Date(); hoje.setHours(0,0,0,0)
  const diff = Math.ceil((d.getTime() - hoje.getTime()) / 86400000)
  const atrasado = diff < 0
  const urgente  = diff >= 0 && diff <= 2
  if (!atrasado && !urgente) return <span className="text-[10px] text-faint">{prazo.slice(5).replace('-','/')}</span>
  return (
    <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${atrasado ? 'bg-red-100 text-red-400' : 'bg-yellow-100 text-yellow-400'}`}>
      {atrasado ? '⚠ Atrasado' : `⏰ ${prazo.slice(5).replace('-','/')}`}
    </span>
  )
}

function AreaBadge({ area }: { area: string | null }) {
  if (!area) return null
  const cor = COR_AREA[area] ?? '#9ca3af'
  return <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full text-white" style={{ backgroundColor: cor }}>{area}</span>
}

function PrioridadeBadge({ p }: { p: string }) {
  const cor = COR_PRIORIDADE[p] ?? '#9ca3af'
  return <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full text-white" style={{ backgroundColor: cor }}>{p}</span>
}

function AvatarList({ ids, membros }: { ids: string[]; membros: MembroEquipe[] }) {
  const visibles = ids.slice(0, 3).map(id => membros.find(m => m.id === id)).filter(Boolean) as MembroEquipe[]
  const extra    = ids.length - 3
  return (
    <div className="flex -space-x-1">
      {visibles.map(m => (
        <div key={m.id} title={m.nome}
          className="w-5 h-5 rounded-full border border-white flex items-center justify-center text-[9px] font-bold text-white"
          style={{ backgroundColor: m.cor }}>
          {m.nome[0]?.toUpperCase()}
        </div>
      ))}
      {extra > 0 && <div className="w-5 h-5 rounded-full border border-white bg-gray-300 flex items-center justify-center text-[9px] font-bold text-dim">+{extra}</div>}
    </div>
  )
}

// ── Main KanbanView ────────────────────────────────────────────────────────────

interface Props {
  tarefas: Tarefa[]
  membros: MembroEquipe[]
  clientes: Array<{ id: string; nome: string }>
  onOpenTask: (t: Tarefa) => void
  onNewTask: (status: TarefaStatus) => void
  onTasksChange: (tarefas: Tarefa[]) => void
}

export default function KanbanView({ tarefas, membros, clientes, onOpenTask, onNewTask, onTasksChange }: Props) {
  const supabase = createClient()
  const [draggingId, setDraggingId]   = useState<string | null>(null)
  const [dragOverCol, setDragOverCol] = useState<TarefaStatus | null>(null)

  const clienteNome = (t: Tarefa) => {
    if (t.cliente_id) return clientes.find(c => c.id === t.cliente_id)?.nome ?? ''
    return t.cliente_texto ?? ''
  }

  async function handleDrop(status: TarefaStatus) {
    if (!draggingId || !dragOverCol) return
    const tarefa = tarefas.find(t => t.id === draggingId)
    if (!tarefa || tarefa.status === status) { setDraggingId(null); setDragOverCol(null); return }

    const now = new Date().toISOString()
    const update: Partial<Tarefa> = { status }

    if (status === 'Concluído') {
      update.archived     = true
      update.archived_at  = now
      update.data_conclusao = tarefa.data_conclusao ?? now
    } else {
      update.data_conclusao = null
    }

    await (supabase.from('tarefas') as any).update(update).eq('id', draggingId)
    onTasksChange(tarefas.map(t => t.id === draggingId ? { ...t, ...update } : t))
    setDraggingId(null); setDragOverCol(null)
  }

  return (
    <div className="flex gap-4 overflow-x-auto pb-4">
      {COLUNAS_KANBAN.map(col => {
        const colTasks    = tarefas.filter(t => t.status === col)
        const isDropTarget = dragOverCol === col
        const corStatus   = COR_STATUS[col]

        return (
          <div key={col}
            className={`flex-shrink-0 w-72 flex flex-col rounded-xl border transition ${isDropTarget ? 'border-accent/30 bg-accent/5' : 'border-edge bg-canvas'}`}
            onDragOver={e => { e.preventDefault(); setDragOverCol(col) }}
            onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragOverCol(null) }}
            onDrop={e => { e.preventDefault(); handleDrop(col) }}
          >
            {/* Column header */}
            <div className="px-3 py-3 border-b border-edge flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: corStatus }} />
                <span className="text-sm font-medium text-dim">{col}</span>
                <span className="text-xs text-faint font-medium bg-elevated px-1.5 py-0.5 rounded-full">{colTasks.length}</span>
              </div>
              <button onClick={() => onNewTask(col)} className="w-6 h-6 rounded-lg bg-card border border-edge hover:border-brand-400 hover:text-brand-600 text-faint flex items-center justify-center text-sm transition">+</button>
            </div>

            {/* Cards */}
            <div className="flex-1 p-2 space-y-2 min-h-[120px]">
              {colTasks.map(t => (
                <div key={t.id}
                  draggable
                  onDragStart={() => setDraggingId(t.id)}
                  onDragEnd={() => { setDraggingId(null); setDragOverCol(null) }}
                  onClick={() => onOpenTask(t)}
                  className={`bg-card border border-edge rounded-xl p-3 cursor-pointer hover:shadow-md transition select-none ${draggingId === t.id ? 'opacity-40' : ''}`}
                >
                  {/* Title */}
                  <p className="text-sm font-medium text-ink leading-snug mb-2">{t.titulo}</p>

                  {/* Badges */}
                  <div className="flex flex-wrap gap-1 mb-2">
                    {t.area && <AreaBadge area={t.area} />}
                    <PrioridadeBadge p={t.prioridade} />
                    {t.prazo && <PrazoBadge prazo={t.prazo} />}
                  </div>

                  {/* Footer */}
                  <div className="flex items-center justify-between mt-1.5">
                    <AvatarList ids={t.responsaveis ?? []} membros={membros} />
                    {clienteNome(t) && (
                      <span className="text-[10px] text-faint truncate max-w-[100px]">{clienteNome(t)}</span>
                    )}
                  </div>

                  {/* Checklist progress */}
                  {(t.checklist?.length ?? 0) > 0 && (() => {
                    const done = t.checklist.filter(c => c.concluido).length
                    const total = t.checklist.length
                    return (
                      <div className="mt-2 flex items-center gap-1.5">
                        <div className="flex-1 h-1 bg-elevated rounded-full overflow-hidden">
                          <div className="h-full bg-brand-500 rounded-full" style={{ width: `${(done/total)*100}%` }} />
                        </div>
                        <span className="text-[9px] text-faint">{done}/{total}</span>
                      </div>
                    )
                  })()}
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}
