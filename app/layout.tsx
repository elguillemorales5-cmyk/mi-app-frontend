import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { getPwaIconMetadata } from '@/lib/pwa-icon'
import { InstallPrompt } from '../components/install-prompt'
import '../globals.css'
import '../calendar-enhancements.css'

export async function generateMetadata(): Promise<Metadata> {
  const icon = await getPwaIconMetadata()
  const iconUrl = `/api/pwa-icon?v=${icon.version}`

  return {
    title: 'Sol y Luna | Quinta de alquiler',
    description: 'Un lugar para estar juntos. Consultá disponibilidad y reservá tu día especial en Sol y Luna.',
    generator: 'v0.app',
    icons: {
      icon: [{ url: iconUrl, type: icon.contentType }],
      apple: [{ url: iconUrl, sizes: '180x180', type: icon.contentType }],
    },
  }
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#f8f8f4',
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className="bg-background">
      <body className="font-sans antialiased">
        {children}
        <InstallPrompt />
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
