import { api } from './api'

/**
 * Service layer for AI Reel Prompt generation, Generate Both workflow,
 * and saved prompt CRUD. Text prompts only — no video generation.
 */
export const reelPromptService = {
  async listPrompts(params = {}) {
    const cleaned = Object.fromEntries(
      Object.entries(params).filter(
        ([, value]) => value !== undefined && value !== null && value !== ''
      )
    )
    const { data } = await api.get('/api/v1/reel-prompts/', { params: cleaned })
    return data
  },

  async getPromptById(promptId) {
    const { data } = await api.get(`/api/v1/reel-prompts/${promptId}`)
    return data
  },

  async generateStandalone(payload) {
    const { data } = await api.post('/api/v1/reel-prompts/generate', payload, {
      timeout: 120000,
    })
    return data
  },

  async generateFromPost(postId, payload) {
    const { data } = await api.post(
      `/api/v1/content/${postId}/generate-reel-prompt`,
      payload,
      { timeout: 120000 }
    )
    return data
  },

  async generateBoth(payload) {
    // Runs carousel + complementary Reel Prompt sequentially on the backend
    const { data } = await api.post('/api/v1/reel-prompts/generate-both', payload, {
      timeout: 240000,
    })
    return data
  },

  async updatePrompt(promptId, payload) {
    const { data } = await api.patch(`/api/v1/reel-prompts/${promptId}`, payload)
    return data
  },

  async deletePrompt(promptId) {
    const { data } = await api.delete(`/api/v1/reel-prompts/${promptId}`)
    return data
  },
}

export default reelPromptService
