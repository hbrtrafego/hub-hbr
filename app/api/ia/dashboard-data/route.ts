import { NextRequest, NextResponse } from 'next/server'
import Papa from 'papaparse'
import type { DailyRow, Totals, GroupedMetrics, DashboardConfig, VerticalConfig } from '@/types/dashboard'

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
  if (!spreadsheetId || gid == null) return []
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

function parseRows(source: Record<string, string>[]): DailyRow[] {
  if (source.length === 0) return []
  const cols = resolveColumns(Object.keys(source[0]))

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

  return source.map(row => ({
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
}

function filterByPeriod(rows: DailyRow[], start?: string, end?: string): DailyRow[] {
  let r = rows
  if (start) r = r.filter(row => row.date >= start)
  if (end)   r = r.filter(row => row.date <= end)
  return r
}

function aggregateByDate(rows: DailyRow[]): DailyRow[] {
  const map = new Map<string, DailyRow>()
  for (const r of rows) {
    const existing = map.get(r.date)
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
      map.set(r.date, { ...r })
    }
  }
  return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date))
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

function emptyTotals(): Totals {
  return {
    spend: 0, leads: 0, impressions: 0, reach: 0, linkClicks: 0, pageViews: 0,
    conversions: 0, checkouts: 0, faturamento: 0,
    cpl: null, cpa: null, roas: null, cpm: null, ctr: null, cpc: null, connectRate: null, conversaoLP: null,
  }
}

function groupBy(rows: DailyRow[], key: keyof DailyRow): GroupedMetrics[] {
  const map = new Map<string, GroupedMetrics>()
  for (const r of rows) {
    const k = String(r[key] || '(sem nome)')
    const cur = map.get(k) ?? { name: k, spend: 0, leads: 0, conversions: 0, impressions: 0, linkClicks: 0, pageViews: 0, cpl: null, cpa: null }
    cur.spend       += r.spend
    cur.leads       += r.leads
    cur.conversions += r.conversions
    cur.impressions += r.impressions
    cur.linkClicks  += r.linkClicks
    cur.pageViews   += r.pageViews
    map.set(k, cur)
  }
  return Array.from(map.values())
    .map(m => ({ ...m, cpl: safeDiv(m.spend, m.leads) }))
    .sort((a, b) => b.spend - a.spend)
    .slice(0, 10)
}

async function fetchVerticalRows(config: DashboardConfig, v: VerticalConfig, fonte: 'meta' | 'google', start?: string, end?: string): Promise<DailyRow[]> {
  let raw: Record<string, string>[] = []

  if (fonte === 'meta' && v.meta) {
    raw = await fetchCSV(config.spreadsheetId, v.meta.gid)
  } else if (fonte === 'google' && v.google) {
    const arrays = await Promise.all(v.google.gids.map(gid => fetchCSV(config.spreadsheetId, gid)))
    raw = arrays.flat()
  }

  const rows = parseRows(raw).filter(r => r.spend > 0)
  return filterByPeriod(rows, start, end)
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { config, mode, vertical: verticalSlug, fonte, start, end } = body as {
      config: DashboardConfig
      mode: 'overview' | 'detail' | 'leads'
      vertical?: string
      fonte?: 'meta' | 'google'
      start?: string
      end?: string
    }

    if (!config) return NextResponse.json({ error: 'config ausente' }, { status: 400 })

    // ── OVERVIEW: totals por vertical ──────────────────────────────────────
    if (mode === 'overview') {
      const verticais = await Promise.all(
        config.verticais.map(async (v) => {
          const metaRows  = v.meta   ? await fetchVerticalRows(config, v, 'meta',   start, end) : []
          const googleRows = v.google ? await fetchVerticalRows(config, v, 'google', start, end) : []
          const allRows = [...metaRows, ...googleRows]
          return { nome: v.nome, slug: v.slug, cor: v.cor, totals: calcTotals(allRows) }
        })
      )
      return NextResponse.json({ type: 'overview', verticais })
    }

    // ── DETAIL: rows/totals/byAdset/byAd por vertical+fonte ────────────────
    if (mode === 'detail') {
      const v = config.verticais.find(v => v.slug === verticalSlug)
      if (!v) return NextResponse.json({ error: 'Vertical não encontrada' }, { status: 404 })
      if (!fonte) return NextResponse.json({ error: 'fonte ausente' }, { status: 400 })

      const rows = await fetchVerticalRows(config, v, fonte, start, end)
      if (rows.length === 0) {
        return NextResponse.json({ type: 'detail', rows: [], totals: emptyTotals(), byAdset: [], byAd: [], objetivo: 'leads' })
      }

      const aggregated = aggregateByDate(rows)
      return NextResponse.json({
        type:    'detail',
        rows:    aggregated,
        totals:  calcTotals(aggregated),
        byAdset: groupBy(rows, 'adsetName'),
        byAd:    groupBy(rows, 'adName'),
        objetivo: 'leads',
      })
    }

    // ── LEADS: dados filtrados da planilha de leads ─────────────────────────
    if (mode === 'leads') {
      const leadsConfig = config.leads
      if (!leadsConfig) return NextResponse.json({ error: 'Sem configuração de leads' }, { status: 400 })

      const spreadsheetId = leadsConfig.spreadsheetId || config.spreadsheetId
      const raw = await fetchCSV(spreadsheetId, leadsConfig.gid)

      let filtered = raw
      if (verticalSlug) {
        const v = config.verticais.find(v => v.slug === verticalSlug)
        if (v) {
          filtered = raw.filter(row => {
            const colValue = (row[leadsConfig.colunaVertical] ?? '').toLowerCase()
            for (const m of leadsConfig.mapeamentos) {
              if (colValue.includes(m.substring.toLowerCase())) {
                return m.vertical === v.nome
              }
            }
            return false
          })
        }
      }

      return NextResponse.json({
        type:  'leads',
        rows:  filtered.slice(0, 200),
        total: filtered.length,
      })
    }

    return NextResponse.json({ error: 'mode inválido' }, { status: 400 })
  } catch (e: any) {
    return NextResponse.json({ error: e.message ?? 'Erro interno' }, { status: 500 })
  }
}
