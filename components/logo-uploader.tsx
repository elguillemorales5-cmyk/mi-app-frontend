'use client'

import { useRef, useState } from 'react'
import { ImagePlus, RotateCcw, Trash2 } from 'lucide-react'

type LogoUploaderProps = {
  value: string
  onChange: (value: string) => void | Promise<void>
  onError: (message: string) => void
  onReset: () => void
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

export function LogoUploader({ value, onChange, onError, onReset }: LogoUploaderProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [processing, setProcessing] = useState(false)

  const handleFile = async (file?: File) => {
    if (!file) return
    const isImage =
      file.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name)
    if (!isImage) {
      onError('Seleccioná un archivo de imagen')
      return
    }
    if (file.size > 25 * 1024 * 1024) {
      onError('El archivo debe pesar menos de 25 MB')
      return
    }

    setProcessing(true)
    try {
      await onChange(await resizeLogo(file))
    } catch (error) {
      console.error('Logo image processing failed', error)
      if (error instanceof Error && error.message === 'No se pudo reducir el logo a menos de 60 KB') {
        onError(error.message)
      } else {
        onError('No se pudo procesar la imagen')
      }
    } finally {
      setProcessing(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <div className="logo-uploader">
      <span className="logo-uploader-label">Logo de la quinta</span>
      <div className="logo-uploader-row">
        <div className="logo-preview">
          {value ? <img src={value} alt="Vista previa del logo" /> : <ImagePlus aria-hidden="true" />}
        </div>
        <div className="logo-uploader-controls">
          <button
            type="button"
            className="button button-outline logo-upload-button"
            disabled={processing}
            onClick={() => inputRef.current?.click()}
          >
            <ImagePlus size={16} />
            {processing ? 'Procesando…' : 'Subir logo desde PC'}
          </button>
          <input
            ref={inputRef}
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
            <button type="button" className="logo-text-button" onClick={onReset}>
              <RotateCcw size={14} /> Restaurar
            </button>
            {value && (
              <button type="button" className="logo-text-button" onClick={() => onChange('')}>
                <Trash2 size={14} /> Quitar
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
