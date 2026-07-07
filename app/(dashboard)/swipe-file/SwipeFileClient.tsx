'use client'

import { useState, useRef, useEffect } from 'react'
import { createClient } from '@/lib/supabase'
import type { SwipeFile } from './page'

const isVideo = (url: string) => /\.(mp4|webm|mov|avi|mkv)(\?|$)/i.test(url)

// ── Constants ─────────────────────────────────────────────────────────────────

const CATEGORIAS = [
  'Criativos Geral',
  'Construção Civil',
  'Emagrecimento',
  'Imóveis',
  'Segurança',
]

const TIPOS: Array<'Criativo' | 'Página'> = ['Criativo', 'Página']

// ── Upload helper ─────────────────────────────────────────────────────────────

async function uploadToStorage(supabase: ReturnType<typeof createClient>, file: File): Promise<string> {
  const ext  = file.name.split('.').pop() ?? 'png'
  const path = `${crypto.randomUUID()}.${ext}`
  const { error } = await supabase.storage.from('swipe-file').upload(path, file, { upsert: false })
  if (error) throw new Error(error.message)
  const { data: { publicUrl } } = supabase.storage.from('swipe-file').getPublicUrl(path)
  return publicUrl
}

// ── Add Modal ─────────────────────────────────────────────────────────────────

function AddModal({ onSave, onCancel }: { onSave: (item: SwipeFile) => void; onCancel: () => void }) {
  const supabase = createClient()
  const dropRef  = useRef<HTMLDivElement>(null)
  const fileRef  = useRef<HTMLInputElement>(null)

  const [preview,    setPreview]    = useState<string | null>(null)
  const [imageFile,  setImageFile]  = useState<File | null>(null)
  const [titulo,     setTitulo]     = useState('')
  const [categoria,  setCategoria]  = useState('Sem categoria')
  const [tipo,       setTipo]       = useState<'Criativo' | 'Página'>('Criativo')
  const [nicho,      setNicho]      = useState('')
  const [saving,     setSaving]     = useState(false)
  const [error,      setError]      = useState('')
  const [dragging,   setDragging]   = useState(false)

  function loadFile(file: File) {
    if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
      setError('Arquivo deve ser imagem ou vídeo.'); return
    }
    setImageFile(file)
    setPreview(URL.createObjectURL(file))
    if (!titulo) setTitulo(file.name.replace(/\.[^.]+$/, ''))
    setError('')
  }

  // Paste from clipboard (Ctrl+V)
  useEffect(() => {
    function onPaste(e: ClipboardEvent) {
      const item = Array.from(e.clipboardData?.items ?? []).find(i => i.type.startsWith('image/'))
      if (item) { const f = item.getAsFile(); if (f) loadFile(f) }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [titulo]) // eslint-disable-line

  function onDrop(e: React.DragEvent) {
    e.preventDefault(); setDragging(false)
    const f = e.dataTransfer.files[0]
    if (f) loadFile(f)
  }

  async function handleSave() {
    if (!imageFile) { setError('Adicione uma imagem.'); return }
    if (!titulo.trim()) { setError('Informe um título.'); return }
    setSaving(true); setError('')
    try {
      const url = await uploadToStorage(supabase, imageFile)
      const { data, error: e } = await (supabase.from('swipe_files') as any)
        .insert({ titulo: titulo.trim(), imagem_url: url, categoria, tipo, nicho: nicho || null })
        .select('*').single()
      if (e) throw e
      onSave(data as SwipeFile)
    } catch (e: any) {
      setError(e.message ?? 'Erro ao salvar.')
    } finally { setSaving(false) }
  }

  const inp = 'w-full px-3 py-2 border border-edge rounded-lg text-sm bg-elevated text-ink focus:outline-none focus:ring-2 focus:ring-accent'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70">
      <div className="bg-card rounded-2xl shadow-modal w-full max-w-lg max-h-[90vh] flex flex-col border border-edge">
        <div className="px-6 py-4 border-b border-edge flex items-center justify-between flex-shrink-0">
          <h2 className="text-base font-semibold text-ink">Adicionar ao Swipe File</h2>
          <button onClick={onCancel} className="text-faint hover:text-ink">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/></svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          {/* Drop / paste zone */}
          <div
            ref={dropRef}
            onClick={() => !preview && fileRef.current?.click()}
            onDragOver={e => { e.preventDefault(); setDragging(true) }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={`relative rounded-xl border-2 border-dashed transition cursor-pointer overflow-hidden
              ${dragging ? 'border-accent bg-accent/10' : preview ? 'border-edge' : 'border-edge-strong hover:border-accent/50'}`}
            style={{ minHeight: preview ? 'auto' : 200 }}
          >
            {preview ? (
              <>
                {imageFile?.type.startsWith('video/') ? (
                  <video src={preview} controls className="w-full rounded-xl max-h-64 bg-black" />
                ) : (
                  <img src={preview} alt="preview" className="w-full rounded-xl object-cover max-h-64" />
                )}
                <button
                  onClick={e => { e.stopPropagation(); setPreview(null); setImageFile(null) }}
                  className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center text-sm hover:bg-black/80 transition">✕</button>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center gap-3 py-10 px-4 text-center">
                <div className="text-4xl">📋</div>
                <p className="text-sm font-semibold text-ink">Cole aqui (Ctrl+V)</p>
                <p className="text-xs text-faint">ou arraste, ou clique para selecionar imagem ou vídeo</p>
                <div className="text-[10px] text-faint/60 bg-elevated px-2 py-1 rounded-lg font-mono">Ctrl+V · Cmd+V · drag & drop</div>
              </div>
            )}
            <input ref={fileRef} type="file" accept="image/*,video/*" className="hidden"
              onChange={e => { const f = e.target.files?.[0]; if (f) loadFile(f) }} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-medium text-dim mb-1">Título *</label>
              <input value={titulo} onChange={e => setTitulo(e.target.value)} placeholder="Ex: Pedro Quintanilla - Captação" className={inp} />
            </div>
            <div>
              <label className="block text-xs font-medium text-dim mb-1">Categoria</label>
              <select value={categoria} onChange={e => setCategoria(e.target.value)} className={`${inp} bg-elevated`}>
                {CATEGORIAS.map(c => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-dim mb-1">Tipo</label>
              <select value={tipo} onChange={e => setTipo(e.target.value as any)} className={`${inp} bg-elevated`}>
                {TIPOS.map(t => <option key={t}>{t}</option>)}
              </select>
            </div>
            <div className="col-span-2">
              <label className="block text-xs font-medium text-dim mb-1">Nicho / Cliente <span className="text-faint font-normal">(opcional)</span></label>
              <input value={nicho} onChange={e => setNicho(e.target.value)} placeholder="Ex: Construção Civil, Emagrecimento..." className={inp} />
            </div>
          </div>

          {error && <p className="text-sm text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">{error}</p>}
        </div>

        <div className="px-6 py-4 border-t border-edge flex gap-3 flex-shrink-0">
          <button onClick={handleSave} disabled={saving || !imageFile}
            className="flex-1 py-2.5 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition flex items-center justify-center gap-2">
            {saving ? <><div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />Salvando...</> : 'Salvar'}
          </button>
          <button onClick={onCancel} className="px-5 py-2.5 border border-edge text-dim text-sm font-medium rounded-lg hover:bg-elevated transition">Cancelar</button>
        </div>
      </div>
    </div>
  )
}

// ── Lightbox ──────────────────────────────────────────────────────────────────

function Lightbox({ item, onClose, onUpdate }: { item: SwipeFile; onClose: () => void; onUpdate: (item: SwipeFile) => void }) {
  const supabase = createClient()
  const [editCategoria, setEditCategoria] = useState(item.categoria)
  const [editTipo,      setEditTipo]      = useState(item.tipo)
  const [editTitulo,    setEditTitulo]    = useState(item.titulo)
  const [saving,        setSaving]        = useState(false)

  async function handleSave() {
    setSaving(true)
    const { data, error } = await (supabase.from('swipe_files') as any)
      .update({ titulo: editTitulo, categoria: editCategoria, tipo: editTipo })
      .eq('id', item.id).select('*').single()
    setSaving(false)
    if (!error) onUpdate(data as SwipeFile)
  }

  const inp = 'w-full px-3 py-2 border border-edge rounded-lg text-sm bg-elevated text-ink focus:outline-none focus:ring-2 focus:ring-accent'

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80" onClick={onClose}>
      <div className="flex gap-5 max-w-5xl w-full max-h-[90vh]" onClick={e => e.stopPropagation()}>
        {/* Image / Video */}
        <div className="flex-1 flex items-center justify-center">
          {isVideo(item.imagem_url) ? (
            <video src={item.imagem_url} controls autoPlay muted loop
              className="max-h-[80vh] max-w-full rounded-xl shadow-modal" />
          ) : (
            <img src={item.imagem_url} alt={item.titulo}
              className="max-h-[80vh] max-w-full rounded-xl object-contain shadow-modal" />
          )}
        </div>
        {/* Info panel */}
        <div className="w-64 flex-shrink-0 bg-card border border-edge rounded-xl p-5 flex flex-col gap-4">
          <div className="flex items-start justify-between">
            <p className="text-xs font-semibold text-dim uppercase tracking-wide">Detalhes</p>
            <button onClick={onClose} className="text-faint hover:text-ink">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/></svg>
            </button>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-[10px] font-medium text-faint uppercase mb-1">Título</label>
              <input value={editTitulo} onChange={e => setEditTitulo(e.target.value)} className={inp} />
            </div>
            <div>
              <label className="block text-[10px] font-medium text-faint uppercase mb-1">Categoria</label>
              <select value={editCategoria} onChange={e => setEditCategoria(e.target.value)} className={`${inp} bg-elevated`}>
                {CATEGORIAS.map(c => <option key={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-[10px] font-medium text-faint uppercase mb-1">Tipo</label>
              <select value={editTipo} onChange={e => setEditTipo(e.target.value as any)} className={`${inp} bg-elevated`}>
                {TIPOS.map(t => <option key={t}>{t}</option>)}
              </select>
            </div>
            {item.nicho && (
              <div>
                <label className="block text-[10px] font-medium text-faint uppercase mb-1">Nicho</label>
                <p className="text-sm text-dim">{item.nicho}</p>
              </div>
            )}
          </div>

          <div className="mt-auto space-y-2">
            <button onClick={handleSave} disabled={saving}
              className="w-full py-2 bg-brand-600 hover:bg-brand-700 disabled:opacity-50 text-white text-sm font-medium rounded-lg transition">
              {saving ? 'Salvando...' : 'Salvar alterações'}
            </button>
            <a href={item.imagem_url} target="_blank" rel="noopener noreferrer"
              className="flex items-center justify-center gap-1.5 w-full py-2 border border-edge text-dim text-xs font-medium rounded-lg hover:bg-elevated transition">
              Abrir original →
            </a>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Main component ─────────────────────────────────────────────────────────────

export default function SwipeFileClient({ initialItems }: { initialItems: SwipeFile[] }) {
  const [items,       setItems]       = useState<SwipeFile[]>(initialItems)
  const [activeType,  setActiveType]  = useState<'Criativo' | 'Página'>('Criativo')
  const [activeCateg, setActiveCateg] = useState('Todos')
  const [busca,       setBusca]       = useState('')
  const [showAdd,     setShowAdd]     = useState(false)
  const [lightbox,    setLightbox]    = useState<SwipeFile | null>(null)

  // Categories present in current items
  const categorias = ['Todos', ...Array.from(new Set(items.map(i => i.categoria))).sort()]

  const filtered = items.filter(i =>
    i.tipo === activeType &&
    (activeCateg === 'Todos' || i.categoria === activeCateg) &&
    (!busca || i.titulo.toLowerCase().includes(busca.toLowerCase()))
  )

  return (
    <div className="px-6 py-6">
      {/* ── Header ── */}
      <div className="flex items-center justify-between mb-5">
        <div>
          <h1 className="text-xl font-semibold text-ink">Swipe File</h1>
          <p className="text-sm text-faint mt-0.5">Biblioteca de referências · {items.length} {items.length === 1 ? 'item' : 'itens'}</p>
        </div>
        <button onClick={() => setShowAdd(true)}
          className="flex items-center gap-2 px-4 py-2 bg-brand-600 hover:bg-brand-700 text-white text-sm font-medium rounded-lg transition">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4"/></svg>
          Adicionar
        </button>
      </div>

      {/* ── Type tabs ── */}
      <div className="flex gap-1 border-b border-edge mb-4">
        {TIPOS.map(t => (
          <button key={t} onClick={() => { setActiveType(t); setActiveCateg('Todos') }}
            className={`px-4 py-2 text-sm font-medium transition -mb-px ${activeType === t ? 'text-ink border-b-2 border-accent' : 'text-faint hover:text-dim'}`}>
            {t === 'Criativo' ? 'Criativos' : 'Páginas'}
          </button>
        ))}
      </div>

      {/* ── Category pills + search ── */}
      <div className="flex items-center gap-3 mb-5 flex-wrap">
        <div className="flex gap-1.5 flex-wrap flex-1">
          {categorias.map(c => (
            <button key={c} onClick={() => setActiveCateg(c)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border transition ${activeCateg === c ? 'bg-accent/15 border-accent/30 text-accent' : 'bg-card border-edge text-dim hover:border-edge-strong'}`}>
              {c}
            </button>
          ))}
        </div>
        <input value={busca} onChange={e => setBusca(e.target.value)} placeholder="Buscar por título..."
          className="px-3 py-1.5 border border-edge rounded-lg text-sm bg-card text-ink focus:outline-none focus:ring-2 focus:ring-accent w-48 placeholder:text-faint" />
      </div>

      {/* ── Grid ── */}
      {filtered.length === 0 ? (
        <div className="bg-card border border-edge rounded-xl py-20 text-center">
          <p className="text-3xl mb-3">🖼️</p>
          <p className="text-ink font-medium">Nenhuma referência ainda</p>
          <p className="text-faint text-sm mt-1">Clique em &quot;+ Adicionar&quot; ou cole uma imagem (Ctrl+V)</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
          {filtered.map(item => (
            <div key={item.id}
              onClick={() => setLightbox(item)}
              className="group relative bg-card border border-edge rounded-xl overflow-hidden cursor-pointer hover:border-edge-strong hover:shadow-card-hover transition"
            >
              <div className="aspect-[4/3] overflow-hidden bg-elevated relative">
                {isVideo(item.imagem_url) ? (
                  <>
                    <video src={item.imagem_url} muted loop playsInline preload="metadata"
                      className="w-full h-full object-cover"
                      onMouseEnter={e => (e.target as HTMLVideoElement).play()}
                      onMouseLeave={e => { const v = e.target as HTMLVideoElement; v.pause(); v.currentTime = 0 }} />
                    {/* Play icon overlay */}
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none group-hover:opacity-0 transition-opacity">
                      <div className="w-10 h-10 rounded-full bg-black/50 flex items-center justify-center">
                        <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>
                      </div>
                    </div>
                  </>
                ) : (
                  <img src={item.imagem_url} alt={item.titulo}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                )}
              </div>
              {/* Category badge overlay */}
              {item.categoria !== 'Sem categoria' && (
                <div className="absolute top-2 left-2">
                  <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded bg-black/55 backdrop-blur-sm text-white">
                    {item.categoria}
                  </span>
                </div>
              )}
              {/* Title */}
              <div className="px-2.5 py-2">
                <p className="text-xs font-medium text-ink truncate">{item.titulo}</p>
                {item.nicho && <p className="text-[10px] text-faint truncate mt-0.5">{item.nicho}</p>}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Modals ── */}
      {showAdd && (
        <AddModal
          onSave={item => { setItems(prev => [item, ...prev]); setShowAdd(false) }}
          onCancel={() => setShowAdd(false)}
        />
      )}
      {lightbox && (
        <Lightbox
          item={lightbox}
          onClose={() => setLightbox(null)}
          onUpdate={updated => {
            setItems(prev => prev.map(i => i.id === updated.id ? updated : i))
            setLightbox(updated)
          }}
        />
      )}
    </div>
  )
}
