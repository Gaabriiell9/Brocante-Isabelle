import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase'
import { isAdmin } from '@/lib/session'

export const BUCKET = 'vide-dressing'
const PUBLIC_PREFIX = `/storage/v1/object/public/${BUCKET}/`

/** Renvoie une réponse 401 si la session admin n'est pas valide, sinon null. */
export async function requireAdmin(): Promise<NextResponse | null> {
  if (await isAdmin()) return null
  return NextResponse.json({ error: 'Non autorisé' }, { status: 401 })
}

/** Chemin dans le bucket à partir de l'URL publique (null si l'URL n'est pas une image du bucket). */
export function storagePath(url: string): string | null {
  if (typeof url !== 'string') return null
  const i = url.indexOf(PUBLIC_PREFIX)
  if (i === -1) return null
  const path = decodeURIComponent(url.slice(i + PUBLIC_PREFIX.length).split('?')[0])
  return path.startsWith('products/') && !path.includes('..') ? path : null
}

/** Garde uniquement les URLs d'images valides de notre bucket. */
export function cleanImages(input: unknown): string[] {
  if (!Array.isArray(input)) return []
  return input.filter((u): u is string => typeof u === 'string' && storagePath(u) !== null).slice(0, 20)
}

/**
 * Supprime du Storage les images données, sauf celles encore utilisées par un produit.
 * Ne lance jamais d'erreur : un échec laisse juste un fichier en trop.
 */
export async function removeUnusedImages(urls: string[], excludeProductId?: string) {
  const paths = Array.from(new Set(urls.map(storagePath).filter((p): p is string => !!p)))
  if (!paths.length) return
  const db = supabaseAdmin()
  let query = db.from('products').select('id, images')
  if (excludeProductId) query = query.neq('id', excludeProductId)
  const { data, error } = await query
  if (error) return
  const used = new Set(
    (data ?? []).flatMap((p: { images: string[] | null }) => (p.images ?? []).map(storagePath))
  )
  const toRemove = paths.filter((p) => !used.has(p))
  if (toRemove.length) await db.storage.from(BUCKET).remove(toRemove)
}

type ProductInput = {
  title: string
  description: string | null
  price: number
  size: string | null
  category_id: string | null
  status: 'available' | 'reserved' | 'sold'
  images: string[]
  whatsapp_number: string
}

/** Valide et nettoie les données d'un produit envoyées par l'admin. */
export function parseProduct(body: any): ProductInput | string {
  const title = typeof body?.title === 'string' ? body.title.trim() : ''
  const price = Number(body?.price)
  const status = body?.status
  if (!title) return 'Titre manquant'
  if (!Number.isFinite(price) || price < 0) return 'Prix invalide'
  if (!['available', 'reserved', 'sold'].includes(status)) return 'Statut invalide'
  const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)
  return {
    title: title.slice(0, 200),
    description: str(body?.description)?.slice(0, 5000) ?? null,
    price,
    size: str(body?.size)?.slice(0, 50) ?? null,
    category_id: str(body?.category_id),
    status,
    images: cleanImages(body?.images),
    whatsapp_number: str(body?.whatsapp_number) ?? '+594694264093',
  }
}
