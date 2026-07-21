'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase'
import type { Dashboard, Vertical, VerticalFormData, LeadsMapeamento } from '@/types/index'

const CORES = ['#3b82f6','#8b5cf6','#ef4444','#f97316','#10b981','#06b6d4','#ec4899','#eab308','#4d7c5f']

const ABAS_OPTIONS = [
  { id: 'visao-geral',  label: 'Visão Geral',  desc: 'consolidado de todas as verticais' },
  { id: 'verticais',    label: 'Verticais',     desc: 'aba por campanha/produto' },
  { id: 'comparativos', label: 'Comparativos',  desc: 'comparativo semanal entre verticais' },
  { id: 'pesquisa',     label: 'Pesquisa',      desc: 'análise de formulário (em breve)', disabled: true },
]

function gerarSlug(nome: string): string {
  return nome.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

function emptyVertical(): VerticalFormData {
  return {
    _key: Math.random().toString(36).slice(2), nome: '', slug: '', cor: CORES[0],
    temMeta: false, meta_spreadsheet_id: '', meta_gid: '', meta_tags: [],
    temGoogle: false, google_spreadsheet_id: '', google_gids: [''], google_tags: [],
    temLeads: false, usarPlanilhaPadraoLeads: true, leads_spreadsheet_id: '', leads_gid: '', leads_substring: '',
    leads_mapeamento: { coluna_vertical: '', coluna_origem: '', coluna_utm_publico: '', coluna_utm_anuncio: '', coluna_data: '', valores_meta: ['facebook', 'meta_ads', 'ads_fb', 'ads_ig', 'meta'], valores_google: ['google', 'trafego_search', 'trafego_pmax', 'pmax'] },
    periodo_inicio: '', periodo_fim: '',
  }
}

function verticalToForm(v: Vertical): VerticalFormData {
  return {
    _key: v.id, id: v.id, nome: v.nome, slug: v.slug, cor: v.cor,
    temMeta: !!v.meta_gid,
    meta_spreadsheet_id: v.meta_spreadsheet_id ?? '', meta_gid: v.meta_gid ?? '', meta_tags: v.meta_tags ?? [],
    temGoogle: !!(v.google_gids?.length),
    google_spreadsheet_id: v.google_spreadsheet_id ?? '', google_gids: v.google_gids?.length ? v.google_gids : [''], google_tags: v.google_tags ?? [],
    temLeads: !!v.leads_gid, usarPlanilhaPadraoLeads: !v.leads_spreadsheet_id,
    leads_spreadsheet_id: v.leads_spreadsheet_id ?? '', leads_gid: v.leads_gid ?? '',
    leads_substring: v.leads_substring ?? '',
    leads_mapeamento: (v.leads_mapeamento as LeadsMapeamento) ?? {
      coluna_vertical: v.leads_coluna_vertical ?? '', coluna_origem: '', coluna_utm_publico: '', coluna_utm_anuncio: '', coluna_data: '',
      valores_meta: ['facebook', 'meta_ads', 'ads_fb', 'ads_ig', 'meta'],
      valores_google: ['google', 'trafego_search', 'trafego_pmax', 'pmax'],
    },
    periodo_inicio: v.periodo_inicio ?? '', periodo_fim: v.periodo_fim ?? '',
  }
}

// ── Shared sub-components ──────────────────────────────────────────────────────

function Toggle({ value, onChange, label }: { value: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" onClick={() => onChange(!value)}
      className="flex items-center gap-2 text-sm text-dim select-none">
      <div className={`w-9 h-5 rounded-full transition-colors relative ${value ? 'bg-brand-600' : 'bg-elevated'}`}>
        <div className={`absolute top-0.5 left-0.5 w-4 h-4 bg-card rounded-full shadow transition-transform ${value ? 'translate-x-4' : ''}`} />
      </div>
      {label}
    </button>
  )
}

function Field({ label, helper, children }: { label: string; helper?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-medium text-dim mb-1">{label}</label>
      {children}
      {helper && <p className="text-xs text-faint mt-1">{helper}</p>}
    </div>
  )
}

function Input({ value, onChange, placeholder, type = 'text' }: { value: string; onChange: (v: string) => void; placeholder?: string; type?: string }) {
  return (
    <input type={type} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
      className="w-full px-3 py-2 border border-edge rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-accent focus:border-transparent" />
  )
}

function VerifyButton({ spreadsheetId, gid, onResult }: { spreadsheetId: string; gid: string; onResult: (cols: string[] | null, err: string) => void }) {
  const [loading, setLoading] = useState(false)

  async function verify() {
    if (!spreadsheetId || !gid) { onResult(null, 'Preencha o Spreadsheet ID e o GID.'); return }
    setLoading(true)
    try {
      const res = await fetch(`/api/verify-sheet?spreadsheetId=${encodeURIComponent(spreadsheetId)}&gid=${encodeURIComponent(gid)}`)
      const data = await res.json()
      if (data.ok) onResult(data.columns, '')
      else onResult(null, data.error)
    } finally { setLoading(false) }
  }

  return (
    <button type="button" onClick={verify} disabled={loading}
      className="px-3 py-1.5 text-xs font-medium bg-elevated hover:bg-elevated text-dim rounded-lg transition disabled:opacity-50">
      {loading ? '...' : 'Verificar'}
    </button>
  )
}

// ── Vertical Edit Panel ────────────────────────────────────────────────────────

interface VerticalPanelProps {
  form: VerticalFormData
  onChange: (f: VerticalFormData) => void
  onSave: () => void
  onCancel: () => void
  temMeta: boolean
  temGoogle: boolean
  hasDefault: boolean
  defaultLeadsSpreadsheetId: string
}

function VerticalPanel({ form, onChange, onSave, onCancel, temMeta, temGoogle, hasDefault, defaultLeadsSpreadsheetId }: VerticalPanelProps) {
  const [tagInput, setTagInput] = useState('')
  const [verifyMsg, setVerifyMsg] = useState<Record<string, string>>({})
  const [leadsColunas, setLeadsColunas] = useState<string[]>([])
  const [leadsAmostra, setLeadsAmostra] = useState<Record<string, string>>({})
  const [leadsVerifying, setLeadsVerifying] = useState(false)
  const [leadsVerifyMsg, setLeadsVerifyMsg] = useState('')
  const [metaTagInput, setMetaTagInput] = useState('')
  const [googleTagInput, setGoogleTagInput] = useState('')
  const [googleCampTagInput, setGoogleCampTagInput] = useState('')

  const up    = (field: Partial<VerticalFormData>) => onChange({ ...form, ...field })
  const upMap = (field: Partial<LeadsMapeamento>) => onChange({ ...form, leads_mapeamento: { ...form.leads_mapeamento, ...field } })

  async function verificarLeadsGID() {
    const spreadId = form.usarPlanilhaPadraoLeads ? defaultLeadsSpreadsheetId : form.leads_spreadsheet_id
    if (!spreadId || !form.leads_gid) { setLeadsVerifyMsg('Preencha o Spreadsheet ID e o GID.'); return }
    setLeadsVerifying(true); setLeadsVerifyMsg('')
    try {
      const res = await fetch(`/api/sheets/colunas?spreadsheetId=${encodeURIComponent(spreadId)}&gid=${encodeURIComponent(form.leads_gid)}`)
      const data = await res.json()
      if (data.colunas) {
        setLeadsColunas(data.colunas)
        setLeadsAmostra(data.amostra ?? {})
        setLeadsVerifyMsg(`✓ ${data.colunas.length} colunas encontradas`)
      } else {
        setLeadsVerifyMsg(`✗ ${data.error}`)
      }
    } finally { setLeadsVerifying(false) }
  }

  function addTag() {
    const t = tagInput.trim()
    if (t && !form.meta_tags.includes(t)) up({ meta_tags: [...form.meta_tags, t] })
    setTagInput('')
  }

  function handleVerify(key: string, cols: string[] | null, err: string) {
    setVerifyMsg(prev => ({ ...prev, [key]: cols ? `✓ ${cols.slice(0, 3).join(', ')}` : `✗ ${err}` }))
  }

  const metaSpreadId = form.meta_spreadsheet_id

  return (
    <div className="border border-edge rounded-xl p-5 bg-canvas space-y-5">
      {/* Identificação */}
      <div className="grid grid-cols-2 gap-4">
        <Field label="Nome da vertical">
          <Input value={form.nome} onChange={v => up({ nome: v, slug: gerarSlug(v) })} placeholder="Ex: Capital Humano" />
        </Field>
        <div>
          <label className="block text-xs font-medium text-dim mb-1">Cor</label>
          <div className="flex gap-2 flex-wrap mt-1">
            {CORES.map(c => (
              <button key={c} type="button" onClick={() => up({ cor: c })}
                className={`w-7 h-7 rounded-full transition ${form.cor === c ? 'ring-2 ring-offset-2 ring-gray-700' : ''}`}
                style={{ backgroundColor: c }} />
            ))}
          </div>
        </div>
      </div>

      {/* Meta Ads */}
      {temMeta && (
        <div className="space-y-3 pt-3 border-t border-edge">
          <Toggle value={form.temMeta} onChange={v => up({ temMeta: v })} label="Meta Ads" />
          {form.temMeta && (
            <div className="space-y-3 pl-2">
              <Field label="Spreadsheet ID *" helper="ID entre /d/ e /edit na URL">
                <Input value={form.meta_spreadsheet_id} onChange={v => up({ meta_spreadsheet_id: v })} placeholder="1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms" />
              </Field>
              <Field label="GID da aba *">
                <div className="flex gap-2">
                  <Input value={form.meta_gid} onChange={v => up({ meta_gid: v })} placeholder="Ex: 564533625" />
                  <VerifyButton spreadsheetId={form.meta_spreadsheet_id} gid={form.meta_gid} onResult={(c, e) => handleVerify('meta', c, e)} />
                </div>
                {verifyMsg.meta && <p className={`text-xs mt-1 ${verifyMsg.meta.startsWith('✓') ? 'text-emerald-400' : 'text-red-500'}`}>{verifyMsg.meta}</p>}
              </Field>
              <Field label="Tags de filtro (Campaign Name)" helper="Deixe vazio para pegar todas as campanhas do GID">
                <div className="flex gap-2 mb-2">
                  <input value={tagInput} onChange={e => setTagInput(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag() } }}
                    placeholder="Ex: Capital Humano" className="flex-1 px-3 py-2 border border-edge rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-accent" />
                  <button type="button" onClick={addTag} className="px-3 py-2 text-xs bg-elevated rounded-lg">+</button>
                </div>
                <div className="flex flex-wrap gap-1">
                  {form.meta_tags.map(t => (
                    <span key={t} className="flex items-center gap-1 px-2 py-0.5 bg-blue-100 text-blue-700 text-xs rounded-full">
                      {t}
                      <button type="button" onClick={() => up({ meta_tags: form.meta_tags.filter(x => x !== t) })}>✕</button>
                    </span>
                  ))}
                </div>
              </Field>
            </div>
          )}
        </div>
      )}

      {/* Google Ads */}
      {temGoogle && (
        <div className="space-y-3 pt-3 border-t border-edge">
          <Toggle value={form.temGoogle} onChange={v => up({ temGoogle: v })} label="Google Ads" />
          {form.temGoogle && (
            <div className="space-y-3 pl-2">
              <Field label="Spreadsheet ID *" helper="ID entre /d/ e /edit na URL">
                <Input value={form.google_spreadsheet_id} onChange={v => up({ google_spreadsheet_id: v })} placeholder="1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms" />
              </Field>
              <Field label="GIDs das abas (pmax + search) *" helper="Adicione um GID por linha">
                <div className="space-y-2">
                  {form.google_gids.map((gid, i) => (
                    <div key={i} className="flex gap-2">
                      <Input value={gid} onChange={v => { const arr = [...form.google_gids]; arr[i] = v; up({ google_gids: arr }) }} placeholder="Ex: 810923445" />
                      <VerifyButton spreadsheetId={form.google_spreadsheet_id} gid={gid} onResult={(c, e) => handleVerify(`g${i}`, c, e)} />
                      {form.google_gids.length > 1 && (
                        <button type="button" onClick={() => up({ google_gids: form.google_gids.filter((_, j) => j !== i) })}
                          className="px-2 text-red-400 hover:text-red-400">✕</button>
                      )}
                    </div>
                  ))}
                  {verifyMsg[`g${form.google_gids.length - 1}`] && (
                    <p className={`text-xs ${verifyMsg[`g${form.google_gids.length - 1}`].startsWith('✓') ? 'text-emerald-400' : 'text-red-500'}`}>
                      {verifyMsg[`g${form.google_gids.length - 1}`]}
                    </p>
                  )}
                  <button type="button" onClick={() => up({ google_gids: [...form.google_gids, ''] })}
                    className="text-xs text-brand-600 hover:text-brand-700 font-medium">+ Adicionar GID</button>
                </div>
              </Field>
              <Field label="Tags de filtro (Campaign Name)" helper="Deixe vazio para pegar todas as campanhas dos GIDs. Funciona igual ao Meta — filtra por substring no nome da campanha.">
                <div className="flex gap-2 mb-2">
                  <input
                    value={googleCampTagInput}
                    onChange={e => setGoogleCampTagInput(e.target.value)}
                    onKeyDown={e => {
                      if (e.key === 'Enter' || e.key === ',') {
                        e.preventDefault()
                        const t = googleCampTagInput.trim()
                        if (t && !form.google_tags.includes(t)) up({ google_tags: [...form.google_tags, t] })
                        setGoogleCampTagInput('')
                      }
                    }}
                    placeholder="Ex: VEICULOS"
                    className="flex-1 px-3 py-2 border border-edge rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-accent"
                  />
                  <button type="button" onClick={() => {
                    const t = googleCampTagInput.trim()
                    if (t && !form.google_tags.includes(t)) up({ google_tags: [...form.google_tags, t] })
                    setGoogleCampTagInput('')
                  }} className="px-3 py-2 text-xs bg-elevated rounded-lg">+</button>
                </div>
                <div className="flex flex-wrap gap-1">
                  {form.google_tags.map(t => (
                    <span key={t} className="flex items-center gap-1 px-2 py-0.5 bg-green-100 text-green-700 text-xs rounded-full">
                      {t}
                      <button type="button" onClick={() => up({ google_tags: form.google_tags.filter(x => x !== t) })}>✕</button>
                    </span>
                  ))}
                </div>
              </Field>
            </div>
          )}
        </div>
      )}

      {/* Leads */}
      {/* ── LEADS ── */}
      <div className="space-y-3 pt-3 border-t border-edge">
        <Toggle value={form.temLeads} onChange={v => up({ temLeads: v })} label="Planilha de Leads" />
        {form.temLeads && (
          <div className="space-y-3 pl-2">
            {hasDefault && defaultLeadsSpreadsheetId && (
              <Toggle value={form.usarPlanilhaPadraoLeads} onChange={v => up({ usarPlanilhaPadraoLeads: v })} label="Usar planilha de leads padrão do dashboard" />
            )}
            {!form.usarPlanilhaPadraoLeads && (
              <Field label="Spreadsheet ID da planilha de leads">
                <Input value={form.leads_spreadsheet_id} onChange={v => up({ leads_spreadsheet_id: v })} placeholder="ID da planilha de leads" />
              </Field>
            )}

            <Field label="GID da aba de leads">
              <div className="flex gap-2">
                <Input value={form.leads_gid} onChange={v => up({ leads_gid: v })} placeholder="Ex: 0" />
                <button type="button" onClick={verificarLeadsGID} disabled={leadsVerifying}
                  className="px-3 py-1.5 text-xs font-medium bg-purple-100 hover:bg-purple-200 text-purple-700 rounded-lg transition disabled:opacity-50 whitespace-nowrap">
                  {leadsVerifying ? '...' : 'Verificar e Mapear'}
                </button>
              </div>
              {leadsVerifyMsg && (
                <p className={`text-xs mt-1 ${leadsVerifyMsg.startsWith('✓') ? 'text-emerald-400' : 'text-red-500'}`}>{leadsVerifyMsg}</p>
              )}
            </Field>

            {/* Mapeamento de colunas */}
            {leadsColunas.length > 0 ? (
              <div className="bg-purple-500/10 border border-purple-500/20 rounded-xl p-4 space-y-4">
                <p className="text-xs font-semibold text-purple-700 uppercase tracking-wide">Mapeamento de Colunas</p>

                <div className="grid grid-cols-2 gap-3">
                  <Field label="Coluna identificadora da vertical *" helper="Coluna que indica a qual produto o lead pertence">
                    <select value={form.leads_mapeamento?.coluna_vertical ?? ''} onChange={e => upMap({ coluna_vertical: e.target.value })}
                      className="w-full px-3 py-2 border border-edge bg-card rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-400">
                      <option value="">— selecionar coluna —</option>
                      {leadsColunas.map(c => <option key={c} value={c}>{c}{leadsAmostra[c] ? ` (ex: ${String(leadsAmostra[c]).slice(0, 30)})` : ''}</option>)}
                    </select>
                  </Field>
                  <Field label="Texto de identificação desta vertical *" helper="Deixe vazio para todos os leads do GID">
                    <Input value={form.leads_substring} onChange={v => up({ leads_substring: v })} placeholder="Ex: Capital Humano" />
                  </Field>
                </div>

                <Field label="Coluna de origem/fonte *" helper="Coluna que indica de onde veio o lead (facebook, google, etc)">
                  <select value={form.leads_mapeamento?.coluna_origem ?? ''} onChange={e => upMap({ coluna_origem: e.target.value })}
                    className="w-full px-3 py-2 border border-edge bg-card rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-400">
                    <option value="">— selecionar coluna —</option>
                    {leadsColunas.map(c => <option key={c} value={c}>{c}{leadsAmostra[c] ? ` (ex: ${String(leadsAmostra[c]).slice(0, 30)})` : ''}</option>)}
                  </select>
                </Field>

                <div className="grid grid-cols-2 gap-3">
                  <Field label="Valores que identificam Meta Ads" helper="Adicione um valor por vez e pressione Enter">
                    <div className="flex gap-2 mb-1.5">
                      <input value={metaTagInput} onChange={e => setMetaTagInput(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); const t = metaTagInput.trim(); if (t) upMap({ valores_meta: [...(form.leads_mapeamento?.valores_meta ?? []), t] }); setMetaTagInput('') }}}
                        placeholder="Ex: facebook" className="flex-1 px-3 py-1.5 border border-edge rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-purple-400" />
                      <button type="button" onClick={() => { const t = metaTagInput.trim(); if (t) upMap({ valores_meta: [...(form.leads_mapeamento?.valores_meta ?? []), t] }); setMetaTagInput('') }}
                        className="px-2 py-1.5 text-xs bg-elevated rounded-lg">+</button>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {(form.leads_mapeamento?.valores_meta ?? []).map(t => (
                        <span key={t} className="flex items-center gap-1 px-2 py-0.5 bg-blue-100 text-blue-700 text-xs rounded-full">
                          {t}<button type="button" onClick={() => upMap({ valores_meta: form.leads_mapeamento?.valores_meta?.filter(x => x !== t) })}>✕</button>
                        </span>
                      ))}
                    </div>
                  </Field>

                  <Field label="Valores que identificam Google Ads" helper="Adicione um valor por vez e pressione Enter">
                    <div className="flex gap-2 mb-1.5">
                      <input value={googleTagInput} onChange={e => setGoogleTagInput(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); const t = googleTagInput.trim(); if (t) upMap({ valores_google: [...(form.leads_mapeamento?.valores_google ?? []), t] }); setGoogleTagInput('') }}}
                        placeholder="Ex: google" className="flex-1 px-3 py-1.5 border border-edge rounded-lg text-xs focus:outline-none focus:ring-2 focus:ring-purple-400" />
                      <button type="button" onClick={() => { const t = googleTagInput.trim(); if (t) upMap({ valores_google: [...(form.leads_mapeamento?.valores_google ?? []), t] }); setGoogleTagInput('') }}
                        className="px-2 py-1.5 text-xs bg-elevated rounded-lg">+</button>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {(form.leads_mapeamento?.valores_google ?? []).map(t => (
                        <span key={t} className="flex items-center gap-1 px-2 py-0.5 bg-green-100 text-green-400 text-xs rounded-full">
                          {t}<button type="button" onClick={() => upMap({ valores_google: form.leads_mapeamento?.valores_google?.filter(x => x !== t) })}>✕</button>
                        </span>
                      ))}
                    </div>
                  </Field>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  {[
                    { label: 'Coluna de público/audiência', key: 'coluna_utm_publico' as const, placeholder: 'UTM Content' },
                    { label: 'Coluna de anúncio/criativo',  key: 'coluna_utm_anuncio' as const, placeholder: 'UTM Campaign' },
                    { label: 'Coluna de data',              key: 'coluna_data'        as const, placeholder: 'Data/Hora Captura' },
                  ].map(({ label, key, placeholder }) => (
                    <Field key={key} label={`${label} (opcional)`}>
                      <select value={form.leads_mapeamento?.[key] ?? ''} onChange={e => upMap({ [key]: e.target.value })}
                        className="w-full px-3 py-2 border border-edge bg-card rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-purple-400">
                        <option value="">— opcional —</option>
                        {leadsColunas.map(c => <option key={c} value={c}>{c}</option>)}
                      </select>
                    </Field>
                  ))}
                </div>
              </div>
            ) : (
              <div className="bg-canvas rounded-lg px-3 py-2 text-xs text-faint">
                {form.leads_mapeamento?.coluna_vertical
                  ? <>Mapeamento configurado: vertical em <strong>{form.leads_mapeamento.coluna_vertical}</strong> · origem em <strong>{form.leads_mapeamento.coluna_origem || '—'}</strong>. Clique em &quot;Verificar e Mapear&quot; para editar.</>
                  : <>Clique em <strong>Verificar e Mapear</strong> para configurar quais colunas da planilha correspondem a cada campo.</>
                }
              </div>
            )}
          </div>
        )}
      </div>

      {/* Período */}
      <div className="space-y-2 pt-3 border-t border-edge">
        <p className="text-xs font-medium text-faint">Período fixo (opcional)</p>
        <div className="flex gap-3">
          <Field label="Início">
            <Input type="date" value={form.periodo_inicio} onChange={v => up({ periodo_inicio: v })} />
          </Field>
          <Field label="Fim">
            <Input type="date" value={form.periodo_fim} onChange={v => up({ periodo_fim: v })} />
          </Field>
        </div>
      </div>

      {/* Actions */}
      <div className="flex justify-end gap-2 pt-2">
        <button type="button" onClick={onCancel}
          className="px-4 py-2 text-sm text-dim border border-edge rounded-lg hover:bg-elevated transition">
          Cancelar
        </button>
        <button type="button" onClick={onSave} disabled={!form.nome.trim()}
          className="px-4 py-2 text-sm font-medium bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white rounded-lg transition">
          Salvar vertical
        </button>
      </div>
    </div>
  )
}

// ── Main Modal ─────────────────────────────────────────────────────────────────

interface Props {
  clienteId: string
  dashboard?: Dashboard
  verticais?: Vertical[]
  onSave: () => void
  onCancel: () => void
}

export default function DashboardConfigModal({ clienteId, dashboard, verticais: initialVerticais = [], onSave, onCancel }: Props) {
  const supabase = createClient()
  const isEditing = !!dashboard

  // ── Section 1 state ──
  const [section, setSection]                     = useState<1 | 2 | 3>(1)
  const [titulo, setTitulo]                       = useState(dashboard?.titulo ?? '')
  const [defaultSpreadsheetId, setDefaultSpreadsheetId] = useState(dashboard?.default_spreadsheet_id ?? '')
  const [defaultPubUrl, setDefaultPubUrl]         = useState(dashboard?.default_pub_url ?? '')
  const [defaultLeadsSpreadsheetId, setDefaultLeadsSpreadsheetId] = useState(dashboard?.default_leads_spreadsheet_id ?? '')
  const [temMeta, setTemMeta]                     = useState(dashboard?.tem_meta ?? true)
  const [temGoogle, setTemGoogle]                 = useState(dashboard?.tem_google ?? false)
  const [abasHabilitadas, setAbasHabilitadas]     = useState<string[]>(dashboard?.abas_habilitadas ?? ['visao-geral'])
  const [defaultVerifyCols, setDefaultVerifyCols] = useState<string[]>([])
  const [defaultVerifyErr, setDefaultVerifyErr]   = useState('')

  // ── Vendas Tintim state ──
  const [temVendasTintim, setTemVendasTintim]       = useState(dashboard?.tem_vendas_tintim ?? false)
  const [vendasSpreadsheetId, setVendasSpreadsheetId] = useState(dashboard?.vendas_spreadsheet_id ?? '')
  const [vendasSheetName, setVendasSheetName]         = useState(dashboard?.vendas_sheet_name ?? 'Leads_Bruto')
  const [tintimIntegracoes, setTintimIntegracoes]     = useState<{ id: string; client_slug: string; spreadsheet_id: string; sheet_name: string }[]>([])

  useEffect(() => {
    fetch('/api/tintim-integracoes')
      .then(r => r.ok ? r.json() : [])
      .then((data: { id: string; client_slug: string; spreadsheet_id: string; sheet_name: string }[]) => setTintimIntegracoes(data))
      .catch(() => {})
  }, [])

  // ── Section 2 state ──
  const [listaVerticais, setListaVerticais]       = useState<VerticalFormData[]>(initialVerticais.map(verticalToForm))
  const [editingIndex, setEditingIndex]           = useState<number | null>(null)
  const [editingForm, setEditingForm]             = useState<VerticalFormData | null>(null)

  // ── Save state ──
  const [saving, setSaving]   = useState(false)
  const [error, setError]     = useState('')

  const hasDefault = !!defaultSpreadsheetId

  function toggleAba(id: string) {
    setAbasHabilitadas(prev => prev.includes(id) ? prev.filter(a => a !== id) : [...prev, id])
  }

  function startAddVertical() {
    const novo = emptyVertical()
    novo.temMeta    = temMeta
    novo.temGoogle  = temGoogle
    setEditingForm(novo)
    setEditingIndex(listaVerticais.length) // new item at end
  }

  function startEditVertical(i: number) {
    setEditingForm({ ...listaVerticais[i] })
    setEditingIndex(i)
  }

  function saveEditingVertical() {
    if (!editingForm || !editingForm.nome.trim()) return
    if (editingForm.temMeta && !editingForm.meta_spreadsheet_id.trim()) {
      alert('Preencha o Spreadsheet ID do Meta Ads.'); return
    }
    if (editingForm.temMeta && !editingForm.meta_gid.trim()) {
      alert('Preencha o GID do Meta Ads.'); return
    }
    if (editingForm.temGoogle && !editingForm.google_spreadsheet_id.trim()) {
      alert('Preencha o Spreadsheet ID do Google Ads.'); return
    }
    if (editingForm.temGoogle && !editingForm.google_gids.filter(Boolean).length) {
      alert('Adicione pelo menos um GID do Google Ads.'); return
    }
    const form = { ...editingForm, slug: editingForm.slug || gerarSlug(editingForm.nome) }
    setListaVerticais(prev => {
      const arr = [...prev]
      if (editingIndex === arr.length) arr.push(form)
      else arr[editingIndex!] = form
      return arr
    })
    setEditingForm(null)
    setEditingIndex(null)
  }

  function cancelEditing() { setEditingForm(null); setEditingIndex(null) }

  function moveVertical(i: number, dir: -1 | 1) {
    const j = i + dir
    if (j < 0 || j >= listaVerticais.length) return
    setListaVerticais(prev => { const arr = [...prev]; [arr[i], arr[j]] = [arr[j], arr[i]]; return arr })
  }

  async function handleDefaultVerify() {
    if (!defaultSpreadsheetId) return
    setDefaultVerifyCols([]); setDefaultVerifyErr('')
    const res = await fetch(`/api/verify-sheet?spreadsheetId=${encodeURIComponent(defaultSpreadsheetId)}&gid=0`)
    const data = await res.json()
    if (data.ok) setDefaultVerifyCols(data.columns.slice(0, 5))
    else setDefaultVerifyErr(data.error)
  }

  async function handleSave() {
    if (!titulo.trim()) { setError('Título é obrigatório'); return }
    setSaving(true); setError('')

    try {
      let dashboardId: string

      const vendasPayload = {
        tem_vendas_tintim:    temVendasTintim,
        vendas_spreadsheet_id: temVendasTintim ? (vendasSpreadsheetId || null) : null,
        vendas_sheet_name:     temVendasTintim ? (vendasSheetName || null)     : null,
      }

      if (isEditing) {
        const { error: e } = await (supabase.from('dashboards') as any).update({
          titulo, default_spreadsheet_id: defaultSpreadsheetId || null,
          default_pub_url: defaultPubUrl || null,
          default_leads_spreadsheet_id: defaultLeadsSpreadsheetId || null,
          abas_habilitadas: abasHabilitadas,
          tem_meta: temMeta, tem_google: temGoogle,
          ...vendasPayload,
        }).eq('id', dashboard!.id)
        if (e) throw new Error(e.message)
        dashboardId = dashboard!.id

        // Delete all existing verticais, re-insert
        await (supabase.from('verticais') as any).delete().eq('dashboard_id', dashboardId)
      } else {
        const { data, error: e } = await (supabase.from('dashboards') as any).insert({
          cliente_id: clienteId, titulo,
          default_spreadsheet_id: defaultSpreadsheetId || null,
          default_pub_url: defaultPubUrl || null,
          default_leads_spreadsheet_id: defaultLeadsSpreadsheetId || null,
          abas_habilitadas: abasHabilitadas,
          tem_meta: temMeta, tem_google: temGoogle,
          ...vendasPayload,
        }).select('id').single()
        if (e) throw new Error(e.message)
        dashboardId = data.id
      }

      // Insert verticais
      if (listaVerticais.length > 0) {
        const rows = listaVerticais.map((f, ordem) => ({
          dashboard_id: dashboardId, nome: f.nome, slug: f.slug || gerarSlug(f.nome), cor: f.cor, ordem,
          meta_spreadsheet_id:    f.temMeta   ? (f.meta_spreadsheet_id   || null) : null,
          meta_pub_url: null, meta_gid: f.temMeta ? (f.meta_gid || null) : null,
          meta_tags: f.temMeta && f.meta_tags.length > 0 ? f.meta_tags : null,
          google_spreadsheet_id:  f.temGoogle ? (f.google_spreadsheet_id || null) : null,
          google_pub_url: null, google_gids: f.temGoogle && f.google_gids.filter(Boolean).length > 0 ? f.google_gids.filter(Boolean) : null,
          google_tags: f.temGoogle && f.google_tags.length > 0 ? f.google_tags : null,
          leads_spreadsheet_id:  f.temLeads && !f.usarPlanilhaPadraoLeads ? f.leads_spreadsheet_id : null,
          leads_pub_url: null,
          leads_gid: f.temLeads ? (f.leads_gid || null) : null,
          leads_coluna_vertical: f.temLeads ? (f.leads_mapeamento?.coluna_vertical || null) : null,
          leads_substring: f.temLeads ? (f.leads_substring || null) : null,
          leads_mapeamento: f.temLeads ? (f.leads_mapeamento ?? null) : null,
          periodo_inicio: f.periodo_inicio || null, periodo_fim: f.periodo_fim || null,
        }))
        const { error: ve } = await (supabase.from('verticais') as any).insert(rows)
        if (ve) throw new Error(ve.message)
      }

      onSave()
    } catch (e: any) {
      setError(e.message ?? 'Erro ao salvar')
    } finally { setSaving(false) }
  }

  const SECTION_LABELS = ['1 — Geral', '2 — Verticais', '3 — Revisão']

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
      <div className="bg-card rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-edge flex items-center justify-between flex-shrink-0">
          <h2 className="text-ink font-semibold text-ink">{isEditing ? 'Editar Dashboard' : 'Novo Dashboard'}</h2>
          <button onClick={onCancel} className="text-faint hover:text-dim">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>

        {/* Section tabs */}
        <div className="flex border-b border-edge flex-shrink-0">
          {SECTION_LABELS.map((label, i) => (
            <button key={i} onClick={() => setSection((i + 1) as 1 | 2 | 3)}
              className={`px-5 py-2.5 text-sm font-medium transition ${section === i + 1 ? 'text-brand-600 border-b-2 border-brand-600 -mb-px' : 'text-faint hover:text-dim'}`}>
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">

          {/* ── SECTION 1 ── */}
          {section === 1 && (
            <div className="space-y-5">
              <Field label="Título do dashboard *">
                <Input value={titulo} onChange={setTitulo} placeholder="Ex: Orsegups — Captação de Leads" />
              </Field>

              <div className="space-y-3">
                <p className="text-xs font-medium text-dim">Planilha padrão <span className="font-normal text-faint">(campanhas podem sobrescrever)</span></p>
                <Field label="Spreadsheet ID" helper="Extraia da URL: docs.google.com/spreadsheets/d/[ID]/edit">
                  <div className="flex gap-2">
                    <Input value={defaultSpreadsheetId} onChange={setDefaultSpreadsheetId} placeholder="1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms" />
                    <button type="button" onClick={handleDefaultVerify}
                      className="px-3 py-2 text-xs font-medium bg-elevated hover:bg-elevated text-dim rounded-lg transition whitespace-nowrap">
                      Verificar
                    </button>
                  </div>
                  {defaultVerifyCols.length > 0 && <p className="text-xs text-emerald-400 mt-1">✓ Colunas: {defaultVerifyCols.slice(0, 3).join(', ')}</p>}
                  {defaultVerifyErr && <p className="text-xs text-red-500 mt-1">{defaultVerifyErr}</p>}
                </Field>
                <Field label="URL de publicação (pubhtml)" helper="Arquivo → Publicar na web → copie a URL">
                  <Input value={defaultPubUrl} onChange={setDefaultPubUrl} placeholder="https://docs.google.com/spreadsheets/d/.../pubhtml" />
                </Field>
              </div>

              <div className="space-y-3">
                <p className="text-xs font-medium text-dim">
                  Planilha de Leads padrão
                  <span className="font-normal text-faint ml-1">(compartilhada entre verticais)</span>
                </p>
                <Field label="Spreadsheet ID da planilha de leads" helper="Cole o ID da planilha que contém todos os leads (ex: Leadster). Extraia da URL entre /d/ e /edit">
                  <Input value={defaultLeadsSpreadsheetId} onChange={setDefaultLeadsSpreadsheetId}
                    placeholder="19pr41SG5ap60JQGTU-HUh-7CRS5W_VJdLH30YOAvs9o" />
                </Field>
              </div>

              <div className="space-y-3">
                <p className="text-xs font-medium text-dim">
                  Vendas (Tintim)
                  <span className="font-normal text-faint ml-1">— rastrear vendas via webhook do Tintim</span>
                </p>
                <Toggle value={temVendasTintim} onChange={setTemVendasTintim} label="Rastrear vendas via Tintim" />
                {temVendasTintim && (
                  <div className="space-y-3 pl-2">
                    {tintimIntegracoes.length > 0 && (
                      <Field label="Pré-preencher de integração existente" helper="Selecione para preencher automaticamente o ID e nome da aba">
                        <select
                          onChange={e => {
                            const integ = tintimIntegracoes.find(t => t.id === e.target.value)
                            if (integ) { setVendasSpreadsheetId(integ.spreadsheet_id); setVendasSheetName(integ.sheet_name) }
                          }}
                          defaultValue=""
                          className="w-full px-3 py-2 border border-edge bg-card rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-accent">
                          <option value="">— selecionar integração —</option>
                          {tintimIntegracoes.map(t => (
                            <option key={t.id} value={t.id}>{t.client_slug} ({t.sheet_name})</option>
                          ))}
                        </select>
                      </Field>
                    )}
                    <Field label="Spreadsheet ID da planilha de vendas" helper="ID da planilha onde o webhook do Tintim escreve os eventos">
                      <Input value={vendasSpreadsheetId} onChange={setVendasSpreadsheetId} placeholder="1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgVE2upms" />
                    </Field>
                    <Field label="Nome da aba" helper="Ex: Leads_Bruto ou Leads_Bruto_DrThiago">
                      <Input value={vendasSheetName} onChange={setVendasSheetName} placeholder="Leads_Bruto" />
                    </Field>
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-dim">Plataformas</p>
                <div className="flex gap-6">
                  <Toggle value={temMeta}   onChange={setTemMeta}   label="Meta Ads" />
                  <Toggle value={temGoogle} onChange={setTemGoogle} label="Google Ads" />
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-dim">Abas do dashboard</p>
                <div className="space-y-2">
                  {ABAS_OPTIONS.map(a => (
                    <label key={a.id} className={`flex items-center gap-3 cursor-pointer ${a.disabled ? 'opacity-40 cursor-not-allowed' : ''}`}>
                      <input type="checkbox" checked={abasHabilitadas.includes(a.id)} onChange={() => !a.disabled && toggleAba(a.id)}
                        disabled={a.disabled} className="rounded border-edge-strong text-brand-600 focus:ring-accent" />
                      <div>
                        <span className="text-sm text-dim font-medium">{a.label}</span>
                        <span className="text-xs text-faint ml-2">{a.desc}</span>
                      </div>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ── SECTION 2 ── */}
          {section === 2 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-medium text-dim">Verticais <span className="text-faint font-normal">({listaVerticais.length})</span></h3>
                {editingIndex === null && (
                  <button type="button" onClick={startAddVertical}
                    className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-brand-600 hover:bg-brand-700 text-white rounded-lg transition">
                    + Adicionar vertical
                  </button>
                )}
              </div>

              {listaVerticais.length === 0 && editingIndex === null && (
                <div className="py-10 text-center text-faint text-sm border border-dashed border-edge rounded-xl">
                  Nenhuma vertical. Clique em &quot;+ Adicionar vertical&quot; para começar.
                </div>
              )}

              <div className="space-y-2">
                {listaVerticais.map((v, i) => (
                  <div key={v._key}>
                    {editingIndex === i ? (
                      <VerticalPanel form={editingForm!} onChange={setEditingForm} onSave={saveEditingVertical} onCancel={cancelEditing} temMeta={temMeta} temGoogle={temGoogle} hasDefault={hasDefault} defaultLeadsSpreadsheetId={defaultLeadsSpreadsheetId} />
                    ) : (
                      <div className="flex items-center gap-3 px-4 py-3 bg-card border border-edge rounded-xl hover:border-edge-strong transition">
                        <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: v.cor }} />
                        <span className="text-sm font-medium text-ink flex-1">{v.nome}</span>
                        <div className="flex items-center gap-1 text-faint text-xs">
                          {v.temMeta   && <span className="px-1.5 py-0.5 bg-accent/10 text-accent rounded text-xs">Meta</span>}
                          {v.temGoogle && <span className="px-1.5 py-0.5 bg-green-500/10 text-green-400 rounded text-xs">Google</span>}
                          {v.temLeads  && <span className="px-1.5 py-0.5 bg-purple-500/10 text-purple-400 rounded text-xs">Leads</span>}
                        </div>
                        <div className="flex gap-1">
                          <button onClick={() => moveVertical(i, -1)} disabled={i === 0} className="p-1 text-faint hover:text-dim disabled:opacity-30">▲</button>
                          <button onClick={() => moveVertical(i, 1)}  disabled={i === listaVerticais.length - 1} className="p-1 text-faint hover:text-dim disabled:opacity-30">▼</button>
                          <button onClick={() => startEditVertical(i)} className="px-2 py-1 text-xs text-dim hover:bg-elevated rounded-lg transition">Editar</button>
                          <button onClick={() => setListaVerticais(prev => prev.filter((_, j) => j !== i))} className="px-2 py-1 text-xs text-red-400 hover:bg-red-500/10 rounded-lg transition">✕</button>
                        </div>
                      </div>
                    )}
                  </div>
                ))}

                {/* New vertical form at end */}
                {editingIndex === listaVerticais.length && (
                  <VerticalPanel form={editingForm!} onChange={setEditingForm} onSave={saveEditingVertical} onCancel={cancelEditing} temMeta={temMeta} temGoogle={temGoogle} hasDefault={hasDefault} defaultLeadsSpreadsheetId={defaultLeadsSpreadsheetId} />
                )}
              </div>
            </div>
          )}

          {/* ── SECTION 3 ── */}
          {section === 3 && (
            <div className="space-y-5">
              <h3 className="text-sm font-medium text-dim">Revisão</h3>

              <div className="bg-canvas rounded-xl p-4 space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-faint">Título</span>
                  <span className="font-medium text-ink">{titulo || <span className="text-red-400">— obrigatório</span>}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-faint">Plataformas</span>
                  <span className="text-dim">{[temMeta && 'Meta Ads', temGoogle && 'Google Ads'].filter(Boolean).join(' + ') || '—'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-faint">Abas</span>
                  <span className="text-dim">{abasHabilitadas.join(', ') || '—'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-faint">Verticais</span>
                  <span className="text-dim">{listaVerticais.length} configurada{listaVerticais.length !== 1 ? 's' : ''}</span>
                </div>
              </div>

              {listaVerticais.length > 0 && (
                <div className="space-y-2">
                  {listaVerticais.map(v => (
                    <div key={v._key} className="flex items-center gap-3 px-4 py-2.5 bg-card border border-edge rounded-xl">
                      <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: v.cor }} />
                      <span className="text-sm font-medium text-ink flex-1">{v.nome}</span>
                      <div className="flex gap-1">
                        {v.temMeta   && <span className="px-1.5 py-0.5 bg-accent/10 text-accent text-xs rounded">Meta</span>}
                        {v.temGoogle && <span className="px-1.5 py-0.5 bg-green-500/10 text-green-400 text-xs rounded">Google</span>}
                        {v.temLeads  && <span className="px-1.5 py-0.5 bg-purple-500/10 text-purple-400 text-xs rounded">Leads</span>}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {error && <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">{error}</p>}

              <button type="button" onClick={handleSave} disabled={saving || !titulo.trim()}
                className="w-full py-3 bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-semibold rounded-xl transition flex items-center justify-center gap-2">
                {saving ? <><div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />Salvando...</> : 'Salvar dashboard'}
              </button>
            </div>
          )}
        </div>

        {/* Footer nav */}
        <div className="px-6 py-4 border-t border-edge flex justify-between flex-shrink-0">
          {section > 1
            ? <button onClick={() => setSection(s => (s - 1) as 1 | 2 | 3)} className="px-4 py-2 text-sm text-dim border border-edge rounded-lg hover:bg-elevated transition">← Anterior</button>
            : <div />
          }
          {section < 3
            ? <button onClick={() => setSection(s => (s + 1) as 1 | 2 | 3)} className="px-4 py-2 text-sm font-medium bg-gray-900 hover:bg-gray-700 text-white rounded-lg transition">Próximo →</button>
            : <div />
          }
        </div>
      </div>
    </div>
  )
}
