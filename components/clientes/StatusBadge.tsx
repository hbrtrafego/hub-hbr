import type { ClienteStatus } from '@/types/database'

const config: Record<ClienteStatus, { label: string; classes: string }> = {
  onboarding: { label: 'Onboarding', classes: 'bg-accent/10 text-accent border border-accent/20' },
  ativo: { label: 'Ativo', classes: 'bg-green-500/10 text-green-400 border border-green-500/20' },
  risco: { label: 'Em Risco', classes: 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20' },
  encerrado: { label: 'Encerrado', classes: 'bg-elevated text-faint border border-edge' },
}

export default function StatusBadge({ status }: { status: ClienteStatus }) {
  const { label, classes } = config[status] ?? config.ativo
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-medium ${classes}`}>
      {label}
    </span>
  )
}
