const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('skillConnectDesktop', {
  saveSiteUrl: (url) => ipcRenderer.invoke('skillconnect:save-site-url', url),
  currentSiteUrl: () => ipcRenderer.invoke('skillconnect:current-site-url')
});
