import { createAdminClient } from '@/lib/supabase-admin'
import { createServerClient } from '@/lib/supabase-server'
import { NextRequest } from 'next/server'

async function requireAuth() {
  const supabase = createServerClient()
  const { data: { session } } = await supabase.auth.getSession()
  return session
}

export async function GET() {
  if (!await requireAuth()) return Response.json({ error: 'Não autorizado' }, { status: 401 })
  const admin = createAdminClient()
  const { data, error } = await admin
    .from('tintim_integracoes')
    .select('id, client_slug, spreadsheet_id, sheet_name, ativo')
    .order('client_slug')
  if (error) return Response.json({ error: error.message }, { status: 400 })
  return Response.json(data ?? [])
}

export async function POST(req: NextRequest) {
  if (!await requireAuth()) return Response.json({ error: 'Não autorizado' }, { status: 401 })

  const body = await req.json()
  const { client_slug, spreadsheet_id, sheet_name = 'Página1', ativo = true } = body

  if (!client_slug?.trim() || !spreadsheet_id?.trim()) {
    return Response.json({ error: 'client_slug e spreadsheet_id são obrigatórios.' }, { status: 400 })
  }

  const admin = createAdminClient()
  const { data, error } = await admin
    .from('tintim_integracoes')
    .insert({ client_slug: client_slug.trim(), spreadsheet_id: spreadsheet_id.trim(), sheet_name: sheet_name.trim(), ativo })
    .select()
    .single()

  if (error) return Response.json({ error: error.message }, { status: 400 })
  return Response.json(data, { status: 201 })
}

export async function PUT(req: NextRequest) {
  if (!await requireAuth()) return Response.json({ error: 'Não autorizado' }, { status: 401 })

  const body = await req.json()
  const { id, ...fields } = body

  if (!id) return Response.json({ error: 'id é obrigatório.' }, { status: 400 })

  // Limpar undefined
  const update: Record<string, unknown> = {}
  if (fields.spreadsheet_id !== undefined) update.spreadsheet_id = fields.spreadsheet_id.trim()
  if (fields.sheet_name !== undefined) update.sheet_name = fields.sheet_name.trim()
  if (fields.ativo !== undefined) update.ativo = fields.ativo

  const admin = createAdminClient()
  const { data, error } = await admin
    .from('tintim_integracoes')
    .update(update)
    .eq('id', id)
    .select()
    .single()

  if (error) return Response.json({ error: error.message }, { status: 400 })
  return Response.json(data)
}

export async function DELETE(req: NextRequest) {
  if (!await requireAuth()) return Response.json({ error: 'Não autorizado' }, { status: 401 })

  const id = req.nextUrl.searchParams.get('id')
  if (!id) return Response.json({ error: 'id é obrigatório.' }, { status: 400 })

  const admin = createAdminClient()
  const { error } = await admin.from('tintim_integracoes').delete().eq('id', id)

  if (error) return Response.json({ error: error.message }, { status: 400 })
  return Response.json({ ok: true })
}
