# Integración del pago con PayPal en SuperAging

Documento de traspaso técnico. Describe **cómo está integrado el pago con PayPal** en la app SuperAging (Electron + React + TypeScript) para que otra IA o desarrollador pueda entenderlo, replicarlo o modificarlo.

---

## 1. Contexto del proyecto

- **Stack**: Electron 44 (proceso principal en `electron/main.cjs`, CommonJS) + Vite + React 19 + TypeScript + Tailwind CSS v4.
- **Ventana principal**: sin marco (`frame: false`), con preload en **`sandbox: true`**, `contextIsolation: true` y `nodeIntegration: false`.
- **Comunicación renderer → sistema**: exclusivamente por IPC vía `contextBridge` en `electron/preload.cjs`.
- **Empaquetado**: electron-builder genera `SuperAging-Setup-x.x.x.exe` (NSIS) y `SuperAging-Portable-x.x.x.exe`.

---

## 2. Decisión clave de diseño (el problema y su porqué)

La cuenta receptora es una **cuenta PayPal Business normal** (`zainder@zainder.com`).

- El endpoint `https://www.paypal.com/donate/?business=...` **NO se puede usar**: está reservado a ONGs/fundaciones registradas. Con una cuenta Business responde *"This organization is currently unable to accept donations"*.
- **Solución adoptada**: usar el **enlace clásico de pago PayPal `/cgi-bin/webscr` con `cmd=_xclick`**. Funciona con cualquier cuenta Business/Premier y **no requiere API keys, ni Client ID, ni backend, ni servidor de captura de órdenes**. Solo necesita el email público de la cuenta.
- **NO se usa el JS SDK Smart Buttons** porque exigiría un Client ID y un backend para `createOrder` / `captureOrder`. Se descartó a propósito por simplicidad (app 100 % on-device, sin servidor).

---

## 3. Construcción de la URL de pago

Archivo: `src/components/DonateModal.tsx`

```ts
const PAYPAL_EMAIL = 'zainder@zainder.com';

const buildPayPalUrl = (amount?: number) => {
  const params = new URLSearchParams({
    cmd: '_xclick',          // botón "Pagar/Donar" clásico
    business: PAYPAL_EMAIL,  // email de la cuenta que recibe
    item_name: 'SuperAging',
    currency_code: 'EUR',
    no_shipping: '1',        // PayPal no pide dirección de envío
    no_note: '1',            // PayPal no pide nota
  });
  // Sin importe, PayPal pide al donante que escriba la cantidad que quiera.
  if (amount !== undefined) params.set('amount', amount.toFixed(2));
  return `https://www.paypal.com/cgi-bin/webscr?${params.toString()}`;
};

/** Importes sugeridos (€). El donante siempre puede elegir "Otra cantidad". */
const PRESET_AMOUNTS = [5, 10, 20];
```

---

## 4. Flujo de UI en el modal

- Estado: `const [amount, setAmount] = useState<number | null>(null);`
  - `null` = "Otra cantidad" (PayPal pide el importe libre).
  - `5 | 10 | 20` = importe fijado en la URL.
- Al abrir el modal se resetea a `null` con `useEffect`.
- Tres botones con los importes predefinidos + botón "Otra cantidad".
- `handleDonate()`:

```ts
const handleDonate = () => {
  sound.playClick();
  const url = buildPayPalUrl(amount ?? undefined);

  // En Electron: ventana interna (modal) dentro de la app
  if (typeof window !== 'undefined' && window.electronAPI?.openPaymentWindow) {
    window.electronAPI.openPaymentWindow(url);
    return;
  }
  // En navegador (PWA): pestaña nueva
  window.open(url, '_blank', 'noopener,noreferrer');
};
```

- Textos trilingües (ES/EN/FR) en `src/i18n/translations.ts`, bloque `donateModal`:
  `title, subtitle, heartTitle, intro, whyTitle, whyText, amountTitle, amountText, amountFree, stayTitle, stayText, privacyNote, donateButton, close`.

---

## 5. Ventana interna de pago (para no salir de la app)

Archivo: `electron/main.cjs`, canal IPC `win:open-payment`.

Comportamiento:

1. Valida la URL con `new URL(rawUrl)`. Si el protocolo no es `https:` o el host no coincide con `/(^|\.)paypal\.(com|es|me)$/i`, se abre en el **navegador del sistema** y se aborta.
2. Si ya existe una `paymentWindow` viva, hace `loadURL` sobre ella y le da foco (reutiliza la ventana).
3. Si no, crea un `BrowserWindow` hijo **`modal: true`** con `parent` = ventana principal, `width: 560`, `height: 800`, `center: true`, `show: false` y `ready-to-show` para mostrarla sin parpadeo.
4. `webPreferences` de esa ventana: `nodeIntegration: false`, `contextIsolation: true`, `sandbox: true`.
5. `setWindowOpenHandler` → cualquier popup que intente abrir PayPal va al navegador externo (`shell.openExternal`) y se deniega dentro de la app.
6. Al cerrarse: `paymentWindow = null` y se devuelve el foco a la ventana principal.

Al ser `modal: true` y con `parent`, la ventana bloquea la principal mientras el usuario paga y desaparece al terminar.

**Importante**: NO se puede embeber PayPal en un `<iframe>` / `<webview>` dentro del renderer porque PayPal envía `X-Frame-Options` / CSP `frame-ancestors`. Por eso se usa una `BrowserWindow` hija real (que sí es un navegador de pleno derecho, no un iframe).

---

## 6. Puente preload (sandbox-safe)

Archivo: `electron/preload.cjs`. Solo usa `contextBridge` + `ipcRenderer` (obligatorio porque la ventana es `sandbox: true`; usar `shell` aquí fallaría en la app empaquetada).

```js
contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  platform: process.platform,
  openExternal: (url) => ipcRenderer.invoke('app:open-external', url),
  openPaymentWindow: (url) => ipcRenderer.invoke('win:open-payment', url),
  windowControls: { /* minimize, toggleMaximize, close, isMaximized, onMaximizedChange */ },
});
```

Tipos declarados en `src/vite-env.d.ts` dentro de `interface Window { electronAPI?: { ... } }`.

---

## 7. Limitaciones reales que NO se pueden resolver por código

- **No se puede ocultar el nombre legal** de la cuenta en la página/recibo de PayPal.
- El **nombre visible al donante** sí se cambia manualmente en PayPal: *Configuración de la cuenta → Información del negocio → **Nombre comercial / Trading Name***. Si no se cambia, aparece el nombre personal del titular.
- Sigue siendo obligatorio que el usuario complete el pago en una página de PayPal. No hay cobro 100 % in-app sin integración API + backend + aprobación de PayPal.

---

## 8. Resumen ejecutable

1. Poner el email público de la cuenta Business en `PAYPAL_EMAIL`.
2. URL = `https://www.paypal.com/cgi-bin/webscr?cmd=_xclick&business=<email>&item_name=SuperAging&currency_code=EUR&no_shipping=1&no_note=1[&amount=<n>]`.
3. Renderer → `window.electronAPI.openPaymentWindow(url)`.
4. Main → `BrowserWindow` hija modal con whitelist de dominios `paypal.*`.
5. Sin API keys, sin backend, sin iframes.
