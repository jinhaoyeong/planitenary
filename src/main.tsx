import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { ThemeProvider } from './contexts/ThemeContext'
import { CurrencyProvider } from './contexts/CurrencyContext'
import { AuthProvider } from './contexts/AuthContext'
import { PasswordGateWrapper } from './components/PasswordGate'
import { isPrivateEdition } from './edition'
import { addSyncTask, installCloudSync } from './lib/cloudSync'
import { reloadWhenFilesAreGone } from './lib/missingFiles'

reloadWhenFilesAreGone()

// Both phones share the private edition's trips through its own server.
// Start noticing saves before anything is read or written.
if (isPrivateEdition) {
  installCloudSync()
  // Photos taken without signal go up on the next round with the server.
  addSyncTask(async () => {
    if (!localStorage.getItem('photo-sync-queue')?.includes('"id"')) return
    const { flushPhotoQueue } = await import('./lib/photoStorage')
    await flushPhotoQueue()
  })
}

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
