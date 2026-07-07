import { redirect } from 'next/navigation'
import { createServerClient } from '@/lib/supabase-server'
import HomeClient from './HomeClient'
import type { Profile } from '@/types/database'
import type { Tarefa, MembroEquipe } from '@/types/tarefas'

export const dynamic = 'force-dynamic'

function getWeekRange() {
  const hoje = new Date()
  const dow = hoje.getDay() // 0=dom, 1=seg...
  const seg = new Date(hoje); seg.setDate(hoje.getDate() - (dow === 0 ? 6 : dow - 1)); seg.setHours(0,0,0,0)
  const dom = new Date(seg); dom.setDate(seg.getDate() + 6); dom.setHours(23,59,59,999)
  const fmt = (d: Date) => d.toISOString().slice(0, 10)
  return { inicio: fmt(seg), fim: fmt(dom) }
}

export default async function HomePage() {
  const supabase = createServerClient()
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles').select('*').eq('id', session.user.id).single() as { data: Profile | null; error: unknown }

  const hoje  = new Date().toISOString().slice(0, 10)
  const { inicio: inicioSemana, fim: fimSemana } = getWeekRange()

  // Infer area: Head vê tudo, outros filtram por área
  const userArea = profile?.area ?? 'Head'
  const isHead   = userArea === 'Head'

  function buildQuery(base: any) {
    return isHead ? base : base.eq('area', userArea)
  }

  const [atrasadasRes, hojeRes, semanaRes, concluidasRes, membrosRes] = await Promise.all([
    buildQuery((supabase.from('tarefas') as any).select('*').lt('prazo', hoje).neq('status', 'Concluído')),
    buildQuery((supabase.from('tarefas') as any).select('*').eq('prazo', hoje).neq('status', 'Concluído')),
    buildQuery((supabase.from('tarefas') as any).select('*').gte('prazo', hoje).lte('prazo', fimSemana).neq('status', 'Concluído').order('prazo')),
    buildQuery((supabase.from('tarefas') as any).select('id,titulo,data_conclusao').eq('status', 'Concluído').gte('data_conclusao', inicioSemana + 'T00:00:00')),
    (supabase.from('membros_equipe') as any).select('*').order('nome'),
  ])

  // Next urgent: atrasadas first, then by prazo
  const atrasadas:   Tarefa[] = atrasadasRes.data ?? []
  const tarefasHoje: Tarefa[] = hojeRes.data ?? []
  const tarefasSemana: Tarefa[] = semanaRes.data ?? []
  const concluidas:  Tarefa[] = concluidasRes.data ?? []
  const membros:     MembroEquipe[] = membrosRes.data ?? []

  // Upcoming = atrasadas (ordered by prazo asc) + hoje + próximas semana, max 8
  const upcoming = [
    ...atrasadas.sort((a, b) => (a.prazo ?? '').localeCompare(b.prazo ?? '')),
    ...tarefasHoje,
    ...tarefasSemana.filter(t => t.prazo !== hoje),
  ].slice(0, 8)

  // Calendar: tasks per day this week + today tasks
  const allSemana = [...atrasadas, ...tarefasHoje, ...tarefasSemana]
  const tasksByDay: Record<string, number> = {}
  allSemana.forEach(t => {
    if (t.prazo) tasksByDay[t.prazo] = (tasksByDay[t.prazo] ?? 0) + 1
  })

  return (
    <HomeClient
      profile={profile}
      userArea={userArea}
      isHead={isHead}
      countAtrasadas={atrasadas.length}
      countHoje={tarefasHoje.length}
      countSemana={tarefasSemana.length}
      countConcluidas={concluidas.length}
      upcoming={upcoming}
      tasksByDay={tasksByDay}
      semanaInicio={inicioSemana}
      membros={membros}
    />
  )
}
