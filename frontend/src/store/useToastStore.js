import { create } from 'zustand'

let nextToastId = 1

export const useToastStore = create((set, get) => ({
  toasts: [],

  addToast: ({ title, description, variant = 'info', duration = 4000 }) => {
    const id = nextToastId++
    const toast = { id, title, description, variant }

    set((state) => ({ toasts: [...state.toasts, toast] }))

    if (duration > 0) {
      window.setTimeout(() => {
        get().dismissToast(id)
      }, duration)
    }

    return id
  },

  dismissToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((toast) => toast.id !== id),
    })),
}))

export const toast = {
  success: (title, description) =>
    useToastStore.getState().addToast({ title, description, variant: 'success' }),
  error: (title, description) =>
    useToastStore.getState().addToast({ title, description, variant: 'error', duration: 5500 }),
  warning: (title, description) =>
    useToastStore.getState().addToast({ title, description, variant: 'warning' }),
  info: (title, description) =>
    useToastStore.getState().addToast({ title, description, variant: 'info' }),
}
