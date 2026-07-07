'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase'
import type { MembroEquipe, AreaEquipe } from '@/types/tarefas'
import { COR_AREA } from '@/types/tarefas'

const CORES_MEMBRO = ['#3b82f6','#8b5cf6','#ef4444','#f97316','#10b981','#06b6d4','#ec4899','#eab308','#4d7c5f']

interface Props {
  membros: MembroEquipe[]
  onUpdate: (membros: MembroEquipe[]) => void
  onClose: () => void
}

function emptyMembro(): Omit<MembroEquipe, 'id' | 'created_at'> {
  return { nome: '', area: 'Tráfego', cor: '#3b82f6', ativo: true }
}

export default function MembrosModal({ membros, onUpdate, onClose }: Props) {
  const supabase = createClient()
  const [lista, setLista]     = useState<MembroEquipe[]>(membros)
  const [editing, setEditing] = useState<Partial<MembroEquipe> & { id?: string } | null>(null)
  const [saving, setSaving]   = useState(false)
  const [error, setError]     = useState('')

  async function salvar() {
    if (!editing?.nome?.trim()) { setError('Nome obrigatório.'); return }
    setSaving(true); setError('')
    try {
      if (editing.id) {
        const { data, error: e } = await (supabase.from('membros_equipe') as any).update({ nome: editing.nome, area: editing.area, cor: editing.cor, ativo: editing.ativo }).eq('id', editing.id).select('*').single()
        if (e) throw e
        const next = lista.map(m => m.id === editing.id ? data : m)
        setLista(next); onUpdate(next)
      } else {
        const { data, error: e } = await (supabase.from('membros_equipe') as any).insert({ nome: editing.nome, area: editing.area, cor: editing.cor, ativo: true }).select('*').single()
        if (e) throw e
        const next = [...lista, data]
        setLista(next); onUpdate(next)
      }
      setEditing(null)
    } catch (e: any) { setError(e.message ?? 'Erro') }
    finally { setSaving(false) }
  }

  const inp = 'w-full px-3 py-2 border border-edge rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-accent'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
      <div className="bg-card rounded-2xl shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col">
        <div className="px-6 py-4 border-b border-edge flex items-center justify-between flex-shrink-0">
          <h2 className="text-ink font-semibold text-ink">Gerenciar Equipe</h2>
          <button onClick={onClose} className="text-faint hover:text-dim">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
          {lista.map(m => (
            <div key={m.id} className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border ${m.ativo ? 'border-edge bg-card' : 'border-edge bg-canvas opacity-60'}`}>
              <div className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-bold flex-shrink-0" style={{ backgroundColor: m.cor }}>
                {m.nome[0]?.toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-ink truncate">{m.nome}</p>
                <p className="text-xs text-faint">{m.area}{!m.ativo ? ' · Inativo' : ''}</p>
              </div>
              <button onClick={() => setEditing({ ...m })} className="text-xs text-faint hover:text-brand-600 transition px-2 py-1 hover:bg-elevated rounded-lg">
                Editar
              </button>
            </div>
          ))}

          {lista.length === 0 && <p className="text-sm text-faint text-center py-6">Nenhum membro cadastrado.</p>}

          {!editing && (
            <button onClick={() => setEditing(emptyMembro())}
              className="w-full py-2.5 border border-dashed border-edge-strong text-sm text-faint rounded-xl hover:border-brand-400 hover:text-brand-600 transition">
              + Adicionar membro
            </button>
          )}

          {editing && (
            <div className="border border-edge rounded-xl p-4 space-y-3 bg-canvas">
              <p className="text-xs font-semibold text-dim uppercase tracking-wide">{editing.id ? 'Editar membro' : 'Novo membro'}</p>
              <input value={editing.nome ?? ''} onChange={e => setEditing(v => ({ ...v!, nome: e.target.value }))} placeholder="Nome" className={inp} />
              <select value={editing.area ?? 'Tráfego'} onChange={e => setEditing(v => ({ ...v!, area: e.target.value as AreaEquipe }))} className={`${inp} bg-card`}>
                {(['Tráfego','Design','Social','Head','Outro'] as AreaEquipe[]).map(a => <option key={a}>{a}</option>)}
              </select>
              <div>
                <p className="text-xs text-faint mb-1.5">Cor do avatar</p>
                <div className="flex gap-2 flex-wrap">
                  {CORES_MEMBRO.map(c => (
                    <button key={c} type="button" onClick={() => setEditing(v => ({ ...v!, cor: c }))}
                      className={`w-7 h-7 rounded-full transition hover:scale-110 ${editing.cor === c ? 'ring-2 ring-offset-1 ring-gray-700' : ''}`}
                      style={{ backgroundColor: c }} />
                  ))}
                </div>
              </div>
              {editing.id && (
                <label className="flex items-center gap-2 text-sm text-dim cursor-pointer">
                  <input type="checkbox" checked={editing.ativo ?? true} onChange={e => setEditing(v => ({ ...v!, ativo: e.target.checked }))} className="rounded border-edge-strong text-brand-600" />
                  Membro ativo
                </label>
              )}
              {error && <p className="text-xs text-red-400">{error}</p>}
              <div className="flex gap-2 pt-1">
                <button onClick={salvar} disabled={saving} className="flex-1 py-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition">
                  {saving ? 'Salvando...' : 'Salvar'}
                </button>
                <button onClick={() => { setEditing(null); setError('') }} className="px-4 py-2 border border-edge text-dim text-sm rounded-lg hover:bg-elevated transition">
                  Cancelar
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-edge flex-shrink-0">
          <button onClick={onClose} className="w-full py-2 border border-edge text-dim text-sm font-medium rounded-lg hover:bg-elevated transition">Fechar</button>
        </div>
      </div>
    </div>
  )
}
