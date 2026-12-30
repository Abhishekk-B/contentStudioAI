import { api } from './api'
import { API_BASE_URL } from '@/utils/constants'

export function resolveMediaUrl(imageUrl) {
  if (!imageUrl) return ''
  if (imageUrl.startsWith('http://') || imageUrl.startsWith('https://')) {
    return imageUrl
  }
  const base = API_BASE_URL.replace(/\/$/, '')
  const path = imageUrl.startsWith('/') ? imageUrl : `/${imageUrl}`
  return `${base}${path}`
}

export const imageService = {
  async getStyles() {
    const { data } = await api.get('/api/v1/images/styles')
    return data
  },

  async listImages(params = {}) {
    const cleaned = Object.fromEntries(
      Object.entries(params).filter(
        ([, value]) => value !== undefined && value !== null && value !== ''
      )
    )
    const { data } = await api.get('/api/v1/images/', { params: cleaned })
    return data
  },

  async getImageById(imageId) {
    const { data } = await api.get(`/api/v1/images/${imageId}`)
    return data
  },

  async generateImage(payload) {
    const { data } = await api.post('/api/v1/images/generate', payload, {
      timeout: 150000,
    })
    return data
  },

  async generateCarouselImages(payload) {
    // Batch generation can take multiple minutes depending on slide count
    const { data } = await api.post(
      '/api/v1/images/generate-carousel',
      payload,
      { timeout: 360000 }
    )
    return data
  },

  async deleteImage(imageId) {
    const { data } = await api.delete(`/api/v1/images/${imageId}`)
    return data
  },

  async uploadManualImage({
    file,
    postId = null,
    slideNumber = null,
    prompt = 'Manually uploaded visual asset',
    style = 'Custom upload',
    aspectRatio = '4:5',
  }) {
    const formData = new FormData()
    formData.append('file', file)
    if (postId !== null && postId !== undefined) {
      formData.append('post_id', String(postId))
    }
    if (slideNumber !== null && slideNumber !== undefined) {
      formData.append('slide_number', String(slideNumber))
    }
    formData.append('prompt', prompt)
    formData.append('style', style)
    formData.append('aspect_ratio', aspectRatio)

    const { data } = await api.post('/api/v1/images/upload', formData, {
      timeout: 60000,
    })
    return data
  },

  async uploadBulkImages({
    files,
    postId,
    startWithCover = true,
    style = 'Bulk upload',
    aspectRatio = '4:5',
  }) {
    const formData = new FormData()
    for (const file of files) {
      formData.append('files', file)
    }
    formData.append('post_id', String(postId))
    formData.append('start_with_cover', String(startWithCover))
    formData.append('style', style)
    formData.append('aspect_ratio', aspectRatio)

    const { data } = await api.post('/api/v1/images/upload-bulk', formData, {
      timeout: 120000,
    })
    return data
  },

  async downloadPostImagesZip(
    postId,
    fallbackFilename = 'carousel_posters.zip',
    { styleContains = null, includeCaptionTxt = true } = {}
  ) {
    const response = await api.get(`/api/v1/images/post/${postId}/zip`, {
      params: {
        ...(styleContains ? { style_contains: styleContains } : {}),
        include_caption_txt: includeCaptionTxt,
      },
      responseType: 'blob',
      timeout: 120000,
    })
    const header = response.headers?.['content-disposition']
    const match = header?.match(/filename="?([^";]+)"?/i)
    const filename = match?.[1] || fallbackFilename
    const url = URL.createObjectURL(response.data)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    return { filename, size: response.data?.size || 0 }
  },
}

export default imageService
