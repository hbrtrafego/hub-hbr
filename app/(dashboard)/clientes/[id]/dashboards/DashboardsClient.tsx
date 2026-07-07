'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import DashboardConfigModal from '@/components/DashboardConfigModal'
import DashboardView from '@/components/DashboardView'
import type { Dashboard, Vertical } from '@/types/index'
import type { Cliente } from '@/types/database'

interface Props {
  cliente: Cliente
  initialDashboards: Dashboard[]
  initialVerticais: Record<string, Vertical[]>
}

export default function DashboardsClient({ cliente, initialDashboards, initialVerticais }: Props) {
  const router   = useRouter()
  const supabase = createClient()

  const [dashboards, setDashboards]     = useState<Dashboard[]>(initialDashboards)
  const [verticaisMap, setVerticaisMap] = useState<Record<string, Vertical[]>>(initialVerticais)
  const [showModal, setShowModal]       = useState(false)
  const [editingDash, setEditingDash]   = useState<Dashboard | null>(null)

  // ── Share link state ────────────────────────────────────────────────────────
  const [shareToken, setShareToken] = useState<string | null>(cliente.share_token ?? null)
  const [showShare, setShowShare]   = useState(false)
  const [sharing, setSharing]       = useState(false)
  const [copied, setCopied]         = useState(false)
  const [origin, setOrigin]         = useState('')
  useEffect(() => { setOrigin(window.location.origin) }, [])

  const shareUrl = shareToken ? `${origin}/compartilhar/${shareToken}` : null

  async function handleGenerateLink() {
    setSharing(true)
    const token = crypto.randomUUID()
    await (supabase.from('clientes') as any).update({ share_token: token }).eq('id', cliente.id)
    setShareToken(token)
    setSharing(false)
  }

  async function handleRevokeLink() {
    if (!confirm('Revogar link? O cliente não conseguirá mais acessar o dashboard com o link atual.')) return
    await (supabase.from('clientes') as any).update({ share_token: null }).eq('id', cliente.id)
    setShareToken(null)
  }

  async function handleCopy() {
    if (!shareUrl) return
    await navigator.clipboard.writeText(shareUrl)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  const [viewDash, setViewDash]         = useState<Dashboard | null>(null)

  async function handleDelete(dashId: string) {
    if (!confirm('Excluir este dashboard e todas as suas verticais?')) return
    await (supabase.from('dashboards') as any).delete().eq('id', dashId)
    setDashboards(prev => prev.filter(d => d.id !== dashId))
  }

  function handleSaved() {
    setShowModal(false)
    setEditingDash(null)
    router.refresh()
  }

  // ── Inline dashboard view ──────────────────────────────────────────────────
  if (viewDash) {
    const verts = verticaisMap[viewDash.id] ?? []
    return (
      <div className="px-6 pt-5 pb-6">
        <button onClick={() => setViewDash(null)}
          className="flex items-center gap-1.5 text-sm text-faint hover:text-ink mb-5 transition">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Voltar para Dashboards
        </button>
        <div className="mb-5">
          <h1 className="text-lg font-semibold text-ink">
            {cliente.nome} <span className="text-faint font-normal">|</span> {viewDash.titulo}
          </h1>
          <p className="text-xs text-faint mt-0.5">
            {verts.length} vertical{verts.length !== 1 ? 'is' : ''}
            {viewDash.tem_meta   && ' · Meta Ads'}
            {viewDash.tem_google && ' · Google Ads'}
          </p>
        </div>
        <DashboardView dashboard={viewDash} verticais={verts} />
      </div>
    )
  }

  // ── Lista de dashboards ────────────────────────────────────────────────────
  return (
    <div className="px-6 py-6">
      <div className="flex items-center gap-2 text-sm text-faint mb-5">
        <Link href="/clientes" className="hover:text-dim transition">Clientes</Link>
        <span>/</span>
        <Link href={`/clientes/${cliente.id}`} className="hover:text-dim transition">{cliente.nome}</Link>
        <span>/</span>
        <span className="text-ink">Dashboards</span>
      </div>

      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-semibold text-ink">Dashboards</h1>
          <p className="text-sm text-faint mt-0.5">{dashboards.length} dashboard{dashboards.length !== 1 ? 's' : ''}</p>
        </div>
        <div className="flex gap-2">
          {/* Compartilhar */}
          <button onClick={() => setShowShare(v => !v)}
            className={`flex items-center gap-2 px-4 py-2 border text-sm font-medium rounded-lg transition ${showShare ? 'bg-accent/10 border-accent/30 text-accent' : 'border-edge text-dim hover:border-edge-strong hover:text-ink'}`}>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
            </svg>
            Compartilhar
          </button>
          <button onClick={() => { setEditingDash(null); setShowModal(true) }}
            className="flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium rounded-lg transition">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            Novo dashboard
          </button>
        </div>
      </div>

      {/* ── Share panel ─────────────────────────────────────────────────────── */}
      {showShare && (
        <div className="bg-card border border-edge rounded-xl p-4 mb-5">
          <div className="flex items-start justify-between mb-3">
            <div>
              <p className="text-sm font-semibold text-ink">Link público do cliente</p>
              <p className="text-xs text-faint mt-0.5">Sem login — qualquer pessoa com o link vê os dashboards deste cliente</p>
            </div>
            <button onClick={() => setShowShare(false)} className="text-faint hover:text-ink">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>

          {shareUrl ? (
            <div className="space-y-3">
              <div className="flex gap-2">
                <input readOnly value={shareUrl}
                  className="flex-1 px-3 py-2 bg-elevated border border-edge rounded-lg text-xs font-mono text-dim focus:outline-none" />
                <button onClick={handleCopy}
                  className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition ${copied ? 'bg-green-500/20 text-green-400 border border-green-500/20' : 'bg-accent/10 border border-accent/30 text-accent hover:bg-accent/20'}`}>
                  {copied ? '✓ Copiado' : 'Copiar'}
                </button>
                <a href={shareUrl} target="_blank" rel="noopener noreferrer"
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-edge text-dim hover:text-ink hover:border-edge-strong rounded-lg transition">
                  Abrir →
                </a>
              </div>
              <button onClick={handleRevokeLink}
                className="text-xs text-red-400 hover:text-red-300 transition">
                Revogar link (invalida o link atual)
              </button>
            </div>
          ) : (
            <button onClick={handleGenerateLink} disabled={sharing}
              className="flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition">
              {sharing
                ? <><div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />Gerando...</>
                : '+ Gerar link público'
              }
            </button>
          )}
        </div>
      )}

      {dashboards.length === 0 && (
        <div className="bg-card border border-edge rounded-xl py-16 text-center">
          <div className="w-12 h-12 bg-canvas rounded-xl flex items-center justify-center mx-auto mb-3">
            <svg className="w-6 h-6 text-faint" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          </div>
          <p className="text-ink font-medium">Nenhum dashboard ainda</p>
          <p className="text-faint text-sm mt-1">Configure o primeiro dashboard para este cliente</p>
          <button onClick={() => setShowModal(true)}
            className="mt-4 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium rounded-lg transition">
            + Novo dashboard
          </button>
        </div>
      )}

      {dashboards.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {dashboards.map(dash => {
            const verts       = verticaisMap[dash.id] ?? []
            const configurado = verts.some(v => v.meta_gid || (v.google_gids && v.google_gids.length > 0))

            return (
              <div key={dash.id} className="bg-card border border-edge rounded-xl p-5 hover:shadow-md transition">
                <div className="flex items-start gap-3 mb-4">
                  <div className="w-10 h-10 bg-canvas rounded-xl flex items-center justify-center flex-shrink-0">
                    <svg className="w-5 h-5 text-faint" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                    </svg>
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-ink text-sm">{dash.titulo}</h3>
                    <p className="text-xs text-faint mt-0.5">
                      {verts.length} vertical{verts.length !== 1 ? 'is' : ''}
                      {' · '}
                      {[dash.tem_meta && 'Meta', dash.tem_google && 'Google'].filter(Boolean).join(' + ')}
                    </p>

                    {/* Vertical color dots */}
                    {verts.length > 0 && (
                      <div className="flex gap-1 mt-2 flex-wrap">
                        {verts.map(v => (
                          <div key={v.id} title={v.nome} className="w-2 h-2 rounded-full" style={{ backgroundColor: v.cor }} />
                        ))}
                      </div>
                    )}

                    {/* Abas */}
                    {(dash.abas_habilitadas ?? []).length > 0 && (
                      <div className="flex gap-1 mt-1.5 flex-wrap">
                        {(dash.abas_habilitadas ?? []).filter(a => a !== 'verticais').map(a => (
                          <span key={a} className="px-1.5 py-0.5 bg-elevated text-faint text-xs rounded">
                            {a === 'visao-geral' ? 'Visão Geral' : a === 'comparativos' ? 'Comparativos' : a}
                          </span>
                        ))}
                        {(dash.abas_habilitadas ?? []).includes('verticais') && (
                          <span className="px-1.5 py-0.5 bg-elevated text-faint text-xs rounded">
                            {verts.length} vert.
                          </span>
                        )}
                      </div>
                    )}

                    <div className="flex items-center gap-1.5 mt-2">
                      <span className={`w-1.5 h-1.5 rounded-full ${configurado ? 'bg-emerald-500/100' : 'bg-yellow-400'}`} />
                      <span className={`text-xs font-medium ${configurado ? 'text-emerald-400' : 'text-yellow-600'}`}>
                        {configurado ? 'Configurado' : 'Incompleto'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex gap-2">
                  <button onClick={() => setViewDash(dash)}
                    className="flex-1 py-2 bg-gray-900 hover:bg-gray-700 text-white text-xs font-medium rounded-lg transition">
                    Abrir
                  </button>
                  <button onClick={() => { setEditingDash(dash); setShowModal(true) }}
                    className="px-3 py-2 border border-edge-strong text-dim text-xs font-medium rounded-lg hover:bg-elevated transition">
                    Editar
                  </button>
                  <button onClick={() => handleDelete(dash.id)}
                    className="px-3 py-2 border border-red-200 text-red-500 text-xs font-medium rounded-lg hover:bg-red-500/10 transition">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {showModal && (
        <DashboardConfigModal
          clienteId={cliente.id}
          dashboard={editingDash ?? undefined}
          verticais={editingDash ? (verticaisMap[editingDash.id] ?? []) : []}
          onSave={handleSaved}
          onCancel={() => { setShowModal(false); setEditingDash(null) }}
        />
      )}
    </div>
  )
}
