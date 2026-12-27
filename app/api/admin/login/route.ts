import { NextRequest, NextResponse } from 'next/server'
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_MAX_AGE,
  createAdminSessionToken,
  verifyAdminSessionToken,
} from '@/lib/admin-session'

export const dynamic = 'force-dynamic'

function loginResponse(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store, max-age=0, must-revalidate' },
  })
}

export async function POST(request: NextRequest) {
  let credentials: unknown
  try {
    credentials = await request.json()
  } catch {
    return loginResponse({ error: 'Solicitud inválida' }, 400)
  }

  if (
    typeof credentials !== 'object' ||
    credentials === null ||
    !('username' in credentials) ||
    !('password' in credentials) ||
    typeof credentials.username !== 'string' ||
    typeof credentials.password !== 'string'
  ) {
    return loginResponse({ error: 'Solicitud inválida' }, 400)
  }

  const expectedUser = process.env.ADMIN_USER || 'ADMIN'
  const expectedPassword = process.env.ADMIN_PASSWORD || 'Chaco8302026'
  if (credentials.username !== expectedUser || credentials.password !== expectedPassword) {
    return loginResponse({ error: 'Usuario o contraseña incorrectos' }, 401)
  }

  let token: string
  try {
    token = createAdminSessionToken()
  } catch (error) {
    console.error('Admin session signing is not configured', error)
    return loginResponse({ error: 'Autenticación no configurada' }, 500)
  }

  const response = loginResponse({ authenticated: true })
  response.cookies.set(ADMIN_SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: ADMIN_SESSION_MAX_AGE,
  })
  return response
}

export async function GET(request: NextRequest) {
  const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value
  return loginResponse({ authenticated: verifyAdminSessionToken(token) })
}
