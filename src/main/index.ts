import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  nativeImage,
  nativeTheme,
  shell,
  Tray
} from 'electron'
import { existsSync, statSync } from 'fs'
import { readFile, writeFile } from 'fs/promises'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'

// ── Paths ──
const recentPath = join(app.getPath('userData'), 'recent-files.json')
const windowStatePath = join(app.getPath('userData'), 'window-state.json')
const configPath = join(app.getPath('userData'), 'config.json')

// ── Generic JSON helpers ──
async function readJSON<T>(filePath: string, fallback: T): Promise<T> {
  try {
    if (existsSync(filePath)) {
      return JSON.parse(await readFile(filePath, 'utf-8'))
    }
  } catch { /* corrupted */ }
  return fallback
}

async function writeJSON<T>(filePath: string, data: T): Promise<void> {
  await writeFile(filePath, JSON.stringify(data), 'utf-8')
}

// ── Window state ──
interface WindowState {
  x?: number
  y?: number
  width: number
  height: number
  isMaximized: boolean
}

async function saveWindowState(): Promise<void> {
  if (!mainWindow) return
  const isMaximized = mainWindow.isMaximized()
  if (isMaximized) {
    await writeJSON<WindowState>(windowStatePath, {
      width: 1200,
      height: 800,
      isMaximized: true
    })
    return
  }
  const [width, height] = mainWindow.getSize()
  const [x, y] = mainWindow.getPosition()
  await writeJSON<WindowState>(windowStatePath, { x, y, width, height, isMaximized: false })
}

// ── Config (theme) ──
interface AppConfig {
  theme: 'system' | 'light' | 'dark'
}

async function loadConfig(): Promise<AppConfig> {
  return readJSON<AppConfig>(configPath, { theme: 'system' })
}

async function saveConfig(config: AppConfig): Promise<void> {
  await writeJSON(configPath, config)
}

function effectiveTheme(config: AppConfig): 'light' | 'dark' {
  if (config.theme === 'system') {
    return nativeTheme.shouldUseDarkColors ? 'dark' : 'light'
  }
  return config.theme
}

// ── State ──
let mainWindow: BrowserWindow | null = null
let tray: Tray | null = null
let watchInterval: ReturnType<typeof setInterval> | null = null
let lastMtime: number = 0
let quitting = false

// ── Tray icon ──
function createTrayIcon(): void {
  const iconPath = join(__dirname, '../../resources/icon.png')
  const trayIcon = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 })
  tray = new Tray(trayIcon)
  tray.setToolTip('MD 文件查看器')

  const contextMenu = Menu.buildFromTemplate([
    { label: '显示窗口', click: () => showWindow() },
    { type: 'separator' },
    { label: '退出', click: () => { quitting = true; app.quit() } }
  ])
  tray.setContextMenu(contextMenu)
  tray.on('double-click', () => showWindow())
}

function showWindow(): void {
  if (mainWindow) {
    mainWindow.show()
    mainWindow.focus()
  } else {
    createWindow()
  }
}

// ── Recent files ──
async function addRecentFile(filePath: string): Promise<void> {
  const files = await readJSON<string[]>(recentPath, [])
  const updated = [filePath, ...files.filter((f) => f !== filePath)].slice(0, 10)
  await writeJSON(recentPath, updated)
}

// ── File watching ──
function startWatching(filePath: string): void {
  stopWatching()
  try {
    lastMtime = statSync(filePath).mtimeMs
  } catch {
    lastMtime = 0
  }
  watchInterval = setInterval(async () => {
    try {
      const stat = statSync(filePath)
      if (stat.mtimeMs > lastMtime) {
        lastMtime = stat.mtimeMs
        const content = await readFile(filePath, 'utf-8')
        mainWindow?.webContents.send('file:changed', { filePath, content })
      }
    } catch {
      stopWatching()
    }
  }, 500)
}

function stopWatching(): void {
  if (watchInterval) {
    clearInterval(watchInterval)
    watchInterval = null
  }
  lastMtime = 0
}

// ── Window creation ──
async function createWindow(): Promise<void> {
  const windowState = await readJSON<WindowState>(windowStatePath, {
    width: 1200,
    height: 800,
    isMaximized: false
  })

  mainWindow = new BrowserWindow({
    width: windowState.width,
    height: windowState.height,
    x: windowState.x,
    y: windowState.y,
    minWidth: 600,
    minHeight: 400,
    title: 'MD 文件查看器',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false
    }
  })

  if (windowState.isMaximized) {
    mainWindow.maximize()
  }

  // Save window state on move/resize
  mainWindow.on('resize', () => saveWindowState())
  mainWindow.on('move', () => saveWindowState())
  mainWindow.on('maximize', () => saveWindowState())
  mainWindow.on('unmaximize', () => saveWindowState())

  // Close to tray instead of quitting
  mainWindow.on('close', (event) => {
    if (!quitting) {
      event.preventDefault()
      mainWindow?.hide()
    } else {
      stopWatching()
      mainWindow = null
    }
  })

  const menu = Menu.buildFromTemplate([
    {
      label: '文件',
      submenu: [
        {
          label: '打开',
          accelerator: 'CmdOrCtrl+O',
          click: () => mainWindow?.webContents.send('menu:open')
        },
        { type: 'separator' },
        { role: 'quit', label: '退出' }
      ]
    },
    {
      label: '视图',
      submenu: [
        { role: 'reload', label: '刷新' },
        { role: 'toggleDevTools', label: '开发者工具' },
        { type: 'separator' },
        { role: 'zoomIn', label: '放大' },
        { role: 'zoomOut', label: '缩小' },
        { role: 'resetZoom', label: '重置缩放' },
        { type: 'separator' },
        {
          label: '切换主题',
          accelerator: 'CmdOrCtrl+T',
          click: () => mainWindow?.webContents.send('menu:toggleTheme')
        }
      ]
    }
  ])
  Menu.setApplicationMenu(menu)

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  // Send current theme to renderer
  const config = await loadConfig()
  mainWindow.webContents.on('did-finish-load', () => {
    mainWindow?.webContents.send('theme:changed', effectiveTheme(config))
  })
}

function getFileArgFromCmd(args: string[]): string | null {
  for (let i = 1; i < args.length; i++) {
    const arg = args[i]
    if (arg.endsWith('.md') || arg.endsWith('.markdown')) {
      return arg
    }
  }
  return null
}

function getFileArg(): string | null {
  return getFileArgFromCmd(process.argv)
}

// ── IPC Handlers ──

ipcMain.handle('shell:openExternal', (_event, url: string) => {
  shell.openExternal(url)
})

ipcMain.handle('get-app-info', () => {
  return { version: app.getVersion(), name: app.getName() }
})

ipcMain.handle('file:open', async () => {
  if (!mainWindow) return null
  const result = await dialog.showOpenDialog(mainWindow, {
    title: '打开 Markdown 文件',
    filters: [
      { name: 'Markdown 文件', extensions: ['md', 'markdown'] },
      { name: '所有文件', extensions: ['*'] }
    ],
    properties: ['openFile']
  })
  if (result.canceled || result.filePaths.length === 0) return null

  const filePath = result.filePaths[0]
  const content = await readFile(filePath, 'utf-8')
  await addRecentFile(filePath)
  startWatching(filePath)
  return { filePath, content }
})

ipcMain.handle('file:read', async (_event, filePath: string) => {
  const content = await readFile(filePath, 'utf-8')
  await addRecentFile(filePath)
  startWatching(filePath)
  return { filePath, content }
})

ipcMain.handle('file:get-arg', () => {
  return getFileArg()
})

ipcMain.handle('recent:list', async () => {
  return await readJSON<string[]>(recentPath, [])
})

ipcMain.handle('recent:remove', async (_event, filePath: string) => {
  const files = await readJSON<string[]>(recentPath, [])
  const updated = files.filter((f) => f !== filePath)
  await writeJSON(recentPath, updated)
  return updated
})

ipcMain.handle('theme:get', async () => {
  const config = await loadConfig()
  return effectiveTheme(config)
})

ipcMain.handle('theme:toggle', async () => {
  const config = await loadConfig()
  const current = effectiveTheme(config)
  config.theme = current === 'dark' ? 'light' : 'dark'
  await saveConfig(config)
  const theme = effectiveTheme(config)
  mainWindow?.webContents.send('theme:changed', theme)
  return theme
})

ipcMain.handle('theme:set', async (_event, theme: 'system' | 'light' | 'dark') => {
  const config: AppConfig = { theme }
  await saveConfig(config)
  const effective = effectiveTheme(config)
  mainWindow?.webContents.send('theme:changed', effective)
  return effective
})

// ── Single instance lock ──

const gotTheLock = app.requestSingleInstanceLock()

if (!gotTheLock) {
  app.quit()
} else {
  app.on('second-instance', (_event, commandLine) => {
    // Someone tried to run a second instance, handle the file arg
    showWindow()
    const filePath = getFileArgFromCmd(commandLine)
    if (filePath) {
      if (mainWindow?.webContents.isLoading()) {
        mainWindow.webContents.on('did-finish-load', () => {
          mainWindow?.webContents.send('file:open-arg', filePath)
        })
      } else {
        mainWindow?.webContents.send('file:open-arg', filePath)
      }
    }
  })
}

// ── App Lifecycle ──

app.whenReady().then(async () => {
  createTrayIcon()
  await createWindow()

  const fileArg = getFileArg()
  if (fileArg && mainWindow) {
    mainWindow.webContents.on('did-finish-load', () => {
      mainWindow?.webContents.send('file:open-arg', fileArg)
    })
  }

  nativeTheme.on('updated', async () => {
    const config = await loadConfig()
    mainWindow?.webContents.send('theme:changed', effectiveTheme(config))
  })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('before-quit', () => {
  quitting = true
})

app.on('window-all-closed', () => {
  // Don't quit - keep running in tray
})
