import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { parseProduct, removeUnusedImages, requireAdmin } from '@/lib/admin-server'

type Ctx = { params: { id: string } }

export async function PATCH(req: Request, { params }: Ctx) {
  const denied = await requireAdmin()
  if (denied) return denied

  const input = parseProduct(await req.json().catch(() => null))
  if (typeof input === 'string') return NextResponse.json({ error: input }, { status: 400 })

  const db = supabaseAdmin()
  const { data: before } = await db.from('products').select('images').eq('id', params.id).single()

  const { data, error } = await db.from('products').update(input).eq('id', params.id).select().single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  // Photos retirées du produit : on libère la place dans le Storage
  const removed = (before?.images ?? []).filter((u: string) => !input.images.includes(u))
  await removeUnusedImages(removed)

  return NextResponse.json(data)
}

export async function DELETE(_req: Request, { params }: Ctx) {
  const denied = await requireAdmin()
  if (denied) return denied

  const db = supabaseAdmin()
  const { data: before } = await db.from('products').select('images').eq('id', params.id).single()

  const { error } = await db.from('products').delete().eq('id', params.id)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  await removeUnusedImages(before?.images ?? [])
  return NextResponse.json({ ok: true })
}
