import { NextRequest, NextResponse } from 'next/server'

async function tryFetch(url: string): Promise<{ ok: boolean; text: string; status: number }> {
  try {
    const res = await fetch(url, { cache: 'no-store', redirect: 'follow' })
    const text = await res.text()
    return { ok: res.ok, text, status: res.status }
  } catch {
    return { ok: false, text: '', status: 0 }
  }
}

function isHTML(text: string): boolean {
  const t = text.trimStart()
  return t.startsWith('<!DOCTYPE') || t.startsWith('<html') || t.startsWith('<HTML')
}

function parseColumns(text: string): string[] {
  const firstLine = text.split('\n')[0]
  return firstLine.split(',').map(c => c.replace(/^"|"$/g, '').trim()).filter(Boolean)
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const spreadsheetId = searchParams.get('spreadsheetId')
  const gid = searchParams.get('gid')

  if (!spreadsheetId || !gid) {
    return NextResponse.json({ error: 'Preencha o Spreadsheet ID e o GID.' }, { status: 400 })
  }

  // Try both URL formats: pub (published to web) and export (shared as view)
  const urlPub    = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/pub?output=csv&gid=${gid}`
  const urlExport = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv&gid=${gid}`

  const [resPub, resExport] = await Promise.all([tryFetch(urlPub), tryFetch(urlExport)])

  // Pick whichever returned valid CSV
  let csvText = ''
  if (resPub.ok && !isHTML(resPub.text) && resPub.text.trim()) {
    csvText = resPub.text
  } else if (resExport.ok && !isHTML(resExport.text) && resExport.text.trim()) {
    csvText = resExport.text
  }

  if (csvText) {
    const columns = parseColumns(csvText)
    if (columns.length > 0) {
      return NextResponse.json({ columns, ok: true })
    }
    return NextResponse.json({ error: 'Planilha acessível mas sem colunas. Verifique o GID.' }, { status: 400 })
  }

  // Diagnose the failure
  if (resPub.status === 404 || resExport.status === 404) {
    return NextResponse.json({
      error: 'Planilha não encontrada (404). Verifique se o Spreadsheet ID está correto — é o trecho entre /d/ e /edit na URL.'
    }, { status: 404 })
  }

  if (isHTML(resPub.text) || isHTML(resExport.text)) {
    return NextResponse.json({
      error: 'Acesso negado — a planilha não está pública. Vá em Arquivo → Compartilhar → Publicar na web → selecione a aba → CSV → Publicar.'
    }, { status: 403 })
  }

  return NextResponse.json({
    error: `Não foi possível acessar a planilha (pub: ${resPub.status}, export: ${resExport.status}). Verifique o ID e se a planilha está pública.`
  }, { status: 400 })
}
