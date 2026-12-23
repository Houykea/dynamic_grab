import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import PartnerApp from './PartnerApp.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <PartnerApp />
  </StrictMode>,
)
