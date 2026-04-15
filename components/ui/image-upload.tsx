'use client'

import { useState, useRef, useCallback } from 'react'
import { uploadImage, uploadImages, compressImage, validateImage, type ImageBucket } from '@/lib/storage'
import { Button } from './button'
import { useTranslation } from '@/lib/i18n'
import { X, ImageIcon, User, Camera } from 'lucide-react'

interface ImageUploadProps {
  bucket: ImageBucket
  userId: string
  onUpload: (urls: string[]) => void
  multiple?: boolean
  maxFiles?: number
  currentImages?: string[]
  onRemove?: (url: string) => void
  className?: string
  label?: string
  hint?: string
  compress?: boolean
}

export function ImageUpload({
  bucket,
  userId,
  onUpload,
  multiple = false,
  maxFiles = 5,
  currentImages = [],
  onRemove,
  className = '',
  label: labelProp,
  hint: hintProp,
  compress = true,
}: ImageUploadProps) {
  const { t } = useTranslation()
  const label = labelProp ?? t('upload.label')
  const hint = hintProp ?? t('upload.hint')
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dragActive, setDragActive] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const handleFiles = useCallback(
    async (files: FileList | null) => {
      if (!files || files.length === 0) return

      setError(null)
      setUploading(true)

      try {
        const fileArray = Array.from(files)
        const remainingSlots = maxFiles - currentImages.length
        const filesToProcess = fileArray.slice(0, multiple ? remainingSlots : 1)

        // Validate all files first
        for (const file of filesToProcess) {
          const validation = validateImage(file)
          if (!validation.valid) {
            setError(validation.error || 'Invalid file')
            setUploading(false)
            return
          }
        }

        // Compress if enabled
        const processedFiles = compress
          ? await Promise.all(filesToProcess.map((f) => compressImage(f)))
          : filesToProcess

        // Upload
        if (multiple) {
          const results = await uploadImages(processedFiles, bucket, userId, remainingSlots)
          const successfulUrls = results
            .filter((r) => !r.error && r.url)
            .map((r) => r.url)

          if (successfulUrls.length > 0) {
            onUpload(successfulUrls)
          }

          const failedCount = results.filter((r) => r.error).length
          if (failedCount > 0) {
            setError(t('upload.failedCount', { count: failedCount }))
          }
        } else {
          const result = await uploadImage(processedFiles[0], bucket, userId)
          if (result.error) {
            setError(result.error)
          } else if (result.url) {
            onUpload([result.url])
          }
        }
      } catch (err) {
        console.error('Upload error:', err)
        setError(t('upload.error'))
      } finally {
        setUploading(false)
        if (inputRef.current) {
          inputRef.current.value = ''
        }
      }
    },
    [bucket, userId, onUpload, multiple, maxFiles, currentImages.length, compress, t]
  )

  const handleDrag = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true)
    } else if (e.type === 'dragleave') {
      setDragActive(false)
    }
  }, [])

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      setDragActive(false)
      handleFiles(e.dataTransfer.files)
    },
    [handleFiles]
  )

  const canUploadMore = multiple ? currentImages.length < maxFiles : currentImages.length === 0

  return (
    <div className={className}>
      {label && (
        <label className="block text-sm font-medium text-gray-900 mb-2">
          {label}
          {multiple && maxFiles > 1 && (
            <span className="text-gray-500 font-normal ml-1">
              ({currentImages.length}/{maxFiles})
            </span>
          )}
        </label>
      )}

      {/* Current images */}
      {currentImages.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-3">
          {currentImages.map((url, index) => (
            <div key={index} className="relative group">
              <img
                src={url}
                alt={`Uploaded ${index + 1}`}
                className="w-20 h-20 object-cover rounded-xl border border-gray-200"
              />
              {onRemove && (
                <button
                  type="button"
                  onClick={() => onRemove(url)}
                  aria-label="Remove image"
                  className="absolute -top-2 -right-2 w-6 h-6 bg-red-500 text-white rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Upload area */}
      {canUploadMore && (
        <div
          onDragEnter={handleDrag}
          onDragLeave={handleDrag}
          onDragOver={handleDrag}
          onDrop={handleDrop}
          className={`
            relative border-2 border-dashed rounded-2xl p-8 text-center transition-all duration-300
            ${dragActive ? 'border-[#6c8aff] bg-[#6c8aff]/5' : 'border-gray-200 hover:border-gray-300'}
            ${uploading ? 'opacity-50 pointer-events-none' : 'cursor-pointer'}
            bg-white
          `}
          onClick={() => inputRef.current?.click()}
        >
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            multiple={multiple}
            onChange={(e) => handleFiles(e.target.files)}
            className="hidden"
          />

          <div className="flex flex-col items-center gap-3">
            {uploading ? (
              <>
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#6c8aff]"></div>
                <span className="text-sm text-gray-500">{t('upload.uploading')}</span>
              </>
            ) : (
              <>
                <ImageIcon size={40} className="text-gray-500" strokeWidth={1.5} aria-hidden="true" />
                <span className="text-sm text-gray-500">
                  {t('upload.dragOrClick')}
                </span>
                {hint && <span className="text-xs text-gray-600">{hint}</span>}
              </>
            )}
          </div>
        </div>
      )}

      {/* Error message */}
      {error && (
        <p className="mt-2 text-sm text-red-400">{error}</p>
      )}
    </div>
  )
}

// Lazy-load the cropper to keep bundle small
import dynamic from 'next/dynamic'
const ImageCropperLazy = dynamic(
  () => import('./image-cropper').then((mod) => ({ default: mod.ImageCropper })),
  { ssr: false, loading: () => (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-white" />
    </div>
  ) }
)

// Avatar upload component with crop
interface AvatarUploadProps {
  userId: string
  currentAvatar?: string | null
  onUpload: (url: string) => void
  size?: 'sm' | 'md' | 'lg'
}

export function AvatarUpload({
  userId,
  currentAvatar,
  onUpload,
  size = 'lg',
}: AvatarUploadProps) {
  const { t } = useTranslation()
  const [uploading, setUploading] = useState(false)
  const [cropSrc, setCropSrc] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  const sizeClasses = {
    sm: 'w-16 h-16',
    md: 'w-24 h-24',
    lg: 'w-32 h-32',
  }

  const handleFileSelect = (files: FileList | null) => {
    if (!files || files.length === 0) return

    const file = files[0]
    const validation = validateImage(file)
    if (!validation.valid) {
      alert(validation.error)
      return
    }

    // Show cropper
    const reader = new FileReader()
    reader.onload = () => {
      setCropSrc(reader.result as string)
    }
    reader.readAsDataURL(file)
  }

  const handleCropComplete = async (croppedFile: File) => {
    setCropSrc(null)
    setUploading(true)
    try {
      const compressed = await compressImage(croppedFile, 400, 0.9)
      const result = await uploadImage(compressed, 'avatars', userId)
      if (result.url) {
        onUpload(result.url)
      } else if (result.error) {
        alert(result.error)
      }
    } catch (err) {
      console.error('Avatar upload error:', err)
      alert(t('upload.error'))
    } finally {
      setUploading(false)
      if (inputRef.current) {
        inputRef.current.value = ''
      }
    }
  }

  const handleCropCancel = () => {
    setCropSrc(null)
    if (inputRef.current) {
      inputRef.current.value = ''
    }
  }

  return (
    <>
      <div className="relative inline-block">
        <div
          className={`${sizeClasses[size]} rounded-2xl overflow-hidden bg-[#f3f4f6] border-2 border-gray-200 cursor-pointer hover:border-[#6c8aff] transition-all duration-300`}
          onClick={() => inputRef.current?.click()}
        >
          {uploading ? (
            <div className="w-full h-full flex items-center justify-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#6c8aff]"></div>
            </div>
          ) : currentAvatar ? (
            <img src={currentAvatar} alt="Avatar" className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-gray-500">
              <User className="w-1/2 h-1/2" strokeWidth={1.5} />
            </div>
          )}
        </div>

        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => handleFileSelect(e.target.files)}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="absolute bottom-0 right-0 w-8 h-8 bg-gradient-to-br from-[#7b94ff] to-[#6c8aff] text-white rounded-xl flex items-center justify-center hover:shadow-[0_4px_12px_rgba(108,138,255,0.3)] transition-all duration-300"
        >
          <Camera size={16} />
        </button>
      </div>

      {cropSrc && (
        <ImageCropperLazy
          imageSrc={cropSrc}
          onCropComplete={handleCropComplete}
          onCancel={handleCropCancel}
        />
      )}
    </>
  )
}
