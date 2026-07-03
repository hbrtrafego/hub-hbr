'use client'

import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase'
import type { Profile } from '@/types/database'

interface HeaderProps {
  title: string
  profile?: Profile | null
}

export default function Header({ title, profile }: HeaderProps) {
  const router = useRouter()
  const supabase = createClient()

  async function handleLogout() {
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  const initials = profile?.nome
    ? profile.nome.split(' ').slice(0, 2).map(n => n[0]).join('').toUpperCase()
    : '?'

  return (
    <header className="h-14 bg-white border-b border-gray-200 flex items-center justify-between px-6">
      <h1 className="font-semibold text-gray-900 text-base">{title}</h1>

      <div className="flex items-center gap-3">
        {profile && (
          <div className="text-right hidden sm:block">
            <p className="text-sm font-medium text-gray-800">{profile.nome}</p>
            {profile.cargo && (
              <p className="text-xs text-gray-500">{profile.cargo}</p>
            )}
          </div>
        )}

        <div className="relative group">
          <button className="w-8 h-8 rounded-full bg-brand-600 text-white text-xs font-semibold flex items-center justify-center hover:bg-brand-700 transition">
            {initials}
          </button>
          <div className="absolute right-0 top-10 w-36 bg-white border border-gray-200 rounded-lg shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-50">
            <button
              onClick={handleLogout}
              className="w-full text-left px-4 py-2.5 text-sm text-red-600 hover:bg-gray-50 rounded-lg"
            >
              Sair
            </button>
          </div>
        </div>
      </div>
    </header>
  )
}
