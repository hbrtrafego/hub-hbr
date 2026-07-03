'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase'
import type { Cliente, ClienteStatus, Profile } from '@/types/database'

const STATUS_OPTIONS: { value: ClienteStatus; label: string }[] = [
  { value: 'onboarding', label: 'Onboarding' },
  { value: 'ativo', label: 'Ativo' },
  { value: 'risco', label: 'Em Risco' },
  { value: 'encerrado', label: 'Encerrado' },
]

const PLATAFORMAS_OPTIONS = ['Meta Ads', 'Google Ads', 'TikTok Ads', 'LinkedIn Ads', 'YouTube Ads']

interface ClienteFormProps {
  cliente?: Cliente
  profiles: Profile[]
  onSave: () => void
  onCancel: () => void
}

export default function ClienteForm({ cliente, profiles, onSave, onCancel }: ClienteFormProps) {
  const supabase = createClient()
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState('')

  const [nome, setNome] = useState(cliente?.nome ?? '')
  const [nicho, setNicho] = useState(cliente?.nicho ?? '')
  const [status, setStatus] = useState<ClienteStatus>(cliente?.status ?? 'onboarding')
  const [plataformas, setPlataformas] = useState<string[]>(cliente?.plataformas ?? [])
  const [desde, setDesde] = useState(cliente?.desde ?? '')
  const [responsavelId, setResponsavelId] = useState(cliente?.responsavel_id ?? '')

  function togglePlataforma(p: string) {
    setPlataformas(prev => prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p])
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!nome.trim()) { setErro('Nome é obrigatório.'); return }
    setLoading(true)
    setErro('')

    const payload = {
      nome: nome.trim(),
      nicho: nicho.trim() || null,
      status,
      plataformas: plataformas.length > 0 ? plataformas : null,
      desde: desde || null,
      responsavel_id: responsavelId || null,
    }

    const { error } = cliente
      ? await (supabase.from('clientes') as any).update(payload).eq('id', cliente.id) // eslint-disable-line
      : await (supabase.from('clientes') as any).insert(payload) // eslint-disable-line

    if (error) {
      setErro('Erro ao salvar. Tente novamente.')
      setLoading(false)
      return
    }

    onSave()
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <h2 className="font-semibold text-gray-900">{cliente ? 'Editar Cliente' : 'Novo Cliente'}</h2>
          <button onClick={onCancel} className="text-gray-400 hover:text-gray-600 transition">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-xs font-medium text-gray-600 mb-1">Nome *</label>
              <input
                value={nome}
                onChange={e => setNome(e.target.value)}
                placeholder="Nome do cliente"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Nicho</label>
              <input
                value={nicho}
                onChange={e => setNicho(e.target.value)}
                placeholder="ex: Advocacia, Saúde..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Status</label>
              <select
                value={status}
                onChange={e => setStatus(e.target.value as ClienteStatus)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                {STATUS_OPTIONS.map(o => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Início do contrato</label>
              <input
                type="date"
                value={desde}
                onChange={e => setDesde(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Responsável</label>
              <select
                value={responsavelId}
                onChange={e => setResponsavelId(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
              >
                <option value="">Nenhum</option>
                {profiles.map(p => (
                  <option key={p.id} value={p.id}>{p.nome}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-2">Plataformas</label>
            <div className="flex flex-wrap gap-2">
              {PLATAFORMAS_OPTIONS.map(p => (
                <button
                  key={p}
                  type="button"
                  onClick={() => togglePlataforma(p)}
                  className={`px-3 py-1 rounded-full text-xs font-medium border transition ${
                    plataformas.includes(p)
                      ? 'bg-brand-600 text-white border-brand-600'
                      : 'bg-white text-gray-600 border-gray-300 hover:border-brand-400'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {erro && <p className="text-sm text-red-600">{erro}</p>}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onCancel}
              className="flex-1 py-2 px-4 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 py-2 px-4 bg-brand-600 text-white text-sm font-medium rounded-lg hover:bg-brand-700 transition disabled:opacity-60"
            >
              {loading ? 'Salvando...' : 'Salvar'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
