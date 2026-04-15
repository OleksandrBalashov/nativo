import { createClient } from '@/lib/supabase/client'

export type ImageBucket = 'avatars' | 'portfolios' | 'requests' | 'reviews' | 'documents' | 'messages' | 'certificates' | 'portfolio-pairs'

export interface UploadResult {
  url: string
  path: string
  error?: string
}

const MAX_FILE_SIZE = 5 * 1024 * 1024 // 5MB
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']

/**
 * Validate image file before upload
 */
export function validateImage(file: File): { valid: boolean; error?: string } {
  if (!ALLOWED_TYPES.includes(file.type)) {
    return { valid: false, error: 'Дозволені формати: JPG, PNG, WebP, GIF' }
  }

  if (file.size > MAX_FILE_SIZE) {
    return { valid: false, error: 'Максимальний розмір файлу: 5MB' }
  }

  return { valid: true }
}

/**
 * Generate unique filename for upload
 */
function generateFileName(userId: string, originalName: string): string {
  const ext = originalName.split('.').pop()?.toLowerCase() || 'jpg'
  const timestamp = Date.now()
  const random = Math.random().toString(36).substring(2, 8)
  return `${userId}/${timestamp}-${random}.${ext}`
}

/**
 * Upload image to Supabase Storage
 */
export async function uploadImage(
  file: File,
  bucket: ImageBucket,
  userId: string
): Promise<UploadResult> {
  const validation = validateImage(file)
  if (!validation.valid) {
    return { url: '', path: '', error: validation.error }
  }

  const supabase = createClient()
  const fileName = generateFileName(userId, file.name)

  const { data, error } = await supabase.storage
    .from(bucket)
    .upload(fileName, file, {
      cacheControl: '3600',
      upsert: false,
    })

  if (error) {
    console.error('Upload error:', error)
    return { url: '', path: '', error: 'Помилка завантаження файлу' }
  }

  const { data: urlData } = supabase.storage
    .from(bucket)
    .getPublicUrl(data.path)

  return {
    url: urlData.publicUrl,
    path: data.path,
  }
}

/**
 * Upload multiple images
 */
export async function uploadImages(
  files: File[],
  bucket: ImageBucket,
  userId: string,
  maxFiles: number = 5
): Promise<UploadResult[]> {
  const filesToUpload = files.slice(0, maxFiles)
  const results = await Promise.all(
    filesToUpload.map((file) => uploadImage(file, bucket, userId))
  )
  return results
}

/**
 * Delete image from storage
 */
export async function deleteImage(
  path: string,
  bucket: ImageBucket
): Promise<{ success: boolean; error?: string }> {
  const supabase = createClient()

  const { error } = await supabase.storage.from(bucket).remove([path])

  if (error) {
    console.error('Delete error:', error)
    return { success: false, error: 'Помилка видалення файлу' }
  }

  return { success: true }
}

/**
 * Get public URL for an image path
 */
export function getImageUrl(path: string, bucket: ImageBucket): string {
  const supabase = createClient()
  const { data } = supabase.storage.from(bucket).getPublicUrl(path)
  return data.publicUrl
}

/**
 * Compress image before upload (client-side)
 */
export async function compressImage(
  file: File,
  maxWidth: number = 1200,
  quality: number = 0.8
): Promise<File> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')

    img.onload = () => {
      let { width, height } = img

      if (width > maxWidth) {
        height = (height * maxWidth) / width
        width = maxWidth
      }

      canvas.width = width
      canvas.height = height

      ctx?.drawImage(img, 0, 0, width, height)

      canvas.toBlob(
        (blob) => {
          if (blob) {
            const compressedFile = new File([blob], file.name, {
              type: 'image/jpeg',
              lastModified: Date.now(),
            })
            resolve(compressedFile)
          } else {
            resolve(file) // Return original if compression fails
          }
        },
        'image/jpeg',
        quality
      )
    }

    img.onerror = () => reject(new Error('Failed to load image'))
    img.src = URL.createObjectURL(file)
  })
}
