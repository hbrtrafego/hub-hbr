'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase'
import type { Dashboard, Campanha, CampanhaFormData } from '@/types/dashboard'

const CORES = [
  { hex: '#3b82f6', label: 'Azul' },
  { hex: '#ea580c', label: 'Laranja' },
  { hex: '#8b5cf6', label: 'Roxo' },
  { hex: '#10b981', label: 'Verde' },
  { hex: '#f59e0b', label: 'Amarelo' },
  { hex: '#06b6d4', label: 'Cyan' },
  { hex: '#fb7185', label: 'Rosa' },
  { hex: '#4d7c5f', label: 'Musgo' },
]

function toSlug(s: string) {
  return s.toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
}

const EMPTY_CAMP: CampanhaFormData = {
  nome: '', objetivo: 'leads', cor: '#3b82f6', tags: [],
  periodo_inicio: '', periodo_fim: '',
  useDefaultStract: true, stract_spreadsheet_id: '', stract_pub_url: '', stract_gid: '',
  useDefaultAcomp: true,  acomp_spreadsheet_id: '', acomp_pub_url: '',  acomp_gid: '',
}

interface VerifyResult { loading: boolean; columns: string[]; error: string }
const EMPTY_VERIFY: VerifyResult = { loading: false, columns: [], error: '' }

interface Props {
  clienteId: string
  dashboard?: Dashboard
  campanhas?: Campanha[]
  onSave: () => void
  onCancel: () => void
}

export default function DashboardModal({ clienteId, dashboard, campanhas: initialCamps, onSave, onCancel }: Props) {
  const supabase = createClient()
  const isEdit = !!dashboard

  // Dashboard fields
  const [titulo, setTitulo] = useState(dashboard?.titulo ?? '')
  const [defaultSid, setDefaultSid] = useState(dashboard?.default_spreadsheet_id ?? '')
  const [defaultPub, setDefaultPub] = useState(dashboard?.default_pub_url ?? '')
  const [verifyDefault, setVerifyDefault] = useState<VerifyResult>(EMPTY_VERIFY)

  // Campaigns list
  const [campanhas, setCampanhas] = useState<CampanhaFormData[]>(() =>
    (initialCamps ?? []).map(c => ({
      id: c.id,
      nome: c.nome,
      objetivo: c.objetivo,
      cor: c.cor,
      tags: c.tags ?? [],
      periodo_inicio: c.periodo_inicio ?? '',
      periodo_fim: c.periodo_fim ?? '',
      useDefaultStract: !c.stract_spreadsheet_id,
      stract_spreadsheet_id: c.stract_spreadsheet_id ?? '',
      stract_pub_url: c.stract_pub_url ?? '',
      stract_gid: c.stract_gid ?? '',
      useDefaultAcomp: !c.acomp_spreadsheet_id,
      acomp_spreadsheet_id: c.acomp_spreadsheet_id ?? '',
      acomp_pub_url: c.acomp_pub_url ?? '',
      acomp_gid: c.acomp_gid ?? '',
    }))
  )

  // Sub-modal
  const [showCampModal, setShowCampModal] = useState(false)
  const [editingIdx, setEditingIdx] = useState<number | null>(null)
  const [campForm, setCampForm] = useState<CampanhaFormData>(EMPTY_CAMP)
  const [tagInput, setTagInput] = useState('')
  const [verifyStract, setVerifyStract] = useState<VerifyResult>(EMPTY_VERIFY)
  const [verifyAcomp, setVerifyAcomp] = useState<VerifyResult>(EMPTY_VERIFY)

  const [saving, setSaving] = useState(false)
  const [erro, setErro] = useState('')

  function openAddCamp() {
    setCampForm({ ...EMPTY_CAMP })
    setEditingIdx(null)
    setTagInput('')
    setVerifyStract(EMPTY_VERIFY)
    setVerifyAcomp(EMPTY_VERIFY)
    setShowCampModal(true)
  }

  function openEditCamp(idx: number) {
    setCampForm({ ...campanhas[idx] })
    setEditingIdx(idx)
    setTagInput('')
    setVerifyStract(EMPTY_VERIFY)
    setVerifyAcomp(EMPTY_VERIFY)
    setShowCampModal(true)
  }

  function saveCamp() {
    if (!campForm.nome.trim()) return
    const updated = { ...campForm }
    if (editingIdx === null) {
      setCampanhas(prev => [...prev, updated])
    } else {
      setCampanhas(prev => prev.map((c, i) => i === editingIdx ? updated : c))
    }
    setShowCampModal(false)
  }

  function removeCamp(idx: number) {
    setCampanhas(prev => prev.filter((_, i) => i !== idx))
  }

  async function verifySheet(which: 'default' | 'stract' | 'acomp') {
    let sid = '', gid = ''
    if (which === 'default') { sid = defaultSid; gid = '0' }
    if (which === 'stract') { sid = campForm.useDefaultStract ? defaultSid : campForm.stract_spreadsheet_id; gid = campForm.stract_gid }
    if (which === 'acomp')  { sid = campForm.useDefaultAcomp  ? defaultSid : campForm.acomp_spreadsheet_id;  gid = campForm.acomp_gid }

    if (!sid || !gid) {
      const msg = { loading: false, columns: [], error: 'Preencha o Spreadsheet ID e o GID.' }
      if (which === 'default') setVerifyDefault(msg)
      else if (which === 'stract') setVerifyStract(msg)
      else setVerifyAcomp(msg)
      return
    }

    const set = (v: VerifyResult) => {
      if (which === 'default') setVerifyDefault(v)
      else if (which === 'stract') setVerifyStract(v)
      else setVerifyAcomp(v)
    }

    set({ loading: true, columns: [], error: '' })
    try {
      const res = await fetch(`/api/verify-sheet?spreadsheetId=${encodeURIComponent(sid)}&gid=${encodeURIComponent(gid)}`)
      const data = await res.json()
      if (!res.ok) throw new Error(data.error || 'Erro')
      set({ loading: false, columns: data.columns, error: '' })
    } catch (e: any) {
      set({ loading: false, columns: [], error: e.message })
    }
  }

  async function handleSave() {
    if (!titulo.trim()) { setErro('Título é obrigatório.'); return }
    if (campanhas.length === 0) { setErro('Adicione pelo menos uma campanha.'); return }
    setSaving(true)
    setErro('')

    try {
      let dashId = dashboard?.id

      if (isEdit) {
        await (supabase.from('dashboards') as any).update({
          titulo: titulo.trim(),
          default_spreadsheet_id: defaultSid || null,
          default_pub_url: defaultPub || null,
        }).eq('id', dashId)
        // Delete all existing campaigns and re-insert
        await (supabase.from('campanhas') as any).delete().eq('dashboard_id', dashId)
      } else {
        const { data } = await (supabase.from('dashboards') as any).insert({
          cliente_id: clienteId,
          titulo: titulo.trim(),
          default_spreadsheet_id: defaultSid || null,
          default_pub_url: defaultPub || null,
        }).select('id').single()
        dashId = data?.id
      }

      if (!dashId) throw new Error('Erro ao salvar dashboard')

      const campsToInsert = campanhas.map((c, i) => ({
        dashboard_id: dashId,
        nome: c.nome.trim(),
        slug: toSlug(c.nome),
        objetivo: c.objetivo,
        cor: c.cor,
        ordem: i,
        tags: c.tags.length > 0 ? c.tags : null,
        periodo_inicio: c.periodo_inicio || null,
        periodo_fim: c.periodo_fim || null,
        stract_spreadsheet_id: (!c.useDefaultStract && c.stract_spreadsheet_id) ? c.stract_spreadsheet_id : null,
        stract_pub_url:        (!c.useDefaultStract && c.stract_pub_url)        ? c.stract_pub_url        : null,
        stract_gid:            c.stract_gid || null,
        acomp_spreadsheet_id:  (!c.useDefaultAcomp && c.acomp_spreadsheet_id)  ? c.acomp_spreadsheet_id  : null,
        acomp_pub_url:         (!c.useDefaultAcomp && c.acomp_pub_url)         ? c.acomp_pub_url         : null,
        acomp_gid:             c.acomp_gid || null,
      }))

      await (supabase.from('campanhas') as any).insert(campsToInsert)
      onSave()
    } catch (e: any) {
      setErro(e.message || 'Erro ao salvar.')
    } finally {
      setSaving(false)
    }
  }

  // ─── Sub-modal de campanha ───
  const CampanhaSubModal = (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-[60] p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 sticky top-0 bg-white">
          <h3 className="font-semibold text-gray-900">{editingIdx === null ? 'Nova Campanha' : 'Editar Campanha'}</h3>
          <button onClick={() => setShowCampModal(false)} className="text-gray-400 hover:text-gray-600">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          </button>
        </div>
        <div className="px-6 py-5 space-y-5">
          {/* IDENTIFICAÇÃO */}
          <section>
            <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-3">Identificação</p>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Nome da campanha</label>
                <input value={campForm.nome} onChange={e => setCampForm(f => ({ ...f, nome: e.target.value }))}
                  placeholder="Ex: Meteórico Julho"
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-2">Objetivo</label>
                <div className="flex gap-2">
                  {(['leads', 'vendas'] as const).map(o => (
                    <button key={o} type="button" onClick={() => setCampForm(f => ({ ...f, objetivo: o }))}
                      className={`flex-1 py-2 rounded-lg text-sm font-medium border transition ${campForm.objetivo === o ? 'bg-gray-900 text-white border-gray-900' : 'bg-white text-gray-600 border-gray-300 hover:border-gray-400'}`}>
                      {o === 'leads' ? 'Leads' : 'Vendas'}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-2">Cor</label>
                <div className="flex gap-2 flex-wrap">
                  {CORES.map(c => (
                    <button key={c.hex} type="button" onClick={() => setCampForm(f => ({ ...f, cor: c.hex }))}
                      className={`w-7 h-7 rounded-full border-2 transition ${campForm.cor === c.hex ? 'border-gray-800 scale-110' : 'border-transparent'}`}
                      style={{ backgroundColor: c.hex }} title={c.label} />
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* FILTROS */}
          <section>
            <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-3">Filtros</p>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">Tags de campanha</label>
                <div className="flex gap-2">
                  <input value={tagInput} onChange={e => setTagInput(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); if (tagInput.trim()) { setCampForm(f => ({ ...f, tags: [...f.tags, tagInput.trim()] })); setTagInput('') } } }}
                    placeholder="Ex: [NWB]"
                    className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
                  <button type="button" onClick={() => { if (tagInput.trim()) { setCampForm(f => ({ ...f, tags: [...f.tags, tagInput.trim()] })); setTagInput('') } }}
                    className="px-3 py-2 bg-gray-900 text-white rounded-lg text-sm hover:bg-gray-700 transition">+</button>
                </div>
                <p className="text-xs text-gray-400 mt-1">Filtra pelo Campaign Name. Vazio = todas as campanhas</p>
                {campForm.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {campForm.tags.map(t => (
                      <span key={t} className="inline-flex items-center gap-1 bg-gray-100 text-gray-700 px-2.5 py-0.5 rounded-full text-xs font-medium">
                        {t} <button onClick={() => setCampForm(f => ({ ...f, tags: f.tags.filter(x => x !== t) }))} className="hover:text-red-600">×</button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Período início</label>
                  <input type="date" value={campForm.periodo_inicio} onChange={e => setCampForm(f => ({ ...f, periodo_inicio: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">Período fim</label>
                  <input type="date" value={campForm.periodo_fim} onChange={e => setCampForm(f => ({ ...f, periodo_fim: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
                </div>
              </div>
            </div>
          </section>

          {/* PLANILHA STRACT */}
          <SpreadsheetSection
            title="Planilha Stract (fb_report)"
            tagColor="bg-blue-100 text-blue-700"
            hasDefault={!!defaultSid}
            useDefault={campForm.useDefaultStract}
            onToggleDefault={v => setCampForm(f => ({ ...f, useDefaultStract: v }))}
            spreadsheetId={campForm.stract_spreadsheet_id}
            onSpreadsheetId={v => setCampForm(f => ({ ...f, stract_spreadsheet_id: v }))}
            pubUrl={campForm.stract_pub_url}
            onPubUrl={v => setCampForm(f => ({ ...f, stract_pub_url: v }))}
            gid={campForm.stract_gid}
            onGid={v => setCampForm(f => ({ ...f, stract_gid: v }))}
            verify={verifyStract}
            onVerify={() => verifySheet('stract')}
          />

          {/* PLANILHA ACOMPANHAMENTO */}
          <SpreadsheetSection
            title="Acompanhamento (leads/vendas diários)"
            tagColor="bg-purple-100 text-purple-700"
            hasDefault={!!defaultSid}
            useDefault={campForm.useDefaultAcomp}
            onToggleDefault={v => setCampForm(f => ({ ...f, useDefaultAcomp: v }))}
            spreadsheetId={campForm.acomp_spreadsheet_id}
            onSpreadsheetId={v => setCampForm(f => ({ ...f, acomp_spreadsheet_id: v }))}
            pubUrl={campForm.acomp_pub_url}
            onPubUrl={v => setCampForm(f => ({ ...f, acomp_pub_url: v }))}
            gid={campForm.acomp_gid}
            onGid={v => setCampForm(f => ({ ...f, acomp_gid: v }))}
            verify={verifyAcomp}
            onVerify={() => verifySheet('acomp')}
          />
        </div>
        <div className="flex gap-3 px-6 py-4 border-t border-gray-200 sticky bottom-0 bg-white">
          <button onClick={() => setShowCampModal(false)} className="flex-1 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition">Cancelar</button>
          <button onClick={saveCamp} disabled={!campForm.nome.trim()} className="flex-1 py-2 bg-gray-900 hover:bg-gray-700 text-white text-sm font-medium rounded-lg transition disabled:opacity-40">Salvar campanha</button>
        </div>
      </div>
    </div>
  )

  return (
    <>
      <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl max-h-[92vh] overflow-hidden flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200 flex-shrink-0">
            <h2 className="font-semibold text-gray-900 text-lg">{isEdit ? 'Editar Dashboard' : 'Novo Dashboard'}</h2>
            <button onClick={onCancel} className="text-gray-400 hover:text-gray-600">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>

          {/* Body — two panels */}
          <div className="flex flex-1 overflow-hidden">
            {/* Left panel */}
            <div className="w-80 flex-shrink-0 border-r border-gray-200 overflow-y-auto px-6 py-5 space-y-5">
              <section>
                <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-3">Configurações gerais</p>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Título do dashboard</label>
                    <input value={titulo} onChange={e => setTitulo(e.target.value)}
                      placeholder="Ex: Meteórico Julho 2026"
                      className="w-full px-3 py-2.5 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
                  </div>
                </div>
              </section>

              <section>
                <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400 mb-3">Spreadsheet padrão</p>
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">Spreadsheet ID</label>
                    <input value={defaultSid} onChange={e => setDefaultSid(e.target.value)}
                      placeholder="ID da URL do Google Sheets"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-gray-600 mb-1">URL pubhtml</label>
                    <input value={defaultPub} onChange={e => setDefaultPub(e.target.value)}
                      placeholder="https://docs.google.com/..."
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
                  </div>
                  <p className="text-xs text-gray-400">Campanhas sem spreadsheet própria herdam esta</p>
                  <button onClick={() => verifySheet('default')} disabled={verifyDefault.loading}
                    className="px-3 py-1.5 text-xs font-medium border border-gray-300 text-gray-600 rounded-lg hover:bg-gray-50 transition disabled:opacity-60">
                    {verifyDefault.loading ? 'Verificando...' : '🔍 Verificar'}
                  </button>
                  {verifyDefault.columns.length > 0 && (
                    <p className="text-xs text-emerald-600">✓ {verifyDefault.columns.slice(0, 4).join(', ')}...</p>
                  )}
                  {verifyDefault.error && <p className="text-xs text-red-600">{verifyDefault.error}</p>}
                </div>
              </section>
            </div>

            {/* Right panel — campaigns */}
            <div className="flex-1 overflow-y-auto px-6 py-5">
              <div className="flex items-center justify-between mb-4">
                <p className="text-[10px] font-bold uppercase tracking-widest text-gray-400">Campanhas ({campanhas.length})</p>
                <button onClick={openAddCamp}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-900 hover:bg-gray-700 text-white text-xs font-medium rounded-lg transition">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" /></svg>
                  Adicionar campanha
                </button>
              </div>

              {campanhas.length === 0 && (
                <div className="border-2 border-dashed border-gray-200 rounded-xl py-12 text-center">
                  <p className="text-gray-400 text-sm">Nenhuma campanha adicionada</p>
                  <button onClick={openAddCamp} className="mt-2 text-sm text-brand-600 hover:text-brand-700 font-medium">Adicionar primeira campanha →</button>
                </div>
              )}

              <div className="space-y-2">
                {campanhas.map((c, i) => (
                  <div key={i} className="flex items-center gap-3 bg-gray-50 border border-gray-200 rounded-xl px-4 py-3">
                    <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: c.cor }} />
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-gray-900 text-sm truncate">{c.nome}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className={`text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded ${c.objetivo === 'leads' ? 'bg-blue-100 text-blue-700' : 'bg-emerald-100 text-emerald-700'}`}>
                          {c.objetivo}
                        </span>
                        {c.tags && c.tags.length > 0 && (
                          <span className="text-xs text-gray-400">{c.tags.join(', ')}</span>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-1 flex-shrink-0">
                      <button onClick={() => openEditCamp(i)} className="p-1.5 text-gray-400 hover:text-gray-700 hover:bg-gray-200 rounded-lg transition">
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                      </button>
                      <button onClick={() => removeCamp(i)} className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition">
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between px-6 py-4 border-t border-gray-200 flex-shrink-0">
            {erro && <p className="text-sm text-red-600">{erro}</p>}
            <div className="flex gap-3 ml-auto">
              <button onClick={onCancel} className="px-4 py-2 border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition">Cancelar</button>
              <button onClick={handleSave} disabled={saving} className="px-6 py-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium rounded-lg transition disabled:opacity-60">
                {saving ? 'Salvando...' : 'Salvar dashboard'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {showCampModal && CampanhaSubModal}
    </>
  )
}

// ─── SpreadsheetSection helper ───
interface SheetSectionProps {
  title: string
  tagColor: string
  hasDefault: boolean
  useDefault: boolean
  onToggleDefault: (v: boolean) => void
  spreadsheetId: string
  onSpreadsheetId: (v: string) => void
  pubUrl: string
  onPubUrl: (v: string) => void
  gid: string
  onGid: (v: string) => void
  verify: VerifyResult
  onVerify: () => void
}

function SpreadsheetSection({ title, tagColor, hasDefault, useDefault, onToggleDefault, spreadsheetId, onSpreadsheetId, pubUrl, onPubUrl, gid, onGid, verify, onVerify }: SheetSectionProps) {
  return (
    <section>
      <div className="flex items-center gap-2 mb-3">
        <span className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${tagColor}`}>{title}</span>
      </div>
      <div className="space-y-3">
        {hasDefault && (
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={useDefault} onChange={e => onToggleDefault(e.target.checked)} className="rounded" />
            <span className="text-xs text-gray-600">Usar spreadsheet padrão do dashboard</span>
          </label>
        )}
        {!useDefault && (
          <>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Spreadsheet ID</label>
              <input value={spreadsheetId} onChange={e => onSpreadsheetId(e.target.value)}
                placeholder="ID da URL do Google Sheets"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">URL pubhtml</label>
              <input value={pubUrl} onChange={e => onPubUrl(e.target.value)}
                placeholder="https://docs.google.com/..."
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
            </div>
          </>
        )}
        <div>
          <label className="block text-xs font-medium text-gray-600 mb-1">GID da aba</label>
          <input value={gid} onChange={e => onGid(e.target.value)}
            placeholder="Ex: 733333918"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500" />
        </div>
        <button onClick={onVerify} disabled={verify.loading}
          className="px-3 py-1.5 text-xs font-medium border border-gray-300 text-gray-600 rounded-lg hover:bg-gray-50 transition disabled:opacity-60">
          {verify.loading ? 'Verificando...' : '🔍 Verificar GID'}
        </button>
        {verify.columns.length > 0 && (
          <div className="bg-green-50 border border-green-200 rounded-lg px-3 py-2">
            <p className="text-xs text-green-700 font-medium">✓ Planilha acessível</p>
            <p className="text-xs text-green-600 mt-0.5">Colunas: {verify.columns.slice(0, 5).join(', ')}{verify.columns.length > 5 ? '...' : ''}</p>
          </div>
        )}
        {verify.error && (
          <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            <p className="text-xs text-red-700">✗ {verify.error}</p>
          </div>
        )}
      </div>
    </section>
  )
}
