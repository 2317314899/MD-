import { useCallback, useEffect, useState } from 'react'
import MarkdownViewer from './components/MarkdownViewer'

declare global {
  interface Window {
    electronAPI: import('../../preload/index').ElectronAPI
  }
}

interface FileState {
  filePath: string
  content: string
}

function applyTheme(theme: 'light' | 'dark'): void {
  document.documentElement.setAttribute('data-theme', theme)
}

function App(): JSX.Element {
  const [file, setFile] = useState<FileState | null>(null)
  const [appInfo, setAppInfo] = useState<{ version: string; name: string } | null>(null)
  const [recentFiles, setRecentFiles] = useState<string[]>([])
  const [showRecent, setShowRecent] = useState(false)
  const [theme, setTheme] = useState<'light' | 'dark'>('light')

  const handleToggleTheme = useCallback(async () => {
    const newTheme = await window.electronAPI.toggleTheme()
    setTheme(newTheme)
    applyTheme(newTheme)
  }, [])

  const loadFile = useCallback(async (filePath: string, content: string) => {
    setFile({ filePath, content })
    document.title = `${filePath.split(/[/\\]/).pop()} - MD 文件查看器`
  }, [])

  const handleOpen = useCallback(async () => {
    const result = await window.electronAPI.openFile()
    if (result) {
      loadFile(result.filePath, result.content)
      refreshRecent()
    }
  }, [loadFile])

  const handleOpenRecent = useCallback(async (filePath: string) => {
    const result = await window.electronAPI.readFile(filePath)
    loadFile(result.filePath, result.content)
    refreshRecent()
  }, [loadFile])

  const handleRemoveRecent = useCallback(async (filePath: string) => {
    const updated = await window.electronAPI.removeRecentFile(filePath)
    setRecentFiles(updated)
  }, [])

  const refreshRecent = useCallback(async () => {
    const files = await window.electronAPI.getRecentFiles()
    setRecentFiles(files)
  }, [])

  const handleDrop = useCallback(
    async (e: React.DragEvent) => {
      e.preventDefault()
      e.stopPropagation()
      const files = e.dataTransfer.files
      if (files.length > 0) {
        const filePath = (files[0] as { path?: string }).path
        if (filePath && (filePath.endsWith('.md') || filePath.endsWith('.markdown'))) {
          const result = await window.electronAPI.readFile(filePath)
          loadFile(result.filePath, result.content)
          refreshRecent()
        }
      }
    },
    [loadFile, refreshRecent]
  )

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
  }, [])

  useEffect(() => {
    window.electronAPI.getAppInfo().then(setAppInfo)

    window.electronAPI.getTheme().then((t) => {
      setTheme(t)
      applyTheme(t)
    })

    const unsubMenu = window.electronAPI.onMenuOpen(handleOpen)
    const unsubArg = window.electronAPI.onFileOpenArg(async (filePath) => {
      const result = await window.electronAPI.readFile(filePath)
      loadFile(result.filePath, result.content)
    })
    const unsubChange = window.electronAPI.onFileChanged((data) => {
      loadFile(data.filePath, data.content)
    })
    const unsubTheme = window.electronAPI.onThemeChanged((t) => {
      setTheme(t)
      applyTheme(t)
    })
    const unsubMenuTheme = window.electronAPI.onMenuToggleTheme(handleToggleTheme)

    window.electronAPI.getFileArg().then(async (filePath) => {
      if (filePath) {
        const result = await window.electronAPI.readFile(filePath)
        loadFile(result.filePath, result.content)
      }
    })

    refreshRecent()

    return () => {
      unsubMenu()
      unsubArg()
      unsubChange()
      unsubTheme()
      unsubMenuTheme()
    }
  }, [handleOpen, loadFile, refreshRecent, handleToggleTheme])

  return (
    <div className="app">
      <header className="app-header">
        <h1>MD 文件查看器</h1>
        {appInfo && <span className="app-version">v{appInfo.version}</span>}
        <button
          className="theme-toggle"
          onClick={handleToggleTheme}
          title={theme === 'dark' ? '切换浅色主题' : '切换深色主题'}
        >
          {theme === 'dark' ? '☀️' : '🌙'}
        </button>
        {recentFiles.length > 0 && (
          <button
            className="recent-toggle"
            onClick={() => setShowRecent(!showRecent)}
            title="最近打开的文件"
          >
            最近
          </button>
        )}
        {file && (
          <>
            <span className="file-path">{file.filePath}</span>
            <button
              className="close-file-btn"
              onClick={() => {
                setFile(null)
                document.title = 'MD 文件查看器'
              }}
              title="关闭文件，返回首页"
            >
              返回首页
            </button>
          </>
        )}
      </header>
      <div className="app-body">
        {showRecent && recentFiles.length > 0 && (
          <aside className="recent-sidebar">
            <h3>最近打开</h3>
            <ul>
              {recentFiles.map((f) => (
                <li key={f}>
                  <button className="recent-item" onClick={() => handleOpenRecent(f)}>
                    {f.split(/[/\\]/).pop()}
                  </button>
                  <button
                    className="recent-remove"
                    onClick={() => handleRemoveRecent(f)}
                    title="移除"
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ul>
          </aside>
        )}
        <main
          className="app-content"
          onDrop={handleDrop}
          onDragOver={handleDragOver}
        >
          {file ? (
            <MarkdownViewer content={file.content} />
          ) : (
            <div className="welcome">
              <p>拖拽 .md 文件到此处，或使用 文件 → 打开 菜单</p>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}

export default App
