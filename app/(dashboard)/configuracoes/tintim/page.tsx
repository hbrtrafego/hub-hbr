import { redirect } from 'next/navigation'
import { createServerClient } from '@/lib/supabase-server'
import { createAdminClient } from '@/lib/supabase-admin'
import TintimConfigClient from './TintimConfigClient'

export const dynamic = 'force-dynamic'

export default async function TintimConfigPage() {
  const supabase = createServerClient()
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) redirect('/login')

  const admin = createAdminClient()
  const { data: integracoes } = await admin
    .from('tintim_integracoes')
    .select('*')
    .order('criado_em', { ascending: false }) as { data: any[] | null }

  return <TintimConfigClient integracoes={integracoes ?? []} />
}
