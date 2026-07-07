import { redirect } from 'next/navigation'
import { createServerClient } from '@/lib/supabase-server'
import EditorClient from './EditorClient'
import type { MapaMental } from '@/types/mapa-mental'
import type { Cliente } from '@/types/database'

export const dynamic = 'force-dynamic'

export default async function MapaEditorPage({ params }: { params: { id: string } }) {
  const supabase = createServerClient()

  const { data: { session } } = await supabase.auth.getSession()
  if (!session) redirect('/login')

  const [mapaRes, clientesRes] = await Promise.all([
    (supabase.from('mapas_mentais') as any)
      .select('*, cliente:clientes(id, nome)')
      .eq('id', params.id)
      .single(),
    (supabase.from('clientes') as any)
      .select('id, nome')
      .order('nome', { ascending: true }),
  ])

  if (!mapaRes.data) redirect('/mapas-mentais')

  const mapa: MapaMental = mapaRes.data
  const clientes: Pick<Cliente, 'id' | 'nome'>[] = clientesRes.data ?? []

  return <EditorClient mapa={mapa} clientes={clientes} />
}
