import { redirect } from 'next/navigation'
import { createServerClient } from '@/lib/supabase-server'
import MapasMentaisClient from './MapasMentaisClient'
import type { MapaMental } from '@/types/mapa-mental'
import type { Cliente } from '@/types/database'

export const dynamic = 'force-dynamic'

export default async function MapasMentaisPage() {
  const supabase = createServerClient()

  const { data: { session } } = await supabase.auth.getSession()
  if (!session) redirect('/login')

  const [mapasRes, clientesRes] = await Promise.all([
    (supabase.from('mapas_mentais') as any)
      .select('id, nome, cliente_id, created_at, updated_at, cliente:clientes(id, nome)')
      .order('updated_at', { ascending: false }),
    (supabase.from('clientes') as any)
      .select('id, nome')
      .order('nome', { ascending: true }),
  ])

  const mapas: MapaMental[] = mapasRes.data ?? []
  const clientes: Pick<Cliente, 'id' | 'nome'>[] = clientesRes.data ?? []

  return <MapasMentaisClient initialMapas={mapas} clientes={clientes} />
}
