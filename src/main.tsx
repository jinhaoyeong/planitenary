// MUST stay the first import. Supabase decides whether localStorage is usable
// inside createClient and memoises that answer; reclaiming space afterwards is
// too late and the session silently falls back to an empty memory store.
import './bootstrap'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Overpass descends from Highway Gothic, the lettering on road signs; its mono
// cut sets every time, date and code the way a printed timetable does.
import '@fontsource/overpass/400.css';
import '@fontsource/overpass/600.css';
import '@fontsource/overpass/700.css';
import '@fontsource/overpass/800.css';
import '@fontsource/overpass/900.css';
import '@fontsource/overpass-mono/400.css';
import '@fontsource/overpass-mono/600.css';
import 'leaflet/dist/leaflet.css';
import './index.css'
import './editorialJourney.css'
import App from './App.tsx'
import { ThemeProvider } from './contexts/ThemeContext'
import { CurrencyProvider } from './contexts/CurrencyContext'
import { AuthProvider } from './contexts/AuthContext'
import './timetable.css'
import './timetableMotion.css'
import './timetablePhone.css'
import { applyJourneyPalette, loadJourneyPalette } from './lib/journeyPalette'

applyJourneyPalette(loadJourneyPalette())
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <CurrencyProvider>
        <ThemeProvider>
          <App />
        </ThemeProvider>
      </CurrencyProvider>
    </AuthProvider>
  </StrictMode>,
)
