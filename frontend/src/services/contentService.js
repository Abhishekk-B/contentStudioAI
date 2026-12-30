import { api } from './api'

/**
 * Service layer for FastAPI content generation, CRUD, status workflow,
 * and health endpoints.
 */
export const contentService = {
  async getPosts(params = {}) {
    const cleanedParams = Object.fromEntries(
      Object.entries(params).filter(
        ([, value]) => value !== undefined && value !== null && value !== ''
      )
    )
    const { data } = await api.get('/api/v1/content/', { params: cleanedParams })
    return data
  },

  async getPostById(postId) {
    const { data } = await api.get(`/api/v1/content/${postId}`)
    return data
  },

  async generateContent(payload) {
    // Allow generous time in case backend falls back across Gemini models
    const { data } = await api.post('/api/v1/content/generate', payload, {
      timeout: 120000,
    })
    return data
  },

  async importPost(payload) {
    const { data } = await api.post('/api/v1/content/import', payload)
    return data
  },

  async updatePost(postId, payload) {
    const { data } = await api.patch(`/api/v1/content/${postId}`, payload)
    return data
  },

  async updatePostStatus(postId, payload) {
    const { data } = await api.patch(`/api/v1/content/${postId}/status`, payload)
    return data
  },

  async duplicatePost(postId) {
    const { data } = await api.post(`/api/v1/content/${postId}/duplicate`)
    return data
  },

  async deletePost(postId) {
    const { data } = await api.delete(`/api/v1/content/${postId}`)
    return data
  },

  async checkHealth() {
    const { data } = await api.get('/health', { timeout: 6000 })
    return data
  },

  async checkDbHealth() {
    const { data } = await api.get('/db-health', { timeout: 6000 })
    return data
  },
}

export default contentService
