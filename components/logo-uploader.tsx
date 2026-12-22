'use client'

import { useRef, useState } from 'react'
import { ImagePlus, RotateCcw, Trash2 } from 'lucide-react'

type LogoUploaderProps = {
  value: string
  onChange: (value: string) => void
  onError: (message: string) => void
  onReset: () => void
}

function resizeLogo(file: File) {
  return new Promise<string>((resolve, reject) => {
    const image = new Image()
    const objectUrl = URL.createObjectURL(file)

    image.onload = () => {
      URL.revokeObjectURL(objectUrl)
      const scale = Math.min(1, 400 / Math.max(image.naturalWidth, image.naturalHeight))
      const canvas = document.createElement('canvas')
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
      const context = canvas.getContext('2d')

      if (!context) {
        reject(new Error('No se pudo procesar la imagen'))
        return
      }

      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      resolve(canvas.toDataURL('image/webp', 0.8))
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
    if (!file.type.startsWith('image/')) {
      onError('Seleccioná un archivo de imagen')
      return
    }
    if (file.size > 10 * 1024 * 1024) {
      onError('El archivo debe pesar menos de 10 MB')
      return
    }

    setProcessing(true)
    try {
      onChange(await resizeLogo(file))
    } catch (error) {
      console.error('Logo image processing failed', error)
      onError('No se pudo procesar la imagen')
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
          <label className="button button-outline logo-upload-button">
            <ImagePlus size={16} />
            {processing ? 'Procesando…' : 'Subir logo desde PC'}
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              disabled={processing}
              onChange={(event) => void handleFile(event.target.files?.[0])}
            />
          </label>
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
      <label className="logo-url-field">
        O usar una URL
        <input
          type="url"
          value={value.startsWith('data:') ? '' : value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="https://..."
        />
      </label>
    </div>
  )
}
