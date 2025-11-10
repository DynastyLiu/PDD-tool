const { Tray, Menu, app } = require('electron')
const path = require('path')
const fs = require('fs')
const { AppTitle, IconPath } = require('./config')

let tray

function createTray(mainWindow) {
  // 创建系统托盘 - 使用更安全的图标路径
  let iconPath = IconPath

  // 如果图标文件不存在，跳过托盘创建(不输出警告)
  if (!fs.existsSync(iconPath)) {
    // 静默失败 - 托盘是可选的,不影响主功能
    return
  }

  try {
    tray = new Tray(iconPath)
  } catch (error) {
    // 静默失败 - 托盘是可选的,不影响主功能
    return
  }

  const contextMenu = Menu.buildFromTemplate([
    {
      label: '显示拼多多工具箱',
      click: () => {
        if (mainWindow.isMinimized()) mainWindow.restore()
        mainWindow.show()
        mainWindow.focus()
      }
    },
    { type: 'separator' },
    {
      label: '退出',
      click: () => {
        app.isQuitting = true
        app.quit()
      }
    }
  ])

  tray.setToolTip(AppTitle)
  tray.setContextMenu(contextMenu)

  tray.on('click', () => {
    if (mainWindow.isMinimized()) mainWindow.restore()
    mainWindow.show()
    mainWindow.focus()
  })

  // 关闭窗口时隐藏到托盘
  mainWindow.on('close', (event) => {
    if (!app.isQuitting) {
      event.preventDefault()
      mainWindow.hide()
    }
  })
}

function destroyTray() {
  if (tray) {
    tray.destroy()
    tray = null
  }
}

module.exports = {
  createTray,
  destroyTray
}