import { redirect } from 'next/navigation'
import { createServerClient } from '@/lib/supabase-server'
import DashboardsClient from './DashboardsClient'
import type { Dashboard } from '@/types/dashboard'
import type { Cliente } from '@/types/database'

export const dynamic = 'force-dynamic'

export default async function DashboardsPage({ params }: { params: { id: string } }) {
  const supabase = createServerClient()

  const { data: { session } } = await supabase.auth.getSession()
  if (!session) redirect('/login')

  const [clienteRes, dashboardsRes] = await Promise.all([
    (supabase.from('clientes') as any).select('id, nome, nicho, status').eq('id', params.id).single(),
    (supabase.from('dashboards') as any).select('*').eq('cliente_id', params.id).order('created_at', { ascending: false }),
  ])

  if (!clienteRes.data) redirect('/clientes')

  return (
    <DashboardsClient
      cliente={clienteRes.data as Cliente}
      initialDashboards={(dashboardsRes.data ?? []) as Dashboard[]}
    />
  )
}
