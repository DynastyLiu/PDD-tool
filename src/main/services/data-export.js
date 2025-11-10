const fs = require('fs')
const path = require('path')
const { app } = require('electron')
const { database } = require('../database')

/**
 * 数据导出服务
 */
class DataExportService {
  constructor() {
    this.exportDir = path.join(app && app.getPath ? app.getPath('documents') : path.join(__dirname, '../../../data'), '拼多多工具箱', '导出数据')
    this.ensureExportDir()
  }

  /**
   * 确保导出目录存在
   */
  ensureExportDir() {
    try {
      if (!fs.existsSync(this.exportDir)) {
        fs.mkdirSync(this.exportDir, { recursive: true })
      }
    } catch (error) {
      console.error('创建导出目录失败:', error)
    }
  }

  /**
   * 导出店铺数据
   */
  async exportShopData(args) {
    const { shopId, dataType = 'all', format = 'xlsx', dateRange } = args

    try {
      console.log('开始导出店铺数据:', shopId, dataType, format)

      // 获取店铺信息
      const shop = await this.getShopById(shopId)
      if (!shop) {
        throw new Error('店铺不存在')
      }

      // 根据数据类型获取数据
      const exportData = {}
      const fileName = `${shop.name}_${dataType}_${new Date().toISOString().split('T')[0]}`

      if (dataType === 'all' || dataType === 'basic') {
        exportData.basic = await this.getBasicData(shopId, dateRange)
      }

      if (dataType === 'all' || dataType === 'sales') {
        exportData.sales = await this.getSalesData(shopId, dateRange)
      }

      if (dataType === 'all' || dataType === 'products') {
        exportData.products = await this.getProductData(shopId)
      }

      if (dataType === 'all' || dataType === 'orders') {
        exportData.orders = await this.getOrderData(shopId, dateRange)
      }

      if (dataType === 'all' || dataType === 'analytics') {
        exportData.analytics = await this.getAnalyticsData(shopId, dateRange)
      }

      // 根据格式导出
      let filePath
      switch (format.toLowerCase()) {
        case 'xlsx':
          filePath = await this.exportToExcel(exportData, fileName)
          break
        case 'csv':
          filePath = await this.exportToCSV(exportData, fileName)
          break
        case 'json':
          filePath = await this.exportToJSON(exportData, fileName)
          break
        default:
          throw new Error('不支持的导出格式')
      }

      return {
        success: true,
        filePath,
        fileName: path.basename(filePath),
        message: '数据导出成功'
      }

    } catch (error) {
      console.error('导出店铺数据失败:', error)
      return {
        success: false,
        error: { message: error.message }
      }
    }
  }

  /**
   * 导出所有店铺数据
   */
  async exportAllShopsData(args) {
    const { dataType = 'all', format = 'xlsx', dateRange } = args

    try {
      // 获取所有店铺
      const shops = await this.getAllShops()
      if (!shops || shops.length === 0) {
        throw new Error('没有找到店铺')
      }

      const exportResults = []
      const summaryData = {
        exportTime: new Date().toISOString(),
        dataType,
        format,
        shops: []
      }

      for (const shop of shops) {
        try {
          const result = await this.exportShopData({
            shopId: shop._id,
            dataType,
            format,
            dateRange
          })

          exportResults.push({
            shopId: shop._id,
            shopName: shop.name,
            ...result
          })

          summaryData.shops.push({
            shopId: shop._id,
            shopName: shop.name,
            success: result.success,
            fileName: result.fileName || null
          })

        } catch (error) {
          exportResults.push({
            shopId: shop._id,
            shopName: shop.name,
            success: false,
            error: { message: error.message }
          })

          summaryData.shops.push({
            shopId: shop._id,
            shopName: shop.name,
            success: false,
            error: error.message
          })
        }
      }

      // 生成汇总报告
      const summaryFileName = `所有店铺_${dataType}_汇总_${new Date().toISOString().split('T')[0]}`
      const summaryPath = await this.exportToJSON(summaryData, summaryFileName)

      return {
        success: true,
        results: exportResults,
        summaryPath,
        message: '批量导出完成'
      }

    } catch (error) {
      console.error('批量导出失败:', error)
      return {
        success: false,
        error: { message: error.message }
      }
    }
  }

  /**
   * 导出为Excel格式
   */
  async exportToExcel(data, fileName) {
    try {
      const filePath = path.join(this.exportDir, `${fileName}.xlsx`)

      // 创建简单的Excel文件格式（CSV格式的多工作表）
      const workbook = []

      for (const [sheetName, sheetData] of Object.entries(data)) {
        if (Array.isArray(sheetData) && sheetData.length > 0) {
          const headers = Object.keys(sheetData[0])
          const csvContent = this.convertToCSV(sheetData, headers)
          workbook.push({
            name: sheetName,
            content: csvContent
          })
        } else if (typeof sheetData === 'object' && sheetData !== null) {
          // 处理单个对象
          const headers = Object.keys(sheetData)
          const csvContent = this.convertToCSV([sheetData], headers)
          workbook.push({
            name: sheetName,
            content: csvContent
          })
        }
      }

      // 如果有多个工作表，创建多个文件
      if (workbook.length === 1) {
        fs.writeFileSync(filePath, workbook[0].content, 'utf8')
      } else {
        // 创建一个文件夹存放多个CSV文件
        const sheetDir = path.join(this.exportDir, fileName)
        if (!fs.existsSync(sheetDir)) {
          fs.mkdirSync(sheetDir)
        }

        for (const sheet of workbook) {
          const sheetFilePath = path.join(sheetDir, `${sheet.name}.csv`)
          fs.writeFileSync(sheetFilePath, sheet.content, 'utf8')
        }

        // 创建索引文件
        const indexContent = workbook.map(sheet => `${sheet.name}: ${sheet.name}.csv`).join('\n')
        fs.writeFileSync(path.join(sheetDir, 'index.txt'), indexContent, 'utf8')
      }

      console.log('Excel导出完成:', filePath)
      return filePath

    } catch (error) {
      console.error('Excel导出失败:', error)
      throw error
    }
  }

  /**
   * 导出为CSV格式
   */
  async exportToCSV(data, fileName) {
    try {
      const filePath = path.join(this.exportDir, `${fileName}.csv`)

      // 合并所有数据为一个CSV
      const allData = []
      const allHeaders = new Set()

      // 收集所有可能的字段名
      for (const sheetData of Object.values(data)) {
        if (Array.isArray(sheetData)) {
          sheetData.forEach(item => {
            Object.keys(item).forEach(key => allHeaders.add(key))
          })
        } else if (typeof sheetData === 'object') {
          Object.keys(sheetData).forEach(key => allHeaders.add(key))
        }
      }

      // 合并数据并添加数据类型标识
      for (const [sheetName, sheetData] of Object.entries(data)) {
        if (Array.isArray(sheetData)) {
          sheetData.forEach(item => {
            allData.push({
              ...item,
              _dataType: sheetName
            })
          })
        } else if (typeof sheetData === 'object') {
          allData.push({
            ...sheetData,
            _dataType: sheetName
          })
        }
      }

      if (allData.length === 0) {
        throw new Error('没有数据可以导出')
      }

      const headers = ['_dataType', ...Array.from(allHeaders)]
      const csvContent = this.convertToCSV(allData, headers)

      fs.writeFileSync(filePath, csvContent, 'utf8')
      console.log('CSV导出完成:', filePath)
      return filePath

    } catch (error) {
      console.error('CSV导出失败:', error)
      throw error
    }
  }

  /**
   * 导出为JSON格式
   */
  async exportToJSON(data, fileName) {
    try {
      const filePath = path.join(this.exportDir, `${fileName}.json`)

      const exportData = {
        exportTime: new Date().toISOString(),
        exportTool: '拼多多工具箱',
        version: '1.0.0',
        data: data
      }

      const jsonContent = JSON.stringify(exportData, null, 2)
      fs.writeFileSync(filePath, jsonContent, 'utf8')

      console.log('JSON导出完成:', filePath)
      return filePath

    } catch (error) {
      console.error('JSON导出失败:', error)
      throw error
    }
  }

  /**
   * 转换数据为CSV格式
   */
  convertToCSV(data, headers) {
    if (!data || data.length === 0) return ''

    // 添加表头
    const csvHeaders = headers.join(',')

    // 添加数据行
    const csvRows = data.map(row => {
      return headers.map(header => {
        const value = row[header] || ''
        // 处理包含逗号、引号或换行符的值
        if (typeof value === 'string' && (value.includes(',') || value.includes('"') || value.includes('\n'))) {
          return `"${value.replace(/"/g, '""')}"`
        }
        return value
      }).join(',')
    })

    return [csvHeaders, ...csvRows].join('\n')
  }

  /**
   * 生成数据报告
   */
  async generateDataReport(args) {
    const { shopId, reportType = 'summary', dateRange } = args

    try {
      const shop = await this.getShopById(shopId)
      if (!shop) {
        throw new Error('店铺不存在')
      }

      const reportData = {
        shopInfo: shop,
        reportType,
        dateRange,
        generateTime: new Date().toISOString(),
        summary: {},
        details: {}
      }

      if (reportType === 'summary' || reportType === 'all') {
        reportData.summary = await this.generateSummaryReport(shopId, dateRange)
      }

      if (reportType === 'detailed' || reportType === 'all') {
        reportData.details = await this.generateDetailedReport(shopId, dateRange)
      }

      const fileName = `${shop.name}_数据报告_${new Date().toISOString().split('T')[0]}`
      const filePath = await this.exportToJSON(reportData, fileName)

      return {
        success: true,
        filePath,
        fileName: path.basename(filePath),
        message: '数据报告生成成功'
      }

    } catch (error) {
      console.error('生成数据报告失败:', error)
      return {
        success: false,
        error: { message: error.message }
      }
    }
  }

  /**
   * 生成汇总报告
   */
  async generateSummaryReport(shopId, dateRange) {
    try {
      const salesData = await this.getSalesData(shopId, dateRange)
      const productCount = await this.getProductCount(shopId)
      const orderCount = await this.getOrderCount(shopId, dateRange)

      return {
        totalSales: this.calculateTotalSales(salesData),
        totalOrders: orderCount,
        totalProducts: productCount,
        averageOrderValue: this.calculateAOV(salesData, orderCount),
        topSellingProducts: await this.getTopSellingProducts(shopId, dateRange, 5),
        salesTrend: this.calculateSalesTrend(salesData)
      }
    } catch (error) {
      console.error('生成汇总报告失败:', error)
      return {}
    }
  }

  /**
   * 生成详细报告
   */
  async generateDetailedReport(shopId, dateRange) {
    try {
      return {
        salesData: await this.getSalesData(shopId, dateRange),
        productData: await this.getProductData(shopId),
        orderData: await this.getOrderData(shopId, dateRange),
        analyticsData: await this.getAnalyticsData(shopId, dateRange)
      }
    } catch (error) {
      console.error('生成详细报告失败:', error)
      return {}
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

  async getBasicData(shopId, dateRange) {
    try {
      return await database.handleRequest({
        dbName: 'shop_basic_data',
        cmd: 'findLimit',
        query: { shopId },
        limit: 100
      })
    } catch (error) {
      console.error('获取基础数据失败:', error)
      return []
    }
  }

  async getSalesData(shopId, dateRange) {
    try {
      const query = { shopId }
      if (dateRange && dateRange.start && dateRange.end) {
        query.date = {
          $gte: dateRange.start,
          $lte: dateRange.end
        }
      }

      return await database.handleRequest({
        dbName: 'shop_sales_data',
        cmd: 'findLimit',
        query,
        limit: 365
      })
    } catch (error) {
      console.error('获取销售数据失败:', error)
      return []
    }
  }

  async getProductData(shopId) {
    try {
      return await database.handleRequest({
        dbName: 'shop_products',
        cmd: 'findLimit',
        query: { shopId },
        limit: 1000
      })
    } catch (error) {
      console.error('获取商品数据失败:', error)
      return []
    }
  }

  async getOrderData(shopId, dateRange) {
    try {
      const query = { shopId }
      if (dateRange && dateRange.start && dateRange.end) {
        // 这里需要根据实际数据结构调整
      }

      return await database.handleRequest({
        dbName: 'shop_orders',
        cmd: 'findLimit',
        query,
        limit: 1000
      })
    } catch (error) {
      console.error('获取订单数据失败:', error)
      return []
    }
  }

  async getAnalyticsData(shopId, dateRange) {
    try {
      const query = { shopId }
      if (dateRange && dateRange.start && dateRange.end) {
        query.date = {
          $gte: dateRange.start,
          $lte: dateRange.end
        }
      }

      return await database.handleRequest({
        dbName: 'shop_analytics',
        cmd: 'findLimit',
        query,
        limit: 100
      })
    } catch (error) {
      console.error('获取分析数据失败:', error)
      return []
    }
  }

  async getProductCount(shopId) {
    try {
      return await database.handleRequest({
        dbName: 'shop_products',
        cmd: 'count',
        query: { shopId }
      })
    } catch (error) {
      console.error('获取商品数量失败:', error)
      return 0
    }
  }

  async getOrderCount(shopId, dateRange) {
    try {
      const query = { shopId }
      return await database.handleRequest({
        dbName: 'shop_orders',
        cmd: 'count',
        query
      })
    } catch (error) {
      console.error('获取订单数量失败:', error)
      return 0
    }
  }

  async getTopSellingProducts(shopId, dateRange, limit = 5) {
    try {
      const products = await this.getProductData(shopId)
      return products
        .sort((a, b) => (b.sales || 0) - (a.sales || 0))
        .slice(0, limit)
    } catch (error) {
      console.error('获取热销商品失败:', error)
      return []
    }
  }

  calculateTotalSales(salesData) {
    if (!Array.isArray(salesData)) return 0
    return salesData.reduce((total, item) => total + (item.todaySales || 0), 0)
  }

  calculateAOV(salesData, orderCount) {
    const totalSales = this.calculateTotalSales(salesData)
    return orderCount > 0 ? totalSales / orderCount : 0
  }

  calculateSalesTrend(salesData) {
    if (!Array.isArray(salesData) || salesData.length < 2) return 'stable'

    const recent = salesData.slice(-7)
    const previous = salesData.slice(-14, -7)

    const recentTotal = this.calculateTotalSales(recent)
    const previousTotal = this.calculateTotalSales(previous)

    if (recentTotal > previousTotal * 1.1) return 'rising'
    if (recentTotal < previousTotal * 0.9) return 'falling'
    return 'stable'
  }

  /**
   * 打开导出文件夹
   */
  async openExportFolder() {
    const { shell } = require('electron')
    shell.openPath(this.exportDir)
  }

  /**
   * 获取导出历史
   */
  async getExportHistory() {
    try {
      const files = fs.readdirSync(this.exportDir)
      const history = files
        .filter(file => {
          const ext = path.extname(file).toLowerCase()
          return ['.xlsx', '.csv', '.json'].includes(ext)
        })
        .map(file => {
          const filePath = path.join(this.exportDir, file)
          const stats = fs.statSync(filePath)
          return {
            fileName: file,
            filePath,
            size: stats.size,
            createTime: stats.birthtime.toISOString(),
            modifyTime: stats.mtime.toISOString()
          }
        })
        .sort((a, b) => new Date(b.modifyTime) - new Date(a.modifyTime))

      return history
    } catch (error) {
      console.error('获取导出历史失败:', error)
      return []
    }
  }

  /**
   * 删除导出文件
   */
  async deleteExportFile(fileName) {
    try {
      const filePath = path.join(this.exportDir, fileName)
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath)
        return { success: true, message: '文件删除成功' }
      } else {
        return { success: false, error: { message: '文件不存在' } }
      }
    } catch (error) {
      console.error('删除导出文件失败:', error)
      return { success: false, error: { message: error.message } }
    }
  }
}

module.exports = new DataExportService()