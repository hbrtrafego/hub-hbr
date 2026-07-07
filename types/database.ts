export type ClienteStatus = 'onboarding' | 'ativo' | 'risco' | 'encerrado'
export type InteracaoTipo = 'reuniao' | 'call' | 'email' | 'whatsapp' | 'nota' | 'follow-up' | 'outro'
export type InteracaoStatus = 'pendente' | 'concluida' | 'atrasada'

export interface Profile {
  id: string
  nome: string
  cargo: string | null
  area: string | null   // 'Tráfego' | 'Design' | 'Social' | 'Head'
  avatar_url: string | null
  created_at: string
}

export interface Cliente {
  id: string
  nome: string
  nicho: string | null
  status: ClienteStatus
  plataformas: string[] | null
  desde: string | null
  responsavel_id: string | null
  avatar_url: string | null
  share_token: string | null   // UUID — public dashboard link
  created_at: string
  updated_at: string
  responsavel?: Profile
}

export interface Interacao {
  id: string
  cliente_id: string
  autor_id: string | null
  tipo: InteracaoTipo
  titulo: string
  descricao: string | null
  data: string
  status: InteracaoStatus
  created_at: string
  autor?: Profile
}

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: Profile
        Insert: Omit<Profile, 'created_at'>
        Update: Partial<Omit<Profile, 'id' | 'created_at'>>
        Relationships: []
      }
      clientes: {
        Row: Omit<Cliente, 'responsavel'>
        Insert: Omit<Cliente, 'id' | 'created_at' | 'updated_at' | 'responsavel'>
        Update: Partial<Omit<Cliente, 'id' | 'created_at' | 'responsavel'>>
        Relationships: []
      }
      interacoes: {
        Row: Omit<Interacao, 'autor'>
        Insert: Omit<Interacao, 'id' | 'created_at' | 'autor'>
        Update: Partial<Omit<Interacao, 'id' | 'created_at' | 'autor'>>
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: Record<string, never>
    Enums: Record<string, never>
    CompositeTypes: Record<string, never>
  }
}
