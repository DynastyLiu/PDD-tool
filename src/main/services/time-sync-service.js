/**
 * 拼多多时间同步服务
 * 负责与拼多多服务器同步时间，确保时间戳准确性
 * 用于API签名、Token验证等关键功能
 */

const { logger } = require('./logger')
const { NetworkError, BusinessError } = require('./error-handler')

class TimeSyncService {
  constructor() {
    // 时间差值（服务器时间 - 本地时间），单位毫秒
    this.timeDifference = 0

    // 上次同步时间
    this.lastSyncTime = null

    // 同步间隔，默认5分钟（300000毫秒）
    this.syncInterval = 5 * 60 * 1000

    // 自动同步定时器ID
    this.syncTimerId = null

    // 同步失败重试次数
    this.retryCount = 0
    this.maxRetries = 3
    this.retryInterval = 5000 // 5秒重试一次

    // 是否正在同步
    this.isSyncing = false

    logger.info('TimeSyncService 初始化完成')
  }

  /**
   * 获取同步后的时间戳（秒）
   * @returns {number} UNIX时间戳（秒）
   */
  getTimestamp() {
    const now = Date.now()
    const serverTime = now + this.timeDifference
    return Math.floor(serverTime / 1000)
  }

  /**
   * 获取同步后的时间戳（毫秒）
   * @returns {number} 毫秒级时间戳
   */
  getTimestampMs() {
    const now = Date.now()
    const serverTime = now + this.timeDifference
    return serverTime
  }

  /**
   * 获取时间差值（毫秒）
   * @returns {number} 服务器时间 - 本地时间
   */
  getTimeDifference() {
    return this.timeDifference
  }

  /**
   * 获取同步状态
   * @returns {Object} 同步状态信息
   */
  getSyncStatus() {
    return {
      isSynced: this.lastSyncTime !== null,
      lastSyncTime: this.lastSyncTime ? new Date(this.lastSyncTime).toISOString() : null,
      timeDifference: this.timeDifference,
      isSyncing: this.isSyncing,
      syncInterval: this.syncInterval
    }
  }

  /**
   * 手动同步一次时间
   */
  async syncOnce() {
    if (this.isSyncing) {
      logger.warn('时间同步已在进行中，跳过本次请求')
      return this.lastSyncTime !== null
    }

    this.isSyncing = true

    try {
      logger.info('开始同步拼多多系统时间...')

      // 记录本地时间戳（毫秒）
      const clientTime = Date.now()

      // 延迟加载PDDAPIWrapper以避免循环依赖
      // 使用axios直接调用API而不通过PDDAPIWrapper
      const axios = require('axios')
      const crypto = require('crypto')
      const { PDDConfig } = require('../config')

      // 构建API请求参数
      const requestParams = {
        client_id: PDDConfig.clientId,
        timestamp: Math.floor(clientTime / 1000), // 使用本地时间（这是首次同步）
        type: 'pdd.time.get',
        data_type: 'JSON',
        version: 'v1'
      }

      // 生成签名
      const sortedParams = {}
      Object.keys(requestParams).sort().forEach(key => {
        if (requestParams[key] !== undefined && requestParams[key] !== null) {
          sortedParams[key] = requestParams[key]
        }
      })
      const queryString = new URLSearchParams(sortedParams).toString()
      const signStr = queryString + PDDConfig.clientSecret
      const sign = crypto.createHash('md5').update(signStr).digest('hex')
      requestParams.sign = sign

      // 发送请求
      const formData = new URLSearchParams()
      Object.entries(requestParams).forEach(([key, value]) => {
        formData.append(key, value)
      })

      const response = await axios.post(PDDConfig.apiBaseUrl, formData, {
        timeout: PDDConfig.timeout,
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8'
        }
      })

      if (!response || !response.data) {
        throw new BusinessError('API响应格式错误，无法获取服务器时间')
      }

      const responseData = response.data

      // 检查是否有错误响应
      if (responseData.error_response) {
        const errorMsg = responseData.error_response.error_msg || '未知错误'
        throw new NetworkError(`PDD API错误: ${errorMsg}`)
      }

      if (!responseData.time_get_response || !responseData.time_get_response.time) {
        throw new BusinessError('API响应格式错误，无法获取服务器时间')
      }

      const serverTimeStr = responseData.time_get_response.time

      // 解析服务器时间（字符串格式，可能是时间戳或日期格式）
      let serverTime

      if (/^\d+$/.test(serverTimeStr)) {
        // 如果是纯数字，认为是秒级时间戳
        serverTime = parseInt(serverTimeStr) * 1000
      } else {
        // 否则按日期格式解析
        serverTime = new Date(serverTimeStr).getTime()
      }

      if (isNaN(serverTime)) {
        throw new BusinessError(`无法解析服务器时间: ${serverTimeStr}`)
      }

      // 计算时间差值
      this.timeDifference = serverTime - clientTime
      this.lastSyncTime = Date.now()
      this.retryCount = 0

      logger.info('拼多多系统时间同步成功', {
        serverTime: new Date(serverTime).toISOString(),
        clientTime: new Date(clientTime).toISOString(),
        timeDifference: `${this.timeDifference}ms`,
        timeDifferenceSeconds: `${(this.timeDifference / 1000).toFixed(2)}s`
      })

      return true

    } catch (error) {
      // 如果是初始化阶段(还没有店铺授权),静默失败
      const isInitialSync = this.lastSyncTime === null

      if (isInitialSync) {
        // 初始化阶段的失败是预期的,静默处理
        logger.debug('时间同步跳过(等待店铺授权)', {
          message: error.message
        })
        // 不进行重试,等待自动同步周期
        this.retryCount = 0
      } else {
        // 非初始化阶段的失败才记录为错误
        logger.error('同步拼多多系统时间失败', {
          message: error.message,
          retryCount: this.retryCount,
          maxRetries: this.maxRetries
        })

        // 重试逻辑
        if (this.retryCount < this.maxRetries) {
          this.retryCount++
          logger.info(`将在${this.retryInterval}ms后进行第${this.retryCount}次重试...`)

          setTimeout(() => {
            this.isSyncing = false
            this.syncOnce()
          }, this.retryInterval)
        } else {
          logger.warn('时间同步达到最大重试次数，请检查网络连接或API配置')
          this.retryCount = 0
        }
      }

      return false

    } finally {
      this.isSyncing = false
    }
  }

  /**
   * 启动自动时间同步
   * 定期调用pdd.time.get API保持时间同步
   */
  async startAutoSync() {
    logger.info('启动自动时间同步服务')

    // 立即进行一次同步
    await this.syncOnce()

    // 设置定期同步
    this.syncTimerId = setInterval(async () => {
      try {
        await this.syncOnce()
      } catch (error) {
        logger.error('定期时间同步失败', error)
      }
    }, this.syncInterval)

    logger.info(`已启动自动时间同步，同步间隔: ${this.syncInterval}ms`)
  }

  /**
   * 停止自动时间同步
   */
  stopAutoSync() {
    if (this.syncTimerId) {
      clearInterval(this.syncTimerId)
      this.syncTimerId = null
      logger.info('已停止自动时间同步服务')
    }
  }

  /**
   * 设置同步间隔
   * @param {number} interval 间隔时间（毫秒）
   */
  setSyncInterval(interval) {
    if (interval < 60000) {
      logger.warn('同步间隔不应小于1分钟，将使用1分钟作为最小值')
      interval = 60000
    }

    this.syncInterval = interval

    // 如果已启动自动同步，需要重新设置定时器
    if (this.syncTimerId) {
      this.stopAutoSync()
      this.startAutoSync()
    }

    logger.info(`同步间隔已更新为: ${interval}ms`)
  }

  /**
   * 检查时间是否需要重新同步
   * 如果距离上次同步超过同步间隔，返回true
   */
  needsResync() {
    if (this.lastSyncTime === null) {
      return true
    }

    const timeSinceSync = Date.now() - this.lastSyncTime
    return timeSinceSync > this.syncInterval
  }

  /**
   * 强制立即重新同步（不等待重试延迟）
   */
  async forceResync() {
    logger.info('强制重新同步拼多多系统时间')
    this.retryCount = 0
    return await this.syncOnce()
  }

  /**
   * 销毁服务（应用关闭时调用）
   */
  destroy() {
    logger.info('销毁 TimeSyncService')
    this.stopAutoSync()
    this.timeDifference = 0
    this.lastSyncTime = null
  }
}

// 创建单例
const timeSyncService = new TimeSyncService()

module.exports = { TimeSyncService, timeSyncService }
