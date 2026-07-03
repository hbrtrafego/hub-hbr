'use client'

import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import ClienteCard from '@/components/clientes/ClienteCard'
import ClienteForm from '@/components/clientes/ClienteForm'
import type { Cliente, ClienteStatus, Profile } from '@/types/database'

const STATUS_FILTERS: { value: ClienteStatus | 'todos'; label: string }[] = [
  { value: 'todos', label: 'Todos' },
  { value: 'onboarding', label: 'Onboarding' },
  { value: 'ativo', label: 'Ativos' },
  { value: 'risco', label: 'Em Risco' },
  { value: 'encerrado', label: 'Encerrados' },
]

interface Props {
  initialClientes: Cliente[]
  profiles: Profile[]
}

export default function ClientesClient({ initialClientes, profiles }: Props) {
  const router = useRouter()
  const [showForm, setShowForm] = useState(false)
  const [busca, setBusca] = useState('')
  const [statusFiltro, setStatusFiltro] = useState<ClienteStatus | 'todos'>('todos')

  const clientesFiltrados = useMemo(() => {
    return initialClientes.filter(c => {
      const matchBusca = busca.trim() === '' ||
        c.nome.toLowerCase().includes(busca.toLowerCase()) ||
        (c.nicho ?? '').toLowerCase().includes(busca.toLowerCase())
      const matchStatus = statusFiltro === 'todos' || c.status === statusFiltro
      return matchBusca && matchStatus
    })
  }, [initialClientes, busca, statusFiltro])

  const counts = useMemo(() => {
    const c = { onboarding: 0, ativo: 0, risco: 0, encerrado: 0 }
    initialClientes.forEach(cl => { c[cl.status] = (c[cl.status] ?? 0) + 1 })
    return c
  }, [initialClientes])

  function handleSaved() {
    setShowForm(false)
    router.refresh()
  }

  return (
    <div className="px-6 py-6">
      {/* Page header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-semibold text-gray-900">Clientes</h1>
          <p className="text-sm text-gray-500 mt-0.5">{initialClientes.length} clientes no total</p>
        </div>
        <button
          onClick={() => setShowForm(true)}
          className="flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium rounded-lg transition"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Novo Cliente
        </button>
      </div>

      {/* Stats cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        {[
          { label: 'Onboarding', count: counts.onboarding, color: 'text-blue-600', bg: 'bg-blue-50' },
          { label: 'Ativos', count: counts.ativo, color: 'text-green-600', bg: 'bg-green-50' },
          { label: 'Em Risco', count: counts.risco, color: 'text-yellow-600', bg: 'bg-yellow-50' },
          { label: 'Encerrados', count: counts.encerrado, color: 'text-gray-500', bg: 'bg-gray-50' },
        ].map(s => (
          <div key={s.label} className={`${s.bg} rounded-xl px-4 py-3 border border-gray-200`}>
            <p className="text-xs text-gray-500 mb-1">{s.label}</p>
            <p className={`text-2xl font-bold ${s.color}`}>{s.count}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1">
          <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            value={busca}
            onChange={e => setBusca(e.target.value)}
            placeholder="Buscar por nome ou nicho..."
            className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 bg-white"
          />
        </div>
        <div className="flex gap-1 bg-gray-100 rounded-lg p-1">
          {STATUS_FILTERS.map(f => (
            <button
              key={f.value}
              onClick={() => setStatusFiltro(f.value)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition ${
                statusFiltro === f.value
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Grid */}
      {clientesFiltrados.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-gray-400 text-sm">
            {busca || statusFiltro !== 'todos' ? 'Nenhum cliente encontrado.' : 'Nenhum cliente cadastrado ainda.'}
          </p>
          {!busca && statusFiltro === 'todos' && (
            <button
              onClick={() => setShowForm(true)}
              className="mt-3 text-sm text-brand-600 hover:text-brand-700 font-medium"
            >
              Adicionar primeiro cliente →
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          {clientesFiltrados.map(c => (
            <ClienteCard key={c.id} cliente={c} />
          ))}
        </div>
      )}

      {/* Modal */}
      {showForm && (
        <ClienteForm
          profiles={profiles}
          onSave={handleSaved}
          onCancel={() => setShowForm(false)}
        />
      )}
    </div>
  )
}
