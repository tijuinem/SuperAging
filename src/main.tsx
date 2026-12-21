import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Registro seguro del Service Worker (PWA):
//
// 1) Se omite en Electron y en file:// para evitar SecurityError.
//
// 2) Si la instalación del SW falla (red lenta, modo incógnito), la promesa de
//    `registerSW` se rechazaba sin capturar y ensuciaba la consola. Ahora se
//    captura y la app sigue funcionando igual, simplemente sin caché offline.
//
// 3) LIMPIEZA ÚNICA (una sola vez por navegador): las versiones anteriores del
//    SW precacheaban ~12 MB. En redes lentas la instalación agotaba el tiempo y
//    el SW quedaba a medio instalar, sirviendo una versión incompleta (pantalla
//    en blanco, también en incógnito). Se borran una vez esas cachés viejas (las
//    que no empiezan por "superaging-"). A partir de ahí, Workbox
//    (autoUpdate + cleanupOutdatedCaches) se encarga de las actualizaciones.
const SW_CLEAN_KEY = 'superaging_sw_clean_v2';

async function cleanLegacySwCaches(): Promise<void> {
  try {
    if (localStorage.getItem(SW_CLEAN_KEY) === '1') return;
    localStorage.setItem(SW_CLEAN_KEY, '1');
    if (!('caches' in window)) return;

    const keys = await caches.keys();
    await Promise.all(keys.filter(k => !k.startsWith('superaging-')).map(k => caches.delete(k)));
  } catch {
    // No crítico: si falla, el SW nuevo sustituirá al antiguo igualmente.
  }
}

if (
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  !window.location.protocol.startsWith('file') &&
  !window.navigator.userAgent.includes('Electron')
) {
  import('virtual:pwa-register')
    .then(({ registerSW }) => {
      try {
        Promise.resolve(cleanLegacySwCaches()).then(() => {
          registerSW({
            immediate: true,
            onRegisterError: () => {
              // Instalación del SW fallida: la app funciona igual, sin caché offline.
            },
          });
        });
      } catch {
        // Navegadores con soporte parcial de SW.
      }
    })
    .catch(() => {});
}

createRoot(document.getElementById('root')!).render(<App />);
