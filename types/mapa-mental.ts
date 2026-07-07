export interface MapaMental {
  id: string
  cliente_id: string | null
  nome: string
  nos: MindNode[]
  conexoes: MindEdge[]
  created_at: string
  updated_at: string
  // join
  cliente?: { id: string; nome: string } | null
}

export interface MindNode {
  id: string
  texto: string
  cor: string
  posicao_x: number
  posicao_y: number
  parent_id: string | null
  formato: 'rect' | 'ellipse'
  // Formatação de texto (opcionais — JSONB, sem migração necessária)
  fonte_tamanho?: 'xs' | 'sm' | 'base' | 'lg' | 'xl'
  fonte_negrito?: boolean
  fonte_italico?: boolean
  colapsado?: boolean
}

export interface MindEdge {
  id: string
  origem_id: string
  destino_id: string
}

export const PALETA_NOS = [
  '#3b82f6', // azul
  '#8b5cf6', // roxo
  '#ef4444', // vermelho
  '#f97316', // laranja
  '#10b981', // verde
  '#06b6d4', // cyan
  '#ec4899', // rosa
  '#eab308', // amarelo
  '#4d7c5f', // musgo
]

export const LIMITE_MAPAS_POR_CLIENTE = 5
