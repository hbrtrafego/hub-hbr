'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import type { Profile } from '@/types/database'

interface Props {
  profile: Profile | null
  email: string
}

export default function ConfiguracoesClient({ profile, email }: Props) {
  const router = useRouter()
  const supabase = createClient()
  const [nome, setNome] = useState(profile?.nome ?? '')
  const [cargo, setCargo] = useState(profile?.cargo ?? '')
  const [loading, setLoading] = useState(false)
  const [sucesso, setSucesso] = useState(false)
  const [erro, setErro] = useState('')

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!nome.trim()) { setErro('Nome é obrigatório.'); return }
    setLoading(true)
    setSucesso(false)
    setErro('')

    const { error } = await (supabase.from('profiles') as any) // eslint-disable-line
      .update({ nome: nome.trim(), cargo: cargo.trim() || null })
      .eq('id', profile?.id)

    if (error) {
      setErro('Erro ao salvar. Tente novamente.')
    } else {
      setSucesso(true)
      router.refresh()
    }
    setLoading(false)
  }

  return (
    <div className="px-6 py-6 max-w-xl">
      <h1 className="text-xl font-semibold text-gray-900 mb-6">Configurações</h1>

      <div className="bg-white border border-gray-200 rounded-xl p-6">
        <h2 className="font-medium text-gray-900 mb-4">Perfil</h2>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Email</label>
            <input
              value={email}
              disabled
              className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm text-gray-400 bg-gray-50 cursor-not-allowed"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Nome *</label>
            <input
              value={nome}
              onChange={e => setNome(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Cargo</label>
            <input
              value={cargo}
              onChange={e => setCargo(e.target.value)}
              placeholder="ex: Analista de Tráfego, Head, Sócio..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
          </div>

          {sucesso && (
            <div className="px-3 py-2 bg-green-50 border border-green-200 rounded-lg">
              <p className="text-sm text-green-700">Perfil atualizado com sucesso!</p>
            </div>
          )}

          {erro && (
            <p className="text-sm text-red-600">{erro}</p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium rounded-lg transition disabled:opacity-60"
          >
            {loading ? 'Salvando...' : 'Salvar alterações'}
          </button>
        </form>
      </div>
    </div>
  )
}
