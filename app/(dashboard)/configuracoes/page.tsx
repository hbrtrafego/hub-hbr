import { redirect } from 'next/navigation'
import { createServerClient } from '@/lib/supabase-server'
import ConfiguracoesClient from './ConfiguracoesClient'
import type { Profile } from '@/types/database'

export const dynamic = 'force-dynamic'

export default async function ConfiguracoesPage() {
  const supabase = createServerClient()

  const { data: { session } } = await supabase.auth.getSession()
  if (!session) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', session.user.id)
    .single() as { data: Profile | null; error: unknown }

  return (
    <ConfiguracoesClient
      profile={profile}
      email={session.user.email ?? ''}
    />
  )
}
