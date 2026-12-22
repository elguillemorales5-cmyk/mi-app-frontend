import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from '@/lib/admin-session'

type AppState = Record<string, unknown>

function getSupabase() {
  const url =
    process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://wgrfdhpvwtxwbgixcrpn.supabase.co'
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !serviceRoleKey) {
    throw new Error('Supabase server configuration is missing')
  }

  return createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

function getStoredState(record: Record<string, unknown> | null) {
  if (!record) return null
  const state = record.state ?? record.data
  return typeof state === 'object' && state !== null && !Array.isArray(state)
    ? (state as AppState)
    : null
}

function getPublicState(state: AppState): AppState {
  const bookings = Array.isArray(state.bookings) ? state.bookings : []

  return {
    settings: state.settings,
    amenities: Array.isArray(state.amenities) ? state.amenities : [],
    bookings: bookings.map((booking) => {
      if (typeof booking !== 'object' || booking === null) return booking
      const { id, date, turn, status } = booking as Record<string, unknown>
      return {
        id,
        date,
        turn,
        status,
        price: 0,
        deposit: 0,
        name: '',
        phone: '',
        note: '',
        createdAt: '',
      }
    }),
    notices: [],
    closed: [],
  }
}

function hasAdminSession(request: NextRequest) {
  return verifyAdminSessionToken(request.cookies.get(ADMIN_SESSION_COOKIE)?.value)
}

export async function GET(request: NextRequest) {
  try {
    const supabase = getSupabase()
    const { data: record, error } = await supabase
      .from('quinta_app_state')
      .select('*')
      .limit(1)
      .maybeSingle()

    if (error) {
      console.error('Failed to read quinta state', error)
      return NextResponse.json({ error: 'No se pudo cargar el estado' }, { status: 500 })
    }

    const state = getStoredState(record)
    if (!state) return NextResponse.json({ state: null })

    return NextResponse.json({
      state: hasAdminSession(request) ? state : getPublicState(state),
    })
  } catch (error) {
    console.error('Supabase state read is not configured', error)
    return NextResponse.json({ error: 'No se pudo cargar el estado' }, { status: 500 })
  }
}

async function saveState(request: NextRequest) {
  if (!hasAdminSession(request)) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return NextResponse.json({ error: 'Solicitud inválida' }, { status: 400 })
  }

  if (
    typeof body !== 'object' ||
    body === null ||
    !('state' in body) ||
    typeof body.state !== 'object' ||
    body.state === null ||
    Array.isArray(body.state)
  ) {
    return NextResponse.json({ error: 'Estado inválido' }, { status: 400 })
  }

  try {
    const supabase = getSupabase()
    const { data: existingRow, error: readError } = await supabase
      .from('quinta_app_state')
      .select('id')
      .limit(1)
      .maybeSingle()

    if (readError) {
      console.error('Failed to read quinta state before saving', readError)
      return NextResponse.json({ error: 'No se pudo guardar el estado' }, { status: 500 })
    }

    const { error } = await supabase
      .from('quinta_app_state')
      .upsert({ id: existingRow?.id ?? true, state: body.state }, { onConflict: 'id' })

    if (error) {
      console.error('Failed to save quinta state', error)
      return NextResponse.json({ error: 'No se pudo guardar el estado' }, { status: 500 })
    }

    return NextResponse.json({ saved: true })
  } catch (error) {
    console.error('Supabase state save is not configured', error)
    return NextResponse.json({ error: 'No se pudo guardar el estado' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  return saveState(request)
}

export async function PUT(request: NextRequest) {
  return saveState(request)
}
