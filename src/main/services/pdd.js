const { BrowserWindow, session } = require('electron')
const { windowManager } = require('../window')
const pddLoginService = require('./pdd-login')
const pddDataSyncService = require('./pdd-data-sync')
const automationEngine = require('./automation-engine')

// 拼多多商家后台URL
const PDD_MERCHANT_URL = 'https://mms.pinduoduo.com/'
const PDD_API_BASE = 'https://mms.pinduoduo.com/api'

async function login(args) {
  const { shopName, type = 'qrcode' } = args

  try {
    if (type === 'qrcode') {
      // 使用新的二维码登录系统
      return await new Promise((resolve) => {
        pddLoginService.createQRCodeLogin(shopName, (result) => {
          if (result.success) {
            // 发送登录成功通知
            const { sendNotification } = require('./notification')
            sendNotification({
              title: '登录成功',
              body: `店铺 ${shopName} 登录成功`
            })

            resolve({
              success: true,
              shopInfo: result.shopInfo,
              message: '登录成功'
            })
          } else {
            resolve({
              success: false,
              error: result.error
            })
          }
        })
      })
    } else {
      // 传统的浏览器窗口登录方式（备用）
      return await traditionalLogin(args)
    }
  } catch (error) {
    console.error('登录过程出错:', error)
    return { success: false, error: { message: error.message } }
  }
}

async function traditionalLogin(args) {
  const { shopName } = args

  try {
    const windowId = await windowManager.openWindow({
      url: PDD_MERCHANT_URL,
      width: 1200,
      height: 800,
      title: `${shopName} - 拼多多商家后台登录`,
      partition: `persist:pdd_${shopName}_${Date.now()}`
    })

    if (!windowId.success) {
      return { success: false, error: { message: '创建登录窗口失败' } }
    }

    return {
      success: true,
      windowId: windowId.winId,
      message: '请在新窗口中完成登录'
    }
  } catch (error) {
    console.error('传统登录失败:', error)
    return { success: false, error: { message: error.message } }
  }
}

async function getShopInfoFromWindow(window) {
  try {
    // 注入JavaScript获取店铺信息
    const shopInfo = await window.webContents.executeJavaScript(`
      (function() {
        // 尝试获取店铺信息的多种方式
        let shopData = {}

        // 从页面中提取店铺信息
        const shopNameElement = document.querySelector('[data-shop-name]') ||
                               document.querySelector('.shop-name') ||
                               document.querySelector('.merchant-name')

        if (shopNameElement) {
          shopData.name = shopNameElement.textContent.trim()
        }

        // 获取用户信息
        const userInfo = window.userInfo || {}
        shopData.userId = userInfo.userId || ''
        shopData.username = userInfo.username || ''

        // 获取店铺ID
        const shopId = window.shopId || ''
        shopData.shopId = shopId

        return shopData
      })()
    `)

    return shopInfo
  } catch (error) {
    console.error('获取店铺信息失败:', error)
    return {}
  }
}

async function saveShopInfo(shopInfo) {
  const { database } = require('../database')

  try {
    const shopData = {
      ...shopInfo,
      status: 'active',
      loginTime: new Date(),
      updatedAt: new Date()
    }

    await database.handleRequest({
      dbName: 'shops',
      cmd: 'insert',
      row: shopData
    })

    return { success: true }
  } catch (error) {
    console.error('保存店铺信息失败:', error)
    return { error: { message: error.message } }
  }
}

/**
 * 检查登录状态
 */
async function checkLoginStatus(args) {
  const { shopId } = args
  return await pddLoginService.checkLoginStatus(shopId)
}

/**
 * 刷新登录状态
 */
async function refreshLogin(args) {
  const { shopId } = args
  return await pddLoginService.refreshLogin(shopId)
}

/**
 * 注销登录
 */
async function logout(args) {
  const { shopId } = args
  return await pddLoginService.logout(shopId)
}

/**
 * 同步店铺数据
 */
async function syncShopData(args) {
  return await pddDataSyncService.syncShopData(args)
}

/**
 * 批量同步所有��铺数据
 */
async function syncAllShops(args) {
  return await pddDataSyncService.syncAllShops(args)
}

/**
 * 启动自动同步
 */
async function startAutoSync(args) {
  const { interval } = args
  pddDataSyncService.startAutoSync(interval)
  return { success: true, message: '自动同步已启动' }
}

/**
 * 停止自动同步
 */
async function stopAutoSync() {
  pddDataSyncService.stopAutoSync()
  return { success: true, message: '自动同步已停止' }
}

/**
 * 停止自动化任务
 */
async function stopAutomationTask(args) {
  const { taskId } = args
  automationEngine.stopTask(taskId)
  return { success: true, message: '自动化任务已停止' }
}

/**
 * 停止所有自动化任务
 */
async function stopAllAutomationTasks() {
  automationEngine.stopAllTasks()
  return { success: true, message: '所有自动化任务已停止' }
}

/**
 * 获取运行中的任务
 */
async function getRunningTasks() {
  const tasks = automationEngine.getRunningTasks()
  return { success: true, data: tasks }
}

async function getShops(args) {
  const { database } = require('../database')

  try {
    const shops = await database.handleRequest({
      dbName: 'shops',
      cmd: 'search'
    })

    return { data: shops }
  } catch (error) {
    console.error('获取店铺列表失败:', error)
    return { error: { message: error.message } }
  }
}

async function getShopData(args) {
  const { shopId, dateRange } = args

  try {
    // 这里应该调用拼多多API获取店铺数据
    // 目前返回模拟数据
    const mockData = {
      shopId,
      dateRange,
      salesAmount: Math.floor(Math.random() * 100000) / 100,
      promotionFee: Math.floor(Math.random() * 10000) / 100,
      visitors: Math.floor(Math.random() * 1000),
      refundAmount: Math.floor(Math.random() * 5000) / 100,
      refundRate: Math.floor(Math.random() * 10) / 100,
      roi: Math.floor(Math.random() * 5) / 100,
      orderCount: Math.floor(Math.random() * 100),
      penaltyAmount: Math.floor(Math.random() * 1000) / 100
    }

    return { data: mockData }
  } catch (error) {
    console.error('获取店铺数据失败:', error)
    return { error: { message: error.message } }
  }
}

async function autoOperation(args) {
  const { shopId, operation, params } = args

  try {
    // 打开店铺操作窗口
    const windowId = await windowManager.openWindow({
      url: PDD_MERCHANT_URL,
      width: 1200,
      height: 800,
      title: `${operation} - 店铺操作`,
      partition: `persist:pdd_operation_${shopId}_${Date.now()}`
    })

    if (!windowId.success) {
      return { error: { message: '创建操作窗口失败' } }
    }

    const operationWindow = BrowserWindow.fromId(windowId.winId)

    // 使用真正的自动化引擎
    try {
      // 等待页面加载完成
      await new Promise(resolve => {
        operationWindow.webContents.on('did-finish-load', resolve)
      })

      // 额外等待页面渲染完成
      await new Promise(resolve => setTimeout(resolve, 2000))

      // 执行自动化操作
      const automationResult = await automationEngine.executeAutomation({
        shopId,
        operation,
        params,
        windowId: windowId.winId
      })

      return {
        success: automationResult.success,
        windowId: windowId.winId,
        taskId: automationResult.taskId,
        result: automationResult.result,
        message: automationResult.message
      }

    } catch (error) {
      console.error('自动化操作失败:', error)
      return {
        success: false,
        windowId: windowId.winId,
        error: { message: error.message }
      }
    }
  } catch (error) {
    console.error('自动化操作失败:', error)
    return { error: { message: error.message } }
  }
}

async function executeUploadProduct(window, params) {
  try {
    // 注入JavaScript执行上传商品操作
    await window.webContents.executeJavaScript(`
      (function() {
        console.log('开始执行上传商品操作');
        // 这里应该实现具体的上传商品逻辑
        return { success: true, message: '上传商品操作执行完成' };
      })()
    `)
  } catch (error) {
    console.error('执行上传商品操作失败:', error)
  }
}

async function executeUpdatePrice(window, params) {
  try {
    await window.webContents.executeJavaScript(`
      (function() {
        console.log('开始执行更新价格操作');
        // 这里应该实现具体的更新价格逻辑
        return { success: true, message: '更新价格操作执行完成' };
      })()
    `)
  } catch (error) {
    console.error('执行更新价格操作失败:', error)
  }
}

async function executeManageInventory(window, params) {
  try {
    await window.webContents.executeJavaScript(`
      (function() {
        console.log('开始执行库存管理操作');
        // 这里应该实现具体的库存管理逻辑
        return { success: true, message: '库存管理操作执行完成' };
      })()
    `)
  } catch (error) {
    console.error('执行库存管理操作失败:', error)
  }
}

module.exports = {
  login,
  getShops,
  getShopData,
  autoOperation,
  checkLoginStatus,
  refreshLogin,
  logout,
  syncShopData,
  syncAllShops,
  startAutoSync,
  stopAutoSync,
  stopAutomationTask,
  stopAllAutomationTasks,
  getRunningTasks
}