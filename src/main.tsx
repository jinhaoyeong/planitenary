import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ThemeProvider } from './contexts/ThemeContext'
import { CurrencyProvider } from './contexts/CurrencyContext'
import { AuthProvider } from './contexts/AuthContext'
import { PasswordGateWrapper } from './components/PasswordGate'
import { isPrivateEdition } from './edition'

// The private edition sits behind its passcode before any of the app loads data.
const app = (
  <AuthProvider>
    <CurrencyProvider>
      <ThemeProvider>
        <App />
      </ThemeProvider>
    </CurrencyProvider>
  </AuthProvider>
)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isPrivateEdition ? <PasswordGateWrapper>{app}</PasswordGateWrapper> : app}
  </StrictMode>,
)
