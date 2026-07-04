import { NextRequest, NextResponse } from 'next/server'
import Papa from 'papaparse'
import { createServerClient } from '@/lib/supabase-server'
import type { DailyRow, DashboardAPIResponse, GroupedMetrics, Totals } from '@/types/dashboard'

export const revalidate = 300

const ALIASES: Record<string, string[]> = {
  spend:        ['investimento', 'spend', 'cost', 'spend (cost, amount spent)', 'amount spent'],
  leads:        ['leads', 'action leads', 'conversions', 'resultados'],
  impressions:  ['impressões', 'impressions', 'impres'],
  reach:        ['reach', 'alcance', 'reach (estimate)'],
  linkClicks:   ['cliques', 'clicks', 'action link clicks', 'link clicks'],
  pageViews:    ['page views', 'action landing page view', 'action landing page views'],
  conversions:  ['vendas', 'action omni purchase', 'conversion completions'],
  checkouts:    ['checkouts', 'action omni initiated checkout'],
  faturamento:  ['faturamento', 'receita', 'revenue'],
  campaignName: ['campaign name', 'nome da campanha'],
  adsetName:    ['adset name', 'ad group name', 'conjunto'],
  adName:       ['ad name', 'anúncio', 'criativo'],
  instagramUrl: ['instagram permalink url', 'instagram permalink'],
  date:         ['date', 'data', 'day', 'dia'],
}

function resolveColumns(headers: string[]): Record<string, string> {
  const map: Record<string, string> = {}
  for (const [field, aliases] of Object.entries(ALIASES)) {
    for (const header of headers) {
      if (aliases.some(a => header.toLowerCase().trim() === a.toLowerCase().trim())) {
        map[field] = header
        break
      }
    }
  }
  return map
}

function normalizeDate(raw: string): string {
  if (!raw) return ''
  const s = raw.trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s
  const dmy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`
  return s
}

function safeDiv(a: number, b: number): number | null {
  return b > 0 ? a / b : null
}

async function fetchCSV(spreadsheetId: string, gid: string): Promise<Record<string, string>[]> {
  const url = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv&gid=${gid}`
  try {
    const res = await fetch(url, { next: { revalidate: 300 } })
    if (!res.ok) return []
    const text = await res.text()
    const result = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: true })
    return result.data
  } catch {
    return []
  }
}

function calcTotals(rows: DailyRow[]): Totals {
  const spend       = rows.reduce((s, r) => s + r.spend, 0)
  const leads       = rows.reduce((s, r) => s + r.leads, 0)
  const impressions = rows.reduce((s, r) => s + r.impressions, 0)
  const reach       = rows.reduce((s, r) => s + r.reach, 0)
  const linkClicks  = rows.reduce((s, r) => s + r.linkClicks, 0)
  const pageViews   = rows.reduce((s, r) => s + r.pageViews, 0)
  const conversions = rows.reduce((s, r) => s + r.conversions, 0)
  const checkouts   = rows.reduce((s, r) => s + r.checkouts, 0)
  const faturamento = rows.reduce((s, r) => s + r.faturamento, 0)
  return {
    spend, leads, impressions, reach, linkClicks, pageViews, conversions, checkouts, faturamento,
    cpl:         safeDiv(spend, leads),
    cpa:         safeDiv(spend, conversions),
    roas:        safeDiv(faturamento, spend),
    cpm:         impressions > 0 ? (spend / impressions) * 1000 : null,
    ctr:         safeDiv(linkClicks, impressions),
    cpc:         safeDiv(spend, linkClicks),
    connectRate: safeDiv(pageViews, linkClicks),
    conversaoLP: safeDiv(leads, pageViews),
  }
}

function groupBy(rows: DailyRow[], key: keyof DailyRow, objetivo: 'leads' | 'vendas'): GroupedMetrics[] {
  const map = new Map<string, GroupedMetrics>()
  for (const r of rows) {
    const k = String(r[key] || '(sem nome)')
    const cur = map.get(k) ?? { name: k, spend: 0, leads: 0, conversions: 0, impressions: 0, linkClicks: 0, pageViews: 0, cpl: null, cpa: null, instagramUrl: r.instagramUrl || undefined }
    cur.spend       += r.spend
    cur.leads       += r.leads
    cur.conversions += r.conversions
    cur.impressions += r.impressions
    cur.linkClicks  += r.linkClicks
    cur.pageViews   += r.pageViews
    map.set(k, cur)
  }
  return Array.from(map.values())
    .map(m => ({
      ...m,
      cpl: objetivo === 'leads' ? safeDiv(m.spend, m.leads) : null,
      cpa: objetivo === 'vendas' ? safeDiv(m.spend, m.conversions) : null,
    }))
    .sort((a, b) => b.spend - a.spend)
}

export async function GET(
  request: NextRequest,
  { params }: { params: { dashboardId: string; campanhaId: string } }
) {
  const supabase = createServerClient()

  const [dashRes, campRes] = await Promise.all([
    (supabase.from('dashboards') as any).select('*').eq('id', params.dashboardId).single(),
    (supabase.from('campanhas') as any).select('*').eq('id', params.campanhaId).single(),
  ])

  const dash = dashRes.data
  const camp = campRes.data

  if (!dash || !camp) {
    return NextResponse.json({ error: 'Não encontrado' }, { status: 404 })
  }

  const { searchParams } = new URL(request.url)
  const filterStart = searchParams.get('start')
  const filterEnd   = searchParams.get('end')

  // Resolve spreadsheet IDs
  const stractId  = camp.stract_spreadsheet_id || dash.default_spreadsheet_id
  const acompId   = camp.acomp_spreadsheet_id  || dash.default_spreadsheet_id

  const [rawStract, rawAcomp] = await Promise.all([
    stractId && camp.stract_gid  ? fetchCSV(stractId, camp.stract_gid)  : Promise.resolve([]),
    acompId  && camp.acomp_gid   ? fetchCSV(acompId,  camp.acomp_gid)   : Promise.resolve([]),
  ])

  const source = rawStract.length > 0 ? rawStract : rawAcomp
  if (source.length === 0) {
    const empty = { spend: 0, leads: 0, impressions: 0, reach: 0, linkClicks: 0, pageViews: 0, conversions: 0, checkouts: 0, faturamento: 0, cpl: null, cpa: null, roas: null, cpm: null, ctr: null, cpc: null, connectRate: null, conversaoLP: null }
    return NextResponse.json({ rows: [], totals: empty, byAdset: [], byAd: [], objetivo: camp.objetivo })
  }

  const headers = Object.keys(source[0])
  const cols = resolveColumns(headers)

  function num(row: Record<string, string>, field: string): number {
    const col = cols[field]
    if (!col) return 0
    const val = (row[col] ?? '').replace(/,/g, '.').replace(/[^0-9.-]/g, '')
    return parseFloat(val) || 0
  }
  function str(row: Record<string, string>, field: string): string {
    const col = cols[field]
    return col ? (row[col] ?? '') : ''
  }

  let rows: DailyRow[] = source.map(row => ({
    date:         normalizeDate(str(row, 'date')),
    spend:        num(row, 'spend'),
    leads:        num(row, 'leads'),
    impressions:  num(row, 'impressions'),
    reach:        num(row, 'reach'),
    linkClicks:   num(row, 'linkClicks'),
    pageViews:    num(row, 'pageViews'),
    conversions:  num(row, 'conversions'),
    checkouts:    num(row, 'checkouts'),
    faturamento:  num(row, 'faturamento'),
    campaignName: str(row, 'campaignName'),
    adsetName:    str(row, 'adsetName'),
    adName:       str(row, 'adName'),
    instagramUrl: str(row, 'instagramUrl'),
  }))

  // Filter spend > 0
  rows = rows.filter(r => r.spend > 0)

  // Filter by tags
  if (camp.tags && camp.tags.length > 0) {
    rows = rows.filter(r =>
      camp.tags.some((tag: string) => r.campaignName.toLowerCase().includes(tag.toLowerCase()))
    )
  }

  // Filter by period
  const pStart = filterStart || camp.periodo_inicio
  const pEnd   = filterEnd   || camp.periodo_fim
  if (pStart) rows = rows.filter(r => r.date >= pStart)
  if (pEnd)   rows = rows.filter(r => r.date <= pEnd)

  // Aggregate by date
  const dateMap = new Map<string, DailyRow>()
  for (const r of rows) {
    const existing = dateMap.get(r.date)
    if (existing) {
      existing.spend       += r.spend
      existing.leads       += r.leads
      existing.impressions += r.impressions
      existing.reach       += r.reach
      existing.linkClicks  += r.linkClicks
      existing.pageViews   += r.pageViews
      existing.conversions += r.conversions
      existing.checkouts   += r.checkouts
      existing.faturamento += r.faturamento
    } else {
      dateMap.set(r.date, { ...r })
    }
  }

  const aggregated = Array.from(dateMap.values()).sort((a, b) => a.date.localeCompare(b.date))

  const response: DashboardAPIResponse = {
    rows:     aggregated,
    totals:   calcTotals(aggregated),
    byAdset:  groupBy(rows, 'adsetName', camp.objetivo).slice(0, 10),
    byAd:     groupBy(rows, 'adName',    camp.objetivo).slice(0, 10),
    objetivo: camp.objetivo,
  }

  return NextResponse.json(response)
}
