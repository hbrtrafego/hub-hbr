'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/lib/supabase'
import type { Profile } from '@/types/database'

interface Props {
  profile: Profile | null
  email: string
}

export default function ConfiguracoesClient({ profile, email }: Props) {
  const router = useRouter()
  const supabase = createClient()
  const [nome, setNome]   = useState(profile?.nome  ?? '')
  const [cargo, setCargo] = useState(profile?.cargo ?? '')
  const [area, setArea]   = useState(profile?.area  ?? 'Head')
  const [loading, setLoading] = useState(false)
  const [sucesso, setSucesso] = useState(false)
  const [erro, setErro]   = useState('')

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!nome.trim()) { setErro('Nome é obrigatório.'); return }
    setLoading(true)
    setSucesso(false)
    setErro('')

    const profileId = profile?.id
    if (!profileId) { setErro('Perfil não encontrado. Recarregue a página (F5).'); setLoading(false); return }

    // Tentar salvar com area; se coluna não existir no banco, salvar sem ela
    const { error: err1 } = await (supabase.from('profiles') as any)
      .update({ nome: nome.trim(), cargo: cargo.trim() || null, area })
      .eq('id', profileId)

    if (err1) {
      // Coluna 'area' pode não existir — fallback sem ela
      const { error: err2 } = await (supabase.from('profiles') as any)
        .update({ nome: nome.trim(), cargo: cargo.trim() || null })
        .eq('id', profileId)

      if (err2) {
        setErro(`Erro: ${err2.message}`)
        setLoading(false)
        return
      }
      // Salvou sem area — avisar que SQL precisa ser rodado
      setSucesso(true)
      setErro('Nome e cargo salvos. Para salvar a Área, rode no Supabase: ALTER TABLE profiles ADD COLUMN IF NOT EXISTS area TEXT DEFAULT \'Head\';')
    } else {
      setSucesso(true)
    }

    router.refresh()
    setLoading(false)
  }

  return (
    <div className="px-6 py-6 max-w-xl">
      <h1 className="text-xl font-semibold text-ink mb-6">Configurações</h1>

      {/* Integrações */}
      <div className="bg-card border border-edge rounded-xl p-4 mb-4 flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-ink">Integrações Tintim</p>
          <p className="text-xs text-faint mt-0.5">Configurar webhooks CRM → Google Sheets por cliente</p>
        </div>
        <Link href="/configuracoes/tintim" className="text-xs px-3 py-1.5 bg-brand-600 hover:bg-brand-700 text-white rounded-lg transition font-medium">
          Gerenciar
        </Link>
      </div>

      <div className="bg-card border border-edge rounded-xl p-6">
        <h2 className="font-medium text-ink mb-4">Perfil</h2>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-dim mb-1">Email</label>
            <input
              value={email}
              disabled
              className="w-full px-3 py-2 border border-edge rounded-lg text-sm text-faint bg-canvas cursor-not-allowed"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-dim mb-1">Nome *</label>
            <input
              value={nome}
              onChange={e => setNome(e.target.value)}
              className="w-full px-3 py-2 border border-edge-strong rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-dim mb-1">Cargo</label>
            <input
              value={cargo}
              onChange={e => setCargo(e.target.value)}
              placeholder="ex: Analista de Tráfego, Head, Sócio..."
              className="w-full px-3 py-2 border border-edge-strong rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-dim mb-1">Área / Time</label>
            <select
              value={area}
              onChange={e => setArea(e.target.value)}
              className="w-full px-3 py-2 border border-edge-strong rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-accent bg-card">
              {['Head','Tráfego','Design','Social'].map(a => <option key={a}>{a}</option>)}
            </select>
            <p className="text-[11px] text-faint mt-1">Define qual equipe você pertence — filtra tarefas e destaques na Home.</p>
          </div>

          {sucesso && (
            <div className="px-3 py-2 bg-green-500/10 border border-green-500/20 rounded-lg">
              <p className="text-sm text-green-400">Perfil atualizado com sucesso!</p>
            </div>
          )}

          {erro && (
            <p className="text-sm text-red-400">{erro}</p>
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
