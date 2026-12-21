# Despliegue de SuperAging en Cloudflare

> **Recordatorio: en este proyecto NO se usa Cloudflare Pages. Todo es un Worker.**

`superaging` es un **Worker** que sirve los estáticos de `dist/` (configurado en
`wrangler.jsonc` con `assets.directory` y `not_found_handling: "single-page-application"`).

## Comando correcto

```powershell
npm run build
npx wrangler deploy
```

## Comandos que NO hay que usar

- `npx wrangler pages deploy dist --project-name superaging`
  → falla con `Project not found`. No existe ningún proyecto Pages.
- `npx wrangler pages project list` → no aplica: ya no hay Pages en este flujo.

## Verificar

```powershell
npx wrangler deployments list --name superaging
```

- La primera línea es el despliegue más reciente (debe ser de hoy y `100%`).
- La URL por defecto es `https://superaging.<subdominio>.workers.dev`.

## Convenciones del build

- `base: './'` en `vite.config.ts`: las rutas de assets son relativas, válido para
  Worker, Electron (`file://`) y PWA a la vez.
- El service worker (`virtual:pwa-register`) se inicia en `src/main.tsx` y se
  **omite** bajo Electron y `file://`.
