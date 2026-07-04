import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const spreadsheetId = searchParams.get('spreadsheetId')
  const gid = searchParams.get('gid')

  if (!spreadsheetId || !gid) {
    return NextResponse.json({ error: 'spreadsheetId e gid são obrigatórios' }, { status: 400 })
  }

  const url = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv&gid=${gid}`

  try {
    const res = await fetch(url, { cache: 'no-store' })
    if (!res.ok) {
      return NextResponse.json({ error: 'Planilha não encontrada ou não pública' }, { status: 404 })
    }
    const text = await res.text()
    const firstLine = text.split('\n')[0]
    const columns = firstLine.split(',').map(c => c.replace(/^"|"$/g, '').trim()).filter(Boolean)
    return NextResponse.json({ columns, ok: true })
  } catch {
    return NextResponse.json({ error: 'Erro ao acessar a planilha' }, { status: 500 })
  }
}
