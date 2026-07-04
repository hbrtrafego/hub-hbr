'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase'

interface Props {
  clienteId: string
  onSave: () => void
  onCancel: () => void
}

interface FormData {
  titulo: string
  tipo: 'leads'
  meta_account_id: string
  meta_tags: string[]
  meta_periodo_inicio: string
  meta_periodo_fim: string
  stract_spreadsheet_id: string
  stract_gid: string
  stract_pub_url: string
  acomp_spreadsheet_id: string
  acomp_gid: string
  acomp_pub_url: string
}

interface VerifyState {
  stract: { loading: boolean; columns: string[]; error: string }
  acomp:  { loading: boolean; columns: string[]; error: string }
}

const INITIAL: FormData = {
  titulo: '',
  tipo: 'leads',
  meta_account_id: '',
  meta_tags: [],
  meta_periodo_inicio: '',
  meta_periodo_fim: '',
  stract_spreadsheet_id: '',
  stract_gid: '',
  stract_pub_url: '',
  acomp_spreadsheet_id: '',
  acomp_gid: '',
  acomp_pub_url: '',
}

export default function NovoDashboardModal({ clienteId, onSave, onCancel }: Props) {
  const supabase = createClient()
  const [step, setStep] = useState(1)
  const [form, setForm] = useState<FormData>(INITIAL)
  const [tagInput, setTagInput] = useState('')
  const [saving, setSaving] = useState(false)
  const [erro, setErro] = useState('')
  const [verify, setVerify] = useState<VerifyState>({
    stract: { loading: false, columns: [], error: '' },
    acomp:  { loading: false, columns: [], error: '' },
  })

  function set(field: keyof FormData, value: string) {
    setForm(prev => ({ ...prev, [field]: value }))
  }

  function addTag() {
    const t = tagInput.trim()
    if (t && !form.meta_tags.includes(t)) {
      setForm(prev => ({ ...prev, meta_tags: [...prev.meta_tags, t] }))
    }
    setTagInput('')
  }

  function removeTag(tag: string) {
    setForm(prev => ({ ...prev, meta_tags: prev.meta_tags.filter(t => t !== tag) }))
  }

  async function verifySheet(which: 'stract' | 'acomp') {
    const id  = which === 'stract' ? form.stract_spreadsheet_id : form.acomp_spreadsheet_id
    const gid = which === 'stract' ? form.stract_gid            : form.acomp_gid
    if (!id || !gid) { setVerify(v => ({ ...v, [which]: { ...v[which], error: 'Preencha o Spreadsheet ID e o GID.' } })); return }

    setVerify(v => ({ ...v, [which]: { loading: true, columns: [], error: '' } }))
    try {
      const res = await fetch(`/api/verify-sheet?spreadsheetId=${encodeURIComponent(id)}&gid=${encodeURIComponent(gid)}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Erro')
      setVerify(v => ({ ...v, [which]: { loading: false, columns: data.columns, error: '' } }))
    } catch (e: any) {
      setVerify(v => ({ ...v, [which]: { loading: false, columns: [], error: e.message } }))
    }
  }

  async function handleSave() {
    if (!form.titulo.trim()) { setErro('Título é obrigatório.'); return }
    setSaving(true)
    setErro('')
    const { error } = await (supabase.from('dashboards') as any).insert({
      cliente_id:           clienteId,
      titulo:               form.titulo.trim(),
      tipo:                 form.tipo,
      meta_account_id:      form.meta_account_id || null,
      meta_tags:            form.meta_tags.length > 0 ? form.meta_tags : null,
      meta_periodo_inicio:  form.meta_periodo_inicio || null,
      meta_periodo_fim:     form.meta_periodo_fim || null,
      stract_spreadsheet_id: form.stract_spreadsheet_id || null,
      stract_gid:           form.stract_gid || null,
      stract_pub_url:       form.stract_pub_url || null,
      acomp_spreadsheet_id: form.acomp_spreadsheet_id || null,
      acomp_gid:            form.acomp_gid || null,
      acomp_pub_url:        form.acomp_pub_url || null,
    })
    if (error) { setErro('Erro ao salvar.'); setSaving(false); return }
    onSave()
  }

  return (
    <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div>
            <h2 className="font-semibold text-gray-900">Novo Dashboard</h2>
            <p className="text-xs text-gray-400 mt-0.5 uppercase tracking-wide font-medium">
              Passo {step} de 3 — {step === 1 ? 'Tipo' : step === 2 ? 'Meta Ads' : 'Planilhas'}
            </p>
          </div>
          <button onClick={onCancel} className="text-gray-400 hover:text-gray-600">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        <div className="px-6 py-5">
          {/* PASSO 1 */}
          {step === 1 && (
            <div className="space-y-5">
              {/* Tipo */}
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Tipo de dashboard</label>
                <button
                  type="button"
                  onClick={() => set('tipo', 'leads')}
                  className={`w-full text-left p-4 rounded-xl border-2 transition ${form.tipo === 'leads' ? 'border-orange-500 bg-orange-50' : 'border-gray-200 hover:border-gray-300'}`}
                >
                  <div className="flex items-center gap-3">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${form.tipo === 'leads' ? 'bg-orange-500' : 'bg-gray-100'}`}>
                      <svg className={`w-4 h-4 ${form.tipo === 'leads' ? 'text-white' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900 text-sm">Captação de Leads</p>
                      <p className="text-xs text-gray-400 mt-0.5">KPIs: Investimento, Leads, CPL Pago / Orgânico</p>
                    </div>
                  </div>
                </button>
              </div>
              {/* Título */}
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">Título do dashboard</label>
                <input
                  value={form.titulo}
                  onChange={e => set('titulo', e.target.value)}
                  placeholder="Ex: Meteórico Julho"
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-transparent"
                />
              </div>
            </div>
          )}

          {/* PASSO 2 */}
          {step === 2 && (
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">ID da conta de anúncios Meta</label>
                <input
                  value={form.meta_account_id}
                  onChange={e => set('meta_account_id', e.target.value)}
                  placeholder="Ex: 1234567890"
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                />
                <p className="text-xs text-gray-400 mt-1">Somente o número, sem <code className="bg-gray-100 px-1 rounded">act_</code></p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">Tags de filtro de campanha</label>
                <div className="flex gap-2">
                  <input
                    value={tagInput}
                    onChange={e => setTagInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addTag())}
                    placeholder="Ex: [NWB]"
                    className="flex-1 px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400"
                  />
                  <button onClick={addTag} type="button" className="px-3 py-2.5 bg-orange-500 text-white rounded-lg hover:bg-orange-600 transition text-sm font-medium">+</button>
                </div>
                <p className="text-xs text-gray-400 mt-1">Sem tags → busca todas as campanhas da conta</p>
                {form.meta_tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {form.meta_tags.map(t => (
                      <span key={t} className="inline-flex items-center gap-1 bg-orange-50 text-orange-700 border border-orange-200 px-2.5 py-0.5 rounded-full text-xs font-medium">
                        {t}
                        <button onClick={() => removeTag(t)} className="hover:text-orange-900">×</button>
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">Período início</label>
                  <input type="date" value={form.meta_periodo_inicio} onChange={e => set('meta_periodo_inicio', e.target.value)}
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1.5">Período fim</label>
                  <input type="date" value={form.meta_periodo_fim} onChange={e => set('meta_periodo_fim', e.target.value)}
                    className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
                </div>
              </div>
            </div>
          )}

          {/* PASSO 3 */}
          {step === 3 && (
            <div className="space-y-6">
              {/* Stract */}
              <div>
                <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                  <span className="w-5 h-5 rounded bg-blue-100 text-blue-700 text-xs flex items-center justify-center font-bold">S</span>
                  fb_report (Meta Ads Stract)
                </h3>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">Spreadsheet ID</label>
                    <input value={form.stract_spreadsheet_id} onChange={e => set('stract_spreadsheet_id', e.target.value)}
                      placeholder="1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
                    <p className="text-xs text-gray-400 mt-0.5">ID da URL: docs.google.com/spreadsheets/d/<strong>[ID]</strong>/edit</p>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">GID da aba</label>
                    <input value={form.stract_gid} onChange={e => set('stract_gid', e.target.value)}
                      placeholder="Ex: 733333918"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">URL de publicação (pubhtml)</label>
                    <input value={form.stract_pub_url} onChange={e => set('stract_pub_url', e.target.value)}
                      placeholder="https://docs.google.com/spreadsheets/d/.../pubhtml"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
                    <p className="text-xs text-gray-400 mt-0.5">Arquivo → Publicar na web → cole a URL aqui</p>
                  </div>
                  <button onClick={() => verifySheet('stract')} disabled={verify.stract.loading}
                    className="px-3 py-1.5 text-xs font-medium border border-blue-300 text-blue-700 rounded-lg hover:bg-blue-50 transition disabled:opacity-60">
                    {verify.stract.loading ? 'Verificando...' : '🔍 Verificar planilha'}
                  </button>
                  {verify.stract.columns.length > 0 && (
                    <div className="bg-green-50 border border-green-200 rounded-lg px-3 py-2">
                      <p className="text-xs text-green-700 font-medium">✓ Planilha acessível — colunas encontradas:</p>
                      <p className="text-xs text-green-600 mt-0.5">{verify.stract.columns.slice(0, 8).join(', ')}{verify.stract.columns.length > 8 ? '...' : ''}</p>
                    </div>
                  )}
                  {verify.stract.error && <p className="text-xs text-red-600">{verify.stract.error}</p>}
                </div>
              </div>

              {/* Acomp */}
              <div>
                <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
                  <span className="w-5 h-5 rounded bg-purple-100 text-purple-700 text-xs flex items-center justify-center font-bold">A</span>
                  Acompanhamento (leads diários)
                </h3>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">Spreadsheet ID</label>
                    <input value={form.acomp_spreadsheet_id} onChange={e => set('acomp_spreadsheet_id', e.target.value)}
                      placeholder="ID da planilha de acompanhamento"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">GID da aba</label>
                    <input value={form.acomp_gid} onChange={e => set('acomp_gid', e.target.value)}
                      placeholder="Ex: 0"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-500 mb-1">URL de publicação (pubhtml)</label>
                    <input value={form.acomp_pub_url} onChange={e => set('acomp_pub_url', e.target.value)}
                      placeholder="https://docs.google.com/spreadsheets/d/.../pubhtml"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-400" />
                  </div>
                  <button onClick={() => verifySheet('acomp')} disabled={verify.acomp.loading}
                    className="px-3 py-1.5 text-xs font-medium border border-purple-300 text-purple-700 rounded-lg hover:bg-purple-50 transition disabled:opacity-60">
                    {verify.acomp.loading ? 'Verificando...' : '🔍 Verificar planilha'}
                  </button>
                  {verify.acomp.columns.length > 0 && (
                    <div className="bg-green-50 border border-green-200 rounded-lg px-3 py-2">
                      <p className="text-xs text-green-700 font-medium">✓ Planilha acessível — colunas encontradas:</p>
                      <p className="text-xs text-green-600 mt-0.5">{verify.acomp.columns.slice(0, 8).join(', ')}{verify.acomp.columns.length > 8 ? '...' : ''}</p>
                    </div>
                  )}
                  {verify.acomp.error && <p className="text-xs text-red-600">{verify.acomp.error}</p>}
                </div>
              </div>
            </div>
          )}

          {erro && <p className="text-sm text-red-600 mt-4">{erro}</p>}
        </div>

        {/* Footer */}
        <div className="flex gap-3 px-6 py-4 border-t border-gray-200">
          {step > 1 ? (
            <button onClick={() => setStep(s => s - 1)}
              className="flex items-center gap-1.5 px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition">
              ← Voltar
            </button>
          ) : (
            <button onClick={onCancel}
              className="px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition">
              Cancelar
            </button>
          )}
          <div className="flex-1" />
          {step < 3 ? (
            <button
              onClick={() => { if (step === 1 && !form.titulo.trim()) { setErro('Preencha o título.'); return }; setErro(''); setStep(s => s + 1) }}
              className="flex items-center gap-1.5 px-5 py-2 bg-orange-500 hover:bg-orange-600 text-white text-sm font-medium rounded-lg transition">
              Próximo →
            </button>
          ) : (
            <button onClick={handleSave} disabled={saving}
              className="flex items-center gap-1.5 px-5 py-2 bg-orange-500 hover:bg-orange-600 text-white text-sm font-medium rounded-lg transition disabled:opacity-60">
              {saving ? 'Salvando...' : '✓ Salvar dashboard'}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
