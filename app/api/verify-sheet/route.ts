import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const spreadsheetId = searchParams.get('spreadsheetId')
  const gid = searchParams.get('gid')

  if (!spreadsheetId || !gid) {
    return NextResponse.json({ error: 'Preencha o Spreadsheet ID e o GID.' }, { status: 400 })
  }

  const url = `https://docs.google.com/spreadsheets/d/${spreadsheetId}/export?format=csv&gid=${gid}`

  try {
    const res = await fetch(url, { cache: 'no-store', redirect: 'follow' })

    if (!res.ok) {
      return NextResponse.json({
        error: `HTTP ${res.status} — verifique se o ID está correto e a planilha está pública.`
      }, { status: 404 })
    }

    const contentType = res.headers.get('content-type') ?? ''
    const text = await res.text()

    // Google redireciona para login quando a planilha não é pública — retorna HTML
    if (contentType.includes('text/html') || text.trimStart().startsWith('<!DOCTYPE') || text.trimStart().startsWith('<html')) {
      return NextResponse.json({
        error: 'Planilha não está pública. Vá em Arquivo → Compartilhar → Publicar na web → selecione a aba → CSV → Publicar.'
      }, { status: 403 })
    }

    if (!text.trim()) {
      return NextResponse.json({ error: 'Planilha vazia ou GID incorreto.' }, { status: 404 })
    }

    const firstLine = text.split('\n')[0]
    const columns = firstLine.split(',').map(c => c.replace(/^"|"$/g, '').trim()).filter(Boolean)

    if (columns.length === 0) {
      return NextResponse.json({ error: 'Não foi possível ler as colunas. Verifique o GID.' }, { status: 400 })
    }

    return NextResponse.json({ columns, ok: true })
  } catch (err: any) {
    return NextResponse.json({ error: `Erro de conexão: ${err.message}` }, { status: 500 })
  }
}
