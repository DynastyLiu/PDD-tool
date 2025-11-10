const xlsx = require('node-xlsx')
const fs = require('fs')
const path = require('path')
const { logger } = require('./logger')

/**
 * Excel导出服务
 * 支持导出各种业务数据为Excel格式
 */
class ExcelExportService {
  constructor() {
    this.exportDir = path.join(__dirname, '../../exports')
    this.ensureExportDir()
  }

  /**
   * 确保导出目录存在
   */
  ensureExportDir() {
    if (!fs.existsSync(this.exportDir)) {
      fs.mkdirSync(this.exportDir, { recursive: true })
      logger.info('创建导出目录', { dir: this.exportDir })
    }
  }

  /**
   * 导出店铺数据
   */
  async exportShops(shops) {
    try {
      logger.info('开始导出店铺数据', { count: shops.length })

      const data = [
        ['店铺ID', '店铺名称', '类型', '状态', '创建时间', '最后登录时间', '授权状态']
      ]

      shops.forEach(shop => {
        data.push([
          shop._id || shop.shopId || '',
          shop.name || '',
          shop.type || '',
          shop.status || '未知',
          shop.createdAt || '',
          shop.lastLoginTime || '',
          shop.isAuthorized ? '已授权' : '未授权'
        ])
      })

      const fileName = `shops_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.xlsx`
      const filePath = path.join(this.exportDir, fileName)

      const buffer = xlsx.build([
        {
          name: '店铺列表',
          data: data
        }
      ])

      fs.writeFileSync(filePath, buffer)

      logger.info('店铺数据导出成功', { fileName, filePath })
      return {
        success: true,
        fileName,
        filePath,
        size: buffer.length,
        recordCount: shops.length
      }
    } catch (error) {
      logger.error('店铺数据导出失败', { error })
      throw error
    }
  }

  /**
   * 导出销售数据
   */
  async exportSalesData(salesData, period = '7d') {
    try {
      logger.info('开始导出销售数据', { period, count: salesData.length })

      const data = [
        ['日期', '店铺名称', '订单数', '销售金额', '推广费用', '访问量', '转化率', '退款金额', 'ROI']
      ]

      salesData.forEach(record => {
        data.push([
          record.date || '',
          record.shopName || '',
          record.orderCount || 0,
          record.salesAmount || 0,
          record.promotionFee || 0,
          record.visitorCount || 0,
          record.conversionRate || 0,
          record.refundAmount || 0,
          record.roi || 0
        ])
      })

      // 添加汇总行
      if (salesData.length > 0) {
        const totals = salesData.reduce((acc, record) => ({
          orderCount: acc.orderCount + (record.orderCount || 0),
          salesAmount: acc.salesAmount + (record.salesAmount || 0),
          promotionFee: acc.promotionFee + (record.promotionFee || 0),
          visitorCount: acc.visitorCount + (record.visitorCount || 0),
          refundAmount: acc.refundAmount + (record.refundAmount || 0)
        }), { orderCount: 0, salesAmount: 0, promotionFee: 0, visitorCount: 0, refundAmount: 0 })

        data.push([
          '总计',
          '',
          totals.orderCount,
          totals.salesAmount,
          totals.promotionFee,
          totals.visitorCount,
          '',
          totals.refundAmount,
          totals.salesAmount > 0 ? ((totals.salesAmount - totals.promotionFee - totals.refundAmount) / totals.promotionFee).toFixed(2) : 0
        ])
      }

      const fileName = `sales_${period}_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.xlsx`
      const filePath = path.join(this.exportDir, fileName)

      const buffer = xlsx.build([
        {
          name: '销售数据',
          data: data
        }
      ])

      fs.writeFileSync(filePath, buffer)

      logger.info('销售数据导出成功', { fileName, filePath })
      return {
        success: true,
        fileName,
        filePath,
        size: buffer.length,
        recordCount: salesData.length
      }
    } catch (error) {
      logger.error('销售数据导出失败', { error })
      throw error
    }
  }

  /**
   * 导出推广数据
   */
  async exportPromotionData(promotionData, period = '7d') {
    try {
      logger.info('开始导出推广数据', { period, count: promotionData.length })

      const data = [
        ['日期', '店铺名称', '商品名称', '推广花费', '点击量', '点击率', '转化率', 'ROI', '订单数', '销售额']
      ]

      promotionData.forEach(record => {
        data.push([
          record.date || '',
          record.shopName || '',
          record.productName || '',
          record.cost || 0,
          record.clicks || 0,
          record.ctr || 0,
          record.cvr || 0,
          record.roi || 0,
          record.orders || 0,
          record.sales || 0
        ])
      })

      const fileName = `promotion_${period}_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.xlsx`
      const filePath = path.join(this.exportDir, fileName)

      const buffer = xlsx.build([
        {
          name: '推广数据',
          data: data
        }
      ])

      fs.writeFileSync(filePath, buffer)

      logger.info('推广数据导出成功', { fileName, filePath })
      return {
        success: true,
        fileName,
        filePath,
        size: buffer.length,
        recordCount: promotionData.length
      }
    } catch (error) {
      logger.error('推广数据导出失败', { error })
      throw error
    }
  }

  /**
   * 导出任务执行记录
   */
  async exportTaskLogs(taskLogs, period = '7d') {
    try {
      logger.info('开始导出任务日志', { period, count: taskLogs.length })

      const data = [
        ['任务ID', '任务类型', '店铺名称', '状态', '开始时间', '结束时间', '执行时长', '结果', '错误信息']
      ]

      taskLogs.forEach(log => {
        const duration = log.endTime && log.startTime
          ? Math.floor((new Date(log.endTime) - new Date(log.startTime)) / 1000)
          : 0

        data.push([
          log.taskId || '',
          log.taskType || '',
          log.shopName || '',
          this.getStatusText(log.status),
          log.startTime || '',
          log.endTime || '',
          this.formatDuration(duration),
          log.result || '',
          log.error || ''
        ])
      })

      const fileName = `task_logs_${period}_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.xlsx`
      const filePath = path.join(this.exportDir, fileName)

      const buffer = xlsx.build([
        {
          name: '任务执行日志',
          data: data
        }
      ])

      fs.writeFileSync(filePath, buffer)

      logger.info('任务日志导出成功', { fileName, filePath })
      return {
        success: true,
        fileName,
        filePath,
        size: buffer.length,
        recordCount: taskLogs.length
      }
    } catch (error) {
      logger.error('任务日志导出失败', { error })
      throw error
    }
  }

  /**
   * 导出自动化任务配置
   */
  async exportAutomationTasks(automationTasks) {
    try {
      logger.info('开始导出自动化任务配置', { count: automationTasks.length })

      const data = [
        ['任务ID', '任务名称', '任务类型', '店铺ID', 'Cron表达式', '启用状态', '创建时间', '最后执行时间', '执行次数', '成功率']
      ]

      automationTasks.forEach(task => {
        data.push([
          task._id || '',
          task.name || '',
          task.type || '',
          task.shopId || '',
          task.cron || '',
          task.enabled ? '启用' : '禁用',
          task.createdAt || '',
          task.lastExecutedAt || '',
          task.executionCount || 0,
          task.successRate || 0
        ])
      })

      const fileName = `automation_tasks_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.xlsx`
      const filePath = path.join(this.exportDir, fileName)

      const buffer = xlsx.build([
        {
          name: '自动化任务配置',
          data: data
        }
      ])

      fs.writeFileSync(filePath, buffer)

      logger.info('自动化任务配置导出成功', { fileName, filePath })
      return {
        success: true,
        fileName,
        filePath,
        size: buffer.length,
        recordCount: automationTasks.length
      }
    } catch (error) {
      logger.error('自动化任务配置导出失败', { error })
      throw error
    }
  }

  /**
   * 导出综合报表
   */
  async exportDashboardReport(shopData, salesData, promotionData, period = '30d') {
    try {
      logger.info('开始导出综合报表', { period })

      const workbook = []

      // 店铺概况工作表
      if (shopData && shopData.length > 0) {
        const shopSheetData = [
          ['店铺ID', '店铺名称', '状态', '订单总数', '销售总额', '推广总费用', 'ROI', '授权状态']
        ]

        shopData.forEach(shop => {
          shopSheetData.push([
            shop._id || shop.shopId || '',
            shop.name || '',
            shop.status || '',
            shop.totalOrders || 0,
            shop.totalSales || 0,
            shop.totalPromotion || 0,
            shop.roi || 0,
            shop.isAuthorized ? '已授权' : '未授权'
          ])
        })

        workbook.push({
          name: '店铺概况',
          data: shopSheetData
        })
      }

      // 销售趋势工作表
      if (salesData && salesData.length > 0) {
        const salesSheetData = [
          ['日期', '店铺名称', '订单数', '销售金额', '推广费用', '访问量', '退款金额', '净利润']
        ]

        salesData.forEach(record => {
          const profit = (record.salesAmount || 0) - (record.promotionFee || 0) - (record.refundAmount || 0)
          salesSheetData.push([
            record.date || '',
            record.shopName || '',
            record.orderCount || 0,
            record.salesAmount || 0,
            record.promotionFee || 0,
            record.visitorCount || 0,
            record.refundAmount || 0,
            profit
          ])
        })

        workbook.push({
          name: '销售趋势',
          data: salesSheetData
        })
      }

      // 推广效果工作表
      if (promotionData && promotionData.length > 0) {
        const promoSheetData = [
          ['日期', '店铺名称', '商品名称', '推广花费', '点击量', '转化率', 'ROI', '订单数', '销售额']
        ]

        promotionData.forEach(record => {
          promoSheetData.push([
            record.date || '',
            record.shopName || '',
            record.productName || '',
            record.cost || 0,
            record.clicks || 0,
            record.cvr || 0,
            record.roi || 0,
            record.orders || 0,
            record.sales || 0
          ])
        })

        workbook.push({
          name: '推广效果',
          data: promoSheetData
        })
      }

      const fileName = `dashboard_report_${period}_${new Date().toISOString().slice(0, 19).replace(/:/g, '-')}.xlsx`
      const filePath = path.join(this.exportDir, fileName)

      const buffer = xlsx.build(workbook)

      fs.writeFileSync(filePath, buffer)

      logger.info('综合报表导出成功', { fileName, filePath })
      return {
        success: true,
        fileName,
        filePath,
        size: buffer.length,
        worksheets: workbook.length
      }
    } catch (error) {
      logger.error('综合报表导出失败', { error })
      throw error
    }
  }

  /**
   * 获取导出文件列表
   */
  getExportFiles() {
    try {
      const files = fs.readdirSync(this.exportDir)
        .filter(file => file.endsWith('.xlsx'))
        .map(file => {
          const filePath = path.join(this.exportDir, file)
          const stats = fs.statSync(filePath)
          return {
            fileName: file,
            filePath: filePath,
            size: stats.size,
            createdAt: stats.birthtime.toISOString(),
            modifiedAt: stats.mtime.toISOString()
          }
        })
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))

      return files
    } catch (error) {
      logger.error('获取导出文件列表失败', { error })
      return []
    }
  }

  /**
   * 删除导出文件
   */
  deleteExportFile(fileName) {
    try {
      const filePath = path.join(this.exportDir, fileName)
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath)
        logger.info('删除导出文件成功', { fileName })
        return { success: true }
      } else {
        return { success: false, error: '文件不存在' }
      }
    } catch (error) {
      logger.error('删除导出文件失败', { fileName, error })
      return { success: false, error: error.message }
    }
  }

  /**
   * 清理过期导出文件
   */
  async cleanExpiredFiles(daysOld = 30) {
    try {
      const files = this.getExportFiles()
      const cutoffDate = new Date()
      cutoffDate.setDate(cutoffDate.getDate() - daysOld)

      let deletedCount = 0
      for (const file of files) {
        const fileDate = new Date(file.createdAt)
        if (fileDate < cutoffDate) {
          await this.deleteExportFile(file.fileName)
          deletedCount++
        }
      }

      logger.info('清理过期导出文件完成', { deletedCount, daysOld })
      return { success: true, deletedCount }
    } catch (error) {
      logger.error('清理过期导出文件失败', { error })
      return { success: false, error: error.message }
    }
  }

  /**
   * 获取状态文本
   */
  getStatusText(status) {
    const statusMap = {
      'pending': '等待中',
      'running': '执行中',
      'completed': '已完成',
      'failed': '失败',
      'cancelled': '已取消'
    }
    return statusMap[status] || status || '未知'
  }

  /**
   * 格式化执行时长
   */
  formatDuration(seconds) {
    if (seconds < 60) {
      return `${seconds}秒`
    } else if (seconds < 3600) {
      return `${Math.floor(seconds / 60)}分${seconds % 60}秒`
    } else {
      const hours = Math.floor(seconds / 3600)
      const minutes = Math.floor((seconds % 3600) / 60)
      const secs = seconds % 60
      return `${hours}小时${minutes}分${secs}秒`
    }
  }
}

// 创建单例
const excelExportService = new ExcelExportService()

module.exports = { ExcelExportService, excelExportService }