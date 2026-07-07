import { redirect } from 'next/navigation'
import { createServerClient } from '@/lib/supabase-server'
import DashboardsClient from './DashboardsClient'
import type { Dashboard, Vertical } from '@/types/index'
import type { Cliente } from '@/types/database'

export const dynamic = 'force-dynamic'

export default async function DashboardsPage({ params }: { params: { id: string } }) {
  const supabase = createServerClient()

  const { data: { session } } = await supabase.auth.getSession()
  if (!session) redirect('/login')

  const [clienteRes, dashboardsRes] = await Promise.all([
    (supabase.from('clientes') as any).select('id, nome, nicho, status, share_token').eq('id', params.id).single(),
    (supabase.from('dashboards') as any).select('*').eq('cliente_id', params.id).order('created_at', { ascending: false }),
  ])

  if (!clienteRes.data) redirect('/clientes')

  const dashboards: Dashboard[] = dashboardsRes.data ?? []

  let verticaisMap: Record<string, Vertical[]> = {}
  if (dashboards.length > 0) {
    const ids = dashboards.map((d: Dashboard) => d.id)
    const { data: vertsData } = await (supabase.from('verticais') as any)
      .select('*')
      .in('dashboard_id', ids)
      .order('ordem', { ascending: true })

    const verts: Vertical[] = vertsData ?? []
    verticaisMap = ids.reduce((acc: Record<string, Vertical[]>, id: string) => {
      acc[id] = verts.filter((v: Vertical) => v.dashboard_id === id)
      return acc
    }, {})
  }

  return (
    <DashboardsClient
      cliente={clienteRes.data as Cliente}
      initialDashboards={dashboards}
      initialVerticais={verticaisMap}
    />
  )
}
