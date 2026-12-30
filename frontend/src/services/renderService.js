import { api } from './api'

export const renderService = {
  async getOptions() {
    const { data } = await api.get('/api/v1/render/options')
    return data
  },

  async renderSlide(payload) {
    const { data } = await api.post('/api/v1/render/slide', payload, {
      timeout: 45000,
    })
    return data
  },

  async renderCarousel(payload) {
    const { data } = await api.post('/api/v1/render/carousel', payload, {
      timeout: 90000,
    })
    return data
  },
}

export default renderService
