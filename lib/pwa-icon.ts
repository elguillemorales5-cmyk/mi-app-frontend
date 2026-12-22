import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { createClient } from '@supabase/supabase-js'

const STATE_COLUMNS = ['data', 'payload', 'content', 'state', 'value', 'config']
const DEFAULT_VERSION = 'default-v1'

type PwaIcon = {
  bytes: Buffer
  contentType: string
  version: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

async function getLogoData() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://wgrfdhpvwtxwbgixcrpn.supabase.co'
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!serviceRoleKey) return null

  const supabase = createClient(url, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
  const { data: row, error } = await supabase
    .from('quinta_app_state')
    .select('*')
    .limit(1)
    .maybeSingle()

  if (error) throw error
  if (!isRecord(row)) return null

  const stateColumn = STATE_COLUMNS.find((column) => isRecord(row[column]))
  const state = stateColumn ? row[stateColumn] : row
  if (!isRecord(state)) return null

  const settings = isRecord(state.settings)
    ? state.settings
    : isRecord(row.settings)
      ? row.settings
      : null
  const logo = settings?.logo ?? state.logo ?? row.logo
  return typeof logo === 'string' && logo.startsWith('data:image/') ? logo : null
}

function decodeImageDataUrl(dataUrl: string) {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+)(;base64)?,([\s\S]*)$/.exec(dataUrl)
  if (!match) return null

  try {
    const contentType = match[1].toLowerCase()
    const bytes = match[2]
      ? Buffer.from(match[3], 'base64')
      : Buffer.from(decodeURIComponent(match[3]))
    if (bytes.length === 0) return null
    return { bytes, contentType }
  } catch {
    return null
  }
}

export async function getPwaIconMetadata() {
  try {
    const logo = await getLogoData()
    const image = logo ? decodeImageDataUrl(logo) : null
    if (image && logo) {
      return {
        version: createHash('sha256').update(logo).digest('hex').slice(0, 16),
        contentType: image.contentType,
      }
    }
  } catch (error) {
    console.error('Failed to determine PWA icon metadata', error)
  }

  return { version: DEFAULT_VERSION, contentType: 'image/svg+xml' }
}

export async function getPwaIcon(): Promise<PwaIcon> {
  try {
    const logo = await getLogoData()
    const image = logo ? decodeImageDataUrl(logo) : null
    if (image && logo) {
      return {
        ...image,
        version: createHash('sha256').update(logo).digest('hex').slice(0, 16),
      }
    }
  } catch (error) {
    console.error('Failed to load PWA icon from Supabase', error)
  }

  const bytes = await readFile(join(process.cwd(), 'public', 'pwa-icon.svg'))
  return { bytes, contentType: 'image/svg+xml', version: DEFAULT_VERSION }
}
