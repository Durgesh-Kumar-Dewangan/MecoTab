const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("zaqdeskDesktop", {
  isElectron: true,
  platform: process.platform,
  minimize: () => ipcRenderer.invoke("zaqdesk:window-minimize"),
  toggleMaximize: () => ipcRenderer.invoke("zaqdesk:window-toggle-maximize"),
  close: () => ipcRenderer.invoke("zaqdesk:window-close"),
  isMaximized: () => ipcRenderer.invoke("zaqdesk:window-is-maximized"),
  onMaximizedChange: (callback) => {
    const handler = (_event, isMax) => callback(Boolean(isMax));
    ipcRenderer.on("zaqdesk:maximized-change", handler);
    return () => ipcRenderer.removeListener("zaqdesk:maximized-change", handler);
  },
  getAutoLaunch: () => ipcRenderer.invoke("zaqdesk:get-auto-launch"),
  setAutoLaunch: (enabled) => ipcRenderer.invoke("zaqdesk:set-auto-launch", Boolean(enabled)),
  openExternal: (url) => ipcRenderer.invoke("zaqdesk:open-external", String(url || "")),
});
