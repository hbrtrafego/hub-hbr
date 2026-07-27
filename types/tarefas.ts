export type TarefaStatus    = 'A Fazer' | 'Em Andamento' | 'Em Revisão' | 'Concluído'
export type TarefaPrioridade = 'Baixa' | 'Média' | 'Alta' | 'Urgente'
export type AreaEquipe       = 'Tráfego' | 'Design' | 'Social' | 'Head' | 'Outro'

export const COLUNAS_KANBAN: TarefaStatus[] = ['A Fazer', 'Em Andamento', 'Em Revisão', 'Concluído']

export const COR_AREA: Record<string, string> = {
  Tráfego: '#3b82f6',
  Design:  '#8b5cf6',
  Social:  '#10b981',
  Head:    '#1e293b',
  Outro:   '#9ca3af',
}

export const COR_PRIORIDADE: Record<string, string> = {
  Baixa:   '#9ca3af',
  Média:   '#3b82f6',
  Alta:    '#f97316',
  Urgente: '#ef4444',
}

export const COR_STATUS: Record<TarefaStatus, string> = {
  'A Fazer':      '#9ca3af',
  'Em Andamento': '#3b82f6',
  'Em Revisão':   '#f97316',
  'Concluído':    '#10b981',
}

export interface ChecklistItem {
  id:        string
  texto:     string
  concluido: boolean
}

export interface MembroEquipe {
  id:       string
  nome:     string
  area:     AreaEquipe
  cor:      string
  ativo:    boolean
  created_at: string
}

export interface Tarefa {
  id:             string
  titulo:         string
  descricao:      string | null
  status:         TarefaStatus
  prioridade:     TarefaPrioridade
  area:           AreaEquipe | null
  responsaveis:   string[]          // array de membro IDs
  cliente_id:     string | null     // FK para clientes
  cliente_texto:  string | null     // texto livre
  prazo:          string | null     // YYYY-MM-DD
  checklist:      ChecklistItem[]
  data_criacao:   string
  data_conclusao: string | null
  ordem:          number
  archived:       boolean
  archived_at:    string | null     // ISO timestamp
}

// TODO V2: comentarios, notificacoes, anexos, visualizacao calendario
