/**
 * 操作日志记录助手
 * 用于在前端自动记录用户的操作行为
 */

// 操作类型定义
export const OPERATION_TYPES = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  VIEW: 'view',
  LOGIN: 'login',
  LOGOUT: 'logout',
  SYNC: 'sync',
  EXPORT: 'export',
  IMPORT: 'import',
  BATCH: 'batch',
  SEARCH: 'search',
  OTHER: 'other'
}

// 模块定义
export const MODULES = {
  SHOP: 'shop',
  GROUP: 'group',
  EXPORT: 'export',
  SYSTEM: 'system',
  AUTH: 'auth',
  DASHBOARD: 'dashboard',
  AUTOMATION: 'automation',
  LOG: 'log'
}

// 状态定义
export const LOG_STATUS = {
  SUCCESS: 'success',
  FAILED: 'failed',
  PENDING: 'pending'
}

class OperationLogger {
  constructor() {
    this.currentUser = {
      id: 'system',
      name: '系统'
    }
    this.enabled = true
  }

  /**
   * 设置当前用户信息
   * @param {Object} user - 用户信息
   * @param {string} user.id - 用户ID
   * @param {string} user.name - 用户名称
   */
  setCurrentUser(user) {
    this.currentUser = {
      id: user.id || 'system',
      name: user.name || '系统'
    }
  }

  /**
   * 启用/禁用日志记录
   * @param {boolean} enabled - 是否启用
   */
  setEnabled(enabled) {
    this.enabled = enabled
  }

  /**
   * 记录操作日志
   * @param {Object} options - 日志选项
   * @param {string} options.operation - 操作类型
   * @param {string} options.module - 模块名称
   * @param {string} options.description - 操作描述
   * @param {Object} options.details - 操作详情
   * @param {string} options.shopId - 关联店铺ID
   * @param {string} options.shopName - 关联店铺名称
   * @param {string} options.status - 操作状态
   * @param {number} options.duration - 操作耗时(毫秒)
   * @param {Object} options.result - 操作结果
   * @param {string} options.errorMessage - 错误信息
   * @param {string} options.errorCode - 错误代码
   */
  async log(options) {
    if (!this.enabled || !window.electronAPI?.operationLogCreate) {
      return
    }

    const logData = {
      operation: options.operation || OPERATION_TYPES.OTHER,
      module: options.module || MODULES.SYSTEM,
      description: options.description || '',
      shopId: options.shopId || '',
      shopName: options.shopName || '',
      userId: this.currentUser.id,
      userName: this.currentUser.name,
      details: options.details || {},
      status: options.status || LOG_STATUS.SUCCESS,
      ipAddress: await this.getIPAddress(),
      userAgent: navigator.userAgent,
      duration: options.duration || 0,
      result: options.result || {},
      errorCode: options.errorCode || '',
      errorMessage: options.errorMessage || ''
    }

    try {
      await window.electronAPI.operationLogCreate(logData)
    } catch (error) {
      console.error('记录操作日志失败:', error)
    }
  }

  /**
   * 记录成功操作
   * @param {string} operation - 操作类型
   * @param {string} module - 模块名称
   * @param {string} description - 操作描述
   * @param {Object} details - 操作详情
   * @param {Object} result - 操作结果
   */
  async logSuccess(operation, module, description, details = {}, result = {}) {
    await this.log({
      operation,
      module,
      description,
      details,
      result,
      status: LOG_STATUS.SUCCESS
    })
  }

  /**
   * 记录失败操作
   * @param {string} operation - 操作类型
   * @param {string} module - 模块名称
   * @param {string} description - 操作描述
   * @param {string} errorMessage - 错误信息
   * @param {string} errorCode - 错误代码
   * @param {Object} details - 操作详情
   */
  async logFailed(operation, module, description, errorMessage, errorCode = '', details = {}) {
    await this.log({
      operation,
      module,
      description,
      errorMessage,
      errorCode,
      details,
      status: LOG_STATUS.FAILED
    })
  }

  /**
   * 记录店铺操作
   * @param {string} operation - 操作类型
   * @param {string} description - 操作描述
   * @param {Object} shop - 店铺信息
   * @param {Object} details - 操作详情
   * @param {Object} result - 操作结果
   */
  async logShopOperation(operation, description, shop, details = {}, result = {}) {
    await this.log({
      operation,
      module: MODULES.SHOP,
      description,
      shopId: shop._id || shop.shopId || shop.id,
      shopName: shop.name || shop.shopName,
      details,
      result,
      status: LOG_STATUS.SUCCESS
    })
  }

  /**
   * 记录分组操作
   * @param {string} operation - 操作类型
   * @param {string} description - 操作描述
   * @param {Object} group - 分组信息
   * @param {Object} details - 操作详情
   * @param {Object} result - 操作结果
   */
  async logGroupOperation(operation, description, group, details = {}, result = {}) {
    await this.log({
      operation,
      module: MODULES.GROUP,
      description,
      details: {
        ...details,
        groupName: group.groupName,
        groupDescription: group.description
      },
      result,
      status: LOG_STATUS.SUCCESS
    })
  }

  /**
   * 记录登录操作
   * @param {string} description - 登录描述
   * @param {string} platform - 登录平台
   * @param {boolean} success - 是否成功
   * @param {string} errorMessage - 错误信息
   */
  async logLogin(description, platform = '', success = true, errorMessage = '') {
    await this.log({
      operation: OPERATION_TYPES.LOGIN,
      module: MODULES.AUTH,
      description,
      details: { platform },
      status: success ? LOG_STATUS.SUCCESS : LOG_STATUS.FAILED,
      errorMessage: success ? '' : errorMessage
    })
  }

  /**
   * 记录导出操作
   * @param {string} description - 导出描述
   * @param {string} exportType - 导出类型
   * @param {Object} details - 导出详情
   * @param {Object} result - 导出结果
   */
  async logExport(description, exportType, details = {}, result = {}) {
    await this.log({
      operation: OPERATION_TYPES.EXPORT,
      module: MODULES.EXPORT,
      description,
      details: {
        ...details,
        exportType
      },
      result,
      status: LOG_STATUS.SUCCESS
    })
  }

  /**
   * 记录同步操作
   * @param {string} description - 同步描述
   * @param {string} syncType - 同步类型
   * @param {Object} shop - 店铺信息
   * @param {Object} details - 同步详情
   * @param {Object} result - 同步结果
   */
  async logSync(description, syncType, shop = null, details = {}, result = {}) {
    await this.log({
      operation: OPERATION_TYPES.SYNC,
      module: MODULES.SHOP,
      description,
      shopId: shop?._id || shop?.shopId || shop?.id || '',
      shopName: shop?.name || shop?.shopName || '',
      details: {
        ...details,
        syncType
      },
      result,
      status: LOG_STATUS.SUCCESS
    })
  }

  /**
   * 创建性能计时器
   * @param {string} operation - 操作类型
   * @param {string} module - 模块名称
   * @param {string} description - 操作描述
   * @returns {Function} - 完成函数
   */
  createTimer(operation, module, description) {
    const startTime = Date.now()

    return async (success = true, details = {}, result = {}, errorMessage = '') => {
      const duration = Date.now() - startTime

      await this.log({
        operation,
        module,
        description,
        details,
        result,
        duration,
        status: success ? LOG_STATUS.SUCCESS : LOG_STATUS.FAILED,
        errorMessage: success ? '' : errorMessage
      })
    }
  }

  /**
   * 获取IP地址
   * @returns {Promise<string>} IP地址
   */
  async getIPAddress() {
    // 在Electron环境中，可以通过主进程获取真实IP
    // 这里返回本地IP作为默认值
    return '127.0.0.1'
  }

  /**
   * 包装异步函数并自动记录日志
   * @param {Function} fn - 要包装的函数
   * @param {Object} logOptions - 日志选项
   * @returns {Function} - 包装后的函数
   */
  wrapAsyncFunction(fn, logOptions) {
    return async (...args) => {
      const timer = this.createTimer(
        logOptions.operation,
        logOptions.module,
        logOptions.description
      )

      try {
        const result = await fn(...args)
        await timer(true, logOptions.details, result)
        return result
      } catch (error) {
        await timer(false, logOptions.details, {}, error.message)
        throw error
      }
    }
  }

  /**
   * 批量记录操作日志
   * @param {Array} logs - 日志数组
   */
  async logBatch(logs) {
    if (!this.enabled || !logs.length) {
      return
    }

    const promises = logs.map(log => this.log(log))
    await Promise.all(promises)
  }
}

// 创建全局实例
const operationLogger = new OperationLogger()

// 导出实例和常量
export default operationLogger

// 便捷方法
export const logShopCreate = (shop, details = {}) =>
  operationLogger.logShopOperation(OPERATION_TYPES.CREATE, '创建店铺', shop, details)

export const logShopUpdate = (shop, details = {}) =>
  operationLogger.logShopOperation(OPERATION_TYPES.UPDATE, '更新店铺信息', shop, details)

export const logShopDelete = (shop, details = {}) =>
  operationLogger.logShopOperation(OPERATION_TYPES.DELETE, '删除店铺', shop, details)

export const logGroupCreate = (group, details = {}) =>
  operationLogger.logGroupOperation(OPERATION_TYPES.CREATE, '创建店铺分组', group, details)

export const logGroupUpdate = (group, details = {}) =>
  operationLogger.logGroupOperation(OPERATION_TYPES.UPDATE, '更新店铺分组', group, details)

export const logGroupDelete = (group, details = {}) =>
  operationLogger.logGroupOperation(OPERATION_TYPES.DELETE, '删除店铺分组', group, details)

export const logPddLogin = (platform = '', success = true, errorMessage = '') =>
  operationLogger.logLogin(`拼多多${success ? '登录' : '登录失败'}`, platform, success, errorMessage)

export const logPddLogout = () =>
  operationLogger.logLogin('拼多多登出', '', true)

export const logDataExport = (exportType, details = {}, result = {}) =>
  operationLogger.logExport(`导出${exportType}数据`, exportType, details, result)

export const logDataSync = (description, syncType, shop = null, details = {}, result = {}) =>
  operationLogger.logSync(description, syncType, shop, details, result)

export const logViewOperation = (module, description, details = {}) =>
  operationLogger.logSuccess(OPERATION_TYPES.VIEW, module, description, details)

export const logBatchOperation = (module, description, details = {}, result = {}) =>
  operationLogger.logSuccess(OPERATION_TYPES.BATCH, module, description, details, result)