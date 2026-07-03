import type { ClienteStatus } from '@/types/database'

const config: Record<ClienteStatus, { label: string; classes: string }> = {
  onboarding: { label: 'Onboarding', classes: 'bg-blue-50 text-blue-700 border border-blue-200' },
  ativo: { label: 'Ativo', classes: 'bg-green-50 text-green-700 border border-green-200' },
  risco: { label: 'Em Risco', classes: 'bg-yellow-50 text-yellow-700 border border-yellow-200' },
  encerrado: { label: 'Encerrado', classes: 'bg-gray-100 text-gray-500 border border-gray-200' },
}

export default function StatusBadge({ status }: { status: ClienteStatus }) {
  const { label, classes } = config[status] ?? config.ativo
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium ${classes}`}>
      {label}
    </span>
  )
}
