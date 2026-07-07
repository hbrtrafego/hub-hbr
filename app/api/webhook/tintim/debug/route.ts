import { createAdminClient } from '@/lib/supabase-admin'

export async function POST(req: Request) {
  let payload: unknown = null

  try {
    const text = await req.text()
    try {
      payload = JSON.parse(text)
    } catch {
      // não é JSON — salvar como string mesmo
      payload = text || null
    }
  } catch {
    payload = null
  }

  console.log(
    '[Tintim Debug] Payload recebido:\n' +
      JSON.stringify(payload, null, 2)
  )

  // Best-effort: salvar no Supabase para visualização posterior
  if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const supabase = createAdminClient()
      const { error } = await supabase.from('webhook_logs').insert({
        origem: 'tintim',
        payload_json: payload,
        recebido_em: new Date().toISOString(),
      })
      if (error) console.error('[Tintim Debug] Erro Supabase:', error.message)
    } catch (e: any) {
      console.error('[Tintim Debug] Erro ao salvar log:', e?.message ?? e)
    }
  } else {
    console.warn('[Tintim Debug] SUPABASE_SERVICE_ROLE_KEY não definida — log salvo só no console.')
  }

  // SEMPRE responder 200 — o Tintim desativa o webhook se não receber sucesso
  return Response.json({ recebido: true })
}
