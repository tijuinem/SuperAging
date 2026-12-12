# 🚀 Guía de Exportación a Windows con Electron (SuperAging)

Este proyecto está 100% optimizado y preparado para empaquetarse en Windows (.exe) tanto en versión **Portátil (sin instalación)** como en **Instalador NSIS**.

---

## 🛡️ Clave: Ejecución con Doble Clic Estándar (Sin Permisos de Administrador)

Para asegurar que cualquier persona mayor o usuario en Windows pueda abrir la aplicación directamente con un doble clic habitual y **sin que Windows salte con "Ejecutar como administrador" ni avisos de elevación UAC**, se han configurado los siguientes parámetros críticos:

1. **`requestedExecutionLevel: "asInvoker"`** en la configuración de Windows de `electron-builder.json`. Indica a Windows que el binario solo requiere privilegios de usuario estándar.
2. **`perMachine: false`** y **`allowElevation: true`** en el instalador NSIS. La instalación por defecto va a `%LOCALAPPDATA%\Programs\SuperAging` (sin permisos de admin). Si el usuario elige «Para todos los usuarios», Windows pide elevación de forma correcta en vez de crashear con error de escritura.
3. **Acceso directo en el Escritorio garantizado**: Con `createDesktopShortcut: true`, Windows crea siempre el acceso directo con el icono del juego en el escritorio del usuario.
4. **Desinstalación 100% limpia sin errores**: Desinstalador per-user, desinstalable directamente desde «Configuración › Aplicaciones» sin errores de bloqueo ni contraseña de admin.
5. **Versión Portable — doble clic estándar (`requestExecutionLevel: "user"`)**: El `.exe` portable guarda sus datos en una carpeta `SuperAging-Data/` junto al propio `.exe` (en vez del AppData compartido). Esto evita que una ejecución anterior como admin deje un `SingletonLock` que impida arrancar sin permisos elevados.
6. **Nombre de binario limpio (`SuperAging.exe`)**: Evita palabras que los filtros heurísticos de Windows asocian a instaladores que requieren elevación (como `setup` o `patch`).

---

## 📁 Archivos Configurados

- `electron/main.cjs`: Proceso principal de Electron con:
  - Carga segura mediante `dist/index.html` con rutas relativas (`file://`).
  - Bloqueo de instancia única (`requestSingleInstanceLock`) para evitar ventanas duplicadas al hacer doble clic repetido.
  - Ocultación del menú del sistema para aspecto nativo limpio y pantalla completa.
  - Apertura segura de enlaces externos en el navegador predeterminado del sistema (nunca secuestra la ventana de la app).
  - Fondo oscuro de arranque (`#0f172a`) que evita el clásico destello blanco al iniciar.
- `electron/preload.cjs`: Script de preload con puente de seguridad (`contextBridge.exposeInMainWorld`).
- `electron-builder.json`: Configuración de empaquetado para Windows x64 con icono oficial (.ico y .png).
- `public/icon.ico` y `build/icon.ico`: Iconos optimizados para el ejecutable de Windows.
- `vite.config.ts`: Configurado con `base: './'` para resolución relativa de scripts, fuentes y assets.

---

## 🛠️ Comandos para Desarrollar y Empaquetar

### 1. Probar en local con Electron
```bash
npm run build
npx electron .
```

### 2. Generar el Ejecutable para Windows (.exe)
```bash
npm run electron:win
```
Generará en la carpeta `release/`:
- **`SuperAging-Setup-1.0.0.exe`**: Instalador guiado asistido para Windows que permite elegir ruta, pregunta al usuario si desea crear acceso directo en el Escritorio y registra la opción de desinstalación limpia en Windows.
- **`SuperAging-Portable-1.0.0.exe`**: Versión autónoma portable que se abre directamente con doble clic.

### 3. Generar únicamente la versión Portable (.exe directo sin instalar)
```bash
npm run electron:portable
```

### 4. Generar la carpeta descomprimida (unpacked) para depuración rápida
```bash
npm run electron:pack
```
Generará `release/win-unpacked/SuperAging.exe`, que puedes ejecutar directamente para verificar el funcionamiento.
