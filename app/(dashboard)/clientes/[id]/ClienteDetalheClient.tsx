'use client'

import { useState, useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import StatusBadge from '@/components/clientes/StatusBadge'
import ClienteForm from '@/components/clientes/ClienteForm'
import InteracaoItem from '@/components/interacoes/InteracaoItem'
import InteracaoForm from '@/components/interacoes/InteracaoForm'
import type { Cliente, Interacao, InteracaoStatus, Profile } from '@/types/database'

const plataformaColors: Record<string, string> = {
  'Meta Ads': 'bg-blue-100 text-blue-700',
  'Google Ads': 'bg-green-100 text-green-700',
  'TikTok Ads': 'bg-pink-100 text-pink-700',
  'LinkedIn Ads': 'bg-indigo-100 text-indigo-700',
}

function getBgColor(nome: string) {
  const colors = ['bg-violet-500', 'bg-blue-500', 'bg-indigo-500', 'bg-teal-500', 'bg-orange-500', 'bg-pink-500']
  return colors[nome.charCodeAt(0) % colors.length]
}

function getInitials(nome: string) {
  return nome.split(' ').slice(0, 2).map(n => n[0]).join('').toUpperCase()
}

interface Props {
  cliente: Cliente
  interacoes: Interacao[]
  profiles: Profile[]
  currentUserId: string
}

export default function ClienteDetalheClient({ cliente, interacoes: initialInteracoes, profiles, currentUserId }: Props) {
  const router = useRouter()
  const supabase = createClient()
  const [showEditForm, setShowEditForm] = useState(false)
  const [showInteracaoForm, setShowInteracaoForm] = useState(false)
  const [deletando, setDeletando] = useState(false)
  const [lista, setLista] = useState<Interacao[]>(initialInteracoes)
  const [toastErro, setToastErro] = useState('')

  const handleStatusChange = useCallback(async (id: string, novoStatus: InteracaoStatus) => {
    const anterior = lista.find(i => i.id === id)
    if (!anterior) return
    // Atualização otimista
    setLista(prev => prev.map(i => i.id === id ? { ...i, status: novoStatus } : i))
    const { error } = await (supabase.from('interacoes') as any).update({ status: novoStatus }).eq('id', id)
    if (error) {
      setLista(prev => prev.map(i => i.id === id ? anterior : i))
      setToastErro('Erro ao atualizar. Tente novamente.')
      setTimeout(() => setToastErro(''), 3000)
    }
  }, [lista, supabase])

  const handleDelete = useCallback(async (id: string) => {
    const anterior = lista.find(i => i.id === id)
    // Atualização otimista
    setLista(prev => prev.filter(i => i.id !== id))
    const { error } = await (supabase.from('interacoes') as any).delete().eq('id', id)
    if (error) {
      setLista(prev => anterior ? [anterior, ...prev.filter(i => i.id !== id)] : prev)
      setToastErro('Erro ao excluir. Tente novamente.')
      setTimeout(() => setToastErro(''), 3000)
    }
  }, [lista, supabase])

  async function handleDeleteCliente() {
    if (!confirm(`Excluir ${cliente.nome}? Esta ação não pode ser desfeita.`)) return
    setDeletando(true)
    await supabase.from('clientes').delete().eq('id', cliente.id)
    router.push('/clientes')
    router.refresh()
  }

  function handleSaved() {
    setShowEditForm(false)
    setShowInteracaoForm(false)
    router.refresh()
  }

  // Sync lista when router.refresh() updates server props
  // (handled via key on initialInteracoes in page.tsx, no extra action needed)

  return (
    <div className="px-6 py-6 max-w-5xl">
      {/* Breadcrumb */}
      <div className="flex items-center gap-2 text-sm text-gray-500 mb-5">
        <Link href="/clientes" className="hover:text-gray-700 transition">Clientes</Link>
        <span>/</span>
        <span className="text-gray-900">{cliente.nome}</span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Sidebar info */}
        <div className="space-y-4">
          {/* Card principal */}
          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <div className="flex items-start gap-3 mb-4">
              <div className={`w-12 h-12 rounded-full ${getBgColor(cliente.nome)} flex items-center justify-center text-white font-bold flex-shrink-0`}>
                {getInitials(cliente.nome)}
              </div>
              <div className="flex-1 min-w-0">
                <h1 className="font-semibold text-gray-900">{cliente.nome}</h1>
                {cliente.nicho && <p className="text-sm text-gray-500">{cliente.nicho}</p>}
                <div className="mt-1.5">
                  <StatusBadge status={cliente.status} />
                </div>
              </div>
            </div>

            <div className="space-y-2.5 text-sm">
              {cliente.plataformas && cliente.plataformas.length > 0 && (
                <div>
                  <p className="text-xs text-gray-400 mb-1.5">Plataformas</p>
                  <div className="flex flex-wrap gap-1">
                    {cliente.plataformas.map(p => (
                      <span key={p} className={`px-2 py-0.5 rounded text-xs font-medium ${plataformaColors[p] ?? 'bg-gray-100 text-gray-600'}`}>
                        {p}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {cliente.responsavel && (
                <div className="flex items-center justify-between py-2 border-t border-gray-100">
                  <span className="text-gray-500 text-xs">Responsável</span>
                  <span className="font-medium text-gray-800 text-xs">{(cliente.responsavel as Profile).nome}</span>
                </div>
              )}

              {cliente.desde && (
                <div className="flex items-center justify-between py-2 border-t border-gray-100">
                  <span className="text-gray-500 text-xs">Cliente desde</span>
                  <span className="font-medium text-gray-800 text-xs">
                    {new Date(cliente.desde + 'T00:00:00').toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })}
                  </span>
                </div>
              )}
            </div>

            <Link
              href={`/clientes/${cliente.id}/dashboards`}
              className="flex items-center justify-center gap-2 w-full mt-4 py-2 bg-orange-500 hover:bg-orange-600 text-white text-xs font-medium rounded-lg transition"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>
              Dashboards
            </Link>

            <div className="flex gap-2 mt-2 pt-3 border-t border-gray-100">
              <button
                onClick={() => setShowEditForm(true)}
                className="flex-1 py-1.5 px-3 text-xs font-medium border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition"
              >
                Editar
              </button>
              <button
                onClick={handleDeleteCliente}
                disabled={deletando}
                className="py-1.5 px-3 text-xs font-medium border border-red-200 text-red-600 rounded-lg hover:bg-red-50 transition disabled:opacity-60"
              >
                Excluir
              </button>
            </div>
          </div>
        </div>

        {/* Histórico */}
        <div className="lg:col-span-2">
          <div className="bg-white border border-gray-200 rounded-xl p-5">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-semibold text-gray-900">
                Histórico de Interações
                <span className="ml-2 text-sm font-normal text-gray-400">({lista.length})</span>
              </h2>
              <button
                onClick={() => setShowInteracaoForm(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-brand-600 hover:bg-brand-700 text-white text-xs font-medium rounded-lg transition"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Registrar
              </button>
            </div>

            {lista.length === 0 ? (
              <div className="text-center py-10">
                <p className="text-sm text-gray-400">Nenhuma interação registrada.</p>
                <button
                  onClick={() => setShowInteracaoForm(true)}
                  className="mt-2 text-sm text-brand-600 hover:text-brand-700 font-medium"
                >
                  Registrar primeira interação →
                </button>
              </div>
            ) : (
              <div className="divide-y divide-gray-100">
                {lista.map(i => (
                  <InteracaoItem
                    key={i.id}
                    interacao={i}
                    onStatusChange={handleStatusChange}
                    onDelete={handleDelete}
                  />
                ))}
              </div>
            )}

            {/* Toast de erro */}
            {toastErro && (
              <div className="fixed bottom-4 right-4 bg-red-600 text-white text-sm px-4 py-2.5 rounded-lg shadow-lg z-50">
                {toastErro}
              </div>
            )}
          </div>
        </div>
      </div>

      {showEditForm && (
        <ClienteForm
          cliente={cliente}
          profiles={profiles}
          onSave={handleSaved}
          onCancel={() => setShowEditForm(false)}
        />
      )}

      {showInteracaoForm && (
        <InteracaoForm
          clienteId={cliente.id}
          autorId={currentUserId}
          onSave={handleSaved}
          onCancel={() => setShowInteracaoForm(false)}
        />
      )}
    </div>
  )
}
