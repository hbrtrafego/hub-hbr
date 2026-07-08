'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

interface Integracao {
  id: string
  client_slug: string
  spreadsheet_id: string
  sheet_name: string
  ativo: boolean
  criado_em: string
}

interface Props {
  integracoes: Integracao[]
}

const WEBHOOK_BASE = 'https://hub-hbr.vercel.app/api/webhook/tintim'

export default function TintimConfigClient({ integracoes }: Props) {
  const router = useRouter()
  const [form, setForm] = useState({ client_slug: '', spreadsheet_id: '', sheet_name: 'Página1', ativo: true })
  const [editId, setEditId] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [erro, setErro] = useState('')
  const [sucesso, setSucesso] = useState('')

  function startEdit(item: Integracao) {
    setEditId(item.id)
    setForm({ client_slug: item.client_slug, spreadsheet_id: item.spreadsheet_id, sheet_name: item.sheet_name, ativo: item.ativo })
    setErro('')
    setSucesso('')
  }

  function cancelEdit() {
    setEditId(null)
    setForm({ client_slug: '', spreadsheet_id: '', sheet_name: 'Página1', ativo: true })
    setErro('')
    setSucesso('')
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!form.client_slug.trim() || !form.spreadsheet_id.trim()) {
      setErro('Slug e ID da planilha são obrigatórios.')
      return
    }
    setLoading(true)
    setErro('')
    setSucesso('')

    const res = await fetch('/api/tintim-integracoes', {
      method: editId ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(editId ? { id: editId, ...form } : form),
    })
    const data = await res.json()
    setLoading(false)

    if (!res.ok) {
      setErro(data.error ?? 'Erro ao salvar.')
      return
    }

    setSucesso(editId ? 'Integração atualizada!' : 'Integração criada!')
    cancelEdit()
    router.refresh()
  }

  async function handleToggle(item: Integracao) {
    await fetch('/api/tintim-integracoes', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: item.id, ativo: !item.ativo }),
    })
    router.refresh()
  }

  async function handleDelete(id: string) {
    if (!confirm('Deletar esta integração?')) return
    await fetch(`/api/tintim-integracoes?id=${id}`, { method: 'DELETE' })
    router.refresh()
  }

  return (
    <div className="px-6 py-6 max-w-3xl">
      <div className="flex items-center gap-3 mb-6">
        <Link href="/configuracoes" className="text-faint hover:text-white text-sm">← Configurações</Link>
        <span className="text-faint">/</span>
        <h1 className="text-xl font-semibold text-ink">Integrações Tintim</h1>
      </div>

      {/* Formulário novo / edição */}
      <div className="bg-card border border-edge rounded-xl p-6 mb-6">
        <h2 className="font-medium text-ink mb-4">{editId ? 'Editar integração' : 'Nova integração'}</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-dim mb-1">Slug do cliente *</label>
              <input
                value={form.client_slug}
                onChange={e => setForm(f => ({ ...f, client_slug: e.target.value.toLowerCase().replace(/\s/g, '-') }))}
                placeholder="ex: icami, orsegups"
                disabled={!!editId}
                className="w-full px-3 py-2 border border-edge-strong rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-accent disabled:opacity-50 disabled:cursor-not-allowed"
              />
              {form.client_slug && (
                <p className="text-[11px] text-faint mt-1">
                  Webhook: {WEBHOOK_BASE}/{form.client_slug}
                </p>
              )}
            </div>
            <div>
              <label className="block text-xs font-medium text-dim mb-1">Nome da aba *</label>
              <input
                value={form.sheet_name}
                onChange={e => setForm(f => ({ ...f, sheet_name: e.target.value }))}
                placeholder="Página1"
                className="w-full px-3 py-2 border border-edge-strong rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-accent"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-dim mb-1">ID da planilha Google Sheets *</label>
            <input
              value={form.spreadsheet_id}
              onChange={e => setForm(f => ({ ...f, spreadsheet_id: e.target.value.trim() }))}
              placeholder="ex: 1I7l232R4XtQlVsjbUXCJvTR4cKfUUV5IdUeYE0eONBk"
              className="w-full px-3 py-2 border border-edge-strong rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-accent font-mono"
            />
          </div>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="ativo"
              checked={form.ativo}
              onChange={e => setForm(f => ({ ...f, ativo: e.target.checked }))}
              className="rounded"
            />
            <label htmlFor="ativo" className="text-sm text-dim">Ativo</label>
          </div>

          {erro && <p className="text-sm text-red-400">{erro}</p>}
          {sucesso && <p className="text-sm text-green-400">{sucesso}</p>}

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium rounded-lg transition disabled:opacity-60"
            >
              {loading ? 'Salvando...' : editId ? 'Salvar alterações' : 'Criar integração'}
            </button>
            {editId && (
              <button type="button" onClick={cancelEdit} className="px-4 py-2 border border-edge text-sm text-faint hover:text-white rounded-lg transition">
                Cancelar
              </button>
            )}
          </div>
        </form>
      </div>

      {/* Lista de integrações */}
      <div className="bg-card border border-edge rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-edge">
          <h2 className="font-medium text-ink">Integrações cadastradas ({integracoes.length})</h2>
        </div>
        {integracoes.length === 0 ? (
          <p className="px-6 py-8 text-sm text-faint text-center">Nenhuma integração cadastrada ainda.</p>
        ) : (
          <div className="divide-y divide-edge">
            {integracoes.map(item => (
              <div key={item.id} className="px-6 py-4 flex items-center justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono text-sm text-ink font-medium">{item.client_slug}</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${item.ativo ? 'bg-green-500/15 text-green-400' : 'bg-red-500/15 text-red-400'}`}>
                      {item.ativo ? 'ATIVO' : 'INATIVO'}
                    </span>
                  </div>
                  <p className="text-xs text-faint truncate">Aba: {item.sheet_name}</p>
                  <p className="text-xs text-faint font-mono truncate">{item.spreadsheet_id}</p>
                  <p className="text-xs text-dim mt-1 break-all">{WEBHOOK_BASE}/{item.client_slug}</p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    onClick={() => handleToggle(item)}
                    className="text-xs px-2 py-1 border border-edge rounded hover:border-edge-strong text-faint hover:text-white transition"
                  >
                    {item.ativo ? 'Desativar' : 'Ativar'}
                  </button>
                  <button
                    onClick={() => startEdit(item)}
                    className="text-xs px-2 py-1 border border-edge rounded hover:border-edge-strong text-faint hover:text-white transition"
                  >
                    Editar
                  </button>
                  <button
                    onClick={() => handleDelete(item.id)}
                    className="text-xs px-2 py-1 border border-red-500/30 rounded hover:border-red-500/60 text-red-400 transition"
                  >
                    Deletar
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
