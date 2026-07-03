import { notFound, redirect } from 'next/navigation'
import { createServerClient } from '@/lib/supabase-server'
import ClienteDetalheClient from './ClienteDetalheClient'
import type { Cliente, Interacao, Profile } from '@/types/database'

export const dynamic = 'force-dynamic'

export default async function ClienteDetalhePage({ params }: { params: { id: string } }) {
  const supabase = createServerClient()

  const { data: { session } } = await supabase.auth.getSession()
  if (!session) redirect('/login')

  const [clienteRes, interacoesRes, profilesRes] = await Promise.all([
    supabase
      .from('clientes')
      .select('*, responsavel:profiles(id, nome, cargo, avatar_url, created_at)')
      .eq('id', params.id)
      .single(),
    supabase
      .from('interacoes')
      .select('*, autor:profiles(id, nome, cargo, avatar_url, created_at)')
      .eq('cliente_id', params.id)
      .order('data', { ascending: false }),
    supabase.from('profiles').select('*').order('nome'),
  ])

  if (!clienteRes.data) notFound()

  return (
    <ClienteDetalheClient
      cliente={clienteRes.data as unknown as Cliente}
      interacoes={(interacoesRes.data ?? []) as unknown as Interacao[]}
      profiles={(profilesRes.data ?? []) as Profile[]}
      currentUserId={session.user.id}
    />
  )
}
