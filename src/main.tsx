import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'leaflet/dist/leaflet.css';
import './index.css'
import App from './App.tsx'
import { ThemeProvider } from './contexts/ThemeContext'
import { CurrencyProvider } from './contexts/CurrencyContext'
import { AuthProvider } from './contexts/AuthContext'
import { SmoothScroll } from './components/motion/SmoothScroll'
import { PasswordGateWrapper } from './components/PasswordGate'
import { isPrivateEdition } from './edition'

// The private edition sits behind its passcode before any of the app loads data.
const app = (
  <AuthProvider>
    <CurrencyProvider>
      <ThemeProvider>
        <SmoothScroll>
          <App />
        </SmoothScroll>
      </ThemeProvider>
    </CurrencyProvider>
  </AuthProvider>
)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isPrivateEdition ? <PasswordGateWrapper>{app}</PasswordGateWrapper> : app}
  </StrictMode>,
)
