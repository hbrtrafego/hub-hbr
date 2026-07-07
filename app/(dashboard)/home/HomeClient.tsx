'use client'

import { useState } from 'react'
import Link from 'next/link'
import type { Profile } from '@/types/database'
import type { Tarefa, MembroEquipe } from '@/types/tarefas'
import { COR_PRIORIDADE, COR_STATUS, COR_AREA } from '@/types/tarefas'

// ── Helpers ────────────────────────────────────────────────────────────────────

const DIAS_PT   = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
const MESES_PT  = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez']

function fmtDataLonga(d: Date) {
  return `${DIAS_PT[d.getDay()]}, ${d.getDate()} de ${MESES_PT[d.getMonth()]} de ${d.getFullYear()}`
}

function saudacao() {
  const h = new Date().getHours()
  if (h < 12) return 'Bom dia'
  if (h < 18) return 'Boa tarde'
  return 'Boa noite'
}

function prazoLabel(prazo: string | null): { text: string; cls: string } {
  if (!prazo) return { text: '—', cls: 'text-faint' }
  const d    = new Date(prazo + 'T00:00:00')
  const hoje = new Date(); hoje.setHours(0,0,0,0)
  const diff = Math.ceil((d.getTime() - hoje.getTime()) / 86400000)
  if (diff < 0)  return { text: `${Math.abs(diff)}d atrasado`, cls: 'text-red-400 font-medium' }
  if (diff === 0) return { text: 'Hoje', cls: 'text-yellow-400 font-medium' }
  if (diff === 1) return { text: 'Amanhã', cls: 'text-yellow-400' }
  return { text: prazo.slice(5).replace('-', '/'), cls: 'text-faint' }
}

// ── Summary card ───────────────────────────────────────────────────────────────

function SummaryCard({ label, count, accent, icon }: { label: string; count: number; accent: string; icon: React.ReactNode }) {
  return (
    <div className="bg-card border border-edge rounded-xl p-4 flex items-center gap-4"
      style={{ borderLeft: `3px solid ${accent}` }}>
      <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
        style={{ backgroundColor: accent + '15', color: accent }}>
        {icon}
      </div>
      <div>
        <p className="text-2xl font-bold text-ink">{count}</p>
        <p className="text-xs text-faint">{label}</p>
      </div>
    </div>
  )
}

// ── Week calendar ──────────────────────────────────────────────────────────────

function WeekCalendar({ tasksByDay, semanaInicio }: { tasksByDay: Record<string, number>; semanaInicio: string }) {
  const [selectedDay, setSelectedDay] = useState<string | null>(null)
  const hoje = new Date().toISOString().slice(0, 10)

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(semanaInicio + 'T12:00:00')
    d.setDate(d.getDate() + i)
    return {
      date: d.toISOString().slice(0, 10),
      label: DIAS_PT[d.getDay()],
      day:   d.getDate(),
    }
  })

  return (
    <div>
      <div className="grid grid-cols-7 gap-1.5">
        {days.map(d => {
          const count   = tasksByDay[d.date] ?? 0
          const isHoje  = d.date === hoje
          const isPast  = d.date < hoje
          const isSel   = selectedDay === d.date
          return (
            <button key={d.date} onClick={() => setSelectedDay(isSel ? null : d.date)}
              className={`flex flex-col items-center gap-1 py-2.5 rounded-xl border transition ${
                isHoje  ? 'border-accent bg-accent/10' :
                isSel   ? 'border-edge-strong bg-elevated' :
                'border-edge bg-card hover:bg-elevated'
              }`}>
              <span className={`text-[10px] font-medium uppercase tracking-wide ${isHoje ? 'text-accent' : 'text-faint'}`}>{d.label}</span>
              <span className={`text-sm font-bold ${isHoje ? 'text-accent' : isPast ? 'text-faint' : 'text-ink'}`}>{d.day}</span>
              {count > 0
                ? <span className="text-[9px] font-bold px-1.5 py-0.5 rounded-full text-white" style={{ backgroundColor: isHoje ? '#4f8ef7' : '#5a5a6a' }}>{count}</span>
                : <span className="h-3.5 w-3.5" />
              }
            </button>
          )
        })}
      </div>
    </div>
  )
}

// ── Area shortcuts ─────────────────────────────────────────────────────────────

function Shortcuts({ area }: { area: string }) {
  const common = [
    { href: '/tarefas', label: 'Ver Tarefas', icon: '✓' },
    { href: '/tarefas', label: 'Nova Tarefa', icon: '+', query: '?new=1' },
  ]
  const byArea: Record<string, Array<{ href: string; label: string; icon: string }>> = {
    Tráfego: [
      { href: '/clientes', label: 'Clientes', icon: '👥' },
      ...common,
    ],
    Design: [
      { href: '/mapas-mentais', label: 'Mapas Mentais', icon: '🗺' },
      ...common,
    ],
    Social: [
      { href: '/mapas-mentais', label: 'Mapas Mentais', icon: '🗺' },
      ...common,
    ],
    Head: [
      { href: '/clientes', label: 'Clientes', icon: '👥' },
      { href: '/tarefas', label: 'Tarefas', icon: '✓' },
      { href: '/mapas-mentais', label: 'Mapas', icon: '🗺' },
    ],
  }
  const links = byArea[area] ?? common

  return (
    <div className="flex flex-wrap gap-2">
      {links.map(l => (
        <Link key={l.href + l.label} href={l.href}
          className="flex items-center gap-2 px-4 py-2.5 bg-card border border-edge hover:border-edge-strong hover:bg-elevated text-sm font-medium text-ink rounded-xl transition">
          <span className="text-base">{l.icon}</span>
          {l.label}
        </Link>
      ))}
    </div>
  )
}

// ── Main component ─────────────────────────────────────────────────────────────

interface Props {
  profile:         Profile | null
  userArea:        string
  isHead:          boolean
  countAtrasadas:  number
  countHoje:       number
  countSemana:     number
  countConcluidas: number
  upcoming:        Tarefa[]
  tasksByDay:      Record<string, number>
  semanaInicio:    string
  membros:         MembroEquipe[]
}

export default function HomeClient({
  profile, userArea, isHead,
  countAtrasadas, countHoje, countSemana, countConcluidas,
  upcoming, tasksByDay, semanaInicio, membros,
}: Props) {
  const hoje      = new Date()
  const nomeUsuario = profile?.nome?.split(' ')[0] ?? 'usuário'
  const areaLabel = isHead ? 'Head — todas as áreas' : `Time de ${userArea}`
  const areaColor = COR_AREA[userArea] ?? '#9098a8'

  return (
    <div className="px-6 py-6 max-w-5xl">
      {/* ── Saudação ─────────────────────────────────────────────────────────── */}
      <div className="mb-7">
        <div className="flex items-center gap-3 mb-1">
          <h1 className="text-2xl font-bold text-ink">
            {saudacao()}, {nomeUsuario} 👋
          </h1>
          <span className="px-2.5 py-1 text-xs font-semibold text-white rounded-full"
            style={{ backgroundColor: areaColor }}>
            {userArea}
          </span>
        </div>
        <p className="text-sm text-faint">{fmtDataLonga(hoje)}</p>
      </div>

      {/* ── Summary cards ─────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-7">
        <SummaryCard label="Atrasadas" count={countAtrasadas} accent="#f87171" icon={
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
        }/>
        <SummaryCard label="Para hoje" count={countHoje} accent="#fbbf24" icon={
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
        }/>
        <SummaryCard label="Esta semana" count={countSemana} accent="#4f8ef7" icon={
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
        }/>
        <SummaryCard label="Concluídas na semana" count={countConcluidas} accent="#34d399" icon={
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
        }/>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* ── Left column: upcoming tasks ────────────────────────────────────── */}
        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-sm font-semibold text-dim uppercase tracking-wide">Próximas tarefas</h2>

          {upcoming.length === 0 ? (
            <div className="bg-card border border-edge rounded-xl py-12 text-center text-faint text-sm">
              Nenhuma tarefa pendente 🎉
            </div>
          ) : (
            <div className="space-y-2">
              {upcoming.map(t => {
                const { text: pText, cls: pCls } = prazoLabel(t.prazo)
                const statusCor = COR_STATUS[t.status] ?? '#5a5a6a'
                const areaCor   = t.area ? COR_AREA[t.area] : null
                return (
                  <Link key={t.id} href="/tarefas"
                    className="flex items-center gap-3 bg-card border border-edge hover:border-edge-strong hover:bg-elevated rounded-xl px-4 py-3 transition group">
                    {/* Status dot */}
                    <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: statusCor }} />

                    {/* Title + area */}
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-ink truncate">{t.titulo}</p>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-xs text-faint">{t.status}</span>
                        {areaCor && (
                          <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full text-white" style={{ backgroundColor: areaCor }}>
                            {t.area}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Prazo */}
                    <span className={`text-xs flex-shrink-0 ${pCls}`}>{pText}</span>

                    {/* Prioridade */}
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full text-white flex-shrink-0"
                      style={{ backgroundColor: COR_PRIORIDADE[t.prioridade] ?? '#5a5a6a' }}>
                      {t.prioridade[0]}
                    </span>
                  </Link>
                )
              })}
            </div>
          )}

          <Link href="/tarefas" className="block text-center text-xs text-faint hover:text-dim transition py-1">
            Ver todas as tarefas →
          </Link>
        </div>

        {/* ── Right column: calendar + shortcuts ─────────────────────────────── */}
        <div className="space-y-5">
          {/* Week calendar */}
          <div>
            <h2 className="text-sm font-semibold text-dim uppercase tracking-wide mb-3">Esta semana</h2>
            <WeekCalendar tasksByDay={tasksByDay} semanaInicio={semanaInicio} />
          </div>

          {/* Area shortcuts */}
          <div>
            <h2 className="text-sm font-semibold text-dim uppercase tracking-wide mb-3">Atalhos</h2>
            <Shortcuts area={userArea} />
          </div>
        </div>
      </div>
    </div>
  )
}
