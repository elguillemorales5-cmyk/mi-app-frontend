import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { isDeepStrictEqual } from 'node:util'
import { ADMIN_SESSION_COOKIE, verifyAdminSessionToken } from '@/lib/admin-session'

export const dynamic = 'force-dynamic'
export const revalidate = 0

type AppState = Record<string, unknown>

const STATE_COLUMN_CANDIDATES = ['data', 'payload', 'content', 'state', 'value', 'config']
const STATE_FIELDS = new Set(['settings', 'amenities', 'bookings', 'notices', 'closed'])
const SYSTEM_COLUMNS = new Set(['id', 'created_at', 'updated_at'])

function stateResponse(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store, max-age=0, must-revalidate' },
  })
}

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

async function getLatestStateRecord(supabase: ReturnType<typeof getSupabase>) {
  const withUpdatedAt = await supabase
    .from('quinta_app_state')
    .select('*')
    .order('updated_at', { ascending: false, nullsFirst: false })
    .order('id', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (!withUpdatedAt.error || !['42703', 'PGRST204'].includes(withUpdatedAt.error.code ?? '')) {
    return withUpdatedAt
  }

  return supabase
    .from('quinta_app_state')
    .select('*')
    .order('id', { ascending: false })
    .limit(1)
    .maybeSingle()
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
    const { data: record, error } = await getLatestStateRecord(supabase)

    if (error) {
      console.error('Failed to read quinta state', error)
      return stateResponse({ error: 'No se pudo cargar el estado' }, 500)
    }

    const state = getStoredState(record)
    if (!state) return stateResponse({ state: null })

    return stateResponse({
      state: hasAdminSession(request) ? state : getPublicState(state),
    })
  } catch (error) {
    console.error('Supabase state read is not configured', error)
    return stateResponse({ error: 'No se pudo cargar el estado' }, 500)
  }
}

async function saveState(request: NextRequest) {
  if (!hasAdminSession(request)) {
    return stateResponse({ error: 'No autorizado' }, 401)
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return stateResponse({ error: 'Solicitud inválida' }, 400)
  }

  if (
    typeof body !== 'object' ||
    body === null ||
    !('state' in body) ||
    typeof body.state !== 'object' ||
    body.state === null ||
    Array.isArray(body.state)
  ) {
    return stateResponse({ error: 'Estado inválido' }, 400)
  }

  const state = body.state as AppState
  if ('bookings' in state && !Array.isArray(state.bookings)) {
    return stateResponse({ error: 'La lista de reservas debe ser un array' }, 400)
  }

  try {
    const supabase = getSupabase()
    const { data: existingRow, error: readError } = await getLatestStateRecord(supabase)

    if (readError) {
      console.error('Failed to read quinta state before saving', readError)
      return stateResponse({ error: 'No se pudo guardar el estado' }, 500)
    }

    const stateToSave = { ...(getStoredState(existingRow) ?? {}), ...state }
    const id = existingRow?.id ?? true
    const stateColumn = existingRow ? getStateColumn(existingRow) : undefined
    const rowsToSave: Record<string, unknown>[] = stateColumn
      ? [{ id, [stateColumn]: stateToSave }]
      : existingRow
        ? [
            {
              id,
              ...Object.fromEntries(
                Object.keys(existingRow)
                  .filter((column) => !SYSTEM_COLUMNS.has(column) && column in stateToSave)
                  .map((column) => [column, stateToSave[column]]),
              ),
            },
          ]
        : STATE_COLUMN_CANDIDATES.map((column) => ({ id, [column]: stateToSave }))

    let saveError: { code?: string; message?: string } | null = null
    let saved = false
    let savedRecord: Record<string, unknown> | null = null
    for (const row of rowsToSave) {
      const { data: record, error } = await supabase
        .from('quinta_app_state')
        .upsert(row, { onConflict: 'id' })
        .select('*')
        .maybeSingle()

      if (!error) {
        saved = true
        savedRecord = record
        break
      }

      let candidateError = error
      if (!existingRow && row.id === true && ['22P02', '42804'].includes(error.code ?? '')) {
        const rowWithoutId = Object.fromEntries(
          Object.entries(row).filter(([column]) => column !== 'id'),
        )
        const { data: defaultIdRecord, error: defaultIdError } = await supabase
          .from('quinta_app_state')
          .upsert(rowWithoutId, { onConflict: 'id' })
          .select('*')
          .maybeSingle()

        if (!defaultIdError) {
          saved = true
          savedRecord = defaultIdRecord
          break
        }

        candidateError = defaultIdError
      }

      saveError = candidateError
      if (!existingRow && candidateError.code === 'PGRST204') continue
      break
    }

    if (!saved) {
      console.error('Failed to save quinta state', saveError)
      return stateResponse({ error: 'No se pudo guardar el estado' }, 500)
    }

    const savedState = getStoredState(savedRecord)
    if (!savedState) {
      console.error('Supabase upsert did not return the saved quinta state')
      return stateResponse({ error: 'No se pudo verificar el estado guardado' }, 500)
    }

    if (
      'bookings' in state &&
      !isDeepStrictEqual(savedState.bookings, stateToSave.bookings)
    ) {
      console.error('Persisted booking list differs from the submitted state')
      return stateResponse({ error: 'No se pudieron guardar las reservas enviadas' }, 500)
    }

    return stateResponse({ ok: true, state: savedState })
  } catch (error) {
    console.error('Supabase state save is not configured', error)
    return stateResponse({ error: 'No se pudo guardar el estado' }, 500)
  }
}

export async function POST(request: NextRequest) {
  return saveState(request)
}

export async function PUT(request: NextRequest) {
  return saveState(request)
}
