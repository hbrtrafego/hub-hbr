import { createServerClient } from '@/lib/supabase-server'
import ClientesClient from './ClientesClient'
import type { Cliente, Profile } from '@/types/database'

export const dynamic = 'force-dynamic'

export default async function ClientesPage() {
  const supabase = createServerClient()

  const [clientesRes, profilesRes] = await Promise.all([
    supabase
      .from('clientes')
      .select('*, responsavel:profiles(id, nome, cargo, avatar_url, created_at)')
      .order('created_at', { ascending: false }),
    supabase.from('profiles').select('*').order('nome'),
  ])

  return (
    <ClientesClient
      initialClientes={(clientesRes.data ?? []) as unknown as Cliente[]}
      profiles={(profilesRes.data ?? []) as Profile[]}
    />
  )
}
