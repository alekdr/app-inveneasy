import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { CapacitorUpdater } from '@capgo/capacitor-updater';
import { initOfflineSyncListener, syncOfflineQueue } from './services/offlineSync';

// ===== TEMA: claro por defecto (Figma de referencia), respeta la elección guardada =====
const savedTheme = localStorage.getItem('inven_theme')
const useDark = savedTheme === 'dark'
document.documentElement.classList.toggle('dark', useDark)
document.body?.classList.toggle('dark', useDark)
document.querySelector('meta[name="theme-color"]')?.setAttribute('content', useDark ? '#131319' : '#ffffff')

// Confirm this bundle started successfully so Capgo can keep it instead of rolling back to the previous bundle.
CapacitorUpdater.notifyAppReady();

// Iniciar detector de conectividad y sincronización offline automática
initOfflineSyncListener();
syncOfflineQueue();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
