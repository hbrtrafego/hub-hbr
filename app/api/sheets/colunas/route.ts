import { NextRequest, NextResponse } from 'next/server'
import Papa from 'papaparse'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const spreadsheetId = searchParams.get('spreadsheetId')
  const gid           = searchParams.get('gid')

  if (!spreadsheetId || !gid) {
    return NextResponse.json({ error: 'spreadsheetId e gid são obrigatórios' }, { status: 400 })
  }

  const url = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv&gid=${gid}`

  try {
    const res = await fetch(url, { cache: 'no-store' })
    if (!res.ok) {
      return NextResponse.json({ error: `Planilha não acessível (HTTP ${res.status}). Verifique o ID e o GID.` }, { status: 400 })
    }

    const text = await res.text()

    // Parse apenas header + 2 linhas de amostra
    const linhas = text.split('\n').slice(0, 3).join('\n')
    const parsed = Papa.parse<Record<string, string>>(linhas, { header: true, skipEmptyLines: true })

    const colunas: string[] = parsed.meta.fields ?? []
    const amostra: Record<string, string> = (parsed.data[0] as Record<string, string>) ?? {}

    if (colunas.length === 0) {
      return NextResponse.json({ error: 'Planilha acessível mas sem colunas. Verifique o GID.' }, { status: 400 })
    }

    return NextResponse.json({ colunas, amostra })
  } catch {
    return NextResponse.json({ error: 'Erro ao ler planilha' }, { status: 500 })
  }
}
