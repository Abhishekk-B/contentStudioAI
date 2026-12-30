import axios from 'axios'
import { API_BASE_URL } from '@/utils/constants'

/**
 * Extract a user-friendly error message from a FastAPI/Axios error response.
 */
export function extractErrorMessage(error) {
  if (!error) return 'An unexpected error occurred.'

  if (error.response?.data?.detail) {
    const detail = error.response.data.detail
    if (typeof detail === 'string') return detail
    if (Array.isArray(detail)) {
      return detail
        .map((item) => {
          const field = Array.isArray(item.loc)
            ? item.loc.filter((seg) => seg !== 'body').join('.')
            : ''
          return field ? `${field}: ${item.msg}` : item.msg
        })
        .join(' • ')
    }
  }

  if (error.code === 'ECONNABORTED') {
    return 'The AI provider took too long to respond and the request timed out. FastAPI is likely still running — please retry or switch providers (OpenAI / Gemini).'
  }

  if (!error.response) {
    const target = API_BASE_URL || window.location.origin
    return `Cannot reach the backend API at ${target}. Make sure FastAPI is running on port 8001.`
  }

  return error.message || `Request failed with status ${error.response.status}.`
}

export const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
})

// Request interceptor — let browser set exact multipart boundary for FormData
api.interceptors.request.use(
  (config) => {
    if (config.data instanceof FormData && config.headers) {
      delete config.headers['Content-Type']
    }
    return config
  },
  (error) => Promise.reject(error)
)

// Response interceptor with normalized error shape
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const normalizedError = new Error(extractErrorMessage(error))
    normalizedError.status = error.response?.status ?? null
    normalizedError.code = error.code ?? null
    normalizedError.originalError = error
    return Promise.reject(normalizedError)
  }
)

export default api
