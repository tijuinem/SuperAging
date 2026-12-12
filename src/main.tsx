import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Safe Service Worker registration:
// Skipped under Electron and file:// protocol to prevent SecurityError exceptions.
if (
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  !window.location.protocol.startsWith('file') &&
  !window.navigator.userAgent.includes('Electron')
) {
  import('virtual:pwa-register')
    .then(({ registerSW }) => {
      registerSW({ immediate: true });
    })
    .catch(() => {});
}

createRoot(document.getElementById('root')!).render(<App />);
