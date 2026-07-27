'use client'

import { useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase'
import type { Tarefa, MembroEquipe, TarefaStatus } from '@/types/tarefas'
import type { Cliente } from '@/types/database'
import { COR_AREA, COR_PRIORIDADE } from '@/types/tarefas'
import FilterDropdown from '@/components/ui/FilterDropdown'
import KanbanView      from './KanbanView'
import ListaView       from './ListaView'
import ConcluídasView  from './ConcluídasView'
import TarefaModal     from './TarefaModal'
import MembrosModal    from './MembrosModal'

interface Props {
  initialTarefas: Tarefa[]
  initialMembros: MembroEquipe[]
  clientes:       Pick<Cliente, 'id' | 'nome'>[]
}

interface Filters {
  areas:        string[]
  responsaveis: string[]
  prioridades:  string[]
  clienteId:    string
  busca:        string
}

const emptyFilters: Filters = { areas: [], responsaveis: [], prioridades: [], clienteId: '', busca: '' }

// ── Multi-select toggle helper ─────────────────────────────────────────────────

function toggleArr(arr: string[], val: string): string[] {
  return arr.includes(val) ? arr.filter(v => v !== val) : [...arr, val]
}

export default function TarefasClient({ initialTarefas, initialMembros, clientes }: Props) {
  const [tarefas,     setTarefas]     = useState<Tarefa[]>(initialTarefas)
  const [membros,     setMembros]     = useState<MembroEquipe[]>(initialMembros)
  const [section,     setSection]     = useState<'tarefas' | 'concluidas'>('tarefas')
  const [view,        setView]        = useState<'kanban' | 'lista'>('kanban')
  const [filters,     setFilters]     = useState<Filters>(emptyFilters)
  const [modal,       setModal]       = useState<{ open: boolean; tarefa?: Tarefa | null; defaultStatus?: TarefaStatus }>({ open: false })
  const [membrosOpen, setMembrosOpen] = useState(false)

  // ── Tarefas ativas (não arquivadas) ───────────────────────────────────────

  const filtered = useMemo(() => tarefas.filter(t => {
    if (t.archived) return false
    if (filters.areas.length        && !filters.areas.includes(t.area ?? ''))        return false
    if (filters.prioridades.length  && !filters.prioridades.includes(t.prioridade))  return false
    if (filters.clienteId           && t.cliente_id !== filters.clienteId)           return false
    if (filters.responsaveis.length && !filters.responsaveis.some(r => t.responsaveis?.includes(r))) return false
    if (filters.busca && !t.titulo.toLowerCase().includes(filters.busca.toLowerCase())) return false
    return true
  }), [tarefas, filters])

  const concluidas = useMemo(() =>
    tarefas.filter(t => t.archived).sort((a, b) => (b.archived_at ?? '').localeCompare(a.archived_at ?? ''))
  , [tarefas])

  const totalAberta = tarefas.filter(t => !t.archived).length

  function handleSaved(t: Tarefa) {
    setTarefas(prev => prev.some(p => p.id === t.id) ? prev.map(p => p.id === t.id ? t : p) : [...prev, t])
    setModal({ open: false })
  }

  function handleDeleted(id: string) {
    setTarefas(prev => prev.filter(t => t.id !== id))
    setModal({ open: false })
  }

  function handleReopen(t: Tarefa) {
    setTarefas(prev => prev.map(p => p.id === t.id ? t : p))
  }

  function handleDeletedFinal(id: string) {
    setTarefas(prev => prev.filter(t => t.id !== id))
  }

  const hasFilters = filters.areas.length || filters.prioridades.length || filters.clienteId || filters.responsaveis.length || filters.busca

  return (
    <div className="px-6 py-6">
      {/* ── Header ──────────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-4">
          <div>
            <h1 className="text-xl font-semibold text-ink">Tarefas</h1>
            <p className="text-sm text-faint mt-0.5">{totalAberta} em aberto · {concluidas.length} concluídas</p>
          </div>
          {/* Tabs */}
          <div className="flex border border-edge rounded-lg overflow-hidden ml-2">
            <button onClick={() => setSection('tarefas')}
              className={`px-4 py-2 text-sm font-medium transition ${section === 'tarefas' ? 'bg-gray-900 text-white' : 'bg-card text-faint hover:bg-elevated'}`}>
              Tarefas
            </button>
            <button onClick={() => setSection('concluidas')}
              className={`px-4 py-2 text-sm font-medium transition flex items-center gap-1.5 ${section === 'concluidas' ? 'bg-gray-900 text-white' : 'bg-card text-faint hover:bg-elevated'}`}>
              Concluídas
              {concluidas.length > 0 && (
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${section === 'concluidas' ? 'bg-white/20 text-white' : 'bg-elevated text-faint'}`}>
                  {concluidas.length}
                </span>
              )}
            </button>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {/* Gerenciar equipe */}
          <button onClick={() => setMembrosOpen(true)}
            className="flex items-center gap-1.5 px-3 py-2 border border-edge text-dim text-sm font-medium rounded-lg hover:bg-elevated transition">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
            Equipe
          </button>

          {section === 'tarefas' && (<>
            {/* View toggle */}
            <div className="flex border border-edge rounded-lg overflow-hidden">
              {(['kanban','lista'] as const).map(v => (
                <button key={v} onClick={() => setView(v)}
                  className={`px-3 py-2 text-sm font-medium transition ${view === v ? 'bg-gray-900 text-white' : 'bg-card text-faint hover:bg-elevated'}`}>
                  {v === 'kanban' ? (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" /></svg>
                  ) : (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" /></svg>
                  )}
                </button>
              ))}
            </div>

            {/* Nova tarefa */}
            <button onClick={() => setModal({ open: true, tarefa: null, defaultStatus: 'A Fazer' })}
              className="flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium rounded-lg transition">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
              Nova tarefa
            </button>
          </>)}
        </div>
      </div>

      {/* ── Filters (apenas na aba Tarefas) ─────────────────────────────────── */}
      {section === 'tarefas' && <div className="flex flex-wrap items-center gap-2 mb-5">
        {/* Busca */}
        <input
          value={filters.busca}
          onChange={e => setFilters(f => ({ ...f, busca: e.target.value }))}
          placeholder="Buscar por título..."
          className="px-3 py-1.5 border border-edge rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-accent bg-card text-ink w-48 placeholder:text-faint"
        />

        {/* Time / Área */}
        <FilterDropdown
          label="Time"
          selected={filters.areas}
          onToggle={a => setFilters(f => ({ ...f, areas: toggleArr(f.areas, a) }))}
          options={(['Tráfego','Design','Social','Head'] as const).map(a => ({
            value: a,
            label: a,
            meta: <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: COR_AREA[a] }} />,
          }))}
        />

        {/* Responsável */}
        <FilterDropdown
          label="Responsável"
          selected={filters.responsaveis}
          onToggle={id => setFilters(f => ({ ...f, responsaveis: toggleArr(f.responsaveis, id) }))}
          options={membros.filter(m => m.ativo).map(m => ({
            value: m.id,
            label: m.nome.split(' ')[0],
            meta: (
              <span className="w-5 h-5 rounded-full flex items-center justify-center text-[9px] font-bold text-white flex-shrink-0"
                style={{ backgroundColor: m.cor }}>
                {m.nome[0]?.toUpperCase()}
              </span>
            ),
          }))}
        />

        {/* Prioridade */}
        <FilterDropdown
          label="Prioridade"
          selected={filters.prioridades}
          onToggle={p => setFilters(f => ({ ...f, prioridades: toggleArr(f.prioridades, p) }))}
          options={(['Baixa','Média','Alta','Urgente'] as const).map(p => ({
            value: p,
            label: p,
            meta: <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: COR_PRIORIDADE[p] }} />,
          }))}
        />

        {/* Cliente */}
        <select value={filters.clienteId} onChange={e => setFilters(f => ({ ...f, clienteId: e.target.value }))}
          className="px-3 py-1.5 border border-edge rounded-lg text-xs text-dim focus:outline-none focus:ring-2 focus:ring-accent bg-card">
          <option value="">Todos os clientes</option>
          {clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>

        {/* Limpar */}
        {hasFilters && (
          <button onClick={() => setFilters(emptyFilters)}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs text-faint hover:text-ink border border-edge hover:border-edge-strong rounded-lg transition">
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            Limpar filtros
          </button>
        )}
      </div>}

      {/* ── Views ───────────────────────────────────────────────────────────── */}
      {section === 'tarefas' && (view === 'kanban' ? (
        <KanbanView
          tarefas={filtered}
          membros={membros}
          clientes={clientes as any[]}
          onOpenTask={t => setModal({ open: true, tarefa: t })}
          onNewTask={status => setModal({ open: true, tarefa: null, defaultStatus: status })}
          onTasksChange={setTarefas}
        />
      ) : (
        <ListaView
          tarefas={filtered}
          membros={membros}
          clientes={clientes as any[]}
          onOpenTask={t => setModal({ open: true, tarefa: t })}
          onTasksChange={setTarefas}
        />
      ))}

      {section === 'concluidas' && (
        <ConcluídasView
          tarefas={concluidas}
          membros={membros}
          clientes={clientes as any[]}
          onReopen={handleReopen}
          onDelete={handleDeletedFinal}
        />
      )}

      {/* ── Modals ──────────────────────────────────────────────────────────── */}
      {modal.open && (
        <TarefaModal
          tarefa={modal.tarefa}
          defaultStatus={modal.defaultStatus}
          membros={membros}
          clientes={clientes}
          onSave={handleSaved}
          onDelete={handleDeleted}
          onCancel={() => setModal({ open: false })}
        />
      )}

      {membrosOpen && (
        <MembrosModal
          membros={membros}
          onUpdate={setMembros}
          onClose={() => setMembrosOpen(false)}
        />
      )}
    </div>
  )
}
