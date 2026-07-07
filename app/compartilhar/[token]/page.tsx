import { createClient } from '@supabase/supabase-js'
import { unstable_noStore as noStore } from 'next/cache'
import Image from 'next/image'
import PublicDashboardClient from './PublicDashboardClient'
import type { Dashboard, Vertical } from '@/types/index'

export const dynamic = 'force-dynamic'

// Anon Supabase client — cache: 'no-store' garante que revogação seja imediata
// sem cache interno do Next.js/Vercel entre a DB e a página pública
function anonClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: {
        // Disable any fetch-level caching so token revocation takes effect immediately
        fetch: (url: RequestInfo | URL, init?: RequestInit) =>
          fetch(url, { ...init, cache: 'no-store' }),
      },
    }
  )
}

export default async function CompartilharPage({ params }: { params: { token: string } }) {
  noStore() // belt-and-suspenders: opt out of ALL Next.js data cache for this render
  const supabase = anonClient()

  // Validate token — only clients WITH a share_token are readable by anon
  const { data: cliente } = await supabase
    .from('clientes')
    .select('id, nome, nicho')
    .eq('share_token', params.token)
    .single()

  if (!cliente) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--canvas)' }}>
        <div className="text-center space-y-3">
          <p className="text-2xl">🔒</p>
          <h1 className="text-lg font-semibold text-ink">Link inválido ou expirado</h1>
          <p className="text-sm text-faint max-w-xs">Este link não existe ou o acesso foi revogado. Entre em contato com a agência.</p>
        </div>
      </div>
    )
  }

  // Fetch dashboards + verticais for this client
  const { data: dashboardsData } = await supabase
    .from('dashboards')
    .select('*')
    .eq('cliente_id', cliente.id)
    .order('created_at', { ascending: false })

  const dashboards: Dashboard[] = dashboardsData ?? []

  let verticaisMap: Record<string, Vertical[]> = {}
  if (dashboards.length > 0) {
    const ids = dashboards.map(d => d.id)
    const { data: vertsData } = await supabase
      .from('verticais')
      .select('*')
      .in('dashboard_id', ids)
      .order('ordem', { ascending: true })

    const verts: Vertical[] = vertsData ?? []
    verticaisMap = ids.reduce((acc: Record<string, Vertical[]>, id: string) => {
      acc[id] = verts.filter((v: Vertical) => v.dashboard_id === id)
      return acc
    }, {})
  }

  return (
    <div className="min-h-screen" style={{ background: 'var(--canvas)', color: 'var(--ink)' }}>
      {/* Header */}
      <div className="border-b px-6 py-3 flex items-center justify-between flex-shrink-0"
        style={{ borderColor: 'var(--edge)', background: 'var(--card)' }}>
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded-lg overflow-hidden bg-[#1e1e1e]">
            <Image src="/logo.jpg" alt="HEBR" width={28} height={28} className="w-full h-full object-cover" />
          </div>
          <span className="text-sm font-semibold text-ink">HEBR Agency</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-ink">{cliente.nome}</span>
          <span className="text-xs px-2 py-0.5 rounded-full border text-faint"
            style={{ borderColor: 'var(--edge)' }}>
            Somente leitura
          </span>
        </div>
      </div>

      {/* Content */}
      <div className="px-6 py-6">
        {dashboards.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-faint text-sm">Nenhum dashboard configurado.</p>
          </div>
        ) : (
          <PublicDashboardClient
            clienteNome={cliente.nome}
            dashboards={dashboards}
            verticaisMap={verticaisMap}
          />
        )}
      </div>
    </div>
  )
}
