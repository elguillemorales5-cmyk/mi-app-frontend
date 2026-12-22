import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from '@/lib/admin-session'

type AppState = Record<string, unknown>

const STATE_COLUMN_CANDIDATES = ['data', 'payload', 'content', 'state', 'value', 'config']
const STATE_FIELDS = new Set(['settings', 'amenities', 'bookings', 'notices', 'closed'])
const SYSTEM_COLUMNS = new Set(['id', 'created_at', 'updated_at'])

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

function isStateObject(value: unknown): value is AppState {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.keys(value).some((key) => STATE_FIELDS.has(key))
  )
}

function getStateColumn(record: Record<string, unknown>) {
  for (const column of STATE_COLUMN_CANDIDATES) {
    if (isStateObject(record[column])) return column
  }

  return Object.entries(record).find(
    ([column, value]) => !SYSTEM_COLUMNS.has(column) && isStateObject(value),
  )?.[0]
}

function getStoredState(record: Record<string, unknown> | null): AppState | null {
  if (!record) return null

  const stateColumn = getStateColumn(record)
  if (stateColumn) return record[stateColumn] as AppState

  const flatState = Object.fromEntries(
    Object.entries(record).filter(([column]) => !SYSTEM_COLUMNS.has(column)),
  )
  return Object.keys(flatState).length > 0 ? flatState : null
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

  const state = body.state as AppState

  try {
    const supabase = getSupabase()
    const { data: existingRow, error: readError } = await supabase
      .from('quinta_app_state')
      .select('*')
      .limit(1)
      .maybeSingle()

    if (readError) {
      console.error('Failed to read quinta state before saving', readError)
      return NextResponse.json({ error: 'No se pudo guardar el estado' }, { status: 500 })
    }

    const id = existingRow?.id ?? true
    const stateColumn = existingRow ? getStateColumn(existingRow) : undefined
    const rowsToSave: Record<string, unknown>[] = stateColumn
      ? [{ id, [stateColumn]: body.state }]
      : existingRow
        ? [
            {
              id,
              ...Object.fromEntries(
                Object.keys(existingRow)
                  .filter((column) => !SYSTEM_COLUMNS.has(column) && column in state)
                  .map((column) => [column, state[column]]),
              ),
            },
          ]
        : STATE_COLUMN_CANDIDATES.map((column) => ({ id, [column]: state }))

    let saveError: { code?: string; message?: string } | null = null
    let saved = false
    for (const row of rowsToSave) {
      const { error } = await supabase
        .from('quinta_app_state')
        .upsert(row, { onConflict: 'id' })

      if (!error) {
        saved = true
        break
      }

      saveError = error
      if (!existingRow && error.code === 'PGRST204') continue
      break
    }

    if (!saved) {
      console.error('Failed to save quinta state', saveError)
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
