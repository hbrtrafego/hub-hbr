'use client'

import type { Interacao } from '@/types/database'

const tipoConfig: Record<string, { label: string; icon: string; color: string }> = {
  reuniao:    { label: 'Reunião',   icon: '🤝', color: 'bg-blue-100 text-blue-700' },
  call:       { label: 'Call',      icon: '📞', color: 'bg-green-100 text-green-700' },
  email:      { label: 'Email',     icon: '✉️', color: 'bg-purple-100 text-purple-700' },
  whatsapp:   { label: 'WhatsApp',  icon: '💬', color: 'bg-emerald-100 text-emerald-700' },
  nota:       { label: 'Nota',      icon: '📝', color: 'bg-yellow-100 text-yellow-700' },
  'follow-up':{ label: 'Follow-up', icon: '🔔', color: 'bg-orange-100 text-orange-700' },
  outro:      { label: 'Outro',     icon: '📌', color: 'bg-gray-100 text-gray-600' },
}

function formatData(dateStr: string) {
  const d = new Date(dateStr)
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

interface Props {
  interacao: Interacao
  onStatusChange: (id: string, status: Interacao['status']) => void
  onDelete: (id: string) => void
}

export default function InteracaoItem({ interacao, onStatusChange, onDelete }: Props) {
  const tipo = tipoConfig[interacao.tipo] ?? tipoConfig.outro
  const status = interacao.status ?? 'pendente'
  const concluida = status === 'concluida'
  const atrasada  = status === 'atrasada'

  function handleDelete() {
    if (window.confirm('Excluir esta interação?')) onDelete(interacao.id)
  }

  return (
    <div className={`flex gap-3 py-3 group ${atrasada ? 'border-l-2 border-red-400 pl-3 -ml-3' : ''}`}>
      {/* Timeline dot */}
      <div className="flex flex-col items-center flex-shrink-0">
        <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm relative ${tipo.color} ${concluida ? 'opacity-50' : ''}`}>
          {tipo.icon}
          {concluida && (
            <span className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-500 rounded-full flex items-center justify-center">
              <svg className="w-2 h-2 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
              </svg>
            </span>
          )}
        </div>
        <div className="flex-1 w-px bg-gray-200 mt-2" />
      </div>

      <div className={`flex-1 pb-4 min-w-0 ${concluida ? 'opacity-60' : ''}`}>
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${tipo.color}`}>
              {tipo.label}
            </span>
            {atrasada && (
              <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-red-100 text-red-700">
                Atrasada
              </span>
            )}
            <h4 className={`text-sm font-medium text-gray-900 ${concluida ? 'line-through' : ''}`}>
              {interacao.titulo}
            </h4>
          </div>

          {/* Ações — visíveis no hover */}
          <div className="flex items-center gap-1 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
            {/* Concluir / Desfazer */}
            <button
              onClick={() => onStatusChange(interacao.id, concluida ? 'pendente' : 'concluida')}
              title={concluida ? 'Desfazer conclusão' : 'Marcar como concluída'}
              className={`p-1.5 rounded-lg transition text-xs ${concluida ? 'text-gray-400 hover:bg-gray-100' : 'text-emerald-600 hover:bg-emerald-50'}`}
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
              </svg>
            </button>

            {/* Atrasar / Remover atraso (só para pendente e atrasada) */}
            {!concluida && (
              <button
                onClick={() => onStatusChange(interacao.id, atrasada ? 'pendente' : 'atrasada')}
                title={atrasada ? 'Remover marcação de atraso' : 'Marcar como atrasada'}
                className={`p-1.5 rounded-lg transition ${atrasada ? 'text-gray-400 hover:bg-gray-100' : 'text-yellow-600 hover:bg-yellow-50'}`}
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M12 3a9 9 0 100 18A9 9 0 0012 3z" />
                </svg>
              </button>
            )}

            {/* Excluir */}
            <button
              onClick={handleDelete}
              title="Excluir interação"
              className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
              </svg>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between mt-0.5">
          {interacao.descricao && (
            <p className="text-sm text-gray-600 leading-relaxed">{interacao.descricao}</p>
          )}
        </div>

        <div className="flex items-center gap-3 mt-1.5">
          {interacao.autor?.nome && (
            <p className="text-xs text-gray-400">por {interacao.autor.nome}</p>
          )}
          <span className="text-xs text-gray-400">{formatData(interacao.data)}</span>
        </div>
      </div>
    </div>
  )
}
