import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { applyThemeToDocument, useUIStore } from '@/store/useUIStore'
import './index.css'
import App from './App.jsx'

// Ensure initial theme class is synced before first paint
applyThemeToDocument(useUIStore.getState().theme)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
)
