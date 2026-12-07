import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { installWebPreview } from './lib/webPreview'
import './styles.css'

if (import.meta.env.DEV) installWebPreview()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
