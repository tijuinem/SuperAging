// @ts-check
const { app, BrowserWindow, shell, ipcMain } = require('electron');
const path = require('path');

// ── Portable mode: use AppData to avoid permission issues ──────────────────
// We remove the PORTABLE_EXECUTABLE_DIR override to ensure the app
// always has write access to its data without needing admin privileges.
// The default path will be %AppData%\SuperAging.

// Hardware & GPU acceleration for 2D Canvas games and 3D WebGL
app.commandLine.appendSwitch('enable-gpu-rasterization');
app.commandLine.appendSwitch('enable-zero-copy');
app.commandLine.appendSwitch('ignore-gpu-blocklist');

// Prevent multiple instances
const gotTheLock = app.requestSingleInstanceLock();
let mainWindow = null;
let paymentWindow = null;

// Solo se permite cargar dentro de la app páginas oficiales de PayPal.
const PAYPAL_HOSTS = /(^|\.)paypal\.(com|es|me)$/i;

if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  // ── Controles de ventana personalizados (ventana sin marco) ────────────────
  // La ventana se crea con frame: false, así que la barra de título es nuestra
  // propia cabecera (Header). Estos canales le permiten minimizar, maximizar/
  // restaurar y cerrar la ventana desde React.
  ipcMain.handle('win:minimize', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (win) win.minimize();
  });

  ipcMain.handle('win:toggle-maximize', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win) return;
    if (win.isMaximized()) win.unmaximize();
    else win.maximize();
  });

  ipcMain.handle('win:close', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (win) win.close();
  });

  ipcMain.handle('win:is-maximized', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    return win ? win.isMaximized() : false;
  });

  // ── Abrir enlaces externos en el navegador del sistema ────────────────────
  // El preload va en modo sandbox, así que no puede usar shell: se hace aquí.
  ipcMain.handle('app:open-external', (_event, rawUrl) => {
    if (typeof rawUrl !== 'string') return;
    if (rawUrl.startsWith('https://') || rawUrl.startsWith('http://') || rawUrl.startsWith('mailto:')) {
      shell.openExternal(rawUrl);
    }
  });

  // ── Pago con PayPal en una ventana interna ────────────────────────────────
  // El donante completa el pago sin salir de la aplicación: se abre una ventana
  // hija (modal) con la página oficial de PayPal. Solo se aceptan URLs de
  // dominios de PayPal; cualquier otra se envía al navegador del sistema.
  ipcMain.handle('win:open-payment', (event, rawUrl) => {
    if (typeof rawUrl !== 'string') return;

    let target;
    try {
      target = new URL(rawUrl);
    } catch {
      return;
    }

    if (target.protocol !== 'https:' || !PAYPAL_HOSTS.test(target.hostname)) {
      shell.openExternal(rawUrl);
      return;
    }

    if (paymentWindow && !paymentWindow.isDestroyed()) {
      paymentWindow.loadURL(target.toString());
      paymentWindow.focus();
      return;
    }

    const parent = BrowserWindow.fromWebContents(event.sender) || mainWindow;

    paymentWindow = new BrowserWindow({
      width: 560,
      height: 800,
      minWidth: 420,
      minHeight: 600,
      center: true,
      show: false,
      title: 'PayPal',
      autoHideMenuBar: true,
      ...(parent ? { parent, modal: true } : {}),
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        sandbox: true,
        spellcheck: false,
      },
    });

    paymentWindow.removeMenu();
    paymentWindow.once('ready-to-show', () => {
      if (paymentWindow && !paymentWindow.isDestroyed()) paymentWindow.show();
    });

    // Los enlaces que PayPal abra en una ventana nueva van al navegador externo.
    paymentWindow.webContents.setWindowOpenHandler(({ url }) => {
      if (url.startsWith('http:') || url.startsWith('https:')) shell.openExternal(url);
      return { action: 'deny' };
    });

    paymentWindow.on('closed', () => {
      paymentWindow = null;
      if (mainWindow && !mainWindow.isDestroyed()) mainWindow.focus();
    });

    paymentWindow.loadURL(target.toString());
  });

  app.whenReady().then(() => {
    createMainWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      }
    });
  });
}

function createMainWindow() {
  const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;

  // Use the multi-size .ico on Windows (crisp taskbar/titlebar icon), PNG elsewhere
  const iconPath = process.platform === 'win32'
    ? path.join(__dirname, '../public/icon.ico')
    : path.join(__dirname, '../public/icon.png');

  mainWindow = new BrowserWindow({
    width: 1240,
    height: 820,
    minWidth: 920,
    minHeight: 640,
    center: true,
    frame: false, // Ventana sin marco: la barra de título es nuestra cabecera (Header)
    show: false, // Show when ready-to-show to prevent visual flicker
    backgroundColor: '#0f172a', // Matches our Slate-900 theme (no white flashes)
    title: 'SuperAging',
    icon: iconPath,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: true,
      sandbox: true,
      spellcheck: false,
    },
  });

  // Remove the default Windows menu bar
  mainWindow.removeMenu();
  mainWindow.setMenuBarVisibility(false);

  // Avisar al renderer cuando cambia el estado maximizado (para alternar el icono)
  const notifyMaximizedState = () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('win:maximized-changed', mainWindow.isMaximized());
    }
  };
  mainWindow.on('maximize', notifyMaximizedState);
  mainWindow.on('unmaximize', notifyMaximizedState);

  // Smooth appearance when content is ready
  mainWindow.once('ready-to-show', () => {
    if (mainWindow) {
      mainWindow.show();
    }
  });

  // Handle external links safely: open in default OS browser, never inside the app window
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http:') || url.startsWith('https:') || url.startsWith('mailto:')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    const isLocalFile = url.startsWith('file://');
    const isLocalDev = url.includes('localhost') || url.includes('127.0.0.1');
    if (!isLocalFile && !isLocalDev) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  // Load the web app
  if (isDev && process.env.ELECTRON_START_URL) {
    mainWindow.loadURL(process.env.ELECTRON_START_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '../dist/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
