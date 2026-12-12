// @ts-check
// Ojo: la ventana principal usa sandbox: true, así que este preload solo puede
// usar contextBridge e ipcRenderer. Todo lo que toque el sistema (abrir enlaces,
// ventanas) se delega al proceso principal vía IPC.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  isElectron: true,
  platform: process.platform,
  // Abre un enlace en el navegador del sistema (validado en el proceso principal)
  openExternal: (url) => ipcRenderer.invoke('app:open-external', url),
  // Abre el pago de PayPal en una ventana interna de la aplicación
  openPaymentWindow: (url) => ipcRenderer.invoke('win:open-payment', url),
  // Controles de la ventana sin marco (minimizar / maximizar / restaurar / cerrar)
  windowControls: {
    minimize: () => ipcRenderer.invoke('win:minimize'),
    toggleMaximize: () => ipcRenderer.invoke('win:toggle-maximize'),
    close: () => ipcRenderer.invoke('win:close'),
    isMaximized: () => ipcRenderer.invoke('win:is-maximized'),
    onMaximizedChange: (callback) => {
      const listener = (_event, isMaximized) => callback(isMaximized);
      ipcRenderer.on('win:maximized-changed', listener);
      return () => ipcRenderer.removeListener('win:maximized-changed', listener);
    },
  },
});
