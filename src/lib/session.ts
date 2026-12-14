import { createHmac, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'

export const COOKIE_NAME = 'admin_session'
export const MAX_AGE = 8 * 60 * 60 // 8h

// Clé de signature dérivée de secrets déjà présents côté serveur.
// Changer ADMIN_PASSWORD invalide automatiquement toutes les sessions.
function secret(): string {
  const pass = process.env.ADMIN_PASSWORD
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!pass || !key) throw new Error('ADMIN_PASSWORD ou SUPABASE_SERVICE_ROLE_KEY manquant')
  return `${pass}|${key}`
}

function sign(payload: string): string {
  return createHmac('sha256', secret()).update(payload).digest('base64url')
}

export function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a)
  const bb = Buffer.from(b)
  return ba.length === bb.length && timingSafeEqual(ba, bb)
}

export function createSessionToken(): string {
  const exp = String(Date.now() + MAX_AGE * 1000)
  return `${exp}.${sign(exp)}`
}

export function isValidSessionToken(token: string | undefined): boolean {
  if (!token) return false
  const [exp, sig] = token.split('.')
  if (!exp || !sig) return false
  if (!safeEqual(sig, sign(exp))) return false
  return Number(exp) > Date.now()
}

export async function isAdmin(): Promise<boolean> {
  const store = await cookies()
  return isValidSessionToken(store.get(COOKIE_NAME)?.value)
}
