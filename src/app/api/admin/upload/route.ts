import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { BUCKET, removeUnusedImages, requireAdmin } from '@/lib/admin-server'

const ALLOWED_EXT = ['webp', 'jpg', 'jpeg', 'png', 'heic', 'heif', 'gif', 'avif']

// Donne à l'admin une URL d'upload signée, valable pour un seul fichier.
// Le bucket n'accepte plus d'upload anonyme.
export async function POST(req: Request) {
  const denied = await requireAdmin()
  if (denied) return denied

  const body = await req.json().catch(() => null)
  const ext = String(body?.ext ?? '').toLowerCase()
  if (!ALLOWED_EXT.includes(ext)) return NextResponse.json({ error: 'Format non autorisé' }, { status: 400 })

  const path = `products/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`
  const storage = supabaseAdmin().storage.from(BUCKET)
  const { data, error } = await storage.createSignedUploadUrl(path)
  if (error) return NextResponse.json({ error: error.message }, { status: 500 })

  return NextResponse.json({
    path: data.path,
    token: data.token,
    publicUrl: storage.getPublicUrl(data.path).data.publicUrl,
  })
}

// Supprime des photos envoyées mais finalement pas enregistrées (formulaire annulé, photo retirée).
// Les photos encore utilisées par un produit ne sont jamais supprimées.
export async function DELETE(req: Request) {
  const denied = await requireAdmin()
  if (denied) return denied

  const body = await req.json().catch(() => null)
  const urls = Array.isArray(body?.urls) ? body.urls.filter((u: unknown) => typeof u === 'string') : []
  await removeUnusedImages(urls.slice(0, 50))
  return NextResponse.json({ ok: true })
}
