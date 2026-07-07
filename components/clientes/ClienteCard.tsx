import Link from 'next/link'
import StatusBadge from './StatusBadge'
import type { Cliente } from '@/types/database'

const plataformaColors: Record<string, string> = {
  'Meta Ads': 'bg-blue-100 text-blue-700',
  'Google Ads': 'bg-green-100 text-green-400',
  'TikTok Ads': 'bg-pink-100 text-pink-700',
  'LinkedIn Ads': 'bg-indigo-100 text-indigo-700',
}

function getInitials(nome: string) {
  return nome.split(' ').slice(0, 2).map(n => n[0]).join('').toUpperCase()
}

function getBgColor(nome: string) {
  const colors = ['bg-violet-500', 'bg-blue-500', 'bg-indigo-500', 'bg-teal-500', 'bg-orange-500', 'bg-pink-500']
  const idx = nome.charCodeAt(0) % colors.length
  return colors[idx]
}

export default function ClienteCard({ cliente }: { cliente: Cliente }) {
  return (
    <Link
      href={`/clientes/${cliente.id}`}
      className="block bg-card border border-edge rounded-xl p-5 hover:shadow-md hover:border-edge-strong transition-all group"
    >
      <div className="flex items-start gap-3">
        {/* Avatar */}
        <div className={`w-10 h-10 rounded-full ${getBgColor(cliente.nome)} flex items-center justify-center flex-shrink-0 text-white font-semibold text-sm`}>
          {getInitials(cliente.nome)}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-semibold text-ink text-sm truncate group-hover:text-brand-600 transition-colors">
              {cliente.nome}
            </h3>
            <StatusBadge status={cliente.status} />
          </div>

          {cliente.nicho && (
            <p className="text-xs text-faint mt-0.5">{cliente.nicho}</p>
          )}

          {/* Plataformas */}
          {cliente.plataformas && cliente.plataformas.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-2.5">
              {cliente.plataformas.map((p) => (
                <span
                  key={p}
                  className={`inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-medium ${plataformaColors[p] ?? 'bg-elevated text-dim'}`}
                >
                  {p}
                </span>
              ))}
            </div>
          )}

          {/* Responsável e data */}
          <div className="flex items-center justify-between mt-3 pt-3 border-t border-edge">
            <span className="text-xs text-faint">
              {cliente.responsavel?.nome ? `Resp.: ${cliente.responsavel.nome}` : 'Sem responsável'}
            </span>
            {cliente.desde && (
              <span className="text-xs text-faint">
                desde {new Date(cliente.desde + 'T00:00:00').toLocaleDateString('pt-BR', { month: 'short', year: 'numeric' })}
              </span>
            )}
          </div>
        </div>
      </div>
    </Link>
  )
}
