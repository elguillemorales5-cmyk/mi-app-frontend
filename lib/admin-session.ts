import { createHmac, timingSafeEqual } from 'node:crypto'

export const ADMIN_SESSION_COOKIE = 'admin_session'
export const ADMIN_SESSION_MAX_AGE = 60 * 60 * 8

function getSigningSecret() {
  const secret = process.env.ADMIN_SESSION_SECRET
  if (secret) return secret

  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (serviceRoleKey) {
    return createHmac('sha256', serviceRoleKey).update('admin-session-signing-key').digest()
  }

  throw new Error('ADMIN_SESSION_SECRET or SUPABASE_SERVICE_ROLE_KEY must be configured')
}

function sign(payload: string) {
  return createHmac('sha256', getSigningSecret()).update(payload).digest('base64url')
}

export function createAdminSessionToken() {
  const payload = Buffer.from(
    JSON.stringify({ expiresAt: Math.floor(Date.now() / 1000) + ADMIN_SESSION_MAX_AGE }),
  ).toString('base64url')

  return `${payload}.${sign(payload)}`
}

export function verifyAdminSessionToken(token?: string) {
  if (!token) return false

  try {
    const [payload, signature, ...extra] = token.split('.')
    if (!payload || !signature || extra.length > 0) return false

    const expected = Buffer.from(sign(payload), 'base64url')
    const actual = Buffer.from(signature, 'base64url')
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return false

    const data: unknown = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'))
    return (
      typeof data === 'object' &&
      data !== null &&
      'expiresAt' in data &&
      typeof data.expiresAt === 'number' &&
      data.expiresAt > Math.floor(Date.now() / 1000)
    )
  } catch {
    return false
  }
}
