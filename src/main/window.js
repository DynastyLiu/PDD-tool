const { BrowserWindow, screen } = require('electron')
const path = require('path')
const { IconPath } = require('./config')

const windows = new Map()

async function openWindow(args) {
  const {
    url,
    width = 1200,
    height = 800,
    title = '拼多多店铺窗口',
    partition = `persist:pdd_${Date.now()}`,
    parentId
  } = args

  // 检查是否已存在相同URL的窗口
  for (const [winId, window] of windows) {
    if (window && !window.isDestroyed() && window.webContents.getURL() === url) {
      window.focus()
      return { success: true, winId }
    }
  }

  const primaryDisplay = screen.getPrimaryDisplay()
  const { width: screenWidth, height: screenHeight } = primaryDisplay.workAreaSize

  const windowOptions = {
    width: Math.min(width, screenWidth - 100),
    height: Math.min(height, screenHeight - 100),
    show: true,
    frame: true,
    resizable: true,
    title,
    webPreferences: {
      partition,
      nodeIntegration: false,
      contextIsolation: true
    },
    icon: IconPath
  }

  // 如果有父窗口，设置为子窗口
  if (parentId) {
    const parentWindow = BrowserWindow.fromId(parentId)
    if (parentWindow) {
      windowOptions.parent = parentWindow
      windowOptions.modal = false
    }
  }

  const window = new BrowserWindow(windowOptions)
  windows.set(window.id, window)

  window.loadURL(url)

  window.on('closed', () => {
    windows.delete(window.id)
  })

  window.on('page-title-updated', (event, title) => {
    event.preventDefault()
  })

  return { success: true, winId: window.id }
}

async function closeWindow(args) {
  const { winId } = args
  const window = BrowserWindow.fromId(winId)

  if (window) {
    window.close()
    return { success: true }
  }

  return { success: false, error: '窗口不存在' }
}

function getWindowById(winId) {
  return BrowserWindow.fromId(winId)
}

function getAllWindows() {
  const result = []
  for (const [winId, window] of windows) {
    if (window && !window.isDestroyed()) {
      result.push({
        winId,
        title: window.getTitle(),
        url: window.webContents.getURL(),
        focused: window.isFocused()
      })
    }
  }
  return result
}

module.exports = {
  openWindow,
  closeWindow,
  getWindowById,
  getAllWindows
}