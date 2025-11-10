const { BrowserWindow, ipcMain } = require('electron')
const path = require('path')
const { IconPath } = require('../config')
const { logger } = require('./logger')
const { ErrorHandler } = require('./error-handler')
const { shopWindowManager } = require('./shop-window-manager')
const { pddApiWrapper } = require('./pdd-api-wrapper')

/**
 * 二维码登录管理器
 * 处理拼多多商家版二维码登录、店铺绑定等流程
 */
class QRLoginManager {
  constructor() {
    this.qrWindows = new Map() // sessionId -> BrowserWindow
    this.loginSessions = new Map() // sessionId -> session data
    this.scanCallbacks = new Map() // sessionId -> callback function
  }

  /**
   * 创建二维码登录窗口
   */
  async createQRLoginWindow(shopId, shopName = '') {
    logger.info('创建二维码登录窗口', { shopId, shopName })

    const sessionId = `qr_login_${shopId}_${Date.now()}`

    try {
      // 检查是否已存在登录窗口
      if (this.qrWindows.has(shopId)) {
        const existingWindow = this.qrWindows.get(shopId)
        if (existingWindow && !existingWindow.isDestroyed()) {
          existingWindow.focus()
          return {
            success: true,
            sessionId,
            shopId,
            existed: true
          }
        } else {
          this.qrWindows.delete(shopId)
        }
      }

      // 获取店铺绑定票据
      const bindTicket = await this.getShopBindTicket(shopId)
      if (!bindTicket) {
        throw new Error('获取店铺绑定票据失败')
      }

      // 生成绑定链接
      const bindUrl = pddApiWrapper.generateShopBindUrl(bindTicket)

      // 创建登录窗口
      const qrWindow = await this.createQRWindow(shopId, shopName, sessionId, bindUrl)

      // 存储窗口引用
      this.qrWindows.set(shopId, qrWindow)

      // 创建登录会话
      this.loginSessions.set(sessionId, {
        shopId,
        shopName,
        bindTicket,
        bindUrl,
        createdAt: new Date(),
        status: 'waiting_scan'
      })

      // 开始监听登录状态
      this.startLoginStatusMonitoring(sessionId, shopId)

      logger.info('二维码登录窗口创建成功', {
        sessionId,
        shopId,
        bindUrl: bindUrl.substring(0, 100) + '...'
      })

      return {
        success: true,
        sessionId,
        shopId,
        shopName,
        bindUrl,
        qrCode: await this.generateQRCode(bindUrl)
      }
    } catch (error) {
      logger.error('创建二维码登录窗口失败', { shopId, error })
      return ErrorHandler.handleError(error, 'createQRLoginWindow')
    }
  }

  /**
   * 获取店铺绑定票据
   */
  async getShopBindTicket(shopId) {
    try {
      const externalUid = `shop_${shopId}_${Date.now()}`
      logger.info('开始获取店铺绑定票据', { shopId, externalUid })

      const ticket = await pddApiWrapper.getMallBindTicket(externalUid, [])

      logger.info('成功获取店铺绑定票据', { shopId, ticket })
      return ticket
    } catch (error) {
      logger.error('获取店铺绑定票据失败', { shopId, error: error.message })

      // 抛出错误而不是使用模拟票据，确保真实API调用
      throw new Error(`获取店铺绑定票据失败: ${error.message}`)
    }
  }

  /**
   * 创建二维码窗口
   */
  async createQRWindow(shopId, shopName, sessionId, bindUrl) {
    const windowOptions = {
      width: 400,
      height: 500,
      show: false,
      frame: true,
      resizable: false,
      title: `${shopName || shopId} - 扫码登录`,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true,
        webSecurity: true,
        allowRunningInsecureContent: false
      },
      icon: IconPath,
      alwaysOnTop: true,
      modal: true
    }

    const qrWindow = new BrowserWindow(windowOptions)

    // 设置窗口事件监听
    this.setupQRWindowEvents(qrWindow, sessionId, shopId)

    // 加载二维码页面
    await this.loadQRPage(qrWindow, bindUrl, sessionId, shopId, shopName)

    // 显示窗口
    qrWindow.show()
    qrWindow.center()

    return qrWindow
  }

  /**
   * 加载二维码页面
   */
  async loadQRPage(window, bindUrl, sessionId, shopId, shopName) {
    try {
      // 生成二维码图片
      const qrCodeDataUrl = await this.generateQRCode(bindUrl)

      // 创建HTML页面
      const htmlContent = this.generateQRPageHTML(qrCodeDataUrl, sessionId, shopId, shopName, bindUrl)

      // 加载HTML内容
      await window.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(htmlContent)}`)

      logger.info('二维码页面加载完成', { sessionId, shopId })
    } catch (error) {
      logger.error('加载二维码页面失败', { sessionId, shopId, error })
      throw error
    }
  }

  /**
   * 生成二维码图片
   */
  async generateQRCode(text) {
    try {
      // 使用第三方服务生成二维码（这里使用 quickchart.io）
      const QRCode = require('qrcode')
      const dataUrl = await QRCode.toDataURL(text, {
        width: 256,
        margin: 2,
        color: {
          dark: '#000000',
          light: '#FFFFFF'
        }
      })
      return dataUrl
    } catch (error) {
      logger.error('生成二维码失败', { error })
      // 降级到在线服务
      const encodedText = encodeURIComponent(text)
      return `https://quickchart.io/qr?text=${encodedText}&size=256&margin=2`
    }
  }

  /**
   * 生成二维码页面HTML
   */
  generateQRPageHTML(qrCodeDataUrl, sessionId, shopId, shopName, bindUrl) {
    return `
<!DOCTYPE html>
<html lang="zh-CN">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>扫码登录 - ${shopName || shopId}</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }

        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
            height: 100vh;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            color: white;
        }

        .container {
            background: rgba(255, 255, 255, 0.95);
            border-radius: 20px;
            padding: 30px;
            box-shadow: 0 20px 40px rgba(0, 0, 0, 0.1);
            text-align: center;
            max-width: 350px;
            width: 90%;
        }

        .header {
            color: #333;
            margin-bottom: 20px;
        }

        .shop-name {
            font-size: 18px;
            font-weight: 600;
            margin-bottom: 8px;
            color: #2c3e50;
        }

        .instructions {
            font-size: 14px;
            color: #7f8c8d;
            margin-bottom: 20px;
            line-height: 1.5;
        }

        .qr-container {
            background: white;
            border-radius: 15px;
            padding: 20px;
            margin-bottom: 20px;
            box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
        }

        .qr-code {
            width: 200px;
            height: 200px;
            margin: 0 auto;
            border-radius: 10px;
            overflow: hidden;
        }

        .qr-code img {
            width: 100%;
            height: 100%;
            object-fit: cover;
        }

        .status {
            font-size: 14px;
            color: #666;
            margin-bottom: 15px;
            min-height: 20px;
        }

        .status.scanning {
            color: #f39c12;
        }

        .status.success {
            color: #27ae60;
        }

        .status.error {
            color: #e74c3c;
        }

        .actions {
            display: flex;
            gap: 10px;
            justify-content: center;
            flex-wrap: wrap;
        }

        .btn {
            padding: 8px 16px;
            border: none;
            border-radius: 8px;
            font-size: 14px;
            cursor: pointer;
            transition: all 0.3s ease;
            font-weight: 500;
        }

        .btn-primary {
            background: #3498db;
            color: white;
        }

        .btn-primary:hover {
            background: #2980b9;
            transform: translateY(-1px);
        }

        .btn-secondary {
            background: #ecf0f1;
            color: #34495e;
        }

        .btn-secondary:hover {
            background: #bdc3c7;
            transform: translateY(-1px);
        }

        .loading {
            display: inline-block;
            width: 14px;
            height: 14px;
            border: 2px solid #f3f3f3;
            border-top: 2px solid #3498db;
            border-radius: 50%;
            animation: spin 1s linear infinite;
            margin-right: 8px;
        }

        @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
        }

        .countdown {
            font-size: 12px;
            color: #e74c3c;
            margin-top: 10px;
        }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="shop-name">${shopName || '店铺登录'}</div>
            <div class="instructions">
                请使用拼多多商家版APP扫描二维码登录
            </div>
        </div>

        <div class="qr-container">
            <div class="qr-code">
                <img src="${qrCodeDataUrl}" alt="登录二维码">
            </div>
        </div>

        <div class="status" id="status">
            <div class="loading"></div>
            等待扫码...
        </div>

        <div class="countdown" id="countdown"></div>

        <div class="actions">
            <button class="btn btn-primary" onclick="refreshQR()">
                刷新二维码
            </button>
            <button class="btn btn-secondary" onclick="openInBrowser()">
                在浏览器中打开
            </button>
        </div>
    </div>

    <script>
        const sessionId = '${sessionId}';
        const shopId = '${shopId}';
        const bindUrl = '${bindUrl}';
        let countdownInterval;
        let statusCheckInterval;
        let timeLeft = 300; // 5分钟过期

        // 发送消息到主进程
        function sendToMain(channel, data) {
            if (window.electronAPI && window.electronAPI.send) {
                window.electronAPI.send(channel, data);
            }
        }

        // 更新状态
        function updateStatus(message, type = '') {
            const statusEl = document.getElementById('status');
            statusEl.className = 'status ' + type;
            statusEl.innerHTML = message;
        }

        // 开始倒计时
        function startCountdown() {
            clearInterval(countdownInterval);

            countdownInterval = setInterval(() => {
                timeLeft--;

                if (timeLeft <= 0) {
                    clearInterval(countdownInterval);
                    clearInterval(statusCheckInterval);
                    updateStatus('二维码已过期，请刷新', 'error');
                    return;
                }

                const minutes = Math.floor(timeLeft / 60);
                const seconds = timeLeft % 60;
                const countdownEl = document.getElementById('countdown');
                countdownEl.textContent = \`剩余时间: \${minutes}分\${seconds}秒\`;

                if (timeLeft <= 60) {
                    countdownEl.style.color = '#e74c3c';
                }
            }, 1000);
        }

        // 检查登录状态
        function checkLoginStatus() {
            sendToMain('qr-login-check-status', {
                sessionId: sessionId,
                shopId: shopId
            });
        }

        // 刷新二维码
        function refreshQR() {
            sendToMain('qr-login-refresh', {
                sessionId: sessionId,
                shopId: shopId
            });
        }

        // 在浏览器中打开
        function openInBrowser() {
            sendToMain('qr-login-open-browser', {
                bindUrl: bindUrl,
                shopId: shopId
            });
        }

        // 页面加载完成后初始化
        document.addEventListener('DOMContentLoaded', () => {
            startCountdown();

            // 每3秒检查一次登录状态
            statusCheckInterval = setInterval(checkLoginStatus, 3000);

            // 立即检查一次
            checkLoginStatus();
        });

        // 页面卸载时清理
        window.addEventListener('beforeunload', () => {
            clearInterval(countdownInterval);
            clearInterval(statusCheckInterval);
        });
    </script>
</body>
</html>
    `
  }

  /**
   * 设置二维码窗口事件监听
   */
  setupQRWindowEvents(window, sessionId, shopId) {
    // 窗口关闭事件
    window.on('closed', () => {
      logger.info('二维码登录窗口已关闭', { sessionId, shopId })
      this.qrWindows.delete(shopId)
      this.loginSessions.delete(sessionId)
      clearInterval(this.loginSessions.get(sessionId)?.statusCheckInterval)
    })

    // 页面加载完成事件
    window.webContents.on('did-finish-load', () => {
      logger.debug('二维码页面加载完成', { sessionId, shopId })
    })

    // 页面加载失败事件
    window.webContents.on('did-fail-load', (event, errorCode, errorDescription) => {
      logger.error('二维码页面加载失败', {
        sessionId,
        shopId,
        errorCode,
        errorDescription
      })
    })

    // 设置页面与主进程的通信
    window.webContents.on('did-finish-load', () => {
      window.webContents.executeJavaScript(`
        window.electronAPI = {
          send: (channel, data) => {
            require('electron').ipcRenderer.send(channel, data);
          }
        };
      `)
    })
  }

  /**
   * 开始监听登录状态
   */
  startLoginStatusMonitoring(sessionId, shopId) {
    const session = this.loginSessions.get(sessionId)
    if (!session) return

    session.statusCheckInterval = setInterval(async () => {
      try {
        // 检查店铺绑定状态
        const bindStatus = await this.checkShopBindStatus(session.bindTicket, shopId)

        if (bindStatus.success) {
          // 登录成功
          clearInterval(session.statusCheckInterval)
          await this.handleLoginSuccess(sessionId, shopId, bindStatus)
        } else if (bindStatus.expired) {
          // 二维码过期
          clearInterval(session.statusCheckInterval)
          await this.handleQRExpired(sessionId, shopId)
        }
        // 继续等待扫码
      } catch (error) {
        logger.error('检查登录状态失败', { sessionId, shopId, error })
      }
    }, 3000)
  }

  /**
   * 检查店铺绑定状态
   * 验证二维码绑定ticket是否有效，获取access_token
   */
  async checkShopBindStatus(bindTicket, shopId) {
    try {
      logger.debug('检查店铺绑定状态', { bindTicket, shopId })

      // 方案1: 使用 pdd.pop.mall.bind.token.get API 验证ticket是否有效
      // bindTicket 实际上是 bind_code，可以用它来获取 access_token
      try {
        const result = await pddApiWrapper.getMallBindToken(
          bindTicket,  // bind_code
          `external_user_${shopId}`,
          []
        )

        if (result && result.pop_auth_token_create_response) {
          const response = result.pop_auth_token_create_response
          logger.info('绑定验证成功，获得access_token', {
            shopId,
            ownerId: response.owner_id,
            ownerName: response.owner_name
          })

          // 将Token信息存储到认证服务中
          pddAuthService.setShopToken(shopId, response)

          return {
            success: true,
            expired: false,
            accessToken: response.access_token,
            refreshToken: response.refresh_token,
            tokenExpire: response.expires_in,
            tokenExpireAt: response.expires_at,
            refreshTokenExpireAt: response.refresh_token_expires_at,
            ownerId: response.owner_id,
            ownerName: response.owner_name,
            scope: response.scope,
            bindStatus: response,
            message: '绑定成功'
          }
        }
      } catch (error) {
        logger.warn('使用token API验证失败，尝试备用方案', { error: error.message })
      }

      // 方案2: 检查会话中是否收到了callback（拼多多会通过webhook通知绑定完成）
      // 注意: 这需要在主进程中监听来自拼多多的callback请求
      let callbackSession = null
      for (const [sessionId, sess] of this.loginSessions.entries()) {
        if (sessionId.includes(shopId) && sess.callbackReceived) {
          callbackSession = sess
          break
        }
      }

      if (callbackSession) {
        logger.info('收到拼多多callback，绑定完成', { shopId })
        return {
          success: true,
          expired: false,
          message: '绑定成功（已收到回调）'
        }
      }

      // 如果既没有token也没有callback，检查是否超时
      // 绑定超时时间: 300秒（5分钟）
      const timeoutSeconds = 300
      const session = Array.from(this.loginSessions.values()).find(
        s => s.shopId === shopId && s.status === 'waiting'
      )

      if (session && Date.now() - session.createdAt > timeoutSeconds * 1000) {
        logger.warn('二维码扫描超时', { shopId })
        return {
          success: false,
          expired: true,
          message: '二维码已过期'
        }
      }

      // 如果还在等待，返回继续等待的状态
      logger.debug('继续等待用户扫码确认', { shopId })
      return {
        success: false,
        expired: false,
        message: '等待用户确认中...'
      }

    } catch (error) {
      logger.error('检查店铺绑定状态失败', { bindTicket, shopId, error })
      return {
        success: false,
        expired: false,
        message: '状态检查失败'
      }
    }
  }

  /**
   * 处理登录成功
   */
  async handleLoginSuccess(sessionId, shopId, bindStatus) {
    logger.info('二维码登录成功', { sessionId, shopId, bindStatus })

    const session = this.loginSessions.get(sessionId)
    if (!session) return

    // 更新会话状态
    session.status = 'success'
    session.bindStatus = bindStatus

    // 关闭二维码窗口
    const qrWindow = this.qrWindows.get(shopId)
    if (qrWindow && !qrWindow.isDestroyed()) {
      // 显示成功消息
      await qrWindow.webContents.executeJavaScript(`
        document.getElementById('status').innerHTML = '✅ 登录成功！';
        document.getElementById('status').className = 'status success';
        document.getElementById('countdown').textContent = '正在打开店铺管理窗口...';
      `)

      // 延迟关闭
      setTimeout(() => {
        qrWindow.close()
      }, 2000)
    }

    // 创建店铺管理窗口
    await this.openShopManagementWindow(shopId, session.shopName, bindStatus)

    // 触发回调
    const callback = this.scanCallbacks.get(sessionId)
    if (callback) {
      callback({
        success: true,
        sessionId,
        shopId,
        shopName: session.shopName,
        bindStatus
      })
      this.scanCallbacks.delete(sessionId)
    }
  }

  /**
   * 处理二维码过期
   */
  async handleQRExpired(sessionId, shopId) {
    logger.info('二维码已过期', { sessionId, shopId })

    const session = this.loginSessions.get(sessionId)
    if (!session) return

    session.status = 'expired'

    const qrWindow = this.qrWindows.get(shopId)
    if (qrWindow && !qrWindow.isDestroyed()) {
      await qrWindow.webContents.executeJavaScript(`
        document.getElementById('status').innerHTML = '❌ 二维码已过期';
        document.getElementById('status').className = 'status error';
        document.getElementById('countdown').textContent = '请点击刷新按钮重新生成';
      `)
    }

    // 触发回调
    const callback = this.scanCallbacks.get(sessionId)
    if (callback) {
      callback({
        success: false,
        sessionId,
        shopId,
        error: 'QR_CODE_EXPIRED',
        message: '二维码已过期'
      })
      this.scanCallbacks.delete(sessionId)
    }
  }

  /**
   * 打开店铺管理窗口
   */
  async openShopManagementWindow(shopId, shopName, bindStatus) {
    try {
      logger.info('打开店铺管理窗口', { shopId, shopName })

      // 使用 shopWindowManager 创建店铺窗口
      const result = await shopWindowManager.createShopWindow(shopId, shopName)

      if (result.success) {
        logger.info('店铺管理窗口创建成功', { shopId, winId: result.winId })

        // 如果需要，可以在这里进行额外的初始化操作
        // 比如自动登录、加载店铺数据等
      } else {
        logger.error('店铺管理窗口创建失败', { shopId, error: result.error })
      }
    } catch (error) {
      logger.error('打开店铺管理窗口失败', { shopId, error })
    }
  }

  /**
   * 刷新二维码
   */
  async refreshQRCode(sessionId, shopId) {
    logger.info('刷新二维码', { sessionId, shopId })

    try {
      const session = this.loginSessions.get(sessionId)
      if (!session) {
        return { success: false, error: '登录会话不存在' }
      }

      // 获取新的绑定票据
      const newBindTicket = await this.getShopBindTicket(shopId)
      const newBindUrl = pddApiWrapper.generateShopBindUrl(newBindTicket)

      // 更新会话数据
      session.bindTicket = newBindTicket
      session.bindUrl = newBindUrl
      session.status = 'waiting_scan'

      // 生成新的二维码
      const newQRCode = await this.generateQRCode(newBindUrl)

      // 更新窗口中的二维码
      const qrWindow = this.qrWindows.get(shopId)
      if (qrWindow && !qrWindow.isDestroyed()) {
        await qrWindow.webContents.executeJavaScript(`
          document.querySelector('.qr-code img').src = '${newQRCode}';
          document.getElementById('status').innerHTML = '<div class="loading"></div>等待扫码...';
          document.getElementById('status').className = 'status';
          location.reload(); // 重新开始倒计时
        `)
      }

      // 重新开始状态监听
      this.startLoginStatusMonitoring(sessionId, shopId)

      return {
        success: true,
        bindUrl: newBindUrl,
        qrCode: newQRCode
      }
    } catch (error) {
      logger.error('刷新二维码失败', { sessionId, shopId, error })
      return ErrorHandler.handleError(error, 'refreshQRCode')
    }
  }

  /**
   * 在浏览器中打开绑定链接
   */
  async openInBrowser(bindUrl, shopId) {
    logger.info('在浏览器中打开绑定链接', { shopId })

    try {
      const { shell } = require('electron')
      await shell.openExternal(bindUrl)

      return { success: true }
    } catch (error) {
      logger.error('在浏览器中打开链接失败', { shopId, error })
      return ErrorHandler.handleError(error, 'openInBrowser')
    }
  }

  /**
   * 关闭二维码登录窗口
   */
  async closeQRLoginWindow(shopId) {
    logger.info('关闭二维码登录窗口', { shopId })

    const qrWindow = this.qrWindows.get(shopId)
    if (qrWindow && !qrWindow.isDestroyed()) {
      qrWindow.close()
      return { success: true }
    }

    return { success: false, error: '二维码登录窗口不存在或已关闭' }
  }

  /**
   * 获取登录会话信息
   */
  getLoginSession(sessionId) {
    return this.loginSessions.get(sessionId) || null
  }

  /**
   * 获取所有登录会话
   */
  getAllLoginSessions() {
    return Array.from(this.loginSessions.entries()).map(([sessionId, session]) => ({
      sessionId,
      ...session
    }))
  }

  /**
   * 注册登录回调
   */
  onLoginResult(sessionId, callback) {
    this.scanCallbacks.set(sessionId, callback)
  }

  /**
   * 获取统计信息
   */
  getStats() {
    const totalSessions = this.loginSessions.size
    const activeWindows = this.qrWindows.size
    const waitingSessions = Array.from(this.loginSessions.values())
      .filter(session => session.status === 'waiting_scan').length

    return {
      totalSessions,
      activeWindows,
      waitingSessions
    }
  }
}

// 创建单例
const qrLoginManager = new QRLoginManager()

module.exports = { QRLoginManager, qrLoginManager }