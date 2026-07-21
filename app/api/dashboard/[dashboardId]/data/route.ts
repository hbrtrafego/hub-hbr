import { NextRequest, NextResponse } from 'next/server'
import Papa from 'papaparse'
import { createServerClient } from '@/lib/supabase-server'
import { buildClassifiers } from '@/lib/lead-classification'
import type { DailyRow, Totals, GroupedMetrics, Vertical, Dashboard, VerticalResult, LeadRow, VendaRow, VendasResult } from '@/types/index'

export const dynamic = 'force-dynamic'

const ALIASES: Record<string, string[]> = {
  // ─── spend: Meta usa "Spend (Cost, Amount Spent)", Google usa "Cost (Spend, Amount Spent)"
  spend: [
    'spend (cost, amount spent)',
    'cost (spend, amount spent)',
    'cost',
    'spend',
    'investimento',
    'amount spent',
  ],
  // ─── leads: Meta usa "Results", Google usa "Conversions"
  leads: [
    'results',
    'conversions',
    'conversion completions',
    'action leads',
    'leads',
    'resultados',
  ],
  impressions:  ['impressions', 'impressões'],
  reach:        ['reach', 'reach (estimate)', 'reach (estimated)', 'alcance'],
  // ─── clicks: Meta usa "Action Link Clicks", Google usa "Clicks"
  linkClicks:   ['action link clicks', 'clicks', 'link clicks', 'cliques'],
  // ─── page views: Meta tem, Google pmax/search não tem — ok retornar null
  pageViews:    ['action landing page views', 'action landing page view', 'page views'],
  campaignName: ['campaign name', 'nome da campanha'],
  adsetName:    ['adset name', 'ad group name', 'conjunto'],
  adName:       ['ad name', 'anúncio', 'criativo'],
  instagramUrl: ['instagram permalink url', 'instagram permalink'],
  date:         ['date', 'date (segment)', 'day', 'data', 'dia'],
}

const LEAD_ALIASES: Record<string, string[]> = {
  data:         ['data', 'date', 'timestamp', 'criado em', 'created at', 'created_at', 'dia', 'data/hora captura'],
  // utm_source deve mapear APENAS a col UTM Source (Q), não a "Origem do Lead" (M)
  utm_source:   ['utm_source', 'utm source', 'utmsource', 'source'],
  utm_campaign: ['utm_campaign', 'utm campaign', 'utmcampaign', 'campanha', 'campaign'],
  utm_content:  ['utm_content', 'utm content', 'utmcontent', 'conteúdo', 'content'],
}

function resolveColumns(headers: string[]): Record<string, string> {
  const map: Record<string, string> = {}
  const headersLower = headers.map(h => h.toLowerCase().trim())

  for (const [field, aliases] of Object.entries(ALIASES)) {
    let found = false
    // Pass 1: exact match (highest priority)
    for (const alias of aliases) {
      const idx = headersLower.indexOf(alias.toLowerCase().trim())
      if (idx !== -1) { map[field] = headers[idx]; found = true; break }
    }
    if (found) continue
    // Pass 2: header starts with alias — handles "Results (Meta)", "Conversions (All)", etc.
    for (const alias of aliases) {
      const a = alias.toLowerCase().trim()
      const idx = headersLower.findIndex(h => h.startsWith(a))
      if (idx !== -1) { map[field] = headers[idx]; found = true; break }
    }
    if (found) continue
    // Pass 3: alias starts with header — handles abbreviated column names
    for (const alias of aliases) {
      const a = alias.toLowerCase().trim()
      const idx = headersLower.findIndex(h => a.startsWith(h) && h.length >= 4)
      if (idx !== -1) { map[field] = headers[idx]; break }
    }
  }
  return map
}

function resolveLeadColumns(headers: string[]): Record<string, string> {
  const map: Record<string, string> = {}
  for (const [field, aliases] of Object.entries(LEAD_ALIASES)) {
    for (const h of headers) {
      if (aliases.some(a => h.toLowerCase().trim() === a.toLowerCase().trim())) {
        map[field] = h; break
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

function safeDiv(a: number, b: number): number | null { return b > 0 ? a / b : null }

// Detecta células formatadas como data pelo Google Sheets (bug de formato Excel).
// Ex: custo de R$157 vira "1900-06-05" quando a coluna tem formato "Data" na planilha.
// Calcula o número serial do Excel (dias desde 30/12/1899) para recuperar o valor real.
function excelDateToNumber(s: string): number | null {
  const m = s.match(/^(1899|1900|1901)-(\d{2})-(\d{2})$/)
  if (!m) return null
  const y = parseInt(m[1]), mo = parseInt(m[2]), d = parseInt(m[3])
  if (y === 1899) return 0
  // Excel trata 1900 como ano bissexto (bug histórico), por isso fevereiro tem 29 dias
  const dim = [0, 31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  let serial = 0
  for (let i = 1; i < mo; i++) serial += dim[i]
  serial += d
  return serial > 0 ? serial : 0
}

async function fetchCSV(spreadsheetId: string, gid: string): Promise<Record<string, string>[]> {
  if (!spreadsheetId || !gid) return []
  const url = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv&gid=${gid}`
  try {
    const res = await fetch(url, { cache: 'no-store' })
    if (!res.ok) return []
    const text = await res.text()
    const result = Papa.parse<Record<string, string>>(text, { header: true, skipEmptyLines: true })
    return result.data
  } catch { return [] }
}

function parseRows(source: Record<string, string>[]): DailyRow[] {
  if (!source.length) return []
  const cols = resolveColumns(Object.keys(source[0]))
  console.log('[parseRows] cols resolvidos:', JSON.stringify({ leads: cols.leads, spend: cols.spend, campaignName: cols.campaignName }))
  const num = (row: Record<string, string>, f: string) => {
    const col = cols[f]; if (!col) return 0
    const raw = (row[col] ?? '').trim()
    // Coluna formatada como data no Google Sheets (ex: "1900-06-05" = R$157)
    const excelVal = excelDateToNumber(raw)
    if (excelVal !== null) return excelVal
    return parseFloat(raw.replace(/,/g, '.').replace(/[^0-9.-]/g, '')) || 0
  }
  const str = (row: Record<string, string>, f: string) => { const col = cols[f]; return col ? (row[col] ?? '') : '' }
  return source.map(row => ({
    date: normalizeDate(str(row, 'date')), spend: num(row, 'spend'), leads: num(row, 'leads'),
    impressions: num(row, 'impressions'), reach: num(row, 'reach'), linkClicks: num(row, 'linkClicks'),
    pageViews: num(row, 'pageViews'), conversions: num(row, 'conversions'),
    campaignName: str(row, 'campaignName'), adsetName: str(row, 'adsetName'),
    adName: str(row, 'adName'), instagramUrl: str(row, 'instagramUrl'),
  }))
}

function aggregateByDate(rows: DailyRow[]): DailyRow[] {
  const map = new Map<string, DailyRow>()
  for (const r of rows) {
    const e = map.get(r.date)
    if (e) {
      e.spend += r.spend; e.leads += r.leads; e.impressions += r.impressions
      e.reach += r.reach; e.linkClicks += r.linkClicks; e.pageViews += r.pageViews; e.conversions += r.conversions
    } else map.set(r.date, { ...r })
  }
  return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date))
}

function calcTotals(rows: DailyRow[]): Totals {
  const spend = rows.reduce((s, r) => s + r.spend, 0)
  const leads = rows.reduce((s, r) => s + r.leads, 0)
  const impressions = rows.reduce((s, r) => s + r.impressions, 0)
  const reach = rows.reduce((s, r) => s + r.reach, 0)
  const linkClicks = rows.reduce((s, r) => s + r.linkClicks, 0)
  const pageViews = rows.reduce((s, r) => s + r.pageViews, 0)
  const conversions = rows.reduce((s, r) => s + r.conversions, 0)
  return {
    spend, leads, impressions, reach, linkClicks, pageViews, conversions,
    cpl: safeDiv(spend, leads), cpm: impressions > 0 ? (spend / impressions) * 1000 : null,
    ctr: safeDiv(linkClicks, impressions), cpc: safeDiv(spend, linkClicks),
    connectRate: safeDiv(pageViews, linkClicks), conversaoLP: safeDiv(leads, pageViews),
  }
}

const emptyTotals = (): Totals => ({
  spend: 0, leads: 0, impressions: 0, reach: 0, linkClicks: 0, pageViews: 0, conversions: 0,
  cpl: null, cpm: null, ctr: null, cpc: null, connectRate: null, conversaoLP: null,
})

function groupBy(rows: DailyRow[], key: keyof DailyRow, limit = 100): GroupedMetrics[] {
  const map = new Map<string, Omit<GroupedMetrics, 'cpl'|'cpm'|'ctr'|'cpc'|'connectRate'|'conversaoLP'>>()
  for (const r of rows) {
    const k = String(r[key] || '(sem nome)')
    const cur = map.get(k) ?? { name: k, spend: 0, leads: 0, impressions: 0, linkClicks: 0, pageViews: 0, instagramUrl: '' }
    cur.spend       += r.spend;  cur.leads       += r.leads
    cur.impressions += r.impressions; cur.linkClicks += r.linkClicks
    cur.pageViews   += r.pageViews
    if (!cur.instagramUrl && r.instagramUrl) cur.instagramUrl = r.instagramUrl
    map.set(k, cur)
  }
  return Array.from(map.values())
    .map(m => ({
      ...m,
      cpl:         safeDiv(m.spend, m.leads),
      cpm:         m.impressions > 0 ? (m.spend / m.impressions) * 1000 : null,
      ctr:         safeDiv(m.linkClicks, m.impressions),
      cpc:         safeDiv(m.spend, m.linkClicks),
      connectRate: safeDiv(m.pageViews, m.linkClicks),
      conversaoLP: safeDiv(m.leads, m.pageViews),
    }))
    .sort((a, b) => b.spend - a.spend)
    .slice(0, limit)
}

function filterPeriod(rows: DailyRow[], start: string | null, end: string | null): DailyRow[] {
  let r = rows
  if (start) r = r.filter(row => row.date >= start)
  if (end)   r = r.filter(row => row.date <= end)
  return r
}

// Extrai apenas YYYY-MM-DD de "2026-05-07 15:46:45" ou "07/05/2026 15:46"
// Retorna '' para formatos desconhecidos — evita que string mal-parseada passe filtro de data
// (ex: "2026/01/01" com barras teria '/' > '-' na comparação ASCII e passaria qualquer filtro)
function normalizeLeadDate(raw: string): string {
  if (!raw) return ''
  const s = raw.trim()
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10)
  const dmy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/)
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`
  return ''
}

async function fetchVerticalData(v: Vertical, dash: Dashboard, dateStart: string | null, dateEnd: string | null): Promise<VerticalResult> {
  const metaId    = v.meta_spreadsheet_id   || dash.default_spreadsheet_id
  const googleId  = v.google_spreadsheet_id || dash.default_spreadsheet_id
  // Leads nunca usa default_spreadsheet_id (stract) como fallback — só planilha de leads explícita
  const leadsId   = v.leads_spreadsheet_id || dash.default_leads_spreadsheet_id || null

  const pStart = v.periodo_inicio || dateStart
  const pEnd   = v.periodo_fim    || dateEnd

  // ── Classificadores de fonte (usados em Leads e para patch de Meta/Google) ──
  const map = v.leads_mapeamento as Record<string, any> | null
  const valoresMeta   = (map?.valores_meta   as string[] | undefined) ?? undefined
  const valoresGoogle = (map?.valores_google as string[] | undefined) ?? undefined
  const { isMeta, isGoogle } = buildClassifiers(valoresMeta, valoresGoogle)

  // ── Fetch paralelo: Meta + Leads + cada Google GID ────────────────────────
  const googleGids      = (v.google_gids ?? []).filter(Boolean)
  const hasMetaConfig   = !!(dash.tem_meta   && v.meta_gid && metaId)
  const hasGoogleConfig = !!(dash.tem_google && googleGids.length > 0 && googleId)
  // leadsId só é setado se há planilha de leads explícita — GID "0" é válido (primeira aba)
  const hasLeadsConfig  = !!(v.leads_gid && leadsId)

  const [metaRaw, leadsRaw, ...googleRawArrays] = await Promise.all([
    hasMetaConfig   ? fetchCSV(metaId!,   v.meta_gid!)          : Promise.resolve([]),
    hasLeadsConfig  ? fetchCSV(leadsId!,  v.leads_gid!)         : Promise.resolve([]),
    ...googleGids.map(gid => hasGoogleConfig ? fetchCSV(googleId!, gid) : Promise.resolve([])),
  ])

  // ── Leads — processar ANTES de Meta/Google para poder fazer patch ─────────
  let leadsResult: VerticalResult['leads'] = null
  let metaLeadsByDate:   Record<string, number> = {}
  let googleLeadsByDate: Record<string, number> = {}
  let totalMetaLeads   = 0
  let totalGoogleLeads = 0
  const hasLeadsData = hasLeadsConfig && leadsRaw.length > 0

  if (hasLeadsData) {
    const headers  = Object.keys(leadsRaw[0])
    const leadCols = resolveLeadColumns(headers)
    const strCol   = (row: Record<string, string>, f: string) => { const c = leadCols[f]; return c ? (row[c] ?? '') : '' }

    const findCol = (name: string) => headers.find(h => h.toLowerCase().trim() === name.toLowerCase().trim())
    const nomeCol    = findCol('Nome')
    const fluxoCol   = map?.coluna_vertical   || v.leads_coluna_vertical || findCol('Nome do Fluxo') || ''
    const origemCol  = map?.coluna_origem      || findCol('Origem do Lead') || ''
    const mediumCol  = findCol('UTM Medium')   || ''
    const dataCol    = map?.coluna_data        || findCol('Data/Hora Captura') || ''
    const publicoCol = map?.coluna_utm_publico || ''
    const anuncioCol = map?.coluna_utm_anuncio || ''

    let filtered = leadsRaw
    if (fluxoCol) {
      const sub = (v.leads_substring ?? '').toLowerCase().trim()
      filtered = sub
        ? leadsRaw.filter(row => (row[fluxoCol] ?? '').toLowerCase().includes(sub))
        : leadsRaw
    }

    const rows: LeadRow[] = filtered.map(row => {
      const origem  = origemCol ? (row[origemCol] ?? '') : ''
      const utmSrc  = strCol(row, 'utm_source')
      const utmMed  = mediumCol ? (row[mediumCol] ?? '') : ''
      const combined = [origem, utmSrc, utmMed].filter(Boolean).join(' ')
      return {
        data:            dataCol   ? (row[dataCol]   ?? '') : strCol(row, 'data'),
        nome:            nomeCol   ? (row[nomeCol]   ?? '') : '',
        nome_fluxo:      fluxoCol  ? (row[fluxoCol]  ?? '') : '',
        origem,
        utm_source:      utmSrc,
        utm_medium:      utmMed,
        utm_campaign:    anuncioCol ? (row[anuncioCol] ?? '') : strCol(row, 'utm_campaign'),
        utm_content:     publicoCol ? (row[publicoCol] ?? '') : strCol(row, 'utm_content'),
        source_combined: combined,
      }
    })

    // ── Aplicar filtro de período nas rows de leads ──────────────────────────
    // rows = todas as linhas filtradas por vertical/substring (sem corte de data)
    // periodRows = filtradas TAMBÉM pelo período selecionado no topo da página
    let periodRows = rows
    if (pStart) periodRows = periodRows.filter(r => { const d = normalizeLeadDate(r.data); return !!d && d >= pStart! })
    if (pEnd)   periodRows = periodRows.filter(r => { const d = normalizeLeadDate(r.data); return !!d && d <= pEnd! })

    // Classificar APENAS pela col M "Origem do Lead" (r.origem) — limpa e canônica.
    // Não usar source_combined: o campo utmMed (ex: "pmax") tornaria leads orgânicos falsos-positivos Google.
    const metaCount   = periodRows.filter(r => isMeta(r.origem)).length
    const googleCount = periodRows.filter(r => isGoogle(r.origem)).length
    const orgCount    = periodRows.length - metaCount - googleCount

    // Agrupar leads por data — usando periodRows (já filtradas pelo período)
    for (const lead of periodRows) {
      const d = normalizeLeadDate(lead.data)
      if (!d) continue
      if (isMeta(lead.origem))   metaLeadsByDate[d]   = (metaLeadsByDate[d]   ?? 0) + 1
      if (isGoogle(lead.origem)) googleLeadsByDate[d] = (googleLeadsByDate[d] ?? 0) + 1
    }
    totalMetaLeads   = metaCount   // leads do PERÍODO (mesma janela do stract)
    totalGoogleLeads = googleCount // leads do PERÍODO (mesma janela do stract)

    // Distribuição de todos os valores distintos de "Origem do Lead" no período
    const origemBreakdown: Record<string, number> = {}
    for (const lead of periodRows) {
      const o = lead.origem.trim() || '(vazio)'
      origemBreakdown[o] = (origemBreakdown[o] ?? 0) + 1
    }

    console.log(`[LEADS][${v.nome}] raw=${leadsRaw.length} vertical=${rows.length} periodo=${periodRows.length} meta=${metaCount} google=${googleCount} organico=${orgCount}`)

    leadsResult = {
      rows: periodRows.slice(0, 200),
      total: periodRows.length,
      por_fonte: { meta: metaCount, google: googleCount, organico: orgCount },
      _debug_leads: {
        raw: leadsRaw.length,
        filtrado_vertical: rows.length,
        filtrado_periodo:  periodRows.length,
        fluxoCol, origemCol,
        substring: v.leads_substring ?? '',
        metaCount, googleCount, orgCount,
        origemBreakdown,
        amostras: periodRows.slice(0, 2).map(r => ({ fluxo: r.nome_fluxo, origem: r.origem, combined: r.source_combined }))
      }
    }
  }

  // ── Meta — parseRows + patch de leads/CPL com dados da planilha ───────────
  let metaResult: VerticalResult['meta'] = null
  let debugMetaHeaders: string[] = []
  let debugMetaRows = 0
  let debugMetaSpend: number | null = null
  if (hasMetaConfig) {
    debugMetaHeaders = metaRaw.length > 0 ? Object.keys(metaRaw[0]).slice(0, 8) : []
    let rows = parseRows(metaRaw).filter(r => r.spend > 0)
    if (v.meta_tags?.length) {
      rows = rows.filter(r => v.meta_tags!.some(t => r.campaignName.toLowerCase().includes(t.toLowerCase())))
    }
    rows = filterPeriod(rows, pStart, pEnd)
    const agg = aggregateByDate(rows)
    debugMetaRows = agg.length

    // Se planilha de Leads configurada: substituir leads/CPL/convLP pelos dados reais
    let finalRows = agg
    let finalTotals = calcTotals(agg)
    if (hasLeadsData) {
      finalRows = agg.map(r => ({ ...r, leads: metaLeadsByDate[r.date] ?? 0 }))
      const strTotals = finalTotals
      finalTotals = {
        ...strTotals,
        leads:       totalMetaLeads,
        cpl:         safeDiv(strTotals.spend, totalMetaLeads),
        conversaoLP: safeDiv(totalMetaLeads, strTotals.pageViews),
      }
    }
    debugMetaSpend = finalTotals.spend
    console.log(`[META][${v.nome}] gid=${v.meta_gid} raw=${metaRaw.length} rows=${rows.length} spend=${finalTotals.spend.toFixed(2)} leads=${finalTotals.leads}`)
    metaResult = { rows: finalRows, totals: finalTotals, byCampaign: groupBy(rows, 'campaignName'), byAdset: groupBy(rows, 'adsetName'), byAd: groupBy(rows, 'adName') }
  }

  // ── Google — cada GID parseado + patch de leads/CPL ──────────────────────
  let googleResult: VerticalResult['google'] = null
  let debugGoogleHeaders: string[] = []
  let debugGoogleRows = 0
  let debugGoogleGidBreakdown: Array<{ gid: string; rows: number; spend: number; excelDateRows?: number }> = []
  if (hasGoogleConfig) {
    debugGoogleHeaders = googleRawArrays.find(a => a.length > 0)
      ? Object.keys(googleRawArrays.find(a => a.length > 0)![0]).slice(0, 8) : []

    // Processar cada GID individualmente para ter spend/linhas por GID no debug
    const allGoogleFlat: DailyRow[] = []
    for (let i = 0; i < googleGids.length; i++) {
      const rawRows = googleRawArrays[i] ?? []
      console.log(`[GOOGLE][${v.nome}] gid=${googleGids[i]} raw=${rawRows.length}`)
      let gidParsed = parseRows(rawRows).filter(r => r.spend > 0)
      if (v.google_tags?.length) {
        gidParsed = gidParsed.filter(r => v.google_tags!.some(t => r.campaignName.toLowerCase().includes(t.toLowerCase())))
      }
      const gidFiltered = filterPeriod(gidParsed, pStart, pEnd)
      const gidSpend = gidFiltered.reduce((s, r) => s + r.spend, 0)
      // Contar células com custo formatado como data (bug do Google Sheets)
      const spendColName = rawRows.length > 0 ? resolveColumns(Object.keys(rawRows[0])).spend : null
      const excelDateRows = spendColName
        ? rawRows.filter(r => /^(1899|1900|1901)-\d{2}-\d{2}$/.test((r[spendColName] ?? '').trim())).length
        : 0
      debugGoogleGidBreakdown.push({ gid: googleGids[i], rows: gidFiltered.length, spend: gidSpend, excelDateRows: excelDateRows || undefined })
      allGoogleFlat.push(...gidFiltered)
    }

    const agg = aggregateByDate(allGoogleFlat)
    debugGoogleRows = agg.length

    let finalRows = agg
    let finalTotals = calcTotals(agg)
    if (hasLeadsData) {
      finalRows = agg.map(r => ({ ...r, leads: googleLeadsByDate[r.date] ?? 0 }))
      const strTotals = finalTotals
      finalTotals = {
        ...strTotals,
        leads:       totalGoogleLeads,
        cpl:         safeDiv(strTotals.spend, totalGoogleLeads),
        conversaoLP: safeDiv(totalGoogleLeads, strTotals.pageViews),
      }
    }
    console.log(`[GOOGLE][${v.nome}] merged rows=${allGoogleFlat.length} spend=${finalTotals.spend.toFixed(2)} leads=${finalTotals.leads}`)
    googleResult = { rows: finalRows, totals: finalTotals, byCampaign: groupBy(allGoogleFlat, 'campaignName'), byAdset: groupBy(allGoogleFlat, 'adsetName'), byAd: groupBy(allGoogleFlat, 'adName') }
  }

  return {
    slug: v.slug, nome: v.nome, cor: v.cor,
    meta: metaResult, google: googleResult, leads: leadsResult,
    _debug: {
      spreadsheetId:       metaId ?? null,
      googleSpreadsheetId: googleId ?? null,
      leadsSpreadsheetId:  leadsId ?? null,
      metaGid:             v.meta_gid ?? null,
      metaSpend:           debugMetaSpend,
      googleGids:          v.google_gids ?? null,
      googleGidBreakdown:  debugGoogleGidBreakdown.length > 0 ? debugGoogleGidBreakdown : null,
      leadsGid:            v.leads_gid ?? null,
      metaHeaders:         debugMetaHeaders,
      googleHeaders:       debugGoogleHeaders,
      metaRowCount:        debugMetaRows,
      googleRowCount:      debugGoogleRows,
      // Conflito 1: Google usa o mesmo GID do Meta (lê dados Meta como Google)
      // Conflito 2: Google usa o mesmo GID dos Leads
      gidConflict:
        (v.meta_gid && v.google_gids?.includes(v.meta_gid))
          ? `⚠️ GID ${v.meta_gid} está em meta_gid E em google_gids — Google está lendo dados do Meta`
          : (v.leads_gid && v.google_gids?.includes(v.leads_gid))
            ? `⚠️ GID ${v.leads_gid} está em google_gids E em leads_gid`
            : null,
    }
  }
}

async function fetchCSVBySheetName(spreadsheetId: string, sheetName: string): Promise<string[][]> {
  if (!spreadsheetId || !sheetName) return []
  const url = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(sheetName)}`
  try {
    const res = await fetch(url, { cache: 'no-store' })
    if (!res.ok) return []
    const text = await res.text()
    const result = Papa.parse<string[]>(text, { header: false, skipEmptyLines: true })
    return result.data
  } catch { return [] }
}

function parseCurrency(s: string): number | null {
  if (!s || s === '—') return null
  const cleaned = s.replace(/R\$\s*/g, '').replace(/\./g, '').replace(',', '.').trim()
  const n = parseFloat(cleaned)
  return isNaN(n) ? null : n
}

function parseTintimDate(s: string): string {
  if (!s || s === '—') return ''
  const match = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/)
  if (match) return `${match[3]}-${match[2].padStart(2, '0')}-${match[1].padStart(2, '0')}`
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10)
  return ''
}

async function fetchVendasData(
  dash: Dashboard,
  dateStart: string | null,
  dateEnd: string | null,
): Promise<VendasResult | null> {
  if (!dash.tem_vendas_tintim || !dash.vendas_spreadsheet_id || !dash.vendas_sheet_name) return null

  const raw = await fetchCSVBySheetName(dash.vendas_spreadsheet_id, dash.vendas_sheet_name)
  if (!raw.length) return null

  // Detectar header: se col 0 contém "data" (case-insensitive), pular primeira linha
  const startIdx = raw[0]?.[0]?.toLowerCase().includes('data') ? 1 : 0
  const { isMeta, isGoogle } = buildClassifiers()

  const rows: VendaRow[] = []
  for (let i = startIdx; i < raw.length; i++) {
    const r = raw[i]
    if (!r || r.length < 8) continue

    // Coluna H (idx 7) = Evento, Coluna E (idx 4) = Etapa do Funil
    const evento = (r[7] ?? '').trim()
    const etapa  = (r[4] ?? '').trim()
    if (evento !== 'lead.update') continue
    if (!etapa.toLowerCase().includes('comprou')) continue

    const data      = parseTintimDate(r[0] ?? '')
    if (dateStart && data && data < dateStart) continue
    if (dateEnd   && data && data > dateEnd)   continue

    const origem    = (r[3]  ?? '').trim()   // D: Origem
    const utmSrc    = (r[11] ?? '').trim()   // L: UTM Source
    const utmMed    = (r[12] ?? '').trim()   // M: UTM Medium
    const combined  = [origem, utmSrc, utmMed].filter(Boolean).join(' ')
    const canal: VendaRow['canal'] = isMeta(combined) ? 'meta' : isGoogle(combined) ? 'google' : 'organico'

    rows.push({
      data,
      nome:          (r[1]  ?? '').trim(),
      telefone:      (r[2]  ?? '').trim(),
      valor:         parseCurrency(r[8] ?? ''),
      dataVenda:     parseTintimDate(r[9] ?? ''),
      origem,
      utm_source:    utmSrc,
      utm_medium:    utmMed,
      utm_campaign:  (r[13] ?? '').trim(),   // N: UTM Campaign
      campanha:      (r[16] ?? '').trim(),   // Q: Nome da Campanha
      source_combined: combined,
      canal,
    })
  }

  const total       = rows.length
  const valor_total = rows.reduce((s, r) => s + (r.valor ?? 0), 0)
  const por_canal   = { meta: 0, google: 0, organico: 0 }
  const valor_por_canal = { meta: 0, google: 0, organico: 0 }
  for (const r of rows) {
    por_canal[r.canal]++
    valor_por_canal[r.canal] += r.valor ?? 0
  }

  return {
    rows: rows.slice(0, 500),
    total,
    valor_total,
    ticket_medio: total > 0 ? valor_total / total : null,
    por_canal,
    valor_por_canal,
  }
}

export async function GET(req: NextRequest, { params }: { params: { dashboardId: string } }) {
  try {
    const { searchParams } = new URL(req.url)
    const verticalSlug = searchParams.get('vertical')
    const periodo      = searchParams.get('periodo') ?? 'all'
    const inicioParam  = searchParams.get('inicio')
    const fimParam     = searchParams.get('fim')

    const fmt = (d: Date) => d.toISOString().slice(0, 10)
    const today = new Date()
    let dateStart: string | null = null
    let dateEnd:   string | null = null

    if (periodo === '7d')  { dateEnd = fmt(today); const s = new Date(today); s.setDate(s.getDate() - 6);  dateStart = fmt(s) }
    if (periodo === '30d') { dateEnd = fmt(today); const s = new Date(today); s.setDate(s.getDate() - 29); dateStart = fmt(s) }
    if (periodo === 'custom' && inicioParam && fimParam) { dateStart = inicioParam; dateEnd = fimParam }

    const supabase = createServerClient()
    const [dashRes, vertsRes] = await Promise.all([
      (supabase.from('dashboards') as any).select('*').eq('id', params.dashboardId).single(),
      (supabase.from('verticais')  as any).select('*').eq('dashboard_id', params.dashboardId).order('ordem', { ascending: true }),
    ])

    if (!dashRes.data) return NextResponse.json({ error: 'Dashboard não encontrado' }, { status: 404 })

    const dash: Dashboard = dashRes.data
    let verts: Vertical[] = vertsRes.data ?? []
    if (verticalSlug) verts = verts.filter(v => v.slug === verticalSlug)

    const [verticais, vendas] = await Promise.all([
      Promise.all(verts.map(v => fetchVerticalData(v, dash, dateStart, dateEnd))),
      fetchVendasData(dash, dateStart, dateEnd),
    ])
    return NextResponse.json({ verticais, vendas })
  } catch (e: any) {
    console.error('[data] Erro inesperado:', e?.message ?? e)
    return NextResponse.json({ error: e?.message ?? 'Erro interno', verticais: [], vendas: null }, { status: 500 })
  }
}
