'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase'
import type { Tarefa, MembroEquipe, ChecklistItem, TarefaStatus, TarefaPrioridade, AreaEquipe } from '@/types/tarefas'
import type { Cliente } from '@/types/database'
import { COR_AREA, COR_PRIORIDADE } from '@/types/tarefas'

interface Props {
  tarefa?: Tarefa | null
  defaultStatus?: TarefaStatus
  membros: MembroEquipe[]
  clientes: Pick<Cliente, 'id' | 'nome'>[]
  onSave: (t: Tarefa) => void
  onDelete?: (id: string) => void
  onCancel: () => void
}

const PRIORIDADES: TarefaPrioridade[] = ['Baixa', 'Média', 'Alta', 'Urgente']
const AREAS: (AreaEquipe | '')[]       = ['', 'Tráfego', 'Design', 'Social', 'Head']
const STATUS_LIST: TarefaStatus[]      = ['A Fazer', 'Em Andamento', 'Em Revisão', 'Concluído']

export default function TarefaModal({ tarefa, defaultStatus = 'A Fazer', membros, clientes, onSave, onDelete, onCancel }: Props) {
  const supabase = createClient()
  const isEdit   = !!tarefa

  const [titulo,        setTitulo]        = useState(tarefa?.titulo ?? '')
  const [descricao,     setDescricao]     = useState(tarefa?.descricao ?? '')
  const [status,        setStatus]        = useState<TarefaStatus>(tarefa?.status ?? defaultStatus)
  const [prioridade,    setPrioridade]    = useState<TarefaPrioridade>(tarefa?.prioridade ?? 'Média')
  const [area,          setArea]          = useState<AreaEquipe | ''>(tarefa?.area ?? '')
  const [responsaveis,  setResponsaveis]  = useState<string[]>(tarefa?.responsaveis ?? [])
  const [clienteId,     setClienteId]     = useState(tarefa?.cliente_id ?? '')
  const [clienteTexto,  setClienteTexto]  = useState(tarefa?.cliente_texto ?? '')
  const [prazo,         setPrazo]         = useState(tarefa?.prazo ?? '')
  const [checklist,     setChecklist]     = useState<ChecklistItem[]>(tarefa?.checklist ?? [])
  const [newItem,       setNewItem]       = useState('')
  const [saving,        setSaving]        = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [error,         setError]         = useState('')

  function toggleResponsavel(id: string) {
    setResponsaveis(prev => prev.includes(id) ? prev.filter(r => r !== id) : [...prev, id])
  }

  function addChecklistItem() {
    const t = newItem.trim()
    if (!t) return
    setChecklist(prev => [...prev, { id: crypto.randomUUID(), texto: t, concluido: false }])
    setNewItem('')
  }

  function toggleChecklistItem(id: string) {
    setChecklist(prev => prev.map(c => c.id === id ? { ...c, concluido: !c.concluido } : c))
  }

  function removeChecklistItem(id: string) {
    setChecklist(prev => prev.filter(c => c.id !== id))
  }

  async function handleSave() {
    if (!titulo.trim()) { setError('O título é obrigatório.'); return }
    setSaving(true); setError('')

    const payload = {
      titulo:        titulo.trim(),
      descricao:     descricao || null,
      status,
      prioridade,
      area:          area || null,
      responsaveis,
      cliente_id:    clienteId || null,
      cliente_texto: !clienteId && clienteTexto ? clienteTexto : null,
      prazo:         prazo || null,
      checklist,
      data_conclusao: status === 'Concluído' && !tarefa?.data_conclusao ? new Date().toISOString() : tarefa?.data_conclusao ?? null,
    }

    try {
      if (isEdit) {
        const { data, error: e } = await (supabase.from('tarefas') as any).update(payload).eq('id', tarefa!.id).select('*').single()
        if (e) throw e
        onSave(data)
      } else {
        const { data, error: e } = await (supabase.from('tarefas') as any).insert(payload).select('*').single()
        if (e) throw e
        onSave(data)
      }
    } catch (e: any) {
      setError(e.message ?? 'Erro ao salvar.')
    } finally {
      setSaving(false)
    }
  }

  async function handleConcluir() {
    if (!tarefa?.id) return
    setSaving(true); setError('')
    const update = {
      status:         'Concluído' as TarefaStatus,
      archived:       true,
      archived_at:    new Date().toISOString(),
      data_conclusao: tarefa.data_conclusao ?? new Date().toISOString(),
    }
    try {
      const { data, error: e } = await (supabase.from('tarefas') as any).update(update).eq('id', tarefa.id).select('*').single()
      if (e) throw e
      onSave(data)
    } catch (e: any) {
      setError(e.message ?? 'Erro ao concluir.')
      setSaving(false)
    }
  }

  async function handleDelete() {
    if (!tarefa?.id) return
    setSaving(true)
    await (supabase.from('tarefas') as any).delete().eq('id', tarefa.id)
    onDelete?.(tarefa.id)
    setSaving(false)
  }

  const inp = 'w-full px-3 py-2 border border-edge rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-accent'
  const sel = inp + ' bg-card'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
      <div className="bg-card rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-edge flex items-center justify-between flex-shrink-0">
          <h2 className="text-ink font-semibold text-ink">{isEdit ? 'Editar tarefa' : 'Nova tarefa'}</h2>
          <button onClick={onCancel} className="text-faint hover:text-dim">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {/* Título */}
          <div>
            <label className="block text-xs font-medium text-dim mb-1">Título *</label>
            <input value={titulo} onChange={e => setTitulo(e.target.value)} placeholder="Título da tarefa" className={inp} />
          </div>

          {/* Grid: Status + Prioridade */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-dim mb-1">Status</label>
              <select value={status} onChange={e => setStatus(e.target.value as TarefaStatus)} className={sel}>
                {STATUS_LIST.map(s => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-dim mb-1">Prioridade</label>
              <select value={prioridade} onChange={e => setPrioridade(e.target.value as TarefaPrioridade)} className={sel}>
                {PRIORIDADES.map(p => <option key={p}>{p}</option>)}
              </select>
            </div>
          </div>

          {/* Grid: Área + Prazo */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-dim mb-1">Área</label>
              <select value={area} onChange={e => setArea(e.target.value as AreaEquipe | '')} className={sel}>
                <option value="">— Nenhuma —</option>
                {AREAS.filter(Boolean).map(a => <option key={a}>{a}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-dim mb-1">Prazo</label>
              <input type="date" value={prazo} onChange={e => setPrazo(e.target.value)} className={inp} />
            </div>
          </div>

          {/* Cliente */}
          <div>
            <label className="block text-xs font-medium text-dim mb-1">
              Cliente / Projeto <span className="text-faint font-normal">(opcional)</span>
            </label>
            <select value={clienteId} onChange={e => { setClienteId(e.target.value); if (e.target.value) setClienteTexto('') }} className={sel}>
              <option value="">— Texto livre / interno —</option>
              {clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
            {!clienteId && (
              <input value={clienteTexto} onChange={e => setClienteTexto(e.target.value)} placeholder="Ex: Tarefa interna, Processo interno..." className={`${inp} mt-1.5`} />
            )}
          </div>

          {/* Responsáveis */}
          {membros.filter(m => m.ativo).length > 0 && (
            <div>
              <label className="block text-xs font-medium text-dim mb-2">Responsáveis</label>
              <div className="flex flex-wrap gap-2">
                {membros.filter(m => m.ativo).map(m => {
                  const sel = responsaveis.includes(m.id)
                  return (
                    <button key={m.id} type="button" onClick={() => toggleResponsavel(m.id)}
                      className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border transition ${sel ? 'text-white border-transparent' : 'bg-card text-dim border-edge hover:border-edge-strong'}`}
                      style={sel ? { backgroundColor: m.cor, borderColor: m.cor } : {}}>
                      <span className="w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold text-white" style={{ backgroundColor: m.cor }}>
                        {m.nome[0]?.toUpperCase()}
                      </span>
                      {m.nome}
                    </button>
                  )
                })}
              </div>
            </div>
          )}

          {/* Descrição */}
          <div>
            <label className="block text-xs font-medium text-dim mb-1">Descrição</label>
            <textarea value={descricao} onChange={e => setDescricao(e.target.value)} rows={3}
              placeholder="Detalhes da tarefa..." className={`${inp} resize-y`} />
          </div>

          {/* Checklist */}
          <div>
            <label className="block text-xs font-medium text-dim mb-2">Checklist</label>
            <div className="space-y-1.5 mb-2">
              {checklist.map(c => (
                <div key={c.id} className="flex items-center gap-2 group">
                  <input type="checkbox" checked={c.concluido} onChange={() => toggleChecklistItem(c.id)}
                    className="rounded border-edge-strong text-brand-600 focus:ring-accent" />
                  <span className={`flex-1 text-sm ${c.concluido ? 'line-through text-faint' : 'text-dim'}`}>{c.texto}</span>
                  <button onClick={() => removeChecklistItem(c.id)}
                    className="opacity-0 group-hover:opacity-100 text-faint hover:text-red-500 transition">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input value={newItem} onChange={e => setNewItem(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addChecklistItem()}
                placeholder="Adicionar item..." className={`flex-1 ${inp}`} />
              <button onClick={addChecklistItem} className="px-3 py-2 text-xs bg-elevated hover:bg-elevated text-dim rounded-lg transition">+</button>
            </div>
          </div>

          {error && <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">{error}</p>}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-edge flex items-center gap-3 flex-shrink-0">
          {isEdit && !confirmDelete && (
            <button onClick={() => setConfirmDelete(true)}
              className="px-3 py-2 text-xs font-medium border border-red-200 text-red-500 rounded-lg hover:bg-red-500/10 transition">
              Excluir
            </button>
          )}
          {confirmDelete && (
            <div className="flex items-center gap-2">
              <span className="text-xs text-dim">Confirmar exclusão?</span>
              <button onClick={handleDelete} disabled={saving}
                className="px-3 py-1.5 text-xs bg-red-500 text-white rounded-lg hover:bg-red-600 transition">Sim</button>
              <button onClick={() => setConfirmDelete(false)} className="px-3 py-1.5 text-xs bg-elevated text-dim rounded-lg hover:bg-elevated transition">Não</button>
            </div>
          )}
          <div className="ml-auto flex gap-3">
            <button onClick={onCancel} className="px-4 py-2 border border-edge text-dim text-sm font-medium rounded-lg hover:bg-elevated transition">
              Cancelar
            </button>
            {isEdit && (
              <button onClick={handleConcluir} disabled={saving}
                className="px-4 py-2 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition flex items-center gap-2">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>
                Concluir tarefa
              </button>
            )}
            <button onClick={handleSave} disabled={saving || !titulo.trim()}
              className="px-5 py-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition flex items-center gap-2">
              {saving ? <><div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />Salvando...</> : 'Salvar'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
