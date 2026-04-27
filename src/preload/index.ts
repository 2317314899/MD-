import { contextBridge, ipcRenderer } from 'electron'

const api = {
  getAppInfo: () => ipcRenderer.invoke('get-app-info'),

  openFile: () => ipcRenderer.invoke('file:open'),
  readFile: (filePath: string) => ipcRenderer.invoke('file:read', filePath),
  getFileArg: () => ipcRenderer.invoke('file:get-arg'),

  openExternal: (url: string) => ipcRenderer.invoke('shell:openExternal', url),

  getRecentFiles: () => ipcRenderer.invoke('recent:list'),
  removeRecentFile: (filePath: string) => ipcRenderer.invoke('recent:remove', filePath),

  getTheme: () => ipcRenderer.invoke('theme:get'),
  toggleTheme: () => ipcRenderer.invoke('theme:toggle'),
  setTheme: (theme: 'system' | 'light' | 'dark') => ipcRenderer.invoke('theme:set', theme),

  onMenuOpen: (callback: () => void) => {
    ipcRenderer.on('menu:open', () => callback())
    return () => { ipcRenderer.removeAllListeners('menu:open') }
  },
  onFileOpenArg: (callback: (filePath: string) => void) => {
    ipcRenderer.on('file:open-arg', (_event, filePath: string) => callback(filePath))
    return () => { ipcRenderer.removeAllListeners('file:open-arg') }
  },
  onFileChanged: (callback: (data: { filePath: string; content: string }) => void) => {
    ipcRenderer.on('file:changed', (_event, data) => callback(data))
    return () => { ipcRenderer.removeAllListeners('file:changed') }
  },
  onThemeChanged: (callback: (theme: 'light' | 'dark') => void) => {
    ipcRenderer.on('theme:changed', (_event, theme: 'light' | 'dark') => callback(theme))
    return () => { ipcRenderer.removeAllListeners('theme:changed') }
  },
  onMenuToggleTheme: (callback: () => void) => {
    ipcRenderer.on('menu:toggleTheme', () => callback())
    return () => { ipcRenderer.removeAllListeners('menu:toggleTheme') }
  }
}

contextBridge.exposeInMainWorld('electronAPI', api)

export type ElectronAPI = typeof api
