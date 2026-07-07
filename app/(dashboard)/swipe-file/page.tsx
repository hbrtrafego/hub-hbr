import { redirect } from 'next/navigation'
import { createServerClient } from '@/lib/supabase-server'
import SwipeFileClient from './SwipeFileClient'

export const dynamic = 'force-dynamic'

export interface SwipeFile {
  id: string
  titulo: string
  imagem_url: string
  pasta_origem: string | null
  nicho: string | null
  categoria: string
  tipo: 'Criativo' | 'Página'
  created_at: string
}

export default async function SwipeFilePage() {
  const supabase = createServerClient()
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) redirect('/login')

  const { data } = await (supabase.from('swipe_files') as any)
    .select('*')
    .order('created_at', { ascending: false })

  return <SwipeFileClient initialItems={(data ?? []) as SwipeFile[]} />
}
