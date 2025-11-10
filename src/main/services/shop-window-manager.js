const { BrowserWindow, screen } = require('electron')
const path = require('path')
const { IconPath } = require('../config')
const { logger } = require('./logger')
const { ErrorHandler } = require('./error-handler')

/**
 * 店铺窗口管理器
 * 为每个店铺创建独立的浏览器窗口，支持隔离的会话和操作
 */
class ShopWindowManager {
  constructor() {
    this.shopWindows = new Map() // shopId -> BrowserWindow
    this.windowConfigs = new Map() // shopId -> config
    this.isInitializing = new Set() // 正在初始化的店铺
  }

  /**
   * 为店铺创建独立窗口
   */
  async createShopWindow(shopId, shopName = '') {
    logger.info('创建店铺窗口', { shopId, shopName })

    if (this.isInitializing.has(shopId)) {
      logger.warn('店铺窗口正在初始化中', { shopId })
      return { success: false, error: '店铺窗口正在初始化中' }
    }

    try {
      // 检查是否已存在窗口
      if (this.shopWindows.has(shopId)) {
        const existingWindow = this.shopWindows.get(shopId)
        if (existingWindow && !existingWindow.isDestroyed()) {
          existingWindow.focus()
          return { success: true, winId: existingWindow.id, existed: true }
        } else {
          // 清理无效窗口
          this.shopWindows.delete(shopId)
          this.windowConfigs.delete(shopId)
        }
      }

      this.isInitializing.add(shopId)

      // 获取主窗口信息
      const primaryDisplay = screen.getPrimaryDisplay()
      const { width: screenWidth, height: screenHeight } = primaryDisplay.workAreaSize

      // 计算窗口位置，避免重叠
      const position = this.calculateWindowPosition(shopId)

      // 创建会话隔离的配置
      const partition = `persist:shop_${shopId}`

      const windowOptions = {
        width: 1200,
        height: 800,
        x: position.x,
        y: position.y,
        show: false, // 先不显示，等加载完成
        frame: true,
        resizable: true,
        title: `${shopName} - 拼多多店铺管理`,
        webPreferences: {
          partition: partition, // 会话隔离
          nodeIntegration: false,
          contextIsolation: true,
          webSecurity: true,
          allowRunningInsecureContent: false,
          experimentalFeatures: false
        },
        icon: IconPath
      }

      // 创建店铺窗口
      const shopWindow = new BrowserWindow(windowOptions)

      // 存储窗口引用
      this.shopWindows.set(shopId, shopWindow)
      this.windowConfigs.set(shopId, {
        shopId,
        shopName,
        partition,
        createdAt: new Date().toISOString()
      })

      // 设置窗口事件监听
      this.setupWindowEvents(shopWindow, shopId)

      // 加载拼多多商家版登录页面
      await this.loadPDDLoginPage(shopWindow, shopId)

      // 显示窗口
      shopWindow.show()

      logger.info('店铺窗口创建成功', {
        shopId,
        winId: shopWindow.id,
        position: { x: position.x, y: position.y }
      })

      return {
        success: true,
        winId: shopWindow.id,
        shopId,
        shopName,
        url: 'https://mms.pinduoduo.com'
      }
    } catch (error) {
      logger.error('创建店铺窗口失败', { shopId, error })
      return ErrorHandler.handleError(error, 'createShopWindow')
    } finally {
      this.isInitializing.delete(shopId)
    }
  }

  /**
   * 计算窗口位置，避免重叠
   */
  calculateWindowPosition(shopId) {
    const existingWindows = Array.from(this.shopWindows.values())
      .filter(win => win && !win.isDestroyed())

    const baseOffset = 50
    const windowWidth = 1200
    const windowHeight = 800
    const primaryDisplay = screen.getPrimaryDisplay()
    const { width: screenWidth, height: screenHeight } = primaryDisplay.workAreaSize

    let x = baseOffset
    let y = baseOffset

    if (existingWindows.length > 0) {
      // 尝试找到不重叠的位置
      for (let i = 0; i < existingWindows.length + 1; i++) {
        const testX = baseOffset + (i % 3) * (windowWidth + 50)
        const testY = baseOffset + Math.floor(i / 3) * (windowHeight + 50)

        if (testX + windowWidth <= screenWidth && testY + windowHeight <= screenHeight) {
          x = testX
          y = testY
          break
        }
      }
    }

    return { x, y }
  }

  /**
   * 加载拼多多登录页面
   */
  async loadPDDLoginPage(window, shopId) {
    try {
      logger.info('加载拼多多登录页面', { shopId })

      // 加载商家版登录页面
      await window.loadURL('https://mms.pinduoduo.com/login')

      // 注入登录检测脚本
      await window.webContents.executeJavaScript(`
        // 检测登录状态
        function checkLoginStatus() {
          // 检查是否已登录
          const isLoggedIn = !window.location.pathname.includes('/login')
          return {
            isLoggedIn,
            url: window.location.href,
            title: document.title
          }
        }

        // 监听页面变化
        let lastLoginStatus = checkLoginStatus()
        const checkInterval = setInterval(() => {
          const currentStatus = checkLoginStatus()
          if (currentStatus.isLoggedIn !== lastLoginStatus.isLoggedIn) {
            lastLoginStatus = currentStatus
            window.electronAPI?.send('shop-login-status-changed', {
              shopId: '${shopId}',
              isLoggedIn: currentStatus.isLoggedIn,
              url: currentStatus.url
            })
          }
        }, 1000)

        // 页面卸载时清理
        window.addEventListener('beforeunload', () => {
          clearInterval(checkInterval)
        })

        // 初始检查
        checkLoginStatus()
      `)

      logger.info('拼多多登录页面加载完成', { shopId })
    } catch (error) {
      logger.error('加载登录页面失败', { shopId, error })
      throw error
    }
  }

  /**
   * 设置窗口事件监听
   */
  setupWindowEvents(window, shopId) {
    // 窗口关闭事件
    window.on('closed', () => {
      logger.info('店铺窗口已关闭', { shopId })
      this.shopWindows.delete(shopId)
      this.windowConfigs.delete(shopId)
    })

    // 页面加载完成事件
    window.webContents.on('did-finish-load', () => {
      logger.debug('店铺页面加载完成', { shopId })
    })

    // 页面加载失败事件
    window.webContents.on('did-fail-load', (event, errorCode, errorDescription) => {
      logger.error('店铺页面加载失败', {
        shopId,
        errorCode,
        errorDescription
      })
    })

    // 页面导航事件
    window.webContents.on('did-navigate', (event, url) => {
      logger.debug('店铺页面导航', { shopId, url })
    })

    // 控制台消息事件
    window.webContents.on('console-message', (event, level, message, line, sourceId) => {
      if (level >= 2) { // 警告级别及以上
        logger.warn('店铺窗口控制台消息', {
          shopId,
          level,
          message,
          line,
          sourceId
        })
      }
    })

    // 标题更新事件
    window.on('page-title-updated', (event, title) => {
      event.preventDefault()
      const shopConfig = this.windowConfigs.get(shopId)
      const newTitle = `${shopConfig?.shopName || shopId} - 拼多多店铺管理`
      window.setTitle(newTitle)
    })
  }

  /**
   * 关闭店铺窗口
   */
  async closeShopWindow(shopId) {
    logger.info('关闭店铺窗口', { shopId })

    const window = this.shopWindows.get(shopId)
    if (window && !window.isDestroyed()) {
      window.close()
      return { success: true }
    }

    return { success: false, error: '店铺窗口不存在或已关闭' }
  }

  /**
   * 刷新店铺窗口
   */
  async refreshShopWindow(shopId) {
    logger.info('刷新店铺窗口', { shopId })

    const window = this.shopWindows.get(shopId)
    if (window && !window.isDestroyed()) {
      window.reload()
      return { success: true }
    }

    return { success: false, error: '店铺窗口不存在或已关闭' }
  }

  /**
   * 获取店铺窗口信息
   */
  getShopWindowInfo(shopId) {
    const window = this.shopWindows.get(shopId)
    const config = this.windowConfigs.get(shopId)

    if (!window || window.isDestroyed()) {
      return null
    }

    return {
      shopId,
      shopName: config?.shopName || '',
      winId: window.id,
      title: window.getTitle(),
      url: window.webContents.getURL(),
      isVisible: window.isVisible(),
      isFocused: window.isFocused(),
      bounds: window.getBounds(),
      createdAt: config?.createdAt
    }
  }

  /**
   * 获取所有店铺窗口信息
   */
  getAllShopWindows() {
    const windows = []
    for (const [shopId, window] of this.shopWindows) {
      const info = this.getShopWindowInfo(shopId)
      if (info) {
        windows.push(info)
      }
    }
    return windows
  }

  /**
   * 切换店铺窗口显示/隐藏
   */
  toggleShopWindow(shopId) {
    const window = this.shopWindows.get(shopId)
    if (window && !window.isDestroyed()) {
      if (window.isVisible()) {
        window.hide()
        return { success: true, visible: false }
      } else {
        window.show()
        window.focus()
        return { success: true, visible: true }
      }
    }

    return { success: false, error: '店铺窗口不存在或已关闭' }
  }

  /**
   * 聚焦到指定店铺窗口
   */
  focusShopWindow(shopId) {
    const window = this.shopWindows.get(shopId)
    if (window && !window.isDestroyed()) {
      window.show()
      window.focus()
      return { success: true }
    }

    return { success: false, error: '店铺窗口不存在或已关闭' }
  }

  /**
   * 执行店铺窗口操作（点击、输入等）
   */
  async executeShopOperation(shopId, operation) {
    logger.info('执行店铺操作', { shopId, operation })

    const window = this.shopWindows.get(shopId)
    if (!window || window.isDestroyed()) {
      return { success: false, error: '店铺窗口不存在或已关闭' }
    }

    try {
      let result

      switch (operation.type) {
        case 'click':
          result = await this.executeClick(window, operation)
          break
        case 'input':
          result = await this.executeInput(window, operation)
          break
        case 'scroll':
          result = await this.executeScroll(window, operation)
          break
        case 'navigate':
          result = await this.executeNavigate(window, operation)
          break
        case 'screenshot':
          result = await this.executeScreenshot(window, operation)
          break
        case 'get_page_info':
          result = await this.getPageInfo(window, operation)
          break
        default:
          return { success: false, error: `不支持的操作类型: ${operation.type}` }
      }

      return { success: true, result }
    } catch (error) {
      logger.error('执行店铺操作失败', { shopId, operation, error })
      return ErrorHandler.handleError(error, 'executeShopOperation')
    }
  }

  /**
   * 执行点击操作
   */
  async executeClick(window, operation) {
    const selector = operation.selector
    const result = await window.webContents.executeJavaScript(`
      const element = document.querySelector('${selector}');
      if (element) {
        element.click();
        return { success: true, element: element.tagName, text: element.textContent };
      } else {
        return { success: false, error: 'Element not found' };
      }
    `)
    return result
  }

  /**
   * 执行输入操作
   */
  async executeInput(window, operation) {
    const selector = operation.selector
    const value = operation.value
    const clear = operation.clear || false

    const result = await window.webContents.executeJavaScript(`
      const element = document.querySelector('${selector}');
      if (element) {
        ${clear ? "element.value = '';" : ""}
        element.value = '${value}';
        element.dispatchEvent(new Event('input', { bubbles: true }));
        element.dispatchEvent(new Event('change', { bubbles: true }));
        return { success: true, element: element.tagName, value: element.value };
      } else {
        return { success: false, error: 'Element not found' };
      }
    `)
    return result
  }

  /**
   * 执行滚动操作
   */
  async executeScroll(window, operation) {
    const x = operation.x || 0
    const y = operation.y || 0

    const result = await window.webContents.executeJavaScript(`
      window.scrollTo(${x}, ${y});
      return { success: true, scrollX: window.scrollX, scrollY: window.scrollY };
    `)
    return result
  }

  /**
   * 执行导航操作
   */
  async executeNavigate(window, operation) {
    const url = operation.url
    if (!url) {
      throw new Error('导航URL不能为空')
    }

    await window.loadURL(url)
    return { success: true, url }
  }

  /**
   * 执行截图操作
   */
  async executeScreenshot(window, operation) {
    const image = await window.capturePage()
    const buffer = image.toPNG()

    return {
      success: true,
      format: 'png',
      size: buffer.length,
      timestamp: new Date().toISOString()
    }
  }

  /**
   * 获取页面信息
   */
  async getPageInfo(window, operation) {
    const result = await window.webContents.executeJavaScript(`
      return {
        title: document.title,
        url: window.location.href,
        readyState: document.readyState,
        elements: {
          forms: document.querySelectorAll('form').length,
          inputs: document.querySelectorAll('input').length,
          buttons: document.querySelectorAll('button').length,
          links: document.querySelectorAll('a').length
        },
        viewport: {
          width: window.innerWidth,
          height: window.innerHeight
        }
      };
    `)
    return result
  }

  /**
   * 关闭所有店铺窗口
   */
  async closeAllShopWindows() {
    logger.info('关闭所有店铺窗口')

    const promises = []
    for (const [shopId, window] of this.shopWindows) {
      if (window && !window.isDestroyed()) {
        promises.push(this.closeShopWindow(shopId))
      }
    }

    await Promise.all(promises)
    return { success: true }
  }

  /**
   * 获取统计信息
   */
  getStats() {
    const totalWindows = this.shopWindows.size
    const activeWindows = Array.from(this.shopWindows.values())
      .filter(win => win && !win.isDestroyed()).length

    return {
      totalWindows,
      activeWindows,
      initializingWindows: this.isInitializing.size
    }
  }
}

// 创建单例
const shopWindowManager = new ShopWindowManager()

module.exports = { ShopWindowManager, shopWindowManager }
