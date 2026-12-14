import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { parseProduct, requireAdmin } from '@/lib/admin-server'

export async function POST(req: Request) {
  const denied = await requireAdmin()
  if (denied) return denied

  const input = parseProduct(await req.json().catch(() => null))
  if (typeof input === 'string') return NextResponse.json({ error: input }, { status: 400 })

  const { data, error } = await supabaseAdmin().from('products').insert(input).select().single()
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data)
}
