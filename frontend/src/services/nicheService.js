import { api } from './api'

export const nicheService = {
  async getNiches() {
    const { data } = await api.get('/api/v1/niches/')
    return data
  },

  async createNiche(payload) {
    const { data } = await api.post('/api/v1/niches/', payload)
    return data
  },

  async updateNiche(nicheId, payload) {
    const { data } = await api.patch(`/api/v1/niches/${nicheId}`, payload)
    return data
  },

  async deleteNiche(nicheId) {
    const { data } = await api.delete(`/api/v1/niches/${nicheId}`)
    return data
  },

  async getTopics(nicheId, status = null) {
    const params = status ? { status } : {}
    const { data } = await api.get(`/api/v1/niches/${nicheId}/topics`, { params })
    return data
  },

  async generateTopics(nicheId, payload) {
    const { data } = await api.post(
      `/api/v1/niches/${nicheId}/topics/generate`,
      payload,
      { timeout: 120000 }
    )
    return data
  },

  async deleteTopic(nicheId, topicId) {
    const { data } = await api.delete(`/api/v1/niches/${nicheId}/topics/${topicId}`)
    return data
  },
}

export default nicheService
