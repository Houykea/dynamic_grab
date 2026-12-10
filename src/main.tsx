import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { LangProvider } from './i18n'
import DriverApp from './driver/DriverApp.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <LangProvider>
      <DriverApp />
    </LangProvider>
  </StrictMode>,
)
