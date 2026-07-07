'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase'
import type { MapaMental } from '@/types/mapa-mental'
import type { Cliente } from '@/types/database'
import { LIMITE_MAPAS_POR_CLIENTE } from '@/types/mapa-mental'

interface Props {
  initialMapas: MapaMental[]
  clientes: Pick<Cliente, 'id' | 'nome'>[]
}

function fmtDate(iso: string) {
  const d = new Date(iso)
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

export default function MapasMentaisClient({ initialMapas, clientes }: Props) {
  const supabase = createClient()
  const router   = useRouter()

  const [mapas, setMapas]           = useState<MapaMental[]>(initialMapas)
  const [filtroCliente, setFiltro]  = useState('')
  const [showModal, setShowModal]   = useState(false)
  const [novoNome, setNovoNome]     = useState('')
  const [novoCliente, setNovoCliente] = useState('')
  const [criando, setCriando]       = useState(false)
  const [erroModal, setErroModal]   = useState('')

  const mapasVisiveis = filtroCliente
    ? mapas.filter(m => m.cliente_id === filtroCliente)
    : mapas

  async function handleCriar() {
    if (!novoNome.trim()) { setErroModal('Informe um nome para o mapa.'); return }

    // Verificar limite por cliente
    if (novoCliente) {
      const count = mapas.filter(m => m.cliente_id === novoCliente).length
      if (count >= LIMITE_MAPAS_POR_CLIENTE) {
        setErroModal(`Este projeto já atingiu o limite de ${LIMITE_MAPAS_POR_CLIENTE} mapas mentais.`)
        return
      }
    }

    setCriando(true)
    setErroModal('')
    try {
      const { data, error } = await (supabase.from('mapas_mentais') as any)
        .insert({
          nome:       novoNome.trim(),
          cliente_id: novoCliente || null,
          nos:        [],
          conexoes:   [],
        })
        .select('id, nome, cliente_id, created_at, updated_at, cliente:clientes(id, nome)')
        .single()

      if (error) throw new Error(error.message)

      setMapas(prev => [data, ...prev])
      setShowModal(false)
      setNovoNome('')
      setNovoCliente('')
      router.push(`/mapas-mentais/${data.id}`)
    } catch (e: any) {
      setErroModal(e.message ?? 'Erro ao criar mapa.')
    } finally {
      setCriando(false)
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Excluir este mapa mental permanentemente?')) return
    await (supabase.from('mapas_mentais') as any).delete().eq('id', id)
    setMapas(prev => prev.filter(m => m.id !== id))
  }

  return (
    <div className="px-6 py-6">
      {/* Header */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-semibold text-ink">Mapas Mentais</h1>
          <p className="text-sm text-faint mt-0.5">{mapas.length} mapa{mapas.length !== 1 ? 's' : ''}</p>
        </div>
        <button
          onClick={() => { setShowModal(true); setErroModal('') }}
          className="flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium rounded-lg transition"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Novo Mapa Mental
        </button>
      </div>

      {/* Filtro por cliente */}
      {clientes.length > 0 && (
        <div className="mb-5 flex items-center gap-3">
          <label className="text-xs font-medium text-faint">Filtrar por cliente:</label>
          <select
            value={filtroCliente}
            onChange={e => setFiltro(e.target.value)}
            className="px-3 py-1.5 border border-edge rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-accent"
          >
            <option value="">Todos</option>
            {clientes.map(c => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
          {filtroCliente && (
            <button onClick={() => setFiltro('')} className="text-xs text-faint hover:text-dim">
              Limpar filtro
            </button>
          )}
        </div>
      )}

      {/* Estado vazio */}
      {mapasVisiveis.length === 0 && (
        <div className="bg-card border border-edge rounded-xl py-16 text-center">
          <div className="w-12 h-12 bg-canvas rounded-xl flex items-center justify-center mx-auto mb-3">
            <svg className="w-6 h-6 text-faint" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
            </svg>
          </div>
          <p className="text-ink font-medium">Nenhum mapa mental ainda</p>
          <p className="text-faint text-sm mt-1">
            {filtroCliente ? 'Nenhum mapa para este cliente.' : 'Crie seu primeiro mapa mental.'}
          </p>
          {!filtroCliente && (
            <button onClick={() => setShowModal(true)} className="mt-4 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium rounded-lg transition">
              + Novo Mapa Mental
            </button>
          )}
        </div>
      )}

      {/* Grid de cards */}
      {mapasVisiveis.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
          {mapasVisiveis.map(m => (
            <div key={m.id} className="bg-card border border-edge rounded-xl p-5 hover:shadow-md transition group">
              <div className="flex items-start justify-between mb-3">
                <div className="w-10 h-10 bg-brand-50 rounded-xl flex items-center justify-center flex-shrink-0">
                  <svg className="w-5 h-5 text-brand-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                  </svg>
                </div>
                <button
                  onClick={() => handleDelete(m.id)}
                  className="opacity-0 group-hover:opacity-100 p-1.5 text-faint hover:text-red-500 transition"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </div>

              <h3 className="font-semibold text-ink text-sm mb-1">{m.nome}</h3>
              {m.cliente && (
                <p className="text-xs text-faint mb-2">
                  <span className="inline-block bg-elevated text-dim px-2 py-0.5 rounded-full">{(m.cliente as any).nome}</span>
                </p>
              )}
              <p className="text-xs text-faint">Editado em {fmtDate(m.updated_at)}</p>

              <Link
                href={`/mapas-mentais/${m.id}`}
                className="mt-4 flex w-full items-center justify-center py-2 bg-gray-900 hover:bg-gray-700 text-white text-xs font-medium rounded-lg transition"
              >
                Abrir editor
              </Link>
            </div>
          ))}
        </div>
      )}

      {/* Modal novo mapa */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
          <div className="bg-card rounded-2xl shadow-2xl w-full max-w-md p-6">
            <h2 className="text-ink font-semibold text-ink mb-4">Novo Mapa Mental</h2>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-dim mb-1">Nome do mapa *</label>
                <input
                  type="text"
                  value={novoNome}
                  onChange={e => setNovoNome(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleCriar()}
                  placeholder="Ex: Estrutura de Campanhas, Funil de Vendas..."
                  autoFocus
                  className="w-full px-3 py-2 border border-edge rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-accent"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-dim mb-1">
                  Vincular a cliente <span className="text-faint font-normal">(opcional)</span>
                </label>
                <select
                  value={novoCliente}
                  onChange={e => { setNovoCliente(e.target.value); setErroModal('') }}
                  className="w-full px-3 py-2 border border-edge rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-accent"
                >
                  <option value="">Nenhum</option>
                  {clientes.map(c => {
                    const count = mapas.filter(m => m.cliente_id === c.id).length
                    const atingiuLimite = count >= LIMITE_MAPAS_POR_CLIENTE
                    return (
                      <option key={c.id} value={c.id} disabled={atingiuLimite}>
                        {c.nome}{atingiuLimite ? ` (limite ${LIMITE_MAPAS_POR_CLIENTE}/5)` : ` (${count}/5)`}
                      </option>
                    )
                  })}
                </select>
              </div>

              {erroModal && (
                <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">{erroModal}</p>
              )}
            </div>

            <div className="flex gap-3 mt-6">
              <button
                onClick={handleCriar}
                disabled={criando || !novoNome.trim()}
                className="flex-1 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition flex items-center justify-center gap-2"
              >
                {criando ? <><div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />Criando...</> : 'Criar e abrir'}
              </button>
              <button
                onClick={() => { setShowModal(false); setNovoNome(''); setNovoCliente(''); setErroModal('') }}
                className="px-5 py-2.5 border border-edge text-dim text-sm font-medium rounded-lg hover:bg-elevated transition"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
