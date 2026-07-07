import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@/lib/supabase-server'

export const dynamic = 'force-dynamic'

export async function GET(req: NextRequest, { params }: { params: { dashboardId: string } }) {
  const supabase = createServerClient()

  const [dashRes, vertsRes] = await Promise.all([
    (supabase.from('dashboards') as any).select('*').eq('id', params.dashboardId).single(),
    (supabase.from('verticais') as any).select('*').eq('dashboard_id', params.dashboardId).order('ordem', { ascending: true }),
  ])

  return NextResponse.json({
    dashboard: {
      id:                    dashRes.data?.id,
      titulo:                dashRes.data?.titulo,
      tem_meta:              dashRes.data?.tem_meta,
      tem_google:            dashRes.data?.tem_google,
      default_spreadsheet_id: dashRes.data?.default_spreadsheet_id,
    },
    verticais: (vertsRes.data ?? []).map((v: any) => ({
      nome:                  v.nome,
      slug:                  v.slug,
      meta_gid:              v.meta_gid,
      meta_spreadsheet_id:   v.meta_spreadsheet_id,
      meta_tags:             v.meta_tags,
      google_gids:           v.google_gids,
      google_spreadsheet_id: v.google_spreadsheet_id,
      leads_gid:             v.leads_gid,
      leads_spreadsheet_id:  v.leads_spreadsheet_id,
      leads_coluna_vertical: v.leads_coluna_vertical,
      leads_substring:       v.leads_substring,
    })),
  })
}
