import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { requireAdmin } from '@/lib/admin-server'

export async function DELETE(_req: Request, { params }: { params: { id: string } }) {
  const denied = await requireAdmin()
  if (denied) return denied

  const db = supabaseAdmin()
  const { count } = await db
    .from('products')
    .select('*', { count: 'exact', head: true })
    .eq('category_id', params.id)
  if (count && count > 0) {
    return NextResponse.json(
      { error: `Impossible : ${count} article(s) utilisent cette catégorie. Retire-les d'abord.` },
      { status: 409 }
    )
  }

  const { error } = await db.from('categories').delete().eq('id', params.id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json({ ok: true })
}
