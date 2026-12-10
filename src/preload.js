'use strict';

const { contextBridge, ipcRenderer, webUtils } = require('electron');

contextBridge.exposeInMainWorld('audora', {
  pickFiles: () => ipcRenderer.invoke('files:pick'),
  pickFolder: () => ipcRenderer.invoke('folder:pick'),
  defaultFolder: () => ipcRenderer.invoke('folder:default'),
  convert: (options) => ipcRenderer.invoke('conversion:start', options),
  cancel: () => ipcRenderer.send('conversion:cancel'),
  getPathForFile: (file) => webUtils.getPathForFile(file),
  windowAction: (action) => ipcRenderer.invoke('window:action', action),
  onProgress: (callback) => {
    const listener = (_event, details) => callback(details);
    ipcRenderer.on('conversion:progress', listener);
    return () => ipcRenderer.removeListener('conversion:progress', listener);
  }
});
