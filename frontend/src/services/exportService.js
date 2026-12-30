import { api } from './api'

function parseFilenameFromHeader(headerValue, fallback) {
  if (!headerValue) return fallback
  const match = headerValue.match(/filename="?([^";]+)"?/i)
  return match?.[1] || fallback
}

export function triggerBrowserDownload(blob, filename) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function toFilenameSlug(topic) {
  return (
    (topic || 'instagram_carousel')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48) || 'instagram_carousel'
  )
}

export const exportService = {
  async downloadSlide(payload, fallbackFilename = 'slide.png') {
    const response = await api.post('/api/v1/export/slide', payload, {
      responseType: 'blob',
      timeout: 60000,
    })
    const filename = parseFilenameFromHeader(
      response.headers?.['content-disposition'],
      fallbackFilename
    )
    triggerBrowserDownload(response.data, filename)
    return { filename, size: response.data?.size || 0 }
  },

  async downloadCarouselZip(payload, fallbackFilename = 'carousel.zip', onProgress) {
    const response = await api.post('/api/v1/export/carousel-zip', payload, {
      responseType: 'blob',
      timeout: 120000,
      onDownloadProgress: (event) => {
        if (onProgress && event.total) {
          onProgress(Math.round((event.loaded / event.total) * 100))
        }
      },
    })
    const filename = parseFilenameFromHeader(
      response.headers?.['content-disposition'],
      fallbackFilename
    )
    triggerBrowserDownload(response.data, filename)
    return { filename, size: response.data?.size || 0 }
  },
}

export default exportService
