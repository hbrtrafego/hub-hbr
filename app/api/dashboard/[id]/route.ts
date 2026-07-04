import { NextRequest, NextResponse } from 'next/server'
import Papa from 'papaparse'
import { createServerClient } from '@/lib/supabase-server'
import type { DailyRow, DashboardAPIResponse, GroupedMetrics, Totals } from '@/types/dashboard'

export const revalidate = 300

const COLUMN_ALIASES: Record<string, string[]> = {
  spend:        ['investimento', 'spend', 'cost', 'spend (cost, amount spent)'],
  leads:        ['leads', 'action leads', 'conversions'],
  impressions:  ['impressões', 'impressions'],
  linkClicks:   ['cliques', 'clicks', 'action link clicks'],
  pageViews:    ['page views', 'action landing page view'],
  campaignName: ['campaign name'],
  adsetName:    ['adset name', 'ad group name'],
  adName:       ['ad name'],
  date:         ['date', 'data', 'day', 'dia'],
}

function resolveColumns(headers: string[]): Record<string, string> {
  const map: Record<string, string> = {}
  for (const [field, aliases] of Object.entries(COLUMN_ALIASES)) {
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
  // Try YYYY-MM-DD
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) return raw.trim()
  // Try DD/MM/YYYY
  const dmy = raw.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2,'0')}-${dmy[1].padStart(2,'0')}`
  // Try MM/DD/YYYY
  const mdy = raw.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/)
  if (mdy) return `${mdy[3]}-${mdy[1].padStart(2,'0')}-${mdy[2].padStart(2,'0')}`
  return raw.trim()
}

async function fetchAndParse(spreadsheetId: string, gid: string): Promise<Record<string, string>[]> {
  const url = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv&gid=${gid}`
  const res = await fetch(url, { next: { revalidate: 300 } })
  if (!res.ok) return []
  const text = await res.text()
  const result = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: true })
  return result.data
}

function calcTotals(rows: DailyRow[]): Totals {
  const spend = rows.reduce((s, r) => s + r.spend, 0)
  const leads = rows.reduce((s, r) => s + r.leads, 0)
  const impressions = rows.reduce((s, r) => s + r.impressions, 0)
  const linkClicks = rows.reduce((s, r) => s + r.linkClicks, 0)
  const pageViews = rows.reduce((s, r) => s + r.pageViews, 0)
  return {
    spend, leads, impressions, linkClicks, pageViews,
    cpl:         leads > 0 ? spend / leads : 0,
    cpm:         impressions > 0 ? (spend / impressions) * 1000 : 0,
    ctr:         impressions > 0 ? linkClicks / impressions : 0,
    cpc:         linkClicks > 0 ? spend / linkClicks : 0,
    connectRate: linkClicks > 0 ? pageViews / linkClicks : 0,
    conversaoLP: pageViews > 0 ? leads / pageViews : 0,
  }
}

function groupBy(rows: DailyRow[], key: keyof DailyRow): GroupedMetrics[] {
  const map = new Map<string, { spend: number; leads: number; impressions: number; linkClicks: number; pageViews: number }>()
  for (const r of rows) {
    const k = String(r[key] || '(sem nome)')
    const cur = map.get(k) ?? { spend: 0, leads: 0, impressions: 0, linkClicks: 0, pageViews: 0 }
    cur.spend += r.spend
    cur.leads += r.leads
    cur.impressions += r.impressions
    cur.linkClicks += r.linkClicks
    cur.pageViews += r.pageViews
    map.set(k, cur)
  }
  return Array.from(map.entries())
    .map(([name, m]) => ({ name, ...m, cpl: m.leads > 0 ? m.spend / m.leads : 0 }))
    .sort((a, b) => b.spend - a.spend)
}

export async function GET(request: NextRequest, { params }: { params: { id: string } }) {
  const supabase = createServerClient()
  const { data: dash } = await (supabase.from('dashboards') as any)
    .select('*')
    .eq('id', params.id)
    .single() as { data: any }

  if (!dash) return NextResponse.json({ error: 'Dashboard não encontrado' }, { status: 404 })

  const { searchParams } = new URL(request.url)
  const filterStart = searchParams.get('start')
  const filterEnd   = searchParams.get('end')

  // Fetch stract CSV
  let rawStract: Record<string, string>[] = []
  if (dash.stract_spreadsheet_id && dash.stract_gid) {
    rawStract = await fetchAndParse(dash.stract_spreadsheet_id, dash.stract_gid)
  }

  // Fetch acomp CSV
  let rawAcomp: Record<string, string>[] = []
  if (dash.acomp_spreadsheet_id && dash.acomp_gid) {
    rawAcomp = await fetchAndParse(dash.acomp_spreadsheet_id, dash.acomp_gid)
  }

  // Use stract as primary source (has adset/ad breakdown)
  const source = rawStract.length > 0 ? rawStract : rawAcomp
  if (source.length === 0) {
    return NextResponse.json({ rows: [], totals: calcTotals([]), byAdset: [], byAd: [] })
  }

  const headers = Object.keys(source[0])
  const cols = resolveColumns(headers)

  function num(row: Record<string, string>, field: string): number {
    const col = cols[field]
    if (!col) return 0
    const val = row[col]?.replace(/,/g, '.').replace(/[^0-9.-]/g, '')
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
    linkClicks:   num(row, 'linkClicks'),
    pageViews:    num(row, 'pageViews'),
    campaignName: str(row, 'campaignName'),
    adsetName:    str(row, 'adsetName'),
    adName:       str(row, 'adName'),
  }))

  // Filter spend > 0
  rows = rows.filter(r => r.spend > 0)

  // Filter by meta_tags
  if (dash.meta_tags && dash.meta_tags.length > 0) {
    rows = rows.filter(r => dash.meta_tags.some((tag: string) => r.campaignName.includes(tag)))
  }

  // Filter by configured period
  const periodStart = filterStart || dash.meta_periodo_inicio
  const periodEnd   = filterEnd   || dash.meta_periodo_fim
  if (periodStart) rows = rows.filter(r => r.date >= periodStart)
  if (periodEnd)   rows = rows.filter(r => r.date <= periodEnd)

  // Aggregate by date (sum rows with same date)
  const dateMap = new Map<string, DailyRow>()
  for (const r of rows) {
    const existing = dateMap.get(r.date)
    if (existing) {
      existing.spend        += r.spend
      existing.leads        += r.leads
      existing.impressions  += r.impressions
      existing.linkClicks   += r.linkClicks
      existing.pageViews    += r.pageViews
    } else {
      dateMap.set(r.date, { ...r })
    }
  }

  const aggregated = Array.from(dateMap.values()).sort((a, b) => a.date.localeCompare(b.date))

  const response: DashboardAPIResponse = {
    rows:     aggregated,
    totals:   calcTotals(aggregated),
    byAdset:  groupBy(rows, 'adsetName').slice(0, 10),
    byAd:     groupBy(rows, 'adName').slice(0, 10),
  }

  return NextResponse.json(response)
}
