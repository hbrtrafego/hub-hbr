export interface Dashboard {
  id: string
  cliente_id: string
  titulo: string
  tipo: 'leads' | 'vendas'
  meta_account_id: string | null
  meta_tags: string[] | null
  meta_periodo_inicio: string | null
  meta_periodo_fim: string | null
  stract_spreadsheet_id: string | null
  stract_pub_url: string | null
  stract_gid: string | null
  acomp_spreadsheet_id: string | null
  acomp_pub_url: string | null
  acomp_gid: string | null
  created_at: string
  updated_at: string
}

export interface DailyRow {
  date: string
  spend: number
  leads: number
  impressions: number
  linkClicks: number
  pageViews: number
  campaignName: string
  adsetName: string
  adName: string
}

export interface Totals {
  spend: number
  leads: number
  impressions: number
  linkClicks: number
  pageViews: number
  cpl: number
  cpm: number
  ctr: number
  cpc: number
  connectRate: number
  conversaoLP: number
}

export interface GroupedMetrics {
  name: string
  spend: number
  leads: number
  impressions: number
  linkClicks: number
  pageViews: number
  cpl: number
}

export interface DashboardAPIResponse {
  rows: DailyRow[]
  totals: Totals
  byAdset: GroupedMetrics[]
  byAd: GroupedMetrics[]
}
