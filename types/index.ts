// ── Shared calc types ─────────────────────────────────────────────────────────

export interface DailyRow {
  date: string
  spend: number
  leads: number
  impressions: number
  reach: number
  linkClicks: number
  pageViews: number
  conversions: number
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
  cpl: number | null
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
  impressions: number
  linkClicks: number
  pageViews: number
  cpl: number | null
  cpm: number | null
  ctr: number | null
  cpc: number | null
  connectRate: number | null
  conversaoLP: number | null
  instagramUrl?: string
}

// ── Database entities ─────────────────────────────────────────────────────────

export interface Dashboard {
  id: string
  cliente_id: string
  titulo: string
  default_spreadsheet_id: string | null
  default_pub_url: string | null
  default_leads_spreadsheet_id: string | null
  abas_habilitadas: string[]
  tem_meta: boolean
  tem_google: boolean
  tem_vendas_tintim: boolean
  vendas_spreadsheet_id: string | null
  vendas_sheet_name: string | null
  created_at: string
  updated_at: string
}

export interface Vertical {
  id: string
  dashboard_id: string
  nome: string
  slug: string
  cor: string
  ordem: number
  meta_spreadsheet_id: string | null
  meta_pub_url: string | null
  meta_gid: string | null
  meta_tags: string[] | null
  google_tags: string[] | null
  google_spreadsheet_id: string | null
  google_pub_url: string | null
  google_gids: string[] | null
  leads_spreadsheet_id: string | null
  leads_pub_url: string | null
  leads_gid: string | null
  leads_coluna_vertical: string | null
  leads_substring: string | null
  leads_mapeamento: LeadsMapeamento | null
  periodo_inicio: string | null
  periodo_fim: string | null
  created_at: string
}

// ── API response types ────────────────────────────────────────────────────────

export interface LeadRow {
  data: string
  nome: string
  nome_fluxo: string
  origem: string       // "Origem do Lead"
  utm_source: string   // "UTM Source"
  utm_medium: string
  utm_campaign: string
  utm_content: string
  source_combined: string  // origem + utm_source + utm_medium (para classificação)
}

export interface MetaResult {
  rows: DailyRow[]
  totals: Totals
  byCampaign: GroupedMetrics[]
  byAdset: GroupedMetrics[]
  byAd: GroupedMetrics[]
}

export interface GoogleResult {
  rows: DailyRow[]
  totals: Totals
  byCampaign: GroupedMetrics[]
  byAdset: GroupedMetrics[]
  byAd: GroupedMetrics[]
}

export interface LeadsResult {
  rows: LeadRow[]
  total: number
  por_fonte: { meta: number; google: number; organico: number }
  _debug_leads?: {
    raw: number
    filtrado_vertical: number
    filtrado_periodo: number
    fluxoCol: string
    origemCol: string
    substring: string
    metaCount: number
    googleCount: number
    orgCount: number
    origemBreakdown: Record<string, number>
    amostras: Array<{ fluxo: string; origem: string; combined: string }>
  }
}

export interface VerticalResult {
  slug: string
  nome: string
  cor: string
  meta: MetaResult | null
  google: GoogleResult | null
  leads: LeadsResult | null
  _debug?: {
    spreadsheetId: string | null
    googleSpreadsheetId: string | null
    leadsSpreadsheetId: string | null
    metaGid: string | null
    metaSpend: number | null
    googleGids: string[] | null
    googleGidBreakdown: Array<{ gid: string; rows: number; spend: number; excelDateRows?: number }> | null
    leadsGid: string | null
    metaHeaders: string[]
    googleHeaders: string[]
    metaRowCount: number
    googleRowCount: number
    gidConflict: string | null
  }
}

export interface VendaRow {
  data: string
  nome: string
  telefone: string
  valor: number | null
  dataVenda: string
  origem: string
  utm_source: string
  utm_medium: string
  utm_campaign: string
  campanha: string
  source_combined: string
  canal: 'meta' | 'google' | 'organico'
}

export interface VendasResult {
  rows: VendaRow[]
  total: number
  valor_total: number
  ticket_medio: number | null
  por_canal: { meta: number; google: number; organico: number }
  valor_por_canal: { meta: number; google: number; organico: number }
}

export interface DashboardDataResponse {
  verticais: VerticalResult[]
  vendas: VendasResult | null
}

// ── Leads mapeamento ─────────────────────────────────────────────────────────

export interface LeadsMapeamento {
  coluna_vertical?: string
  coluna_origem?: string
  coluna_utm_publico?: string
  coluna_utm_anuncio?: string
  coluna_data?: string
  valores_meta?: string[]
  valores_google?: string[]
}

// ── Form types (used by DashboardConfigModal) ─────────────────────────────────

export interface VerticalFormData {
  _key: string
  id?: string
  nome: string
  slug: string
  cor: string
  temMeta: boolean
  meta_spreadsheet_id: string
  meta_gid: string
  meta_tags: string[]
  temGoogle: boolean
  google_spreadsheet_id: string
  google_gids: string[]
  google_tags: string[]
  temLeads: boolean
  usarPlanilhaPadraoLeads: boolean
  leads_spreadsheet_id: string
  leads_gid: string
  leads_substring: string
  leads_mapeamento: LeadsMapeamento
  periodo_inicio: string
  periodo_fim: string
}
