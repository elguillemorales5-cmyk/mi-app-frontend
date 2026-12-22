import { createHash } from 'node:crypto'
import { NextResponse } from 'next/server'
import { getPwaIcon } from '@/lib/pwa-icon'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

export async function GET(request: Request) {
  const icon = await getPwaIcon()
  const etag = `"${createHash('sha256').update(icon.bytes).digest('hex')}"`
  const headers = {
    'Cache-Control': 'public, max-age=300, stale-while-revalidate=86400',
    'Content-Type': icon.contentType,
    ETag: etag,
  }

  if (request.headers.get('if-none-match') === etag) {
    return new NextResponse(null, { status: 304, headers })
  }

  return new NextResponse(new Uint8Array(icon.bytes), { headers })
}
