import { NextRequest, NextResponse } from 'next/server'
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_MAX_AGE,
  createAdminSessionToken,
  verifyAdminSessionToken,
} from '@/lib/admin-session'

export async function POST(request: NextRequest) {
  let credentials: unknown
  try {
    credentials = await request.json()
  } catch {
    return NextResponse.json({ error: 'Solicitud inválida' }, { status: 400 })
  }

  if (
    typeof credentials !== 'object' ||
    credentials === null ||
    !('username' in credentials) ||
    !('password' in credentials) ||
    typeof credentials.username !== 'string' ||
    typeof credentials.password !== 'string'
  ) {
    return NextResponse.json({ error: 'Solicitud inválida' }, { status: 400 })
  }

  const expectedUser = process.env.ADMIN_USER || 'ADMIN'
  const expectedPassword = process.env.ADMIN_PASSWORD || 'Chaco8302026'
  if (credentials.username !== expectedUser || credentials.password !== expectedPassword) {
    return NextResponse.json({ error: 'Usuario o contraseña incorrectos' }, { status: 401 })
  }

  let token: string
  try {
    token = createAdminSessionToken()
  } catch (error) {
    console.error('Admin session signing is not configured', error)
    return NextResponse.json({ error: 'Autenticación no configurada' }, { status: 500 })
  }

  const response = NextResponse.json({ authenticated: true })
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
  if (!verifyAdminSessionToken(token)) {
    return NextResponse.json({ authenticated: false }, { status: 401 })
  }
  return NextResponse.json({ authenticated: true })
}
