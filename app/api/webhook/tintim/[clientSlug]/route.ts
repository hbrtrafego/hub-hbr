import { createAdminClient } from '@/lib/supabase-admin'
import { appendRowToSheet } from '@/lib/google-sheets'

function formatDate(iso: string | null | undefined): string {
  if (!iso) return '—'
  try {
    const d = new Date(iso)
    if (isNaN(d.getTime())) return '—'
    const dd = String(d.getDate()).padStart(2, '0')
    const mm = String(d.getMonth() + 1).padStart(2, '0')
    const yyyy = d.getFullYear()
    const hh = String(d.getHours()).padStart(2, '0')
    const min = String(d.getMinutes()).padStart(2, '0')
    return `${dd}/${mm}/${yyyy} ${hh}:${min}`
  } catch {
    return '—'
  }
}

function formatCurrency(value: unknown): string {
  const n = Number(value)
  if (!value || isNaN(n) || n <= 0) return '—'
  return `R$ ${n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

function safe(value: unknown): string {
  if (value === null || value === undefined || value === 'null' || value === '') return '—'
  return String(value)
}

export async function POST(
  req: Request,
  { params }: { params: { clientSlug: string } }
) {
  const { clientSlug } = params
  const supabase = createAdminClient()

  // Parse payload
  let payload: any = null
  try {
    const text = await req.text()
    try { payload = JSON.parse(text) } catch { payload = text || null }
  } catch { payload = null }

  // Auditar TUDO no webhook_logs, independente do evento
  try {
    await supabase.from('webhook_logs').insert({
      origem: `tintim:${clientSlug}`,
      payload_json: payload,
      recebido_em: new Date().toISOString(),
    })
  } catch (e: any) {
    console.error('[Tintim] Erro ao salvar log:', e?.message ?? e)
  }

  // Filtro: processar lead.create e lead.update; ignorar o resto
  const eventType = payload?.event_type
  if (eventType !== 'lead.create' && eventType !== 'lead.update') {
    return Response.json({ recebido: true, processado: false, motivo: 'evento ignorado' })
  }

  // Buscar config do cliente
  const { data: config } = await supabase
    .from('tintim_integracoes')
    .select('spreadsheet_id, sheet_name')
    .eq('client_slug', clientSlug)
    .eq('ativo', true)
    .single() as { data: { spreadsheet_id: string; sheet_name: string } | null }

  if (!config) {
    console.warn(`[Tintim] Slug não configurado ou inativo: ${clientSlug}`)
    return Response.json({ recebido: true, processado: false, motivo: 'cliente não configurado' })
  }

  // Data do evento: updated_isoformat (para lead.update) ou created_isoformat (para lead.create)
  const dataEvento = formatDate(
    payload?.updated_isoformat ?? payload?.created_isoformat ?? payload?.created
  )

  // Mapear campos → linha da planilha (12 colunas)
  const row = [
    dataEvento,                                          // A: Data/Hora
    safe(payload?.name),                                 // B: Nome
    safe(payload?.phone_e164 ?? payload?.phone),         // C: Telefone
    safe(payload?.source),                               // D: Origem/UTM
    safe(payload?.status?.name),                         // E: Etapa do Funil
    safe(payload?.ad),                                   // F: Anúncio
    safe(payload?.location?.state),                      // G: Estado
    safe(payload?.account?.name),                        // H: Cliente (conta Tintim)
    safe(eventType),                                     // I: Evento (auditoria)
    formatCurrency(payload?.sale_amount),                // J: Valor da Venda
    formatDate(payload?.sale_datetime_isoformat),        // K: Data da Venda
    safe(payload?.journey_time),                         // L: Tempo de Jornada
  ]

  // Escrever na planilha — sempre 200 ao Tintim mesmo se falhar
  let sheetsErro: string | null = null
  try {
    await appendRowToSheet(config.spreadsheet_id, config.sheet_name, row)
  } catch (e: any) {
    sheetsErro = e?.message ?? String(e)
    console.error('[Tintim] Erro ao escrever na planilha:', sheetsErro)
  }

  if (sheetsErro) {
    return Response.json({ recebido: true, processado: false, motivo: 'erro_sheets', erro: sheetsErro })
  }

  return Response.json({ recebido: true, processado: true })
}
