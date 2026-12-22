'use client'

import { useRef, useState } from 'react'
import { ImagePlus, RotateCcw, Trash2 } from 'lucide-react'

type LogoUploaderProps = {
  value: string
  scale: number
  offsetX: number
  offsetY: number
  onChange: (value: string) => void | Promise<void>
  onLayoutChange: (layout: { logoScale: number; logoOffsetX: number; logoOffsetY: number }) => void
  onRemove: () => void | Promise<void>
  onReset: () => void | Promise<void>
  onError: (message: string) => void
}

function resizeLogo(file: File) {
  return new Promise<string>((resolve, reject) => {
    const image = new Image()
    const objectUrl = URL.createObjectURL(file)

    image.onload = () => {
      URL.revokeObjectURL(objectUrl)
      try {
        const sourceSize = Math.max(image.naturalWidth, image.naturalHeight)
        const canvas = document.createElement('canvas')
        for (const maxDimension of [320, 288, 256, 224, 192, 160, 128, 96, 64]) {
          const scale = Math.min(1, maxDimension / sourceSize)
          canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
          canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
          const context = canvas.getContext('2d')

          if (!context) throw new Error('No se pudo procesar la imagen')

          context.fillStyle = '#fff'
          context.fillRect(0, 0, canvas.width, canvas.height)
          context.drawImage(image, 0, 0, canvas.width, canvas.height)

          for (const quality of [0.75, 0.65, 0.55, 0.45, 0.35]) {
            const dataUrl = canvas.toDataURL('image/jpeg', quality)
            if (dataUrl.length < 60 * 1024) {
              resolve(dataUrl)
              return
            }
          }
        }

        throw new Error('No se pudo reducir el logo a menos de 60 KB')
      } catch (error) {
        reject(error)
      }
    }

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl)
      reject(new Error('No se pudo abrir la imagen'))
    }

    image.src = objectUrl
  })
}

export function LogoUploader({
  value,
  scale,
  offsetX,
  offsetY,
  onChange,
  onLayoutChange,
  onRemove,
  onReset,
  onError,
}: LogoUploaderProps) {
  const logoInputRef = useRef<HTMLInputElement>(null)
  const [processing, setProcessing] = useState(false)
  const [message, setMessage] = useState('')
  const [hasError, setHasError] = useState(false)

  const runAction = async (action: () => void | Promise<void>, successMessage: string) => {
    setMessage('')
    setHasError(false)
    try {
      await action()
      setMessage(successMessage)
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'No se pudo guardar el logo'
      setMessage(errorMessage)
      setHasError(true)
      onError(errorMessage)
    }
  }

  const handleFile = async (file?: File) => {
    if (!file) return
    const isImage =
      file.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name)
    if (!isImage) {
      setMessage('Seleccioná un archivo de imagen')
      setHasError(true)
      onError('Seleccioná un archivo de imagen')
      return
    }
    if (file.size > 25 * 1024 * 1024) {
      setMessage('El archivo debe pesar menos de 25 MB')
      setHasError(true)
      onError('El archivo debe pesar menos de 25 MB')
      return
    }

    setProcessing(true)
    setMessage('')
    setHasError(false)
    try {
      await onChange(await resizeLogo(file))
      setMessage('Logo guardado correctamente')
    } catch (error) {
      console.error('Logo image processing failed', error)
      const errorMessage =
        error instanceof Error ? error.message : 'No se pudo procesar ni guardar el logo'
      setMessage(errorMessage)
      setHasError(true)
      onError(errorMessage)
    } finally {
      setProcessing(false)
      if (logoInputRef.current) logoInputRef.current.value = ''
    }
  }

  const logoTransform = `translate(${offsetX}%, ${offsetY}%) scale(${scale})`

  return (
    <div className="logo-uploader">
      <span className="logo-uploader-label">Logo de la quinta</span>
      <div className="logo-uploader-row">
        <div className="logo-preview">
          {value ? (
            <img
              src={value}
              alt="Vista previa del logo"
              style={{ transform: logoTransform }}
            />
          ) : (
            <ImagePlus aria-hidden="true" />
          )}
        </div>
        <div className="logo-uploader-controls">
          <button
            type="button"
            className="button button-outline logo-upload-button"
            disabled={processing}
            onClick={() => logoInputRef.current?.click()}
          >
            <ImagePlus size={16} />
            {processing ? 'Procesando…' : 'Subir logo desde PC'}
          </button>
          <input
            ref={logoInputRef}
            className="logo-file-input"
            type="file"
            accept="image/jpeg,image/jpg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
            disabled={processing}
            onChange={(event) => {
              const file = event.currentTarget.files?.[0]
              event.currentTarget.value = ''
              void handleFile(file)
            }}
          />
          <div className="logo-secondary-actions">
            <button
              type="button"
              className="logo-text-button"
              onClick={() => void runAction(onReset, 'Logo y encuadre restaurados')}
            >
              <RotateCcw size={14} /> Restaurar
            </button>
            <button
              type="button"
              className="logo-text-button"
              disabled={!value}
              onClick={() => void runAction(onRemove, 'Logo quitado')}
            >
              <Trash2 size={14} /> Quitar
            </button>
          </div>
        </div>
      </div>
      <div className="logo-framing-controls">
        <label>
          <span>Zoom <output>{scale.toFixed(1)}×</output></span>
          <input
            type="range"
            min="0.6"
            max="2"
            step="0.1"
            value={scale}
            onChange={(event) =>
              onLayoutChange({
                logoScale: Number(event.target.value),
                logoOffsetX: offsetX,
                logoOffsetY: offsetY,
              })
            }
          />
        </label>
        <label>
          <span>Horizontal <output>{offsetX}%</output></span>
          <input
            type="range"
            min="-50"
            max="50"
            step="1"
            value={offsetX}
            onChange={(event) =>
              onLayoutChange({
                logoScale: scale,
                logoOffsetX: Number(event.target.value),
                logoOffsetY: offsetY,
              })
            }
          />
        </label>
        <label>
          <span>Vertical <output>{offsetY}%</output></span>
          <input
            type="range"
            min="-50"
            max="50"
            step="1"
            value={offsetY}
            onChange={(event) =>
              onLayoutChange({
                logoScale: scale,
                logoOffsetX: offsetX,
                logoOffsetY: Number(event.target.value),
              })
            }
          />
        </label>
      </div>
      {message && (
        <p
          className="logo-upload-message"
          role={hasError ? 'alert' : 'status'}
          aria-live={hasError ? 'assertive' : 'polite'}
        >
          {message}
        </p>
      )}
    </div>
  )
}
