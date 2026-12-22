import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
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
        src: '/pwa-icon.svg',
        sizes: '192x192',
        type: 'image/svg+xml',
        purpose: 'any',
      },
      {
        src: '/pwa-icon.svg',
        sizes: '512x512',
        type: 'image/svg+xml',
        purpose: 'maskable',
      },
    ],
  }
}
