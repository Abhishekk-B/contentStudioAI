import { create } from 'zustand'
import { INITIAL_MOCK_NOTIFICATIONS } from '@/data/mockDashboardData'

const THEME_STORAGE_KEY = 'contentstudio-theme'
const BRAND_KIT_STORAGE_KEY = 'contentstudio-brand-kit'

export const DEFAULT_BRAND_KIT = {
  handle: '@contentstudio.ai',
  defaultTemplate: 'modern',
  defaultFont: 'modern_sans',
  defaultFormat: '4:5',
  defaultAccentColor: '',
  showPageNumber: true,
}

function getInitialTheme() {
  if (typeof window === 'undefined') return 'dark'
  const saved = window.localStorage.getItem(THEME_STORAGE_KEY)
  return saved === 'light' || saved === 'dark' ? saved : 'dark'
}

function getInitialBrandKit() {
  if (typeof window === 'undefined') return { ...DEFAULT_BRAND_KIT }
  try {
    const raw = window.localStorage.getItem(BRAND_KIT_STORAGE_KEY)
    if (!raw) return { ...DEFAULT_BRAND_KIT }
    return { ...DEFAULT_BRAND_KIT, ...JSON.parse(raw) }
  } catch {
    return { ...DEFAULT_BRAND_KIT }
  }
}

export function applyThemeToDocument(theme) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  root.classList.toggle('dark', theme === 'dark')
}

export const useUIStore = create((set) => ({
  theme: getInitialTheme(),
  brandKit: getInitialBrandKit(),
  sidebarCollapsed: false,
  mobileMenuOpen: false,
  apiStatus: 'checking', // 'checking' | 'connected' | 'offline'
  notifications: INITIAL_MOCK_NOTIFICATIONS,

  setApiStatus: (status) => set({ apiStatus: status }),

  updateBrandKit: (partial) =>
    set((state) => {
      const next = { ...state.brandKit, ...partial }
      try {
        window.localStorage.setItem(BRAND_KIT_STORAGE_KEY, JSON.stringify(next))
      } catch {
        // Ignore storage quota errors
      }
      return { brandKit: next }
    }),

  toggleTheme: () =>
    set((state) => {
      const next = state.theme === 'dark' ? 'light' : 'dark'
      window.localStorage.setItem(THEME_STORAGE_KEY, next)
      applyThemeToDocument(next)
      return { theme: next }
    }),

  setTheme: (theme) => {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme)
    applyThemeToDocument(theme)
    set({ theme })
  },

  toggleSidebarCollapsed: () =>
    set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),

  setMobileMenuOpen: (open) => set({ mobileMenuOpen: open }),

  markAllNotificationsRead: () =>
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, read: true })),
    })),

  markNotificationRead: (id) =>
    set((state) => ({
      notifications: state.notifications.map((n) =>
        n.id === id ? { ...n, read: true } : n
      ),
    })),
}))
