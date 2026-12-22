'use client'

import { useEffect, useRef, useState } from 'react'
import { Download, X } from 'lucide-react'

type InstallChoice = { outcome: 'accepted' | 'dismissed'; platform: string }
type InstallPromptEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<InstallChoice>
}

export function InstallPrompt() {
  const promptEvent = useRef<InstallPromptEvent | null>(null)
  const [visible, setVisible] = useState(false)
  const [instructions, setInstructions] = useState(false)
  const [installable, setInstallable] = useState(false)

  useEffect(() => {
    const isInstalled =
      window.matchMedia('(display-mode: standalone)').matches ||
      ('standalone' in navigator && navigator.standalone === true)
    if (isInstalled) return

    const showTimer = window.setTimeout(() => setVisible(true), 700)
    const handleBeforeInstall = (event: Event) => {
      event.preventDefault()
      promptEvent.current = event as InstallPromptEvent
      setInstallable(true)
    }
    const handleInstalled = () => {
      setVisible(false)
      promptEvent.current = null
    }

    window.addEventListener('beforeinstallprompt', handleBeforeInstall)
    window.addEventListener('appinstalled', handleInstalled)
    return () => {
      window.clearTimeout(showTimer)
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall)
      window.removeEventListener('appinstalled', handleInstalled)
    }
  }, [])

  const install = async () => {
    const event = promptEvent.current
    if (!event) {
      setInstructions(true)
      return
    }

    try {
      await event.prompt()
      const choice = await event.userChoice
      promptEvent.current = null
      setInstallable(false)
      if (choice.outcome === 'accepted') setVisible(false)
    } catch (error) {
      console.error('App installation prompt failed', error)
      setInstructions(true)
    }
  }

  if (!visible) return null

  return (
    <aside className="install-prompt" aria-label="Instalar Sol y Luna">
      <button
        type="button"
        className="install-prompt-close"
        aria-label="Cerrar invitación de instalación"
        onClick={() => setVisible(false)}
      >
        <X size={17} />
      </button>
      <span className="install-prompt-icon">
        <Download size={19} />
      </span>
      <div className="install-prompt-copy">
        <strong>{instructions ? 'Instalá desde tu navegador' : 'Llevá Sol y Luna con vos'}</strong>
        <p>
          {instructions
            ? 'Abrí el menú del navegador y elegí “Instalar aplicación” o “Agregar a pantalla principal”.'
            : 'Agregá la app a tu pantalla de inicio para volver cuando quieras.'}
        </p>
        {!instructions && (
          <button type="button" className="install-prompt-action" onClick={() => void install()}>
            {installable ? 'Instalar app' : 'Cómo instalar'}
          </button>
        )}
      </div>
    </aside>
  )
}
