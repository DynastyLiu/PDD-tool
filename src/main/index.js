// 加载环境变量
require('dotenv').config()

// 设置UTF-8编码
const process = require('process')
if (process.platform === 'win32') {
  // Windows系统设置控制台编码为UTF-8
  process.stdout.write('\x1b[0m')
  process.stderr.write('\x1b[0m')
}

// 直接导入 Electron 模块（参考 zzb-tool-app 的简洁做法）
const { app, BrowserWindow, ipcMain } = require('electron')
const path = require('path')
const { AppTitle, IconPath, HomePreload, HomeIndexUrl } = require('./config')
const trayManager = require('./tray')
const windowManager = require('./window')
const database = require('./database')
const pddCloudSyncService = require('./services/pdd-cloud-sync')
const { logger } = require('./services/logger')
const { ErrorHandler } = require('./services/error-handler')
const { pddOAuthServer } = require('./services/pdd-oauth-server')
const permissionInitializer = require('./services/permissionInitializer')

// 设置日志级别（开发环境显示DEBUG日志）
logger.setLevel(process.env.NODE_ENV === 'development' ? 'DEBUG' : 'INFO')

// 记录应用启动
logger.info('======== 应用启动 ========', {
  version: '1.0.0', // 延迟获取版本号
  platform: process.platform,
  arch: process.arch,
  nodeVersion: process.versions.node,
  electronVersion: process.versions.electron
})

// 忽略证书错误（参考 zzb-tool-app ���法）
// 延迟到 app ready 之后执行
app.whenReady().then(() => {
  app.commandLine.appendSwitch('ignore-certificate-errors', 'true')
  if (process.platform === 'win32') {
    app.setAppUserModelId(AppTitle)
  }
})

let mainWindow

function createWindow() {
  try {
    // 获取系统语言设置
    const systemLocale = app.getLocale()

    mainWindow = new BrowserWindow({
      width: 1200,
      height: 800,
      minWidth: 1000,
      minHeight: 700,
      frame: false,
      resizable: true,
      title: `${AppTitle} V${app.getVersion()}`,
      webPreferences: {
        preload: HomePreload,
        partition: 'persist:pddtool',
        locale: systemLocale,
        nodeIntegration: true,
        contextIsolation: true
      },
      icon: IconPath
    })

    mainWindow.loadURL(HomeIndexUrl)
    logger.info('主窗口创建成功')

    trayManager.createTray(mainWindow)

    // 开发模式下打开开发者工具
    if (process.env.NODE_ENV === 'development') {
      mainWindow.webContents.openDevTools()
    }

    // 监听崩溃事件
    mainWindow.webContents.on('crashed', () => {
      logger.error('渲染进程已崩溃')
    })

  } catch (error) {
    logger.error('创建窗口失败', error)
    throw error
  }
}

// 单实例锁（参考 zzb-tool-app 做法）
const gotTheLock = app.requestSingleInstanceLock()

if (!gotTheLock) {
  app.quit()
} else {
  app.on('second-instance', (event, commandLine, workingDirectory) => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore()
      mainWindow.focus()
    }
  })

  app.whenReady().then(async () => {
    try {
      // 初始化IPC处理器 (必须在app准备好后)
      logger.info('正在初始化IPC处理器...')
      const { setupIPC } = require('./ipc')
      setupIPC()
      logger.info('IPC处理器初始化完成')

      // 导入backupManager (需要在app准备好后)
      const backupManager = require('./services/backup-manager')

      createWindow()
      logger.info('正在初始化数据库...')
      database.init()
      logger.info('数据库初始化完成')

      // 初始化权限系统
      logger.info('正在初始化权限系统...')
      await permissionInitializer.initialize()
      logger.info('权限系统初始化完成')

      // 初始化备份管理器
      logger.info('正在初始化备份管理器...')
      backupManager.initialize()
      logger.info('备份管理器初始化完成')

      // 启动拼多多时间同步服务（用于确保时间戳准确）
      setTimeout(async () => {
        try {
          logger.info('正在启动拼多多时间同步服务...')
          const { timeSyncService } = require('./services/time-sync-service')
          await timeSyncService.startAutoSync()
          logger.info('✅ 拼多多时间同步服务已启动成功')
        } catch (error) {
          logger.error('拼多多时间同步服务启动失败', error)
        }
      }, 500) // 延迟500毫秒启动，需要在OAuth服务器前启动

      // 启动OAuth服务器（处理拼多多OAuth回调）
      setTimeout(async () => {
        try {
          logger.info('正在启动OAuth服务器...')
          await pddOAuthServer.start()
          logger.info('✅ OAuth服务器已启动成功')
        } catch (error) {
          logger.error('OAuth服务器启动失败', error)
        }
      }, 1000) // 延迟1秒启动

      // 启动推广订单自动同步服务（需要在OAuth启动之后）
      setTimeout(async () => {
        try {
          logger.info('正在启动推广订单同步服务...')
          try {
            const { pddAffiliateSync } = require('./services/pdd-affiliate-sync')
            await pddAffiliateSync.startAutoSync()
            logger.info('✅ 推广订单同步服务已启动成功')
          } catch (moduleError) {
            logger.warn('推广订单同步服务模块未找到，跳过启动', { error: moduleError.message })
          }
        } catch (error) {
          logger.error('推广订单同步服务启动失败', error)
        }
      }, 2000) // 延迟2秒启动，确保OAuth先启动

      // 初始化云同步服务
      setTimeout(async () => {
        try {
          logger.info('正在初始化云同步服务...')
          // 暂时禁用云同步服务以避免错误日志
          // await pddCloudSyncService.init()
          logger.info('云同步服务已跳过（调试模式）')
        } catch (error) {
          logger.error('云同步服务初始化失败', error)
        }
      }, 5000) // 延迟5秒启动，确保应用完全加载
    } catch (error) {
      logger.error('应用初始化失败', error)
    }
  })

  app.on('window-all-closed', function () {
    logger.info('所有窗口已关闭')
    if (process.platform !== 'darwin') {
      logger.info('应用正在退出...')
      app.quit()
    }
  })

  app.on('activate', function () {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })

  // 防止应用退出
  app.on('before-quit', async (event) => {
    logger.info('应用即将退出')
    app.isQuitting = true

    // 关闭推广订单同步服务
    try {
      try {
        const { pddAffiliateSync } = require('./services/pdd-affiliate-sync')
        logger.info('正在关闭推广订单同步服务...')
        pddAffiliateSync.destroy()
      } catch (moduleError) {
        logger.warn('推广订单同步服务模块未找到，跳过关闭', { error: moduleError.message })
      }
    } catch (error) {
      logger.error('关闭推广订单同步服务失败', error)
    }

    // 关闭拼多多时间同步服务
    try {
      const { timeSyncService } = require('./services/time-sync-service')
      logger.info('正在关闭拼多多时间同步服务...')
      timeSyncService.destroy()
    } catch (error) {
      logger.error('关闭拼多多时间同步服务失败', error)
    }

    // 关闭OAuth服务器
    try {
      if (pddOAuthServer.isRunning()) {
        logger.info('正在关闭OAuth服务器...')
        await pddOAuthServer.stop()
      }
    } catch (error) {
      logger.error('关闭OAuth服务器失败', error)
    }
  })

  // 监听应用错误
  app.on('gpu-process-crashed', () => {
    logger.error('GPU进程已崩溃')
  })

  app.on('render-process-gone', (event, webContents, killed) => {
    logger.error('渲染进程已退出', { killed, url: webContents.getURL() })
  })
}