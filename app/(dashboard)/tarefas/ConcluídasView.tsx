'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase'
import type { Tarefa, MembroEquipe } from '@/types/tarefas'
import { COR_PRIORIDADE } from '@/types/tarefas'

interface Props {
  tarefas:  Tarefa[]
  membros:  MembroEquipe[]
  clientes: Array<{ id: string; nome: string }>
  onReopen: (t: Tarefa) => void
  onDelete: (id: string) => void
}

export default function ConcluídasView({ tarefas, membros, clientes, onReopen, onDelete }: Props) {
  const supabase  = createClient()
  const [confirmId, setConfirmId] = useState<string | null>(null)

  function clienteNome(t: Tarefa) {
    if (t.cliente_id) return clientes.find(c => c.id === t.cliente_id)?.nome ?? ''
    return t.cliente_texto ?? ''
  }

  function responsaveisNomes(t: Tarefa) {
    return (t.responsaveis ?? [])
      .map(id => membros.find(m => m.id === id))
      .filter(Boolean)
      .map(m => m!.nome.split(' ')[0])
      .join(', ')
  }

  async function handleReopen(t: Tarefa) {
    const update = { archived: false, archived_at: null, status: 'A Fazer' as const }
    await (supabase.from('tarefas') as any).update(update).eq('id', t.id)
    onReopen({ ...t, ...update })
  }

  async function handleDelete(id: string) {
    await (supabase.from('tarefas') as any).delete().eq('id', id)
    onDelete(id)
    setConfirmId(null)
  }

  if (tarefas.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-center">
        <div className="w-12 h-12 rounded-full bg-elevated flex items-center justify-center mb-3">
          <svg className="w-6 h-6 text-faint" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <p className="text-sm text-faint">Nenhuma tarefa concluída ainda.</p>
      </div>
    )
  }

  return (
    <div className="space-y-2">
      {tarefas.map(t => (
        <div key={t.id} className="bg-card border border-edge rounded-xl px-4 py-3 flex items-center gap-4">
          {/* Check */}
          <div className="w-7 h-7 rounded-full bg-green-500/10 flex items-center justify-center flex-shrink-0">
            <svg className="w-4 h-4 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-ink truncate">{t.titulo}</p>
            <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
              {clienteNome(t) && <span className="text-xs text-faint">{clienteNome(t)}</span>}
              {responsaveisNomes(t) && <span className="text-xs text-faint">· {responsaveisNomes(t)}</span>}
            </div>
          </div>

          {/* Prioridade */}
          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full text-white flex-shrink-0"
            style={{ backgroundColor: COR_PRIORIDADE[t.prioridade] }}>
            {t.prioridade}
          </span>

          {/* Data conclusão */}
          {t.archived_at && (
            <span className="text-xs text-faint flex-shrink-0 w-16 text-right">
              {new Date(t.archived_at).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' })}
            </span>
          )}

          {/* Ações */}
          <div className="flex items-center gap-2 flex-shrink-0">
            <button onClick={() => handleReopen(t)}
              className="px-3 py-1.5 text-xs font-medium border border-edge text-dim rounded-lg hover:border-brand-400 hover:text-brand-500 transition">
              Reabrir
            </button>
            {confirmId === t.id ? (
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-dim">Excluir?</span>
                <button onClick={() => handleDelete(t.id)} className="px-2 py-1 text-xs bg-red-500 text-white rounded-lg hover:bg-red-600 transition">Sim</button>
                <button onClick={() => setConfirmId(null)} className="px-2 py-1 text-xs bg-elevated text-dim rounded-lg transition">Não</button>
              </div>
            ) : (
              <button onClick={() => setConfirmId(t.id)}
                className="p-1.5 text-faint hover:text-red-500 rounded-lg hover:bg-red-500/10 transition">
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  )
}
