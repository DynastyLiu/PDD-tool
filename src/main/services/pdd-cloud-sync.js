const { BrowserWindow, session } = require('electron')
const { httpService } = require('./http')
const { database } = require('../database')

/**
 * 拼多多云服务数据同步
 * 实现与拼多多商家版云服务器的实时数据同步
 */
class PDDCloudSyncService {
  constructor() {
    this.syncInterval = null
    this.lastSyncTime = null
    this.isSyncing = false
    this.syncQueue = []
    this.databaseAvailable = database && typeof database.handleRequest === 'function'
    if (!this.databaseAvailable) {
      console.error('警告: 数据库模块不可用，云同步功能将被禁用')
    }
    this.apiEndpoints = {
      // 拼多多商家版API端点（模拟）
      base: 'https://mms.pinduoduo.com/api',
      shops: '/shops',
      orders: '/orders',
      products: '/products',
      analytics: '/analytics',
      inventory: '/inventory'
    }
  }

  /**
   * 初始化云同步服务
   */
  async init() {
    console.log('初始化拼多多云同步��务...')

    // 启动定期同步
    this.startPeriodicSync()

    // 监听数据变化事件
    this.setupDataChangeListeners()

    // 启动双向同步监听
    this.startBidirectionalSync()
  }

  /**
   * 启动定期同步
   */
  startPeriodicSync(interval = 5 * 60 * 1000) { // 默认5分钟
    if (this.syncInterval) {
      clearInterval(this.syncInterval)
    }

    this.syncInterval = setInterval(async () => {
      if (!this.isSyncing) {
        await this.performFullSync()
      }
    }, interval)

    console.log('定期同步已启动，间隔:', interval / 1000, '秒')
  }

  /**
   * 停止定期同步
   */
  stopPeriodicSync() {
    if (this.syncInterval) {
      clearInterval(this.syncInterval)
      this.syncInterval = null
      console.log('定期同步已停止')
    }
  }

  /**
   * 执行完整同步
   */
  async performFullSync() {
    if (this.isSyncing) {
      console.log('同步正在进行中，跳过本次同步')
      return
    }

    this.isSyncing = true
    try {
      console.log('开始执行完整数据同步...')

      const shops = await this.getAllShops()
      const syncResults = []

      for (const shop of shops) {
        try {
          const result = await this.syncShopData(shop)
          syncResults.push({
            shopId: shop._id,
            shopName: shop.name,
            ...result
          })
        } catch (error) {
          console.error(`同步店铺 ${shop.name} 失败:`, error)
          syncResults.push({
            shopId: shop._id,
            shopName: shop.name,
            success: false,
            error: error.message
          })
        }
      }

      this.lastSyncTime = new Date()
      console.log('完整数据同步完成，结果:', syncResults)

      return {
        success: true,
        results: syncResults,
        syncTime: this.lastSyncTime
      }

    } catch (error) {
      console.error('完整数据同步失败:', error)
      return {
        success: false,
        error: error.message
      }
    } finally {
      this.isSyncing = false
    }
  }

  /**
   * 同步单个店铺数据
   */
  async syncShopData(shop) {
    try {
      // 检查店铺登录状态
      const loginStatus = await this.checkShopLoginStatus(shop)
      if (!loginStatus.isLoggedIn) {
        throw new Error('店铺未登录或登录已过期')
      }

      const syncData = {}

      // 同步订单数据
      const ordersResult = await this.syncOrders(shop)
      syncData.orders = ordersResult

      // 同步商品数据
      const productsResult = await this.syncProducts(shop)
      syncData.products = productsResult

      // 同步库存数据
      const inventoryResult = await this.syncInventory(shop)
      syncData.inventory = inventoryResult

      // 同步分析数据
      const analyticsResult = await this.syncAnalytics(shop)
      syncData.analytics = analyticsResult

      // 更新本地数据库
      await this.updateLocalDatabase(shop._id, syncData)

      return {
        success: true,
        data: syncData,
        message: `店铺 ${shop.name} 数据同步成功`
      }

    } catch (error) {
      console.error(`同步店铺 ${shop.name} 数据失败:`, error)
      throw error
    }
  }

  /**
   * 同步订单数据
   */
  async syncOrders(shop) {
    try {
      console.log('同步订单数据:', shop.name)

      // 创建订单同步窗口
      const syncWindow = await this.createSyncWindow(shop)

      try {
        // 导航到订单页面
        await syncWindow.webContents.executeJavaScript(`
          window.location.href = 'https://mms.pinduoduo.com/orders';
        `)

        // 等待页面加载
        await new Promise(resolve => setTimeout(resolve, 3000))

        // 爬取订单数据
        const ordersData = await syncWindow.webContents.executeJavaScript(`
          (function() {
            const orders = [];
            const orderElements = document.querySelectorAll('.order-item, .order-row');

            orderElements.forEach((element, index) => {
              if (index >= 100) return; // 限制数量

              const order = {
                id: element.getAttribute('data-id') || '',
                orderNo: element.querySelector('.order-no, .order-number')?.textContent?.trim() || '',
                amount: element.querySelector('.amount, .order-amount')?.textContent?.trim() || '',
                status: element.querySelector('.status, .order-status')?.textContent?.trim() || '',
                customerName: element.querySelector('.customer-name')?.textContent?.trim() || '',
                productCount: element.querySelector('.product-count')?.textContent?.trim() || '',
                createTime: element.querySelector('.create-time, .order-time')?.textContent?.trim() || '',
                paymentTime: element.querySelector('.payment-time')?.textContent?.trim() || '',
                shipTime: element.querySelector('.ship-time')?.textContent?.trim() || '',
                address: element.querySelector('.address')?.textContent?.trim() || ''
              };

              if (order.orderNo) {
                orders.push({
                  ...order,
                  shopId: '${shop._id}',
                  syncTime: new Date().toISOString(),
                  source: 'cloud'
                });
              }
            });

            return orders;
          })();
        `)

        syncWindow.close()

        // 保存到本地数据库
        if (ordersData.length > 0) {
          await this.saveOrdersData(shop._id, ordersData)
        }

        return {
          success: true,
          count: ordersData.length,
          data: ordersData
        }

      } catch (error) {
        syncWindow.close()
        throw error
      }

    } catch (error) {
      console.error('同步订单数据失败:', error)
      return {
        success: false,
        error: error.message,
        count: 0
      }
    }
  }

  /**
   * 同步商品数据
   */
  async syncProducts(shop) {
    try {
      console.log('同步商品数据:', shop.name)

      const syncWindow = await this.createSyncWindow(shop)

      try {
        // 导航到商品页面
        await syncWindow.webContents.executeJavaScript(`
          window.location.href = 'https://mms.pinduoduo.com/goods';
        `)

        await new Promise(resolve => setTimeout(resolve, 3000))

        const productsData = await syncWindow.webContents.executeJavaScript(`
          (function() {
            const products = [];
            const productElements = document.querySelectorAll('.product-item, .goods-item');

            productElements.forEach((element, index) => {
              if (index >= 200) return; // 限制数量

              const product = {
                id: element.getAttribute('data-id') || '',
                name: element.querySelector('.product-name, .goods-name')?.textContent?.trim() || '',
                price: element.querySelector('.price, .product-price')?.textContent?.trim() || '',
                originalPrice: element.querySelector('.original-price')?.textContent?.trim() || '',
                stock: element.querySelector('.stock, .product-stock')?.textContent?.trim() || '',
                sales: element.querySelector('.sales, .product-sales')?.textContent?.trim() || '',
                status: element.querySelector('.status, .product-status')?.textContent?.trim() || '',
                category: element.querySelector('.category')?.textContent?.trim() || '',
                brand: element.querySelector('.brand')?.textContent?.trim() || '',
                rating: element.querySelector('.rating')?.textContent?.trim() || '',
                reviewCount: element.querySelector('.review-count')?.textContent?.trim() || '',
                imageUrl: element.querySelector('img')?.src || '',
                updateTime: new Date().toISOString()
              };

              if (product.name) {
                products.push({
                  ...product,
                  shopId: '${shop._id}',
                  syncTime: new Date().toISOString(),
                  source: 'cloud'
                });
              }
            });

            return products;
          })();
        `)

        syncWindow.close()

        // 保存到本地数据库
        if (productsData.length > 0) {
          await this.saveProductsData(shop._id, productsData)
        }

        return {
          success: true,
          count: productsData.length,
          data: productsData
        }

      } catch (error) {
        syncWindow.close()
        throw error
      }

    } catch (error) {
      console.error('同步商品数据失败:', error)
      return {
        success: false,
        error: error.message,
        count: 0
      }
    }
  }

  /**
   * 同步库存数据
   */
  async syncInventory(shop) {
    try {
      console.log('同步库存数据:', shop.name)

      const syncWindow = await this.createSyncWindow(shop)

      try {
        await syncWindow.webContents.executeJavaScript(`
          window.location.href = 'https://mms.pinduoduo.com/inventory';
        `)

        await new Promise(resolve => setTimeout(resolve, 3000))

        const inventoryData = await syncWindow.webContents.executeJavaScript(`
          (function() {
            const inventory = [];
            const inventoryElements = document.querySelectorAll('.inventory-item, .stock-item');

            inventoryElements.forEach((element, index) => {
              if (index >= 100) return;

              const item = {
                productId: element.getAttribute('data-product-id') || '',
                productName: element.querySelector('.product-name')?.textContent?.trim() || '',
                sku: element.querySelector('.sku')?.textContent?.trim() || '',
                currentStock: element.querySelector('.current-stock')?.textContent?.trim() || '',
                availableStock: element.querySelector('.available-stock')?.textContent?.trim() || '',
                lockedStock: element.querySelector('.locked-stock')?.textContent?.trim() || '',
                lowStockThreshold: element.querySelector('.low-stock-threshold')?.textContent?.trim() || '',
                status: element.querySelector('.status')?.textContent?.trim() || '',
                lastUpdate: new Date().toISOString()
              };

              if (item.productName) {
                inventory.push({
                  ...item,
                  shopId: '${shop._id}',
                  syncTime: new Date().toISOString(),
                  source: 'cloud'
                });
              }
            });

            return inventory;
          })();
        `)

        syncWindow.close()

        if (inventoryData.length > 0) {
          await this.saveInventoryData(shop._id, inventoryData)
        }

        return {
          success: true,
          count: inventoryData.length,
          data: inventoryData
        }

      } catch (error) {
        syncWindow.close()
        throw error
      }

    } catch (error) {
      console.error('同步库存数据失败:', error)
      return {
        success: false,
        error: error.message,
        count: 0
      }
    }
  }

  /**
   * 同步分析数据
   */
  async syncAnalytics(shop) {
    try {
      console.log('同步分析数据:', shop.name)

      const syncWindow = await this.createSyncWindow(shop)

      try {
        await syncWindow.webContents.executeJavaScript(`
          window.location.href = 'https://mms.pinduoduo.com/analytics';
        `)

        await new Promise(resolve => setTimeout(resolve, 3000))

        const analyticsData = await syncWindow.webContents.executeJavaScript(`
          (function() {
            const analytics = {
              summary: {},
              traffic: [],
              sales: [],
              conversion: {}
            };

            // 获取概要数据
            const summaryElements = {
              totalSales: document.querySelector('.total-sales, .revenue-amount'),
              totalOrders: document.querySelector('.total-orders, .order-count'),
              totalVisitors: document.querySelector('.total-visitors, .visitor-count'),
              conversionRate: document.querySelector('.conversion-rate, .cr-rate'),
              avgOrderValue: document.querySelector('.avg-order-value, .aov'),
              roi: document.querySelector('.roi')
            };

            for (const [key, element] of Object.entries(summaryElements)) {
              if (element) {
                analytics.summary[key] = element.textContent.trim();
              }
            }

            // 获取流量数据
            const trafficElements = document.querySelectorAll('.traffic-source-item');
            trafficElements.forEach(element => {
              const source = element.querySelector('.source-name')?.textContent?.trim();
              const value = element.querySelector('.source-value')?.textContent?.trim();
              if (source && value) {
                analytics.traffic.push({ source, value });
              }
            });

            // 获取销售趋势数据
            const salesElements = document.querySelectorAll('.sales-trend-item');
            salesElements.forEach(element => {
              const date = element.querySelector('.date')?.textContent?.trim();
              const amount = element.querySelector('.amount')?.textContent?.trim();
              if (date && amount) {
                analytics.sales.push({ date, amount });
              }
            });

            return {
              ...analytics,
              shopId: '${shop._id}',
              syncTime: new Date().toISOString(),
              date: new Date().toISOString().split('T')[0],
              source: 'cloud'
            };
          })();
        `)

        syncWindow.close()

        await this.saveAnalyticsData(shop._id, analyticsData)

        return {
          success: true,
          data: analyticsData
        }

      } catch (error) {
        syncWindow.close()
        throw error
      }

    } catch (error) {
      console.error('同步分析数据失败:', error)
      return {
        success: false,
        error: error.message
      }
    }
  }

  /**
   * 创建同步窗口
   */
  async createSyncWindow(shop) {
    return new Promise((resolve, reject) => {
      const syncWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        show: false,
        webPreferences: {
          partition: shop.partition || `persist:pdd_${shop._id}`,
          nodeIntegration: false,
          contextIsolation: true
        }
      })

      syncWindow.once('ready-to-show', () => {
        syncWindow.show()
        resolve(syncWindow)
      })

      syncWindow.loadURL('https://mms.pinduoduo.com/home')
        .catch(reject)
    })
  }

  /**
   * 检查店铺登录状态
   */
  async checkShopLoginStatus(shop) {
    try {
      const testWindow = new BrowserWindow({
        width: 800,
        height: 600,
        show: false,
        webPreferences: {
          partition: shop.partition || `persist:pdd_${shop._id}`,
          nodeIntegration: false,
          contextIsolation: true
        }
      })

      await testWindow.loadURL('https://mms.pinduoduo.com/home')

      const isLoggedIn = await testWindow.webContents.executeJavaScript(`
        (function() {
          // 检查是否已登录
          const loginElements = document.querySelectorAll('.user-info, .shop-name, .merchant-name');
          return loginElements.length > 0;
        })();
      `)

      testWindow.close()

      return { isLoggedIn }
    } catch (error) {
      console.error('检查登录状态失败:', error)
      return { isLoggedIn: false }
    }
  }

  /**
   * 设置数据变化监听器
   */
  setupDataChangeListeners() {
    // 监听本地数据变化
    // 这里可以添加文件监听或数据库触发器
  }

  /**
   * 更新本地数据库
   */
  async updateLocalDatabase(shopId, syncData) {
    try {
      // 更新最后同步时间
      await database.handleRequest({
        dbName: 'shops',
        cmd: 'update',
        row: {
          _id: shopId,
          lastCloudSync: new Date(),
          cloudSyncStatus: 'success'
        }
      })

      console.log(`店铺 ${shopId} 本地数据库已更新`)
    } catch (error) {
      console.error('更新本地数据库失败:', error)
    }
  }

  // 数据保存辅助方法
  async saveOrdersData(shopId, data) {
    try {
      await database.handleRequest({
        dbName: 'shop_orders',
        cmd: 'insertMany',
        rows: data
      })
    } catch (error) {
      console.error('保存订单数据失败:', error)
    }
  }

  async saveProductsData(shopId, data) {
    try {
      await database.handleRequest({
        dbName: 'shop_products',
        cmd: 'insertMany',
        rows: data
      })
    } catch (error) {
      console.error('保存商品数据失败:', error)
    }
  }

  async saveInventoryData(shopId, data) {
    try {
      await database.handleRequest({
        dbName: 'shop_inventory',
        cmd: 'insertMany',
        rows: data
      })
    } catch (error) {
      console.error('保存库存数据失败:', error)
    }
  }

  async saveAnalyticsData(shopId, data) {
    try {
      await database.handleRequest({
        dbName: 'shop_analytics',
        cmd: 'insert',
        row: data
      })
    } catch (error) {
      console.error('保存分析数据失败:', error)
    }
  }

  async getAllShops() {
    try {
      if (!this.databaseAvailable) {
        console.error('数据库不可用，无法获取店铺数据')
        return []
      }
      return await database.handleRequest({
        dbName: 'shops',
        cmd: 'search'
      })
    } catch (error) {
      console.error('获取店铺列表失败:', error)
      return []
    }
  }

  /**
   * 获取同步状态
   */
  getSyncStatus() {
    return {
      isSyncing: this.isSyncing,
      lastSyncTime: this.lastSyncTime,
      queueLength: this.syncQueue.length
    }
  }

  /**
   * 手动触发同步
   */
  async triggerSync(shopIds = []) {
    if (this.isSyncing) {
      return { success: false, message: '同步正在进行中' }
    }

    try {
      if (shopIds.length > 0) {
        // 同步指定店铺
        const shops = await this.getAllShops()
        const targetShops = shops.filter(shop => shopIds.includes(shop._id))

        const results = []
        for (const shop of targetShops) {
          const result = await this.syncShopData(shop)
          results.push(result)
        }

        return { success: true, results }
      } else {
        // 同步所有店铺
        return await this.performFullSync()
      }
    } catch (error) {
      console.error('手动同步失败:', error)
      return { success: false, error: error.message }
    }
  }

  /**
   * 启动双向同步
   */
  startBidirectionalSync() {
    console.log('启动双向同步服务...')

    // 监听本地数据变化并同步到云端
    this.startLocalToCloudSync()

    // 启动冲突检测和解决机制
    this.startConflictResolution()
  }

  /**
   * 本地数据同步到云端
   */
  async startLocalToCloudSync() {
    // 每10秒检查一次本地数据变化
    setInterval(async () => {
      if (!this.isSyncing) {
        await this.syncLocalChangesToCloud()
      }
    }, 10 * 1000)
  }

  /**
   * 同步本地变化到云端
   */
  async syncLocalChangesToCloud() {
    try {
      console.log('检查本地数据变化...')

      // 检查商品数据变化
      const productChanges = await this.getLocalProductChanges()
      if (productChanges.length > 0) {
        await this.uploadProductChangesToCloud(productChanges)
      }

      // 检查价格变化
      const priceChanges = await this.getLocalPriceChanges()
      if (priceChanges.length > 0) {
        await this.uploadPriceChangesToCloud(priceChanges)
      }

      // 检查库存变化
      const inventoryChanges = await this.getLocalInventoryChanges()
      if (inventoryChanges.length > 0) {
        await this.uploadInventoryChangesToCloud(inventoryChanges)
      }

      // 检查订单状态变化
      const orderStatusChanges = await this.getLocalOrderStatusChanges()
      if (orderStatusChanges.length > 0) {
        await this.uploadOrderStatusChangesToCloud(orderStatusChanges)
      }

    } catch (error) {
      console.error('本地数据同步到云端失败:', error)
    }
  }

  /**
   * 获取本地商品数据变化
   */
  async getLocalProductChanges() {
    try {
      // 检查database是否可用
      if (!database || !database.handleRequest) {
        console.error('数据库模块不可用')
        return []
      }

      // 获取最近更新的商品数据
      const recentUpdates = await database.handleRequest({
        dbName: 'shop_products',
        cmd: 'search',
        query: {
          lastModified: { $gte: this.lastSyncTime || new Date(0) },
          syncStatus: { $ne: 'synced' }
        }
      })

      return recentUpdates || []
    } catch (error) {
      console.error('获取本地商品变化失败:', error)
      return []
    }
  }

  /**
   * 获取本地价格数据变化
   */
  async getLocalPriceChanges() {
    try {
      if (!this.databaseAvailable) {
        console.error('数据库不可用，无法获取价格变化')
        return []
      }

      const recentPriceChanges = await database.handleRequest({
        dbName: 'price_history',
        cmd: 'search',
        query: {
          lastModified: { $gte: this.lastSyncTime || new Date(0) },
          syncStatus: { $ne: 'synced' }
        }
      })

      return recentPriceChanges || []
    } catch (error) {
      console.error('获取本地价格变化失败:', error)
      return []
    }
  }

  /**
   * 上传商品变化到云端
   */
  async uploadProductChangesToCloud(changes) {
    for (const change of changes) {
      try {
        const shop = await this.getShopById(change.shopId)
        if (!shop) continue

        const syncWindow = await this.createSyncWindow(shop)

        // 根据变化类型执行不同的操作
        switch (change.operation) {
          case 'create':
            await this.createProductOnCloud(syncWindow, change)
            break
          case 'update':
            await this.updateProductOnCloud(syncWindow, change)
            break
          case 'delete':
            await this.deleteProductOnCloud(syncWindow, change)
            break
        }

        // 标记为已同步
        await this.markAsSynced(change, 'shop_products')

        syncWindow.close()
      } catch (error) {
        console.error('上传商品变化失败:', error)
      }
    }
  }

  /**
   * 在云端创建商品
   */
  async createProductOnCloud(syncWindow, productData) {
    try {
      await syncWindow.webContents.executeJavaScript(`
        window.location.href = 'https://mms.pinduoduo.com/goods/add';
      `)

      await new Promise(resolve => setTimeout(resolve, 3000))

      // 填充商品信息
      await syncWindow.webContents.executeJavaScript(`
        // 填充商品标题
        const titleInput = document.querySelector('input[name="title"], textarea[name="title"]');
        if (titleInput) titleInput.value = '${productData.name}';

        // 填充商品价格
        const priceInput = document.querySelector('input[name="price"]');
        if (priceInput) priceInput.value = '${productData.price}';

        // 填充商品库存
        const stockInput = document.querySelector('input[name="stock"]');
        if (stockInput) stockInput.value = '${productData.stock}';

        // 填充商品描述
        const descTextarea = document.querySelector('textarea[name="description"]');
        if (descTextarea) descTextarea.value = '${productData.description || ''}';
      `)

      // 模拟点击保存按钮
      await syncWindow.webContents.executeJavaScript(`
        const saveButton = document.querySelector('button[type="submit"], .save-btn');
        if (saveButton) saveButton.click();
      `)

      console.log('商品创建成功:', productData.name)
    } catch (error) {
      console.error('在云端创建商品失败:', error)
      throw error
    }
  }

  /**
   * 启动冲突检测和解决
   */
  startConflictResolution() {
    console.log('启动冲突检测机制...')

    // 每5分钟检测一次冲突
    setInterval(async () => {
      if (!this.isSyncing) {
        await this.detectAndResolveConflicts()
      }
    }, 5 * 60 * 1000)
  }

  /**
   * 检测和解决冲突
   */
  async detectAndResolveConflicts() {
    try {
      console.log('检测数据冲突...')

      const shops = await this.getAllShops()
      for (const shop of shops) {
        const conflicts = await this.detectShopConflicts(shop)

        if (conflicts.length > 0) {
          console.log(`店铺 ${shop.name} 发现 ${conflicts.length} 个冲突`)
          await this.resolveConflicts(conflicts)
        }
      }
    } catch (error) {
      console.error('冲突检测失败:', error)
    }
  }

  /**
   * 标记数据为已同步
   */
  async markAsSynced(item, dbName) {
    try {
      await database.handleRequest({
        dbName: dbName,
        cmd: 'update',
        row: {
          _id: item._id,
          syncStatus: 'synced',
          lastSyncTime: new Date()
        }
      })
    } catch (error) {
      console.error('标记同步状态失败:', error)
    }
  }
}

module.exports = new PDDCloudSyncService()