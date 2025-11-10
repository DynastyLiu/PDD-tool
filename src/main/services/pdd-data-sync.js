const { BrowserWindow, session } = require('electron')
const { database } = require('../database')

/**
 * 拼多多数据同步服务
 */
class PDDDataSyncService {
  constructor() {
    this.syncTasks = new Map()
    this.isSyncing = false
  }

  /**
   * 同步店铺数��
   */
  async syncShopData(args) {
    const { shopId, dataType = 'all', dateRange } = args

    try {
      console.log('开始同步店铺数据:', shopId, dataType)

      // 获取店铺信息
      const shop = await this.getShopById(shopId)
      if (!shop) {
        throw new Error('店铺不存在')
      }

      // 检查登录状态
      const loginStatus = await this.checkLoginStatus(shop)
      if (!loginStatus.isLoggedIn) {
        throw new Error('店铺未登录或登录已过期')
      }

      // 创建数据同步窗口
      const syncWindow = await this.createSyncWindow(shop)

      try {
        // 根据数据类型执行不同的同步策略
        const syncResults = {}

        if (dataType === 'all' || dataType === 'basic') {
          syncResults.basic = await this.syncBasicData(syncWindow, shop, dateRange)
        }

        if (dataType === 'all' || dataType === 'sales') {
          syncResults.sales = await this.syncSalesData(syncWindow, shop, dateRange)
        }

        if (dataType === 'all' || dataType === 'products') {
          syncResults.products = await this.syncProductData(syncWindow, shop)
        }

        if (dataType === 'all' || dataType === 'orders') {
          syncResults.orders = await this.syncOrderData(syncWindow, shop, dateRange)
        }

        if (dataType === 'all' || dataType === 'analytics') {
          syncResults.analytics = await this.syncAnalyticsData(syncWindow, shop, dateRange)
        }

        // 更新店铺的最后同步时间
        await this.updateLastSyncTime(shopId)

        syncWindow.close()

        return {
          success: true,
          data: syncResults,
          message: '数据同步完成'
        }

      } catch (syncError) {
        syncWindow.close()
        throw syncError
      }

    } catch (error) {
      console.error('同步店铺数据失败:', error)
      return {
        success: false,
        error: { message: error.message }
      }
    }
  }

  /**
   * 创建数据同步窗口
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
   * 同步基础数据
   */
  async syncBasicData(syncWindow, shop, dateRange) {
    try {
      const basicData = await syncWindow.webContents.executeJavaScript(`
        (function() {
          const data = {};

          // 尝试获取店铺基础信息
          const shopNameEl = document.querySelector('.shop-name, .merchant-name');
          if (shopNameEl) data.shopName = shopNameEl.textContent.trim();

          // 尝试获取店铺评分
          const ratingEl = document.querySelector('.rating, .score');
          if (ratingEl) data.rating = ratingEl.textContent.trim();

          // 尝试获取店铺等级
          const levelEl = document.querySelector('.level, .grade');
          if (levelEl) data.level = levelEl.textContent.trim();

          // 尝试获取主营类目
          const categoryEl = document.querySelector('.category, .main-category');
          if (categoryEl) data.category = categoryEl.textContent.trim();

          return data;
        })();
      `)

      // 保存基础数据到数据库
      await this.saveBasicData(shop._id, basicData)

      return basicData
    } catch (error) {
      console.error('同步基础数据失败:', error)
      return {}
    }
  }

  /**
   * 同步销售数据
   */
  async syncSalesData(syncWindow, shop, dateRange) {
    try {
      const salesData = await syncWindow.webContents.executeJavaScript(`
        (function() {
          const data = {
            todaySales: 0,
            yesterdaySales: 0,
            monthSales: 0,
            todayOrders: 0,
            yesterdayOrders: 0,
            monthOrders: 0,
            todayVisitors: 0,
            conversionRate: 0,
            roi: 0
          };

          // 模拟获取销售数据（实际需要根据拼多多页面结构来实现）
          const salesElements = document.querySelectorAll('[data-sales], .sales-amount');
          if (salesElements.length > 0) {
            data.todaySales = parseFloat(salesElements[0].textContent.replace(/[^0-9.]/g, '')) || 0;
          }

          const orderElements = document.querySelectorAll('[data-orders], .order-count');
          if (orderElements.length > 0) {
            data.todayOrders = parseInt(orderElements[0].textContent.replace(/[^0-9]/g, '')) || 0;
          }

          const visitorElements = document.querySelectorAll('[data-visitors], .visitor-count');
          if (visitorElements.length > 0) {
            data.todayVisitors = parseInt(visitorElements[0].textContent.replace(/[^0-9]/g, '')) || 0;
          }

          // 计算转化率
          if (data.todayVisitors > 0) {
            data.conversionRate = ((data.todayOrders / data.todayVisitors) * 100).toFixed(2);
          }

          return data;
        })();
      `)

      // 保存销售数据到数据库
      await this.saveSalesData(shop._id, salesData)

      return salesData
    } catch (error) {
      console.error('同步销售数据失败:', error)
      return {}
    }
  }

  /**
   * 同步商品数据
   */
  async syncProductData(syncWindow, shop) {
    try {
      // 导航到商品管理页面
      await syncWindow.webContents.executeJavaScript(`
        window.location.href = 'https://mms.pinduoduo.com/goods';
      `)

      // 等待页面加载
      await new Promise(resolve => setTimeout(resolve, 3000))

      const productData = await syncWindow.webContents.executeJavaScript(`
        (function() {
          const products = [];
          const productElements = document.querySelectorAll('.product-item, .goods-item');

          productElements.forEach((element, index) => {
            if (index >= 50) return; // 限制同步数量

            const product = {
              id: '',
              name: '',
              price: 0,
              stock: 0,
              sales: 0,
              status: ''
            };

            // 获取商品ID
            const idEl = element.querySelector('[data-id], .product-id');
            if (idEl) product.id = idEl.textContent.trim() || idEl.getAttribute('data-id');

            // 获取商品名称
            const nameEl = element.querySelector('.product-name, .goods-name');
            if (nameEl) product.name = nameEl.textContent.trim();

            // 获取商品价格
            const priceEl = element.querySelector('.price, .product-price');
            if (priceEl) product.price = parseFloat(priceEl.textContent.replace(/[^0-9.]/g, '')) || 0;

            // 获取库存
            const stockEl = element.querySelector('.stock, .product-stock');
            if (stockEl) product.stock = parseInt(stockEl.textContent.replace(/[^0-9]/g, '')) || 0;

            // 获取销量
            const salesEl = element.querySelector('.sales, .product-sales');
            if (salesEl) product.sales = parseInt(salesEl.textContent.replace(/[^0-9]/g, '')) || 0;

            // 获取状态
            const statusEl = element.querySelector('.status, .product-status');
            if (statusEl) product.status = statusEl.textContent.trim();

            if (product.name) {
              products.push(product);
            }
          });

          return products;
        })();
      `)

      // 保���商品数据到数据库
      await this.saveProductData(shop._id, productData)

      return productData
    } catch (error) {
      console.error('同步商品数据失败:', error)
      return []
    }
  }

  /**
   * 同步订单数据
   */
  async syncOrderData(syncWindow, shop, dateRange) {
    try {
      // 导航到订单管理页面
      await syncWindow.webContents.executeJavaScript(`
        window.location.href = 'https://mms.pinduoduo.com/orders';
      `)

      // 等待页面加载
      await new Promise(resolve => setTimeout(resolve, 3000))

      const orderData = await syncWindow.webContents.executeJavaScript(`
        (function() {
          const orders = [];
          const orderElements = document.querySelectorAll('.order-item, .order-row');

          orderElements.forEach((element, index) => {
            if (index >= 100) return; // 限制同步数量

            const order = {
              id: '',
              orderNo: '',
              amount: 0,
              status: '',
              createTime: '',
              paymentTime: '',
              shipTime: ''
            };

            // 获取订单号
            const orderNoEl = element.querySelector('.order-no, .order-number');
            if (orderNoEl) order.orderNo = orderNoEl.textContent.trim();

            // 获取订单金额
            const amountEl = element.querySelector('.amount, .order-amount');
            if (amountEl) order.amount = parseFloat(amountEl.textContent.replace(/[^0-9.]/g, '')) || 0;

            // 获取订单状态
            const statusEl = element.querySelector('.status, .order-status');
            if (statusEl) order.status = statusEl.textContent.trim();

            // 获取创建时间
            const timeEl = element.querySelector('.create-time, .order-time');
            if (timeEl) order.createTime = timeEl.textContent.trim();

            if (order.orderNo) {
              orders.push(order);
            }
          });

          return orders;
        })();
      `)

      // 保存订单数据到数据库
      await this.saveOrderData(shop._id, orderData)

      return orderData
    } catch (error) {
      console.error('同步订单数据失败:', error)
      return []
    }
  }

  /**
   * 同步分析数据
   */
  async syncAnalyticsData(syncWindow, shop, dateRange) {
    try {
      // 导航到数据分析页面
      await syncWindow.webContents.executeJavaScript(`
        window.location.href = 'https://mms.pinduoduo.com/analytics';
      `)

      // 等待页面加载
      await new Promise(resolve => setTimeout(resolve, 3000))

      const analyticsData = await syncWindow.webContents.executeJavaScript(`
        (function() {
          const data = {
            trafficSources: [],
            topProducts: [],
            conversionFunnel: {},
            customerMetrics: {}
          };

          // 尝试获取流量来源数据
          const trafficElements = document.querySelectorAll('.traffic-source-item');
          trafficElements.forEach(element => {
            const source = element.querySelector('.source-name')?.textContent.trim();
            const value = element.querySelector('.source-value')?.textContent.trim();
            if (source && value) {
              data.trafficSources.push({ source, value });
            }
          });

          // 尝试获取热销商品数据
          const productElements = document.querySelectorAll('.top-product-item');
          productElements.forEach(element => {
            const name = element.querySelector('.product-name')?.textContent.trim();
            const sales = element.querySelector('.product-sales')?.textContent.trim();
            if (name && sales) {
              data.topProducts.push({ name, sales });
            }
          });

          return data;
        })();
      `)

      // 保存分析数据到数据库
      await this.saveAnalyticsData(shop._id, analyticsData)

      return analyticsData
    } catch (error) {
      console.error('同步分析数据失败:', error)
      return {}
    }
  }

  /**
   * 批量同步所有店铺数据
   */
  async syncAllShops(args = {}) {
    const { dataType = 'all', dateRange } = args

    try {
      // 获取所有店铺
      const shops = await this.getAllShops()
      if (!shops || shops.length === 0) {
        return { success: false, error: { message: '没有找到店铺' } }
      }

      const results = []
      this.isSyncing = true

      for (const shop of shops) {
        try {
          console.log(`同步店铺: ${shop.name}`)
          const result = await this.syncShopData({
            shopId: shop._id,
            dataType,
            dateRange
          })
          results.push({
            shopId: shop._id,
            shopName: shop.name,
            ...result
          })
        } catch (error) {
          results.push({
            shopId: shop._id,
            shopName: shop.name,
            success: false,
            error: { message: error.message }
          })
        }
      }

      this.isSyncing = false

      return {
        success: true,
        data: results,
        message: '批量同步完成'
      }

    } catch (error) {
      this.isSyncing = false
      console.error('批量同步失败:', error)
      return {
        success: false,
        error: { message: error.message }
      }
    }
  }

  /**
   * 定时同步任务
   */
  startAutoSync(interval = 30 * 60 * 1000) { // 默认30分钟
    if (this.syncTasks.has('autoSync')) {
      clearInterval(this.syncTasks.get('autoSync'))
    }

    const task = setInterval(async () => {
      if (!this.isSyncing) {
        console.log('开始自动同步...')
        await this.syncAllShops({ dataType: 'basic' })
      }
    }, interval)

    this.syncTasks.set('autoSync', task)
    console.log('自动同步任务已启动，间隔:', interval / 1000 / 60, '分钟')
  }

  stopAutoSync() {
    if (this.syncTasks.has('autoSync')) {
      clearInterval(this.syncTasks.get('autoSync'))
      this.syncTasks.delete('autoSync')
      console.log('自动同步任务已停止')
    }
  }

  // 辅助方法
  async getShopById(shopId) {
    try {
      const shops = await database.handleRequest({
        dbName: 'shops',
        cmd: 'findLimit',
        query: { _id: shopId },
        limit: 1
      })
      return shops && shops.length > 0 ? shops[0] : null
    } catch (error) {
      console.error('获取店铺信息失败:', error)
      return null
    }
  }

  async getAllShops() {
    try {
      return await database.handleRequest({
        dbName: 'shops',
        cmd: 'search'
      })
    } catch (error) {
      console.error('获取所有店铺失败:', error)
      return []
    }
  }

  async checkLoginStatus(shop) {
    try {
      const { pddLoginService } = require('./pdd-login')
      return await pddLoginService.checkLoginStatus(shop.shopId)
    } catch (error) {
      console.error('检查登录状态失败:', error)
      return { isLoggedIn: false }
    }
  }

  async updateLastSyncTime(shopId) {
    try {
      await database.handleRequest({
        dbName: 'shops',
        cmd: 'update',
        row: {
          _id: shopId,
          lastSyncTime: new Date()
        }
      })
    } catch (error) {
      console.error('更新最后同步时间失败:', error)
    }
  }

  async saveBasicData(shopId, data) {
    try {
      await database.handleRequest({
        dbName: 'shop_basic_data',
        cmd: 'insert',
        row: {
          shopId,
          ...data,
          syncTime: new Date()
        }
      })
    } catch (error) {
      console.error('保存基础数据失败:', error)
    }
  }

  async saveSalesData(shopId, data) {
    try {
      await database.handleRequest({
        dbName: 'shop_sales_data',
        cmd: 'insert',
        row: {
          shopId,
          ...data,
          date: new Date().toISOString().split('T')[0],
          syncTime: new Date()
        }
      })
    } catch (error) {
      console.error('保存销售数据失败:', error)
    }
  }

  async saveProductData(shopId, data) {
    try {
      if (Array.isArray(data) && data.length > 0) {
        const products = data.map(product => ({
          shopId,
          ...product,
          syncTime: new Date()
        }))
        await database.handleRequest({
          dbName: 'shop_products',
          cmd: 'insertMany',
          rows: products
        })
      }
    } catch (error) {
      console.error('保存商品数据失败:', error)
    }
  }

  async saveOrderData(shopId, data) {
    try {
      if (Array.isArray(data) && data.length > 0) {
        const orders = data.map(order => ({
          shopId,
          ...order,
          syncTime: new Date()
        }))
        await database.handleRequest({
          dbName: 'shop_orders',
          cmd: 'insertMany',
          rows: orders
        })
      }
    } catch (error) {
      console.error('保存订单数据失败:', error)
    }
  }

  async saveAnalyticsData(shopId, data) {
    try {
      await database.handleRequest({
        dbName: 'shop_analytics',
        cmd: 'insert',
        row: {
          shopId,
          ...data,
          date: new Date().toISOString().split('T')[0],
          syncTime: new Date()
        }
      })
    } catch (error) {
      console.error('保存分析数据失败:', error)
    }
  }
}

module.exports = new PDDDataSyncService()