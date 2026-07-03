import type { Interacao } from '@/types/database'

const tipoConfig: Record<string, { label: string; icon: string; color: string }> = {
  reuniao: { label: 'Reunião', icon: '🤝', color: 'bg-blue-100 text-blue-700' },
  call: { label: 'Call', icon: '📞', color: 'bg-green-100 text-green-700' },
  email: { label: 'Email', icon: '✉️', color: 'bg-purple-100 text-purple-700' },
  whatsapp: { label: 'WhatsApp', icon: '💬', color: 'bg-emerald-100 text-emerald-700' },
  nota: { label: 'Nota', icon: '📝', color: 'bg-yellow-100 text-yellow-700' },
  'follow-up': { label: 'Follow-up', icon: '🔔', color: 'bg-orange-100 text-orange-700' },
  outro: { label: 'Outro', icon: '📌', color: 'bg-gray-100 text-gray-600' },
}

function formatData(dateStr: string) {
  const d = new Date(dateStr)
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

export default function InteracaoItem({ interacao }: { interacao: Interacao }) {
  const tipo = tipoConfig[interacao.tipo] ?? tipoConfig.outro

  return (
    <div className="flex gap-3 py-3">
      {/* Timeline dot */}
      <div className="flex flex-col items-center">
        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm flex-shrink-0 ${tipo.color}`}>
          {tipo.icon}
        </div>
        <div className="flex-1 w-px bg-gray-200 mt-2" />
      </div>

      <div className="flex-1 pb-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2">
            <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${tipo.color}`}>
              {tipo.label}
            </span>
            <h4 className="text-sm font-medium text-gray-900">{interacao.titulo}</h4>
          </div>
          <span className="text-xs text-gray-400">{formatData(interacao.data)}</span>
        </div>

        {interacao.descricao && (
          <p className="text-sm text-gray-600 mt-1.5 leading-relaxed">{interacao.descricao}</p>
        )}

        {interacao.autor?.nome && (
          <p className="text-xs text-gray-400 mt-1.5">por {interacao.autor.nome}</p>
        )}
      </div>
    </div>
  )
}
