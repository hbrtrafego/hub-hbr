import { redirect } from 'next/navigation'
import { createServerClient } from '@/lib/supabase-server'
import TarefasClient from './TarefasClient'
import type { Tarefa, MembroEquipe } from '@/types/tarefas'
import type { Cliente } from '@/types/database'

export const dynamic = 'force-dynamic'

export default async function TarefasPage() {
  const supabase = createServerClient()
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) redirect('/login')

  const [tarefasRes, membrosRes, clientesRes] = await Promise.all([
    (supabase.from('tarefas') as any).select('*').order('data_criacao', { ascending: false }),
    (supabase.from('membros_equipe') as any).select('*').order('nome'),
    (supabase.from('clientes') as any).select('id, nome').order('nome'),
  ])

  return (
    <TarefasClient
      initialTarefas={tarefasRes.data ?? []}
      initialMembros={membrosRes.data ?? []}
      clientes={clientesRes.data ?? []}
    />
  )
}
