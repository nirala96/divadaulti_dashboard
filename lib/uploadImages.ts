// Shared client-side image upload: shrinks big photos, then POSTs to /api/upload.

// Phone photos can be 5-15 MB; Cloudinary's plan rejects files over 10 MB
// and big uploads are slow on mobile data. Shrink large images in the
// browser first (max 2000px, JPEG) - still sharp on an A4 print. Anything
// the browser can't decode (e.g. HEIC outside Safari) is sent as-is.
const UPLOAD_MAX_SIDE = 2000
const UPLOAD_COMPRESS_OVER_BYTES = 1.5 * 1024 * 1024
async function shrinkForUpload(file: File): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif' || file.size <= UPLOAD_COMPRESS_OVER_BYTES) return file
  try {
    const url = URL.createObjectURL(file)
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new window.Image()
      el.onload = () => resolve(el)
      el.onerror = reject
      el.src = url
    }).finally(() => URL.revokeObjectURL(url))
    const scale = Math.min(1, UPLOAD_MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(img.naturalWidth * scale)
    canvas.height = Math.round(img.naturalHeight * scale)
    const ctx = canvas.getContext('2d')!
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.85))
    if (!blob || blob.size >= file.size) return file
    return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' })
  } catch {
    return file
  }
}

export async function uploadImagesToCloudinary(files: File[]): Promise<string[]> {
  const formData = new FormData()
  const prepared = await Promise.all(files.map(shrinkForUpload))
  prepared.forEach(file => formData.append('files', file))
  
  const response = await fetch('/api/upload', {
    method: 'POST',
    body: formData
  })
  
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(body?.detail || body?.error || `Upload failed (HTTP ${response.status})`)
  }
  
  const data = await response.json()
  return data.urls
}
