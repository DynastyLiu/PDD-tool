const { BrowserWindow, session } = require('electron')
const path = require('path')
const { windowManager } = require('../window')

// 拼多多商家后台相关URL
const PDD_LOGIN_URL = 'https://mms.pinduoduo.com/login'
const PDD_MERCHANT_URL = 'https://mms.pinduoduo.com/'
const PDD_QRCODE_API = 'https://mms.pinduoduo.com/login/qrcode'

class PDDLoginService {
  constructor() {
    this.loginWindows = new Map()
    this.loginCallbacks = new Map()
  }

  /**
   * 创建二维码登录窗口
   */
  async createQRCodeLogin(shopName, callback) {
    const windowId = `login_${shopName}_${Date.now()}`

    try {
      // 创建登录窗口
      const loginWindow = new BrowserWindow({
        width: 400,
        height: 500,
        title: `${shopName} - 扫码登录`,
        webPreferences: {
          preload: path.join(__dirname, '..', '..', 'preload', 'index.js'),
          partition: `persist:pdd_${windowId}`,
          nodeIntegration: false,
          contextIsolation: true,
          webSecurity: true
        },
        show: false,
        autoHideMenuBar: true
      })

      // 窗口准备就绪后显示
      loginWindow.once('ready-to-show', () => {
        loginWindow.show()
        this.startQRCodeLogin(loginWindow, shopName, callback)
      })

      // 加载登录页面
      await loginWindow.loadURL(PDD_LOGIN_URL)

      this.loginWindows.set(windowId, loginWindow)
      this.loginCallbacks.set(windowId, callback)

      // 监听窗口关闭事件
      loginWindow.on('closed', () => {
        this.loginWindows.delete(windowId)
        this.loginCallbacks.delete(windowId)
      })

      return { success: true, windowId }
    } catch (error) {
      console.error('创建登录窗口失败:', error)
      return { success: false, error: error.message }
    }
  }

  /**
   * 开始二维码登录流程
   */
  async startQRCodeLogin(loginWindow, shopName, callback) {
    try {
      // 注入登录监听脚本
      await loginWindow.webContents.executeJavaScript(`
        (function() {
          console.log('开始监听拼多多登录状态...');

          // 监听二维码状态
          let loginCheckInterval;
          let currentStep = 'qrcode';

          // 检查登录状态的函数
          function checkLoginStatus() {
            const url = window.location.href;
            const title = document.title;

            console.log('当前URL:', url);
            console.log('当前标题:', title);

            // 检查是否已经登录成功
            if (url.includes('/home') || url.includes('/dashboard') || title.includes('商家后台')) {
              console.log('检测到登录成功!');
              clearInterval(loginCheckInterval);

              // 通知主进程登录成功
              window.electronAPI?.notifyLoginSuccess?.({
                status: 'success',
                shopName: '${shopName}',
                url: url,
                timestamp: Date.now()
              });

              return true;
            }

            // 检查二维码状态
            const qrCodeElement = document.querySelector('.qrcode img, .qr-code img, [class*="qrcode"] img');
            if (qrCodeElement && currentStep === 'qrcode') {
              console.log('二维码已加载，请使用手机扫码');
              currentStep = 'waiting_scan';

              // 通知二维码已就绪
              window.electronAPI?.notifyQRCodeReady?.({
                status: 'qrcode_ready',
                shopName: '${shopName}',
                timestamp: Date.now()
              });
            }

            // 检查是否已扫码
            const scanSuccessElement = document.querySelector('.scan-success, [class*="success"], .login-success');
            if (scanSuccessElement && currentStep === 'waiting_scan') {
              console.log('检测到扫码成功，等待确认');
              currentStep = 'waiting_confirm';

              window.electronAPI?.notifyScanSuccess?.({
                status: 'scan_success',
                shopName: '${shopName}',
                timestamp: Date.now()
              });
            }

            return false;
          }

          // 开始检查登录状态
          loginCheckInterval = setInterval(checkLoginStatus, 1000);

          // 立即执行一次检查
          setTimeout(checkLoginStatus, 2000);

          // 页面加载完成后的检查
          if (document.readyState === 'complete') {
            setTimeout(checkLoginStatus, 1000);
          } else {
            document.addEventListener('DOMContentLoaded', function() {
              setTimeout(checkLoginStatus, 1000);
            });
          }

          // 监听URL变化
          let lastUrl = window.location.href;
          setInterval(function() {
            if (window.location.href !== lastUrl) {
              lastUrl = window.location.href;
              setTimeout(checkLoginStatus, 500);
            }
          }, 500);

        })();
      `)

      // 注入通信API
      await loginWindow.webContents.executeJavaScript(`
        window.electronAPI = {
          notifyQRCodeReady: (data) => {
            console.log('二维码就绪通知:', data);
          },
          notifyScanSuccess: (data) => {
            console.log('扫码成功通知:', data);
          },
          notifyLoginSuccess: (data) => {
            console.log('登录成功通知:', data);
            // 通过自定义事件通知主进程
            window.dispatchEvent(new CustomEvent('pdd-login-success', { detail: data }));
          }
        };
      `)

      // 监听登录成功事件
      loginWindow.webContents.on('did-navigate', (event, url) => {
        console.log('页面导航到:', url)
        if (url.includes('/home') || url.includes('/dashboard')) {
          this.handleLoginSuccess(loginWindow, shopName, url, callback)
        }
      })

      // 监听登录成功的自定义事件
      loginWindow.webContents.on('did-finish-load', () => {
        loginWindow.webContents.executeJavaScript(`
          document.addEventListener('pdd-login-success', function(event) {
            console.log('收到登录成功事件:', event.detail);
          });
        `)
      })

    } catch (error) {
      console.error('启动二维码登录失败:', error)
      callback?.({ success: false, error: error.message })
    }
  }

  /**
   * 处理登录成功
   */
  async handleLoginSuccess(loginWindow, shopName, redirectUrl, callback) {
    try {
      console.log('处理登录成功:', shopName, redirectUrl)

      // 获取登录后的店铺信息
      const shopInfo = await this.extractShopInfo(loginWindow)

      // 获取Cookie用于后续API调用
      const cookies = await loginWindow.webContents.session.cookies.get({})

      // 获取用户信息
      const userInfo = await this.extractUserInfo(loginWindow)

      const loginResult = {
        success: true,
        shopName,
        shopInfo,
        userInfo,
        cookies: cookies.map(cookie => ({
          name: cookie.name,
          value: cookie.value,
          domain: cookie.domain,
          path: cookie.path,
          secure: cookie.secure,
          httpOnly: cookie.httpOnly,
          expirationDate: cookie.expirationDate
        })),
        loginTime: new Date(),
        redirectUrl
      }

      // 保存登录信息
      await this.saveLoginInfo(loginResult)

      // 回调通知登录成功
      callback?.(loginResult)

      // 延迟关闭登录窗口
      setTimeout(() => {
        loginWindow.close()
      }, 2000)

    } catch (error) {
      console.error('处理登录成功失败:', error)
      callback?.({ success: false, error: error.message })
    }
  }

  /**
   * 提取店铺信息
   */
  async extractShopInfo(loginWindow) {
    try {
      const shopInfo = await loginWindow.webContents.executeJavaScript(`
        (function() {
          const shopData = {};

          // 尝试从多个位置获取店铺信息
          const shopNameElements = [
            document.querySelector('.shop-name'),
            document.querySelector('.merchant-name'),
            document.querySelector('[data-shop-name]'),
            document.querySelector('.user-name'),
            document.querySelector('.nickname')
          ];

          for (const element of shopNameElements) {
            if (element && element.textContent.trim()) {
              shopData.name = element.textContent.trim();
              break;
            }
          }

          // 尝试获取店铺ID
          const shopIdElements = [
            document.querySelector('[data-shop-id]'),
            document.querySelector('.shop-id'),
            document.querySelector('.merchant-id')
          ];

          for (const element of shopIdElements) {
            if (element) {
              shopData.shopId = element.textContent.trim() || element.getAttribute('data-shop-id');
              break;
            }
          }

          // 从全局变量获取信息
          if (window.shopInfo) {
            Object.assign(shopData, window.shopInfo);
          }

          if (window.merchantInfo) {
            Object.assign(shopData, window.merchantInfo);
          }

          return shopData;
        })();
      `)

      return shopInfo
    } catch (error) {
      console.error('提取店铺信息失败:', error)
      return {}
    }
  }

  /**
   * 提取用户信息
   */
  async extractUserInfo(loginWindow) {
    try {
      const userInfo = await loginWindow.webContents.executeJavaScript(`
        (function() {
          const userData = {};

          // 尝试获取用户信息
          const userElements = [
            document.querySelector('.user-info'),
            document.querySelector('.account-info'),
            document.querySelector('.profile-info')
          ];

          for (const element of userElements) {
            if (element) {
              userData.info = element.textContent.trim();
              break;
            }
          }

          // 从全局变量获取
          if (window.userInfo) {
            Object.assign(userData, window.userInfo);
          }

          if (window.userData) {
            Object.assign(userData, window.userData);
          }

          return userData;
        })();
      `)

      return userInfo
    } catch (error) {
      console.error('提取用户信息失败:', error)
      return {}
    }
  }

  /**
   * 保存登录信息
   */
  async saveLoginInfo(loginResult) {
    try {
      const { database } = require('../database')

      const shopData = {
        ...loginResult.shopInfo,
        ...loginResult.userInfo,
        status: 'active',
        loginTime: loginResult.loginTime,
        lastSyncTime: new Date(),
        cookies: loginResult.cookies,
        partition: `persist:pdd_${loginResult.shopName}`,
        createdAt: new Date(),
        updatedAt: new Date()
      }

      await database.handleRequest({
        dbName: 'shops',
        cmd: 'insert',
        row: shopData
      })

      console.log('登录信息保存成功:', shopData.name)
    } catch (error) {
      console.error('保存登录信息失败:', error)
    }
  }

  /**
   * 检查登录状态
   */
  async checkLoginStatus(shopId) {
    try {
      const { database } = require('../database')

      const shops = await database.handleRequest({
        dbName: 'shops',
        cmd: 'findLimit',
        query: { shopId },
        limit: 1
      })

      if (shops && shops.length > 0) {
        const shop = shops[0]
        const isExpired = (Date.now() - new Date(shop.loginTime).getTime()) > 24 * 60 * 60 * 1000 // 24小时
        return {
          isLoggedIn: !isExpired,
          shop
        }
      }

      return { isLoggedIn: false }
    } catch (error) {
      console.error('检查登录状态失败:', error)
      return { isLoggedIn: false, error: error.message }
    }
  }

  /**
   * 刷新登录状态
   */
  async refreshLogin(shopId) {
    try {
      const { windowManager } = require('../window')

      const response = await windowManager.openWindow({
        url: 'https://mms.pinduoduo.com/',
        width: 1200,
        height: 800,
        title: '刷新登录状态',
        partition: `persist:pdd_refresh_${Date.now()}`
      })

      return response
    } catch (error) {
      console.error('刷新登录失败:', error)
      return { success: false, error: error.message }
    }
  }

  /**
   * 注销登录
   */
  async logout(shopId) {
    try {
      const { database } = require('../database')
      const { cookieService } = require('./cookie')

      // 获取店铺信息
      const shops = await database.handleRequest({
        dbName: 'shops',
        cmd: 'findLimit',
        query: { shopId },
        limit: 1
      })

      if (shops && shops.length > 0) {
        const shop = shops[0]

        // 清除Cookie
        if (shop.partition) {
          await cookieService.clearSession({ partition: shop.partition })
        }

        // 更新店铺状态
        await database.handleRequest({
          dbName: 'shops',
          cmd: 'update',
          row: {
            _id: shop._id,
            status: 'offline',
            logoutTime: new Date()
          }
        })
      }

      return { success: true }
    } catch (error) {
      console.error('注销登录失败:', error)
      return { success: false, error: error.message }
    }
  }
}

module.exports = new PDDLoginService()
