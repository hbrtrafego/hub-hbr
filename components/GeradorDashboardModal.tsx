'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase'
import type { DashboardConfig } from '@/types/dashboard'

interface Props {
  clienteId: string
  onSave: () => void
  onCancel: () => void
}

const PLACEHOLDER = `Exemplo:
Cliente Orsegups — dashboard de captação de leads com 7 verticais.

Verticais e GIDs Meta Ads:
- Capital Humano: fb_report GID 564533625
- Portaria: fb_report GID 243766374
- Alarme: fb_report GID 0
- Gestão Veículos: fb_report GID 1203428526
- Branding Terms: fb_report GID 812098395

Verticais e GIDs Google Ads:
- Capital Humano: pmax GID 810923445 + search GID 242347431
- Portaria: pmax GID 716453967 + search GID 1202387146
- Alarme: search GID 1668412680
- Alarme 365: pmax GID 1614370927
- Gestão Veículos: pmax GID 368197026 + search GID 1794230828
- Frotas: pmax GID 495611038 + search GID 604619875

Planilha de leads (todas verticais):
Spreadsheet ID: 19pr41SG5ap60JQGTU-HUh-7CRS5W_VJdLH30YOAvs9o
GID: 0
Coluna de identificação da vertical: 'Nome do Fluxo'

Mapeamentos Nome do Fluxo → vertical:
- contém 'Capital Humano' → Capital Humano
- contém 'Portaria' → Portaria
- contém 'Alarme 365' → Alarme 365
- contém 'Alarme' → Alarme
- contém 'Gestão' ou 'Veiculo' → Gestão Veículos
- contém 'Frota' → Frotas
- contém 'Branding' → Branding Terms`

export default function GeradorDashboardModal({ clienteId, onSave, onCancel }: Props) {
  const supabase = createClient()

  const [prompt, setPrompt]         = useState('')
  const [titulo, setTitulo]         = useState('')
  const [loading, setLoading]       = useState(false)
  const [error, setError]           = useState('')
  const [config, setConfig]         = useState<DashboardConfig | null>(null)
  const [jsonStr, setJsonStr]       = useState('')
  const [showJson, setShowJson]     = useState(false)
  const [editingJson, setEditingJson] = useState(false)
  const [jsonParseError, setJsonParseError] = useState('')
  const [saving, setSaving]         = useState(false)

  async function handleGenerate() {
    if (!prompt.trim()) return
    setLoading(true)
    setError('')
    setConfig(null)
    setJsonStr('')
    setShowJson(false)
    setEditingJson(false)

    try {
      const res = await fetch('/api/ia/gerar-dashboard', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt, titulo: titulo.trim() || undefined }),
      })
      const data = await res.json()

      if (!data.success) {
        setError(data.error + (data.raw ? `\n\nResposta bruta:\n${data.raw}` : ''))
        return
      }

      setConfig(data.config)
      setJsonStr(JSON.stringify(data.config, null, 2))
      if (!titulo.trim()) setTitulo(data.config.titulo ?? '')
      setShowJson(true)
    } catch (e: any) {
      setError(e.message ?? 'Erro ao conectar com a IA')
    } finally {
      setLoading(false)
    }
  }

  function handleJsonEdit(value: string) {
    setJsonStr(value)
    try {
      const parsed = JSON.parse(value)
      setConfig(parsed)
      setJsonParseError('')
    } catch {
      setJsonParseError('JSON inválido — corrija antes de salvar')
    }
  }

  async function handleSave() {
    if (!config) return
    setSaving(true)
    setError('')

    try {
      const finalTitulo = titulo.trim() || config.titulo || 'Dashboard IA'
      const { error: dbError } = await (supabase.from('dashboards') as any).insert({
        cliente_id:       clienteId,
        titulo:           finalTitulo,
        config:           config,
        prompt_original:  prompt,
        gerado_por_ia:    true,
      })

      if (dbError) throw new Error(dbError.message)
      onSave()
    } catch (e: any) {
      setError(e.message ?? 'Erro ao salvar dashboard')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
      <div className="bg-card rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-5 border-b border-edge">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-ink font-semibold text-ink">✦ Gerar Dashboard com IA</h2>
              <p className="text-xs text-faint mt-0.5">Descreva o dashboard e cole os GIDs das planilhas</p>
            </div>
            <button onClick={onCancel} className="text-faint hover:text-dim transition">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {/* Título */}
          <div>
            <label className="block text-xs font-medium text-dim mb-1.5">
              Título do dashboard <span className="text-faint font-normal">(opcional — a IA gera se vazio)</span>
            </label>
            <input
              type="text"
              value={titulo}
              onChange={e => setTitulo(e.target.value)}
              placeholder="Ex: Orsegups — Captação de Leads"
              className="w-full px-3 py-2 border border-edge rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-transparent"
            />
          </div>

          {/* Prompt */}
          <div>
            <label className="block text-xs font-medium text-dim mb-1.5">Descreva o dashboard</label>
            <textarea
              value={prompt}
              onChange={e => setPrompt(e.target.value)}
              placeholder={PLACEHOLDER}
              rows={12}
              className="w-full px-3 py-2.5 border border-edge rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-transparent resize-y min-h-[200px]"
            />
          </div>

          {/* Botão Gerar */}
          <button
            onClick={handleGenerate}
            disabled={loading || !prompt.trim()}
            className="w-full py-2.5 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                A IA está interpretando seu prompt...
              </>
            ) : (
              '✦ Gerar configuração'
            )}
          </button>

          {/* Erro */}
          {error && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-lg p-3">
              <p className="text-xs text-red-400 font-medium">Erro</p>
              <pre className="text-xs text-red-400 mt-1 whitespace-pre-wrap font-mono">{error}</pre>
            </div>
          )}

          {/* JSON Preview */}
          {showJson && jsonStr && (
            <div className="border border-edge rounded-xl overflow-hidden">
              <button
                onClick={() => setShowJson(v => !v)}
                className="w-full flex items-center justify-between px-4 py-2.5 bg-canvas hover:bg-elevated transition text-sm font-medium text-dim"
              >
                <span>Ver configuração gerada</span>
                <svg
                  className={`w-4 h-4 text-faint transition-transform ${showJson ? 'rotate-180' : ''}`}
                  fill="none" stroke="currentColor" viewBox="0 0 24 24"
                >
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                </svg>
              </button>

              {showJson && (
                <div className="bg-gray-900 p-4">
                  {editingJson ? (
                    <>
                      <textarea
                        value={jsonStr}
                        onChange={e => handleJsonEdit(e.target.value)}
                        className="w-full bg-transparent font-mono text-xs text-emerald-400 min-h-[260px] outline-none resize-y"
                        spellCheck={false}
                      />
                      {jsonParseError && (
                        <p className="text-red-400 text-xs mt-1">{jsonParseError}</p>
                      )}
                    </>
                  ) : (
                    <pre className="font-mono text-xs text-emerald-400 overflow-auto max-h-64 whitespace-pre-wrap">
                      {jsonStr}
                    </pre>
                  )}

                  <div className="flex gap-2 mt-3">
                    <button
                      onClick={() => { setEditingJson(v => !v); setJsonParseError('') }}
                      className="px-3 py-1.5 text-xs font-medium bg-gray-700 hover:bg-gray-600 text-gray-200 rounded-lg transition"
                    >
                      {editingJson ? 'Fechar editor' : 'Editar JSON'}
                    </button>
                    <button
                      onClick={handleGenerate}
                      disabled={loading}
                      className="px-3 py-1.5 text-xs font-medium bg-gray-700 hover:bg-gray-600 text-gray-200 rounded-lg transition disabled:opacity-50"
                    >
                      Regenerar
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-edge flex gap-3">
          <button
            onClick={handleSave}
            disabled={!config || saving || !!jsonParseError}
            className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-medium rounded-lg transition flex items-center justify-center gap-2"
          >
            {saving ? (
              <>
                <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                Salvando...
              </>
            ) : (
              'Salvar dashboard'
            )}
          </button>
          <button
            onClick={onCancel}
            className="px-5 py-2.5 border border-edge text-dim text-sm font-medium rounded-lg hover:bg-elevated transition"
          >
            Cancelar
          </button>
        </div>
      </div>
    </div>
  )
}
