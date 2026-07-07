export interface Dashboard {
  id: string
  cliente_id: string
  titulo: string
  default_spreadsheet_id: string | null
  default_pub_url: string | null
  created_at: string
  updated_at: string
  campanhas?: Campanha[]
  config?: DashboardConfig | null
  prompt_original?: string | null
  gerado_por_ia?: boolean
}

export interface Campanha {
  id: string
  dashboard_id: string
  nome: string
  slug: string
  objetivo: 'leads' | 'vendas'
  cor: string
  ordem: number
  tags: string[] | null
  stract_spreadsheet_id: string | null
  stract_pub_url: string | null
  stract_gid: string | null
  acomp_spreadsheet_id: string | null
  acomp_pub_url: string | null
  acomp_gid: string | null
  periodo_inicio: string | null
  periodo_fim: string | null
  created_at: string
}

export interface DailyRow {
  date: string
  spend: number
  leads: number
  impressions: number
  reach: number
  linkClicks: number
  pageViews: number
  conversions: number
  checkouts: number
  faturamento: number
  campaignName: string
  adsetName: string
  adName: string
  instagramUrl: string
}

export interface Totals {
  spend: number
  leads: number
  impressions: number
  reach: number
  linkClicks: number
  pageViews: number
  conversions: number
  checkouts: number
  faturamento: number
  cpl: number | null
  cpa: number | null
  roas: number | null
  cpm: number | null
  ctr: number | null
  cpc: number | null
  connectRate: number | null
  conversaoLP: number | null
}

export interface GroupedMetrics {
  name: string
  spend: number
  leads: number
  conversions: number
  impressions: number
  linkClicks: number
  pageViews: number
  cpl: number | null
  cpa: number | null
  instagramUrl?: string
}

export interface DashboardAPIResponse {
  rows: DailyRow[]
  totals: Totals
  byAdset: GroupedMetrics[]
  byAd: GroupedMetrics[]
  objetivo: 'leads' | 'vendas'
}

// IA Dashboard types
export interface VerticalConfig {
  nome: string
  slug: string
  cor: string
  meta: { gid: string } | null
  google: { gids: string[] } | null
}

export interface LeadsConfig {
  spreadsheetId?: string
  gid: string
  colunaVertical: string
  mapeamentos: Array<{ substring: string; vertical: string }>
}

export interface DashboardConfig {
  titulo: string
  spreadsheetId: string
  leads: LeadsConfig | null
  verticais: VerticalConfig[]
}

export interface OverviewVertical {
  nome: string
  slug: string
  cor: string
  totals: Totals
}

export interface IADataOverview {
  type: 'overview'
  verticais: OverviewVertical[]
}

export interface IADataDetail {
  type: 'detail'
  rows: DailyRow[]
  totals: Totals
  byAdset: GroupedMetrics[]
  byAd: GroupedMetrics[]
  objetivo: 'leads'
}

export interface IADataLeads {
  type: 'leads'
  rows: Record<string, string>[]
  total: number
}

export interface CampanhaFormData {
  id?: string
  nome: string
  objetivo: 'leads' | 'vendas'
  cor: string
  tags: string[]
  periodo_inicio: string
  periodo_fim: string
  useDefaultStract: boolean
  stract_spreadsheet_id: string
  stract_pub_url: string
  stract_gid: string
  useDefaultAcomp: boolean
  acomp_spreadsheet_id: string
  acomp_pub_url: string
  acomp_gid: string
}
