const { v4: uuidv4 } = require('uuid')
const logger = require('./logger')
const database = require('../database')

/**
 * 操作日志记录服务
 * 提供详细的操作日志记录、查询和管理功能
 */
class OperationLogger {
  constructor() {
    this.logCache = new Map() // 临时缓存
    this.maxCacheSize = 1000
    this.persistenceEnabled = true
  }

  /**
   * 创建操作日志记录
   */
  async createLog(logData) {
    try {
      const logId = uuidv4()
      const timestamp = new Date().toISOString()

      const logEntry = {
        id: logId,
        ...logData,
        timestamp,
        createdAt: timestamp,
        updatedAt: timestamp
      }

      // 添加到缓存
      this.addToCache(logId, logEntry)

      // 持久化到数据库
      if (this.persistenceEnabled) {
        await this.persistLog(logEntry)
      }

      logger.info('操作日志已创建', {
        logId,
        operation: logData.operation,
        shopId: logData.shopId,
        status: logData.status
      })

      return {
        success: true,
        logId,
        logEntry
      }

    } catch (error) {
      logger.error('创建操作日志失败', { error: error.message, logData })
      return {
        success: false,
        error: error.message
      }
    }
  }

  /**
   * 记录自动化操作结果
   */
  async logAutomationResult(operationRecord) {
    try {
      const logData = {
        type: 'automation',
        category: 'operation_result',
        operationId: operationRecord.id,
        shopId: operationRecord.shopId,
        operation: operationRecord.operation,
        operationName: operationRecord.operationName,
        category: operationRecord.category,
        status: operationRecord.status,
        startTime: operationRecord.startTime,
        endTime: operationRecord.endTime,
        duration: operationRecord.duration,
        result: operationRecord.result,
        error: operationRecord.error,
        params: operationRecord.params,
        steps: operationRecord.steps,
        metadata: operationRecord.metadata,
        stats: {
          totalSteps: operationRecord.steps?.length || 0,
          successSteps: operationRecord.steps?.filter(s => s.status === 'success').length || 0,
          failedSteps: operationRecord.steps?.filter(s => s.status === 'failed').length || 0
        }
      }

      return await this.createLog(logData)

    } catch (error) {
      logger.error('记录自动化操作结果失败', { error: error.message })
      throw error
    }
  }

  /**
   * 记录批量操作结果
   */
  async logBatchResult(batchData) {
    try {
      const logData = {
        type: 'automation_batch',
        category: 'batch_result',
        batchId: batchData.batchId,
        shopId: batchData.shopId,
        operation: batchData.operation,
        status: batchData.status,
        startTime: batchData.startTime,
        endTime: batchData.endTime,
        duration: batchData.duration,
        operations: batchData.operations,
        stats: batchData.stats,
        metadata: batchData.metadata
      }

      return await this.createLog(logData)

    } catch (error) {
      logger.error('记录批量操作结果失败', { error: error.message })
      throw error
    }
  }

  /**
   * 记录系统操作
   */
  async logSystemOperation(action, details, shopId = null) {
    try {
      const logData = {
        type: 'system',
        category: 'system_operation',
        action,
        shopId,
        status: 'completed',
        details,
        metadata: {
          userAgent: 'pdd-tool-app',
          timestamp: new Date().toISOString()
        }
      }

      return await this.createLog(logData)

    } catch (error) {
      logger.error('记录系统操作失败', { error: error.message })
      throw error
    }
  }

  /**
   * 记录用户操作
   */
  async logUserOperation(userId, action, details, shopId = null) {
    try {
      const logData = {
        type: 'user',
        category: 'user_operation',
        userId,
        action,
        shopId,
        status: 'completed',
        details,
        metadata: {
          timestamp: new Date().toISOString()
        }
      }

      return await this.createLog(logData)

    } catch (error) {
      logger.error('记录用户操作失败', { error: error.message })
      throw error
    }
  }

  /**
   * 查询操作日志
   */
  async queryLogs(filters = {}) {
    try {
      const {
        type,
        category,
        shopId,
        operation,
        status,
        startDate,
        endDate,
        userId,
        limit = 100,
        offset = 0,
        sortBy = 'timestamp',
        sortOrder = 'desc'
      } = filters

      // 构建查询条件
      const query = {
        cmd: 'search',
        filters: {}
      }

      if (type) query.filters.type = type
      if (category) query.filters.category = category
      if (shopId) query.filters.shopId = shopId
      if (operation) query.filters.operation = operation
      if (status) query.filters.status = status
      if (userId) query.filters.userId = userId

      // 日期范围过滤
      if (startDate || endDate) {
        query.filters.timestamp = {}
        if (startDate) query.filters.timestamp.$gte = new Date(startDate).toISOString()
        if (endDate) query.filters.timestamp.$lte = new Date(endDate).toISOString()
      }

      // 执行查询
      const result = await database.handleRequest({
        dbName: 'operation_logs',
        ...query
      })

      // 排序
      if (sortBy) {
        result.sort((a, b) => {
          const aVal = a[sortBy] || ''
          const bVal = b[sortBy] || ''
          const comparison = aVal > bVal ? 1 : aVal < bVal ? -1 : 0
          return sortOrder === 'desc' ? -comparison : comparison
        })
      }

      // 分页
      const total = result.length
      const logs = result.slice(offset, offset + limit)

      return {
        success: true,
        data: {
          logs,
          pagination: {
            total,
            limit,
            offset,
            hasMore: offset + limit < total
          }
        }
      }

    } catch (error) {
      logger.error('查询操作日志失败', { error: error.message, filters })
      return {
        success: false,
        error: error.message
      }
    }
  }

  /**
   * 获取日志统计信息
   */
  async getLogStats(filters = {}) {
    try {
      const { startDate, endDate, shopId } = filters

      // 获取基础统计
      const baseStats = await this.queryLogs({
        ...filters,
        limit: 10000 // 获取足够多的数据进行统计
      })

      if (!baseStats.success) {
        throw new Error(baseStats.error)
      }

      const logs = baseStats.data.logs

      // 计算统计信息
      const stats = {
        total: logs.length,
        byType: {},
        byCategory: {},
        byStatus: {},
        byOperation: {},
        byShop: {},
        byDate: {},
        errorRate: 0,
        avgDuration: 0,
        recentActivity: logs.slice(0, 10).map(log => ({
          id: log.id,
          operation: log.operation,
          status: log.status,
          timestamp: log.timestamp
        }))
      }

      let totalDuration = 0
      let durationCount = 0
      let errorCount = 0

      logs.forEach(log => {
        // 按类型统计
        const type = log.type || 'unknown'
        stats.byType[type] = (stats.byType[type] || 0) + 1

        // 按分类统计
        const category = log.category || 'unknown'
        stats.byCategory[category] = (stats.byCategory[category] || 0) + 1

        // 按状态统计
        const status = log.status || 'unknown'
        stats.byStatus[status] = (stats.byStatus[status] || 0) + 1

        // 按操作统计
        if (log.operation) {
          stats.byOperation[log.operation] = (stats.byOperation[log.operation] || 0) + 1
        }

        // 按店铺统计
        if (log.shopId) {
          stats.byShop[log.shopId] = (stats.byShop[log.shopId] || 0) + 1
        }

        // 按日期统计
        const date = log.timestamp ? log.timestamp.split('T')[0] : 'unknown'
        stats.byDate[date] = (stats.byDate[date] || 0) + 1

        // 计算错误率
        if (log.status === 'failed' || log.status === 'error') {
          errorCount++
        }

        // 计算平均耗时
        if (log.duration && typeof log.duration === 'number') {
          totalDuration += log.duration
          durationCount++
        }
      })

      stats.errorRate = stats.total > 0 ? ((errorCount / stats.total) * 100).toFixed(2) + '%' : '0%'
      stats.avgDuration = durationCount > 0 ? Math.round(totalDuration / durationCount) : 0

      return {
        success: true,
        data: stats
      }

    } catch (error) {
      logger.error('获取日志统计失败', { error: error.message })
      return {
        success: false,
        error: error.message
      }
    }
  }

  /**
   * 删除日志
   */
  async deleteLog(logId) {
    try {
      // 从缓存中删除
      this.logCache.delete(logId)

      // 从数据库中删除
      await database.handleRequest({
        dbName: 'operation_logs',
        cmd: 'delete',
        id: logId
      })

      logger.info('操作日志已删除', { logId })

      return { success: true }

    } catch (error) {
      logger.error('删除操作日志失败', { error: error.message, logId })
      return {
        success: false,
        error: error.message
      }
    }
  }

  /**
   * 批量删除日志
   */
  async deleteLogs(logIds) {
    try {
      const results = []

      for (const logId of logIds) {
        const result = await this.deleteLog(logId)
        results.push({ logId, ...result })
      }

      const successCount = results.filter(r => r.success).length
      const failureCount = results.length - successCount

      logger.info('批量删除操作日志完成', {
        total: logIds.length,
        success: successCount,
        failure: failureCount
      })

      return {
        success: true,
        data: {
          results,
          summary: {
            total: logIds.length,
            success: successCount,
            failure: failureCount
          }
        }
      }

    } catch (error) {
      logger.error('批量删除操作日志失败', { error: error.message })
      return {
        success: false,
        error: error.message
      }
    }
  }

  /**
   * 清理过期日志
   */
  async cleanupExpiredLogs(daysToKeep = 30) {
    try {
      const cutoffDate = new Date()
      cutoffDate.setDate(cutoffDate.getDate() - daysToKeep)

      const expiredLogs = await this.queryLogs({
        endDate: cutoffDate.toISOString(),
        limit: 10000
      })

      if (!expiredLogs.success) {
        throw new Error(expiredLogs.error)
      }

      const logIds = expiredLogs.data.logs.map(log => log.id)

      if (logIds.length > 0) {
        const result = await this.deleteLogs(logIds)

        logger.info('清理过期日志完成', {
          cleanedCount: logIds.length,
          daysToKeep
        })

        return result
      }

      return {
        success: true,
        data: { cleanedCount: 0 }
      }

    } catch (error) {
      logger.error('清理过期日志失败', { error: error.message })
      return {
        success: false,
        error: error.message
      }
    }
  }

  /**
   * 导出日志
   */
  async exportLogs(filters = {}) {
    try {
      const logsResult = await this.queryLogs({ ...filters, limit: 10000 })
      const statsResult = await this.getLogStats(filters)

      if (!logsResult.success || !statsResult.success) {
        throw new Error('获取日志数据失败')
      }

      const exportData = {
        exportTime: new Date().toISOString(),
        filters,
        summary: {
          totalLogs: logsResult.data.logs.length,
          stats: statsResult.data
        },
        logs: logsResult.data.logs
      }

      return {
        success: true,
        data: exportData
      }

    } catch (error) {
      logger.error('导出日志失败', { error: error.message })
      return {
        success: false,
        error: error.message
      }
    }
  }

  /**
   * 添加到缓存
   */
  addToCache(logId, logEntry) {
    // 如果缓存已满，删除最旧的条目
    if (this.logCache.size >= this.maxCacheSize) {
      const oldestKey = this.logCache.keys().next().value
      this.logCache.delete(oldestKey)
    }

    this.logCache.set(logId, logEntry)
  }

  /**
   * 持久化日志到数据库
   */
  async persistLog(logEntry) {
    try {
      await database.handleRequest({
        dbName: 'operation_logs',
        cmd: 'insert',
        data: logEntry
      })
    } catch (error) {
      logger.error('持久化日志失败', { error: error.message, logId: logEntry.id })
      throw error
    }
  }

  /**
   * 设置持久化开关
   */
  setPersistenceEnabled(enabled) {
    this.persistenceEnabled = enabled
    logger.info('操作日志持久化已' + (enabled ? '启用' : '禁用'))
  }

  /**
   * 设置缓存大小
   */
  setMaxCacheSize(size) {
    this.maxCacheSize = Math.max(100, size) // 最少保留100条

    // 如果当前缓存超过新限制，清理多余条目
    while (this.logCache.size > this.maxCacheSize) {
      const oldestKey = this.logCache.keys().next().value
      this.logCache.delete(oldestKey)
    }

    logger.info('操作日志缓存大小已设置', { size: this.maxCacheSize })
  }

  /**
   * 获取缓存状态
   */
  getCacheStatus() {
    return {
      size: this.logCache.size,
      maxSize: this.maxCacheSize,
      utilization: ((this.logCache.size / this.maxCacheSize) * 100).toFixed(2) + '%',
      persistenceEnabled: this.persistenceEnabled
    }
  }
}

module.exports = new OperationLogger()