import { redirect } from 'next/navigation'
import { createServerClient } from '@/lib/supabase-server'
import DashboardsClient from './DashboardsClient'
import type { Dashboard, Campanha } from '@/types/dashboard'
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

  const dashboards: Dashboard[] = dashboardsRes.data ?? []

  // Fetch campanhas for all dashboards
  let campanhasMap: Record<string, Campanha[]> = {}
  if (dashboards.length > 0) {
    const dashIds = dashboards.map((d: Dashboard) => d.id)
    const { data: campsData } = await (supabase.from('campanhas') as any)
      .select('*')
      .in('dashboard_id', dashIds)
      .order('ordem', { ascending: true })

    const camps: Campanha[] = campsData ?? []
    campanhasMap = dashIds.reduce((acc: Record<string, Campanha[]>, id: string) => {
      acc[id] = camps.filter((c: Campanha) => c.dashboard_id === id)
      return acc
    }, {})
  }

  return (
    <DashboardsClient
      cliente={clienteRes.data as Cliente}
      initialDashboards={dashboards}
      initialCampanhas={campanhasMap}
    />
  )
}
