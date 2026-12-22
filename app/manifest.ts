import type { MetadataRoute } from 'next'
import { getPwaIconMetadata } from '@/lib/pwa-icon'

export const dynamic = 'force-dynamic'

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const icon = await getPwaIconMetadata()
  const iconUrl = `/api/pwa-icon?v=${icon.version}`

  return {
    id: '/',
    name: 'Sol y Luna | Quinta de alquiler',
    short_name: 'Sol y Luna',
    description: 'Un lugar para estar juntos. Consultá disponibilidad y reservá tu día especial.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#f8f8f4',
    theme_color: '#f8f8f4',
    icons: [
      {
        src: iconUrl,
        sizes: '192x192',
        type: icon.contentType,
        purpose: 'any',
      },
      {
        src: iconUrl,
        sizes: '512x512',
        type: icon.contentType,
        purpose: 'any',
      },
      {
        src: iconUrl,
        sizes: '512x512',
        type: icon.contentType,
        purpose: 'maskable',
      },
    ],
  }
}
