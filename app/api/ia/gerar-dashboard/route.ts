import Anthropic from '@anthropic-ai/sdk'

const client = new Anthropic()

const SYSTEM_PROMPT = `Você é um assistente especializado em dashboards de performance de tráfego pago (Meta Ads e Google Ads).

Sua tarefa é interpretar uma descrição de dashboard e retornar SOMENTE um JSON válido de configuração, sem texto adicional, sem markdown, sem backticks.

O JSON deve seguir exatamente este schema:
{
  "titulo": "string — título do dashboard",
  "spreadsheetId": "string — ID principal da planilha (extrair de URLs /spreadsheets/d/{ID}/)",
  "leads": {
    "spreadsheetId": "string — ID da planilha de leads se diferente da principal (opcional, omitir se igual)",
    "gid": "string",
    "colunaVertical": "string — nome da coluna que identifica a vertical",
    "mapeamentos": [
      { "substring": "string", "vertical": "string" }
    ]
  } | null,
  "verticais": [
    {
      "nome": "string",
      "slug": "string — kebab-case do nome",
      "cor": "string — hex color",
      "meta": { "gid": "string" } | null,
      "google": { "gids": ["string"] } | null
    }
  ]
}

Cores sugeridas por ordem (use em sequência):
#3b82f6, #8b5cf6, #ef4444, #f97316, #10b981, #06b6d4, #ec4899, #eab308, #84cc16

Regras importantes:
- Se o usuário não especificar spreadsheetId mas mencionar URLs do Google Sheets, extraia o ID da URL (entre /d/ e /edit ou /export).
- Para verticais com GID 0 (zero), inclua mesmo assim com "gid": "0".
- Se uma vertical não tem dados Meta Ads, use "meta": null.
- Se uma vertical não tem dados Google Ads, use "google": null.
- Coloque mapeamentos mais específicos antes dos genéricos (ex: "Alarme 365" antes de "Alarme").
- Se um campo não for mencionado, use null.
- Retorne SOMENTE o JSON, sem explicações, sem markdown, sem backticks.`

export async function POST(req: Request) {
  try {
    const { prompt, titulo } = await req.json()

    if (!prompt?.trim()) {
      return Response.json({ success: false, error: 'Prompt vazio' }, { status: 400 })
    }

    const response = await client.messages.create({
      model: 'claude-sonnet-4-6',
      max_tokens: 2000,
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: 'user',
          content: `${prompt}\n\nTítulo desejado: ${titulo?.trim() || 'gerar automaticamente'}`,
        },
      ],
    })

    const rawText = response.content[0].type === 'text' ? response.content[0].text : ''

    // Strip markdown code blocks if the model added them despite instructions
    let jsonText = rawText.trim()
    if (jsonText.startsWith('```')) {
      jsonText = jsonText.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '').trim()
    }

    try {
      const config = JSON.parse(jsonText)
      return Response.json({ success: true, config, titulo: config.titulo })
    } catch {
      return Response.json(
        { success: false, error: 'A IA retornou JSON inválido. Tente reformular o prompt.', raw: rawText },
        { status: 400 }
      )
    }
  } catch (e: any) {
    return Response.json({ success: false, error: e.message ?? 'Erro interno' }, { status: 500 })
  }
}
