# Notas de compilación Windows — SuperAging (Electron + electron-builder)

> Documento de consulta rápida. Si vuelve a fallar el Setup o el Portable, **lee primero la sección "PROMPT PARA EL AGENTE"** y sigue esos pasos en orden.

---

## 1. Estado actual (verificado)

| Artefacto | Ruta | Estado |
|---|---|---|
| Instalador | `release/SuperAging-Setup-1.0.0.exe` | Instala correctamente (per-user, sin UAC) |
| Portable | `release/SuperAging-Portable-1.0.0.exe` | Abre con doble clic, sin administrador |
| Unpacked | `release/win-unpacked/SuperAging.exe` | Ejecutable de depuración |

- Instalación resultante: `%LOCALAPPDATA%\Programs\superaging\SuperAging.exe` (≈246 MB) + `Uninstall SuperAging.exe`.
- Accesos directos: Escritorio y Menú Inicio → `...\superaging\SuperAging.exe`.
- Registro de desinstalación: `HKCU\Software\Microsoft\Windows\CurrentVersion\Uninstall\<uuid-per-user>` con `/currentuser`.

---

## 2. Configuración de empaquetado (resumen)

`electron-builder.json`:
- `appId: com.zainder.superaging`, `productName: SuperAging`, salida en `release/`.
- `win.target`: `nsis` (x64) + `portable` (x64).
- `win.requestedExecutionLevel: "asInvoker"` → el binario nunca pide elevación.
- `nsis`: `oneClick: false`, `perMachine: false`, **`allowElevation: false`**, `createDesktopShortcut: true`, `createStartMenuShortcut: true`, `include: build/installer.nsh`, iconos propios (`installerIcon.ico`, `uninstallerIcon.ico`, `installerHeaderIcon`).
- `portable.requestExecutionLevel: "user"`.

`build/installer.nsh`:
- Fuerza `$INSTDIR` a `%LOCALAPPDATA%\Programs\superaging` para evitar escrituras en `C:\Program Files`.

Detalle clave del motor NSIS de electron-builder (versión 26.x):
- `USE_NSIS_BUILT_IN_COMPRESSOR = false` → el Setup **siempre** usa `app-64.7z` + plugin `Nsis7z::Extract`; la vía `File /r` (`APP_BUILD_DIR`) no se usa.
- `$PLUGINSDIR` de NSIS vive en **`%TEMP%`** → la extracción depende de poder ejecutar/cargar DLL y crear procesos desde `%TEMP%`.
- El Portable también extrae en `%TEMP%\...` y lanza el EXE desde ahí.

---

## 3. Síntoma (el problema real)

- **Setup**: los accesos directos y las claves de registro se creaban, pero **la aplicación no se copiaba** al directorio de instalación → acceso directo apuntando a un EXE inexistente. Aparecían cuadros de error durante la instalación.
- **Portable**: seguía pidiendo "Abrir como administrador" / daba error de acceso.

Ambos artefactos fallaban **con los mismos errores repetidamente** tras recompilar.

---

## 4. Causa raíz

**La ACL (permisos) de `%TEMP%` estaba corrupta.** `icacls "C:\Users\garba\AppData\Local\Temp"` mostraba sólo:

```
Todos:(R,W,DC)                 -> sin permiso de EJECUCIÓN
BUILTIN\Administradores:(F)    -> deny-only en token filtrado por UAC
```

Faltaba la ACE del propio usuario y la de `SYSTEM`. Sin `FILE_EXECUTE` en la carpeta ni en sus padres, Windows **no puede mapear una imagen PE (EXE/DLL)** que esté dentro de `%TEMP%`:

- `LoadLibraryW(...)` sobre cualquier DLL en `%TEMP%` → **`err=5` (`ERROR_ACCESS_DENIED`)**.
- `CreateProcess` de cualquier EXE en `%TEMP%` → "**Acceso denegado**".

Consecuencia: el plugin `Nsis7z::Extract` no puede cargarse → no se extrae `app-64.7z` → nunca se copia la app al `$INSTDIR`. Igual para el Portable, que lanza su EXE desde `%TEMP%`.

> No era un problema del instalador, ni de la compresión, ni de UAC, ni del sandbox del IDE. Era el sistema de ficheros.

---

## 5. Diagnóstico reproducible

```powershell
# 1) Ver permisos de %TEMP%  -> debe incluir tu usuario y SYSTEM con (F) o al menos (OI)(CI) de herencia
icacls "$env:TEMP"

# 2) Prueba de ejecución real desde %TEMP%
$d = Join-Path $env:TEMP ("probe-" + [Guid]::NewGuid().ToString("N").Substring(0,6))
New-Item -ItemType Directory -Force $d | Out-Null
Copy-Item "C:\Windows\System32\cmd.exe" "$d\p.exe" -Force
Start-Process "$d\p.exe" -ArgumentList "/c","echo ok > `"$d\r.txt`"" -Wait -WindowStyle Hidden
if (Test-Path "$d\r.txt") { "EXEC OK" } else { "EXEC FALLA (probable ACL de %TEMP%)" }
Remove-Item -Recurse -Force $d -ErrorAction SilentlyContinue

# 3) Ver si un proceso sostiene un fichero (para limpiezas bloqueadas)
Get-Process | Where-Object { try { $_.Path -like "*<patron>*" } catch { $false } } | Select Id,ProcessName,Path
```

Criterios de fallo: `icacls` sin tu usuario; paso 2 imprime "EXEC FALLA".

---

## 6. Solución aplicada

```powershell
# Repara la ACL de %TEMP% heredando de AppData\Local
icacls "$env:TEMP" /reset
```

Resultado esperado tras el reset (aprox.):
```
NT AUTHORITY\SYSTEM:(OI)(CI)(F)
BUILTIN\Administradores:(OI)(CI)(F)
<USUARIO>:(OI)(CI)(F)
AreAccessRulesProtected = False
```

No se toca el repositorio: la corrección es del sistema operativo.

---

## 7. Verificación end-to-end

```powershell
# Instalar sin interacción y comprobar ExitCode = 0
$p = Start-Process "release\SuperAging-Setup-1.0.0.exe" -ArgumentList "/S" -PassThru -Wait
$p.ExitCode

# Comprobar que el EXE quedó instalado
Test-Path "$env:LOCALAPPDATA\Programs\superaging\SuperAging.exe"
(Get-Item "$env:LOCALAPPDATA\Programs\superaging\SuperAging.exe").Length   # ~246 MB

# Comprobar accesos directos
Test-Path "$env:USERPROFILE\Desktop\SuperAging.lnk"
Test-Path "$env:APPDATA\Microsoft\Windows\Start Menu\Programs\SuperAging.lnk"

# Lanzar el Portable y comprobar que arranca sin elevación
Start-Process "release\SuperAging-Portable-1.0.0.exe"
Get-Process SuperAging | Select Id,ProcessName,Path
```

---

## 8. PROMPT PARA EL AGENTE (copiar y pegar si vuelve a pasar)

```
Contexto: proyecto SuperAging (Electron + Vite + React) en
h:\programacion\SuperAging\app\superaging. Los artefactos de Windows
(release/SuperAging-Setup-*.exe y release/SuperAging-Portable-*.exe) fallan:
el Setup termina sin copiar la app (accesos directos/registro creados pero el
EXE no existe) y/o el Portable pide permisos de administrador o da error.

NO recompiles a ciegas. Sigue este orden:

1) Lee este fichero completo (WINDOWS-BUILD-NOTES.md).
2) Comprueba la ACL de %TEMP%:   icacls "$env:TEMP"
   Si NO aparece tu usuario (y/o SYSTEM) con (OI)(CI)(F), la causa raíz es esa.
3) Confirma con la prueba de ejecución desde %TEMP% (sección 5, paso 2).
   Si imprime "EXEC FALLA" -> arregla con:  icacls "$env:TEMP" /reset
   y repite la prueba hasta obtener "EXEC OK".
4) Solo si tras reparar %TEMP% sigue fallando, investiga en este orden:
   a) que electron-builder no haya cambiado USE_NSIS_BUILT_IN_COMPRESSOR en
      node_modules/app-builder-lib/out/targets/nsis/NsisTarget.js
   b) contenido de build/installer.nsh ($INSTDIR -> %LOCALAPPDATA%\Programs)
   c) que electron-builder.json mantenga allowElevation:false,
      requestedExecutionLevel:"asInvoker" y portable.requestExecutionLevel:"user"
5) Verifica con la sección 7 (ExitCode 0 + EXE de ~246 MB instalado +
   Portable arrancando sin elevación).
6) Reporta en español, con evidencia (comandos y salidas).

Regla de oro: el fallo simultáneo de Setup y Portable con el mismo síntoma
apunta a permisos de %TEMP%, no al instalador.
```

---

## 9. Notas y pendientes

- `ELECTRON.md` contiene información desactualizada: menciona `allowElevation: true`, cuando la configuración final usa `allowElevation: false`. Corregir si se toca ese documento.
- Carpeta temporal de diagnóstico `.tmpnsitest/` (en la raíz del proyecto): puede quedar un `fromsetup/resources/app.asar` bloqueado por el indexador del IDE. Se puede borrar tras cerrar el editor.
- Si en el futuro se quiere que el instalador **no dependa de `%TEMP%`**, habría que parchear la plantilla NSIS para extraer en `$INSTDIR` directamente (no implementado; el usuario lo descartó por ahora).
- Entorno: los comandos lanzados desde el IDE pueden devolver "TRAE Sandbox Error: hit restricted" con exit code espurio aunque el comando complete; ejecutar con aprobación para evitarlo.
- Rutas de assets en el renderer: **nunca usar rutas absolutas** (`src="/icon.png"`) en componentes React. La app empaquetada carga con `file://` (`mainWindow.loadFile(.../dist/index.html)`) y `/icon.png` se resuelve contra la raíz de la unidad → imagen rota. Usar rutas relativas (`./icon.png`) o importar el asset. Los assets de `public/` se copian a `dist/` y sí funcionan con `./archivo`.
- Nombres comerciales: se eliminaron referencias a marcas registradas en textos de juegos ("OutRun", "Lotus") en `src/i18n/translations.ts` y en comentarios de código. Al añadir textos nuevos, evitar mencionar títulos de juegos comerciales.
