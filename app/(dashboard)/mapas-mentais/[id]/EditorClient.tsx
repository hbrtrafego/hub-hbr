'use client'

import { useState, useCallback, useRef, useEffect } from 'react'
import Link from 'next/link'
import Dagre from '@dagrejs/dagre'
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  NodeToolbar,
  useNodesState,
  useEdgesState,
  useReactFlow,
  Handle,
  Position,
  NodeProps,
  EdgeProps,
  Edge,
  Node,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { createClient } from '@/lib/supabase'
import type { MapaMental, MindNode, MindEdge } from '@/types/mapa-mental'
import type { Cliente } from '@/types/database'
import { PALETA_NOS } from '@/types/mapa-mental'

// ── Tipos ──────────────────────────────────────────────────────────────────────

type FontSize = 'xs' | 'sm' | 'base' | 'lg' | 'xl'

type NodeData = {
  label:          string
  color:          string
  shape:          'rect' | 'ellipse'
  parentId?:      string | null
  collapsed?:     boolean
  hasChildren?:   boolean   // computed by reLayout — node knows it can be collapsed
  autoFocus?:     boolean
  // Formatting
  fontSize?:  FontSize
  fontBold?:  boolean
  fontItalic?: boolean
  onAddChild?:    (id: string) => void
  onAddSibling?:  (id: string) => void
  onToggleCollapse?: (id: string) => void
  onColorChange?: (id: string, color: string) => void
  onShapeToggle?: (id: string) => void
  onLabelChange?: (id: string, label: string) => void
  onFormatChange?: (id: string, fmt: Partial<Pick<NodeData,'fontSize'|'fontBold'|'fontItalic'>>) => void
}
type RFNode = Node<NodeData, 'mindNode'>
type RFEdge = Edge<{ branchColor: string; depth: number }>

// ── Converters ─────────────────────────────────────────────────────────────────

function toRFNode(n: MindNode, cbs: Partial<NodeData>): RFNode {
  return {
    id: n.id, type: 'mindNode',
    position: { x: n.posicao_x, y: n.posicao_y },
    data: {
      label: n.texto, color: n.cor, shape: n.formato, parentId: n.parent_id,
      fontSize: n.fonte_tamanho, fontBold: n.fonte_negrito, fontItalic: n.fonte_italico,
      // collapsed is computed by reLayout — don't set here
      ...cbs,
    },
  }
}
function fromRFNodes(nodes: RFNode[]): MindNode[] {
  return nodes.map(n => ({
    id: n.id, texto: n.data.label, cor: n.data.color,
    posicao_x: n.position.x, posicao_y: n.position.y,
    parent_id: n.data.parentId ?? null, formato: n.data.shape,
    fonte_tamanho: n.data.fontSize, fonte_negrito: n.data.fontBold, fonte_italico: n.data.fontItalic,
    colapsado: !!(n.data.collapsed),  // persistir estado de collapse
  }))
}

// ── Migration: infer parent_id from old edge connections ───────────────────────

function migrateParentIds(nos: MindNode[], conexoes: MindEdge[]): MindNode[] {
  // If any node already has parent_id, assume migration already done
  if (nos.some(n => n.parent_id !== null)) return nos
  const parentMap: Record<string, string> = {}
  conexoes.forEach(e => { if (!parentMap[e.destino_id]) parentMap[e.destino_id] = e.origem_id })
  return nos.map(n => ({ ...n, parent_id: parentMap[n.id] ?? null }))
}

// ── Descendant helpers ─────────────────────────────────────────────────────────

function getDescendants(nodeId: string, allNodes: RFNode[]): Set<string> {
  const desc = new Set<string>()
  const queue = [nodeId]
  while (queue.length) {
    const cur = queue.shift()!
    allNodes.forEach(n => {
      if ((n.data.parentId as string) === cur && !desc.has(n.id)) {
        desc.add(n.id); queue.push(n.id)
      }
    })
  }
  return desc
}

// ── Branch color (color of the root's immediate child that owns this subtree) ──

function getBranchColor(nodeId: string, allNodes: RFNode[]): string {
  const nodeMap = new Map(allNodes.map(n => [n.id, n]))
  const root = allNodes.find(n => !n.data.parentId)

  let cur = nodeMap.get(nodeId)
  while (cur) {
    if (!cur.data.parentId || cur.data.parentId === root?.id) {
      return cur.data.color as string
    }
    cur = nodeMap.get(cur.data.parentId as string)
  }
  return nodeId === root?.id ? '#94a3b8' : nodeMap.get(nodeId)?.data.color as string || '#94a3b8'
}

function getNodeDepth(nodeId: string, allNodes: RFNode[]): number {
  const nodeMap = new Map(allNodes.map(n => [n.id, n]))
  let depth = 0
  let cur = nodeMap.get(nodeId)
  while (cur?.data.parentId) {
    depth++
    cur = nodeMap.get(cur.data.parentId as string)
    if (depth > 20) break // safety
  }
  return depth
}

// ── Build edges from parent_id relationships ───────────────────────────────────

function buildEdges(allNodes: RFNode[]): RFEdge[] {
  // Only build edges for non-hidden nodes
  const visible = allNodes.filter(n => !n.hidden)
  const edges: RFEdge[] = []
  visible.forEach(n => {
    if (!n.data.parentId) return
    const parentVisible = visible.some(p => p.id === n.data.parentId)
    if (!parentVisible) return
    edges.push({
      id: `e-${n.data.parentId}-${n.id}`,
      source: n.data.parentId as string,
      target: n.id,
      sourceHandle: 'right-s',
      targetHandle: 'left-t',
      type: 'mindEdge',
      data: {
        branchColor: getBranchColor(n.id, allNodes),
        depth: getNodeDepth(n.id, allNodes),
      },
    })
  })
  return edges
}

// ── Dagre auto-layout ─────────────────────────────────────────────────────────

function computeLayout(nodes: RFNode[], collapsedIds: Set<string>): { nodes: RFNode[]; hiddenIds: Set<string> } {
  if (!nodes.length) return { nodes, hiddenIds: new Set() }

  // Find all hidden (descendants of collapsed nodes)
  const hiddenIds = new Set<string>()
  collapsedIds.forEach(id => getDescendants(id, nodes).forEach(d => hiddenIds.add(d)))

  const visible = nodes.filter(n => !hiddenIds.has(n.id))
  if (!visible.length) return { nodes, hiddenIds }

  const g = new Dagre.graphlib.Graph()
  g.setGraph({ rankdir: 'LR', ranksep: 80, nodesep: 16, marginx: 40, marginy: 40 })
  g.setDefaultEdgeLabel(() => ({}))

  visible.forEach(n => {
    const label       = n.data.label as string || ''
    const MAX_W       = 280
    const charsPerLine = 32  // ~280px / ~8.5px per char
    const lines       = Math.max(1, Math.ceil(label.length / charsPerLine))
    const w           = Math.max(130, Math.min(MAX_W, label.length * 8 + 52))
    const h           = lines > 1 ? 40 + (lines - 1) * 20 : 42
    g.setNode(n.id, { width: w, height: h })
  })

  visible.forEach(n => {
    if (!n.data.parentId) return
    if (g.hasNode(n.data.parentId as string) && g.hasNode(n.id)) {
      g.setEdge(n.data.parentId as string, n.id)
    }
  })

  Dagre.layout(g)

  const laid = nodes.map(n => {
    if (hiddenIds.has(n.id)) return { ...n, hidden: true }   // FIX: React Flow hidden property
    const gn = g.node(n.id)
    if (!gn) return { ...n, hidden: false }
    return { ...n, hidden: false, position: { x: gn.x - gn.width / 2, y: gn.y - gn.height / 2 } }
  })

  return { nodes: laid, hiddenIds }
}

// ── Custom MindEdge — organic S-curve bezier, no handles ──────────────────────

function MindEdgeComponent({ sourceX, sourceY, targetX, targetY, data, id }: EdgeProps) {
  const color  = (data as any)?.branchColor || '#94a3b8'
  const depth  = (data as any)?.depth ?? 1
  // Lines closer to root are slightly thicker
  const stroke = depth <= 1 ? 2.5 : depth === 2 ? 2 : 1.5

  const cx = (sourceX + targetX) / 2
  // S-curve: exits horizontal → curves → enters horizontal
  const path = `M ${sourceX},${sourceY} C ${cx},${sourceY} ${cx},${targetY} ${targetX},${targetY}`

  return (
    <path id={id} d={path} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round" />
  )
}

const edgeTypes = { mindEdge: MindEdgeComponent }

// ── Custom MindNode component ─────────────────────────────────────────────────

const FONT_SIZE_CLASS: Record<string, string> = {
  xs: 'text-xs', sm: 'text-sm', base: 'text-base', lg: 'text-lg', xl: 'text-xl',
}
const FONT_SIZES: Array<{ key: FontSize; label: string }> = [
  { key: 'xs', label: 'XS' }, { key: 'sm', label: 'S' },
  { key: 'base', label: 'M' }, { key: 'lg', label: 'L' }, { key: 'xl', label: 'XL' },
]

function MindNodeComponent({ id, data, selected }: NodeProps) {
  const [editing, setEditing]     = useState(!!(data.autoFocus))
  const [text, setText]           = useState(data.label as string)
  const [hovered, setHovered]     = useState(false)
  const [colorOpen, setColorOpen] = useState(false)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  useEffect(() => { if (!editing) setText(data.label as string) }, [data.label, editing])
  useEffect(() => {
    if (data.autoFocus) {
      setEditing(true)
      setTimeout(() => { inputRef.current?.focus(); inputRef.current?.select() }, 60)
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function commitEdit(newText?: string) {
    const val = (newText ?? text).trim()
    setEditing(false)
    ;(data.onLabelChange as any)?.(id, val || 'Nó')
  }

  function fmt(patch: Partial<Pick<NodeData,'fontSize'|'fontBold'|'fontItalic'>>) {
    ;(data.onFormatChange as any)?.(id, patch)
  }

  const color     = data.color as string
  const isEllipse = (data.shape as string) === 'ellipse'
  const fs        = (data.fontSize as FontSize) ?? 'sm'
  const bold      = !!(data.fontBold as boolean)
  const italic    = !!(data.fontItalic as boolean)
  const textClass = `${FONT_SIZE_CLASS[fs] ?? 'text-sm'} ${bold ? 'font-bold' : 'font-medium'} ${italic ? 'italic' : ''}`

  return (
    <>
      {/* ── Floating toolbar ─────────────────────────────────────────────────── */}
      <NodeToolbar isVisible={selected && !editing} position={Position.Bottom} offset={12}>
        <div className="flex items-center gap-0.5 bg-elevated border border-edge rounded-xl shadow-modal px-2 py-1.5">

          {/* Estrutura */}
          <button title="Filho (Tab)" onClick={() => (data.onAddChild as any)?.(id)}
            className="w-7 h-7 rounded-lg text-white text-sm font-bold flex items-center justify-center hover:opacity-80 transition"
            style={{ backgroundColor: color }}>+</button>
          <button title="Irmão (Enter)" onClick={() => (data.onAddSibling as any)?.(id)}
            className="w-7 h-7 rounded-lg hover:bg-overlay text-dim text-xs flex items-center justify-center transition">↵</button>

          <div className="w-px h-4 bg-edge mx-0.5" />

          {/* Formato */}
          <button title={isEllipse ? 'Retângulo' : 'Elipse'} onClick={() => (data.onShapeToggle as any)?.(id)}
            className="w-7 h-7 rounded-lg hover:bg-overlay text-dim text-xs flex items-center justify-center transition">
            {isEllipse ? '▭' : '○'}
          </button>

          {/* Cor do ramo */}
          <div className="relative">
            <button title="Cor" onClick={() => setColorOpen(v => !v)}
              className="w-6 h-6 rounded-full border-2 border-edge shadow-sm transition hover:scale-110 mx-0.5"
              style={{ backgroundColor: color }} />
            {colorOpen && (
              <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 bg-elevated border border-edge rounded-xl shadow-modal p-2 flex gap-1.5 z-50">
                {PALETA_NOS.map(c => (
                  <button key={c} onClick={() => { (data.onColorChange as any)?.(id, c); setColorOpen(false) }}
                    className={`w-5 h-5 rounded-full transition hover:scale-125 ${c === color ? 'ring-2 ring-offset-1 ring-ink/30' : ''}`}
                    style={{ backgroundColor: c }} />
                ))}
              </div>
            )}
          </div>

          <div className="w-px h-4 bg-edge mx-0.5" />

          {/* Negrito / Itálico */}
          <button title="Negrito" onClick={() => fmt({ fontBold: !bold })}
            className={`w-7 h-7 rounded-lg text-xs font-bold flex items-center justify-center transition ${bold ? 'bg-accent/20 text-accent' : 'hover:bg-overlay text-dim'}`}>B</button>
          <button title="Itálico" onClick={() => fmt({ fontItalic: !italic })}
            className={`w-7 h-7 rounded-lg text-xs italic flex items-center justify-center transition ${italic ? 'bg-accent/20 text-accent' : 'hover:bg-overlay text-dim'}`}>I</button>

          <div className="w-px h-4 bg-edge mx-0.5" />

          {/* Tamanho do texto */}
          {FONT_SIZES.map(s => (
            <button key={s.key} title={`Texto ${s.label}`} onClick={() => fmt({ fontSize: s.key })}
              className={`w-6 h-7 rounded-lg text-[10px] font-semibold flex items-center justify-center transition ${fs === s.key ? 'bg-accent/20 text-accent' : 'hover:bg-overlay text-faint'}`}>
              {s.label}
            </button>
          ))}
        </div>
      </NodeToolbar>

      {/* ── Node card (dark theme) ────────────────────────────────────────────── */}
      <div
        style={{
          // Borda visível em todos os 4 lados + destaque colorido no lado esquerdo
          border:       isEllipse ? `2px solid ${color}` : `1px solid rgba(255,255,255,0.12)`,
          borderLeft:   isEllipse ? undefined : `3px solid ${color}`,
          borderRadius: isEllipse ? '9999px' : '10px',
          minWidth: 100,
          maxWidth: 280,
          background:   'var(--card)',   // #1c1c1e — escuro mas acima do canvas #111113
          boxShadow: selected
            ? `0 0 0 2px ${color}, 0 6px 24px rgba(0,0,0,0.6)`
            : hovered
              ? `0 2px 12px rgba(0,0,0,0.5), 0 0 0 1px ${color}50`
              : '0 1px 6px rgba(0,0,0,0.4)',
          transition: 'box-shadow 0.15s',
        }}
        className="px-4 py-2.5 text-center cursor-pointer select-none relative"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => { setHovered(false); setColorOpen(false) }}
        onDoubleClick={() => { setEditing(true); setTimeout(() => { inputRef.current?.focus(); inputRef.current?.select() }, 10) }}
      >
        <Handle id="right-s" type="source" position={Position.Right} style={{ opacity: 0, width: 1, height: 1, minWidth: 0, minHeight: 0 }} />
        <Handle id="left-t"  type="target" position={Position.Left}  style={{ opacity: 0, width: 1, height: 1, minWidth: 0, minHeight: 0 }} />

        {(editing as boolean) ? (
          <textarea
            ref={inputRef}
            autoFocus
            value={text}
            rows={Math.max(1, Math.ceil(text.length / 22))}
            onChange={e => setText(e.target.value)}
            onBlur={() => commitEdit()}
            onKeyDown={e => {
              if (e.key === 'Escape') { setEditing(false); setText(data.label as string) }
              if (e.key === 'Tab') { e.preventDefault(); e.stopPropagation(); commitEdit(text); setTimeout(() => (data.onAddChild as any)?.(id), 50) }
              if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); e.stopPropagation(); commitEdit(text); setTimeout(() => (data.onAddSibling as any)?.(id), 50) }
            }}
            className={`bg-transparent outline-none text-center w-full resize-none text-ink ${textClass}`}
            style={{ minWidth: 80, color: 'var(--ink)' }}
          />
        ) : (
          <span className={`leading-snug break-words whitespace-pre-wrap block text-center text-ink ${textClass}`}>
            {(data.label as string) || <span className="text-faint italic text-xs">Novo nó</span>}
          </span>
        )}

        {/* Collapse / expand button — visible for nodes with children */}
        {!!(data.hasChildren as boolean) && (
          <button
            title={(data.collapsed as boolean) ? 'Expandir ramo' : 'Recolher ramo'}
            onClick={e => { e.stopPropagation(); (data.onToggleCollapse as any)?.(id) }}
            className="absolute -right-4 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center text-white text-sm font-bold cursor-pointer select-none transition hover:scale-110 shadow-md"
            style={{ backgroundColor: color, border: '2px solid var(--card)', zIndex: 10 }}
          >
            {(data.collapsed as boolean) ? '+' : '−'}
          </button>
        )}
      </div>
    </>
  )
}

const nodeTypes = { mindNode: MindNodeComponent }

// ── Save indicator ─────────────────────────────────────────────────────────────

type SaveStatus = 'idle' | 'saving' | 'saved'

function SaveIndicator({ status }: { status: SaveStatus }) {
  if (status === 'idle') return null
  return (
    <div className={`flex items-center gap-1.5 text-xs transition-all ${status === 'saved' ? 'text-emerald-400' : 'text-faint'}`}>
      {status === 'saving'
        ? <><div className="w-3 h-3 border border-edge-strong border-t-gray-600 rounded-full animate-spin" />Salvando</>
        : <><svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" /></svg>Salvo</>
      }
    </div>
  )
}

// ── Editor inner ───────────────────────────────────────────────────────────────

function EditorInner({ mapa, clientes }: { mapa: MapaMental; clientes: Pick<Cliente, 'id' | 'nome'>[] }) {
  const supabase  = createClient()
  const { fitView } = useReactFlow()

  // Lazy init: restore collapsed state from persisted mapa.nos
  const [collapsedIds, setCollapsedIds] = useState<Set<string>>(() =>
    new Set((mapa.nos ?? []).filter(n => n.colapsado).map(n => n.id))
  )
  const [presenting, setPresenting]     = useState(false)
  const [saveStatus, setSaveStatus]     = useState<SaveStatus>('idle')
  const saveTimer   = useRef<ReturnType<typeof setTimeout> | null>(null)
  const savedTimer  = useRef<ReturnType<typeof setTimeout> | null>(null)

  // ── Stable node callbacks ─────────────────────────────────────────────────

  const handleAddChild = useCallback((parentId: string) => {
    const id = crypto.randomUUID()
    setNodes(prev => {
      const parent = prev.find(n => n.id === parentId)
      const newNode: RFNode = {
        id, type: 'mindNode',
        position: { x: 0, y: 0 }, // will be overridden by layout
        data: {
          label: '', color: (parent?.data.color as string) ?? '#3b82f6',
          shape: 'rect', parentId, autoFocus: true,
          onAddChild: handleAddChild, onAddSibling: handleAddSibling,
          onToggleCollapse: handleToggleCollapse, onColorChange: handleColorChange,
          onShapeToggle: handleShapeToggle, onLabelChange: handleLabelChange,
        },
      }
      return reLayout([...prev, newNode], collapsedIds)
    })
    scheduleSave()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collapsedIds])

  const handleAddSibling = useCallback((siblingId: string) => {
    const id = crypto.randomUUID()
    setNodes(prev => {
      const sibling = prev.find(n => n.id === siblingId)
      const newNode: RFNode = {
        id, type: 'mindNode',
        position: { x: 0, y: 0 },
        data: {
          label: '', color: (sibling?.data.color as string) ?? '#3b82f6',
          shape: 'rect', parentId: sibling?.data.parentId ?? null, autoFocus: true,
          onAddChild: handleAddChild, onAddSibling: handleAddSibling,
          onToggleCollapse: handleToggleCollapse, onColorChange: handleColorChange,
          onShapeToggle: handleShapeToggle, onLabelChange: handleLabelChange,
        },
      }
      return reLayout([...prev, newNode], collapsedIds)
    })
    scheduleSave()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [collapsedIds])

  const handleToggleCollapse = useCallback((nodeId: string) => {
    setCollapsedIds(prev => {
      const next = new Set(prev)
      if (next.has(nodeId)) next.delete(nodeId); else next.add(nodeId)
      setNodes(ns => reLayout(ns, next))
      return next
    })
    scheduleSave()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleColorChange = useCallback((nodeId: string, color: string) => {
    setNodes(prev => prev.map(n => n.id === nodeId ? { ...n, data: { ...n.data, color } } : n))
    scheduleSave()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleShapeToggle = useCallback((nodeId: string) => {
    setNodes(prev => prev.map(n => n.id === nodeId
      ? { ...n, data: { ...n.data, shape: n.data.shape === 'rect' ? 'ellipse' as const : 'rect' as const } }
      : n
    ))
    scheduleSave()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleLabelChange = useCallback((nodeId: string, label: string) => {
    setNodes(prev => prev.map(n => n.id === nodeId
      ? { ...n, data: { ...n.data, label, autoFocus: false } }
      : n
    ))
    scheduleSave()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleFormatChange = useCallback((nodeId: string, fmt: Partial<Pick<NodeData,'fontSize'|'fontBold'|'fontItalic'>>) => {
    setNodes(prev => prev.map(n => n.id === nodeId ? { ...n, data: { ...n.data, ...fmt } } : n))
    scheduleSave()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const cbs = {
    onAddChild: handleAddChild, onAddSibling: handleAddSibling,
    onToggleCollapse: handleToggleCollapse, onColorChange: handleColorChange,
    onShapeToggle: handleShapeToggle, onLabelChange: handleLabelChange,
    onFormatChange: handleFormatChange,
  }

  // ── Layout helper ─────────────────────────────────────────────────────────

  function reLayout(nodes: RFNode[], collapsed: Set<string>): RFNode[] {
    const { nodes: laid } = computeLayout(nodes, collapsed)
    const withCbsNodes = laid.map(n => ({ ...n, data: { ...n.data, ...cbs } }))

    // Compute which nodes have visible children (for collapse/expand button)
    const parentIds = new Set(nodes.map(n => n.data.parentId as string).filter(Boolean))

    return withCbsNodes.map(n => {
      const isCollapsed = collapsed.has(n.id)
      const hasChildren = parentIds.has(n.id)
      return { ...n, data: { ...n.data, collapsed: isCollapsed, hasChildren } }
    })
  }

  function withCbs(ns: RFNode[]): RFNode[] {
    return ns.map(n => ({ ...n, data: { ...n.data, ...cbs } }))
  }

  // ── Init: migrate old data + load persisted collapse state ───────────────

  const rawNos         = migrateParentIds(mapa.nos ?? [], mapa.conexoes ?? [])
  // Restore collapsed state from saved data
  const initCollapsed  = new Set(rawNos.filter(n => n.colapsado).map(n => n.id))
  const initNodes      = reLayout(rawNos.map(n => toRFNode(n, cbs)), initCollapsed)

  const [nodes, setNodes, onNodesChange] = useNodesState<RFNode>(initNodes)

  // Edges are always derived from parent_id — never stored separately
  const derivedEdges = buildEdges(nodes)
  const [edges, setEdges, onEdgesChange] = useEdgesState<RFEdge>(derivedEdges)

  // Keep edges in sync with nodes
  useEffect(() => {
    setEdges(buildEdges(nodes))
  }, [nodes]) // eslint-disable-line

  // ── Save ──────────────────────────────────────────────────────────────────

  function scheduleSave() {
    setSaveStatus('saving')
    if (saveTimer.current)  clearTimeout(saveTimer.current)
    if (savedTimer.current) clearTimeout(savedTimer.current)
    saveTimer.current = setTimeout(doSave, 1500)
  }

  const doSave = useCallback(async () => {
    setNodes(currentNodes => {
      const mindNodes = fromRFNodes(currentNodes)
      // Edges are derived from parent_id — save them derived
      const mindEdges: MindEdge[] = currentNodes
        .filter(n => n.data.parentId)
        .map(n => ({ id: `e-${n.data.parentId}-${n.id}`, origem_id: n.data.parentId as string, destino_id: n.id }))

      ;(supabase.from('mapas_mentais') as any)
        .update({ nos: mindNodes, conexoes: mindEdges, updated_at: new Date().toISOString() })
        .eq('id', mapa.id)
        .then(() => {
          setSaveStatus('saved')
          savedTimer.current = setTimeout(() => setSaveStatus('idle'), 3000)
        })
      return currentNodes
    })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapa.id])

  // ── Node add ──────────────────────────────────────────────────────────────

  function addRootNode() {
    const id   = crypto.randomUUID()
    const root = nodes.find(n => !n.data.parentId)
    setNodes(prev => reLayout([...prev, {
      id, type: 'mindNode',
      position: { x: 0, y: 0 },
      data: {
        label: '', color: root ? PALETA_NOS[prev.filter(n => n.data.parentId === root.id).length % PALETA_NOS.length] : '#3b82f6',
        shape: 'rect', parentId: root?.id ?? null, autoFocus: true, ...cbs
      },
    }], collapsedIds))
    scheduleSave()
  }

  function deleteSelected() {
    setNodes(prev => {
      const selectedIds = new Set(prev.filter(n => n.selected).map(n => n.id))
      const toDelete    = new Set<string>(selectedIds)
      // Also delete all descendants
      selectedIds.forEach(id => getDescendants(id, prev).forEach(d => toDelete.add(d)))
      const remaining = prev.filter(n => !toDelete.has(n.id))
      return reLayout(remaining, collapsedIds)
    })
    scheduleSave()
  }

  function reorganize() {
    setNodes(prev => reLayout(prev, collapsedIds))
    setTimeout(() => fitView({ padding: 0.15, duration: 600 }), 80)
  }

  // ── Keyboard on canvas ────────────────────────────────────────────────────

  const hasSelection = nodes.some(n => n.selected)

  function handleKeyDown(e: React.KeyboardEvent) {
    const target = e.target as HTMLElement
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return

    const selected = nodes.find(n => n.selected)
    if (!selected) return

    if (e.key === 'Tab') {
      e.preventDefault(); handleAddChild(selected.id)
    } else if (e.key === 'Enter') {
      e.preventDefault(); handleAddSibling(selected.id)
    } else if ((e.key === 'Delete' || e.key === 'Backspace')) {
      deleteSelected()
    }
  }

  // ── FitView on init ───────────────────────────────────────────────────────

  useEffect(() => {
    setTimeout(() => fitView({ padding: 0.2, duration: 400 }), 200)
  }, []) // eslint-disable-line

  return (
    <div className={`flex flex-col ${presenting ? 'fixed inset-0 z-50 bg-card' : 'h-screen'}`}>

      {/* ── Toolbar ─────────────────────────────────────────────────────────── */}
      {!presenting && (
        <div className="flex items-center gap-2 px-4 h-12 bg-card border-b border-edge flex-shrink-0 shadow-sm">
          <Link href="/mapas-mentais" className="text-faint hover:text-dim transition mr-1 flex-shrink-0">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
          </Link>
          <span className="text-sm font-semibold text-ink truncate max-w-[180px] mr-3 flex-shrink-0">{mapa.nome}</span>

          <div className="h-5 w-px bg-elevated mr-1 flex-shrink-0" />

          {/* PRIMARY: Add node */}
          <button onClick={addRootNode}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-brand-600 hover:bg-brand-700 text-white text-xs font-medium rounded-lg transition flex-shrink-0">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" /></svg>
            Novo nó
          </button>

          {/* Reorganize */}
          <button onClick={reorganize}
            className="flex items-center gap-1.5 px-3 py-1.5 border border-edge text-dim text-xs font-medium rounded-lg hover:bg-elevated transition flex-shrink-0">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
            Reorganizar
          </button>

          {/* DESTRUCTIVE: Delete (only when selected) */}
          {hasSelection && (
            <button onClick={deleteSelected}
              className="flex items-center gap-1.5 px-3 py-1.5 border border-red-200 text-red-500 text-xs font-medium rounded-lg hover:bg-red-500/10 transition flex-shrink-0">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
              Apagar
            </button>
          )}

          {/* Keyboard hints */}
          <span className="text-[10px] text-faint ml-1 hidden lg:block">
            Tab = filho · Enter = irmão · Duplo clique = editar
          </span>

          <div className="ml-auto flex items-center gap-3">
            <SaveIndicator status={saveStatus} />
            <button onClick={() => setPresenting(true)}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-gray-900 hover:bg-gray-700 text-white text-xs font-medium rounded-lg transition flex-shrink-0">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" /></svg>
              Apresentar
            </button>
          </div>
        </div>
      )}

      {/* ── Canvas ──────────────────────────────────────────────────────────── */}
      <div className="flex-1" style={{ background: '#f8fafc' }}>
        <ReactFlow
          nodes={withCbs(nodes)}
          edges={edges}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          onNodesChange={changes => {
            onNodesChange(changes)
            // If user dragged a node, accept the position (no auto-relayout on drag)
            const moved = changes.some(c => c.type === 'position' && !c.dragging)
            if (moved) scheduleSave()
          }}
          onEdgesChange={onEdgesChange}
          onConnect={() => {}} // Connections only via parent_id — ignore manual connections
          connectOnClick={false}
          onKeyDown={handleKeyDown}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          deleteKeyCode={null}
          proOptions={{ hideAttribution: true }}
          panOnScroll={false}
          zoomOnScroll={true}
        >
          <Background
            variant={BackgroundVariant.Dots}
            color="#d1d5db"
            gap={24}
            size={1}
          />
          {!presenting && (
            <Controls
              position="bottom-right"
              showInteractive={false}
              className="shadow-lg border border-edge rounded-xl overflow-hidden"
            />
          )}
          {!presenting && (
            <MiniMap
              position="bottom-left"
              nodeColor={n => (n.data as NodeData).color ?? '#3b82f6'}
              maskColor="rgba(248,250,252,0.85)"
              className="rounded-xl border border-edge shadow-lg overflow-hidden"
            />
          )}
        </ReactFlow>
      </div>

      {/* ── Apresentar overlay ──────────────────────────────────────────────── */}
      {presenting && (
        <button onClick={() => setPresenting(false)}
          className="fixed top-4 right-4 z-[9999] flex items-center gap-2 px-4 py-2 bg-gray-900/90 backdrop-blur text-white text-sm font-medium rounded-xl shadow-lg hover:bg-gray-800 transition">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
          Sair da apresentação
        </button>
      )}

      {/* ── Empty state hint ────────────────────────────────────────────────── */}
      {!presenting && nodes.length === 0 && (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 bg-card/90 backdrop-blur border border-edge rounded-xl px-4 py-2.5 text-xs text-faint shadow-lg pointer-events-none">
          Clique em &quot;+ Novo nó&quot; para começar · Tab = filho · Enter = irmão
        </div>
      )}
    </div>
  )
}

// ── Export ─────────────────────────────────────────────────────────────────────

interface Props {
  mapa: MapaMental
  clientes: Pick<Cliente, 'id' | 'nome'>[]
}

export default function EditorClient({ mapa, clientes }: Props) {
  return (
    <ReactFlowProvider>
      <EditorInner mapa={mapa} clientes={clientes} />
    </ReactFlowProvider>
  )
}

/*
 * V2 TODOs:
 * - Ramificação bidirecional (filhos à esquerda E direita do nó raiz, como FreeMind)
 * - Colaboração em tempo real (Supabase Realtime)
 * - Export PNG (html2canvas ou similar)
 * - Nó tipo "link" com estilo visual diferenciado (sem caixa, texto sublinhado)
 * - Expand/collapse com ícone de contagem de filhos ocultos
 * - Resistência a sobreposição ao arrastar manualmente
 */
