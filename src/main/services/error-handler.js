const { logger } = require('./logger')

/**
 * 自定义错误类
 */
class AppError extends Error {
  constructor(message, code = 'UNKNOWN_ERROR', statusCode = 500, details = null) {
    super(message)
    this.name = 'AppError'
    this.code = code
    this.statusCode = statusCode
    this.details = details
    this.timestamp = new Date().toISOString()
  }

  toJSON() {
    return {
      error: this.message,
      code: this.code,
      statusCode: this.statusCode,
      details: this.details,
      timestamp: this.timestamp
    }
  }
}

/**
 * 业务逻辑错误
 */
class BusinessError extends AppError {
  constructor(message, code = 'BUSINESS_ERROR', details = null) {
    super(message, code, 400, details)
    this.name = 'BusinessError'
  }
}

/**
 * 资源未找到错误
 */
class NotFoundError extends AppError {
  constructor(message = '资源未找到', resource = null) {
    super(message, 'NOT_FOUND', 404, { resource })
    this.name = 'NotFoundError'
  }
}

/**
 * 权限错误
 */
class UnauthorizedError extends AppError {
  constructor(message = '未授权访问') {
    super(message, 'UNAUTHORIZED', 401)
    this.name = 'UnauthorizedError'
  }
}

/**
 * 验证错误
 */
class ValidationError extends AppError {
  constructor(message = '数据验证失败', errors = {}) {
    super(message, 'VALIDATION_ERROR', 422, { errors })
    this.name = 'ValidationError'
  }
}

/**
 * 网络错误
 */
class NetworkError extends AppError {
  constructor(message = '网络请求失败', originalError = null) {
    super(message, 'NETWORK_ERROR', 503, { originalError: originalError?.message })
    this.name = 'NetworkError'
  }
}

/**
 * 数据库错误
 */
class DatabaseError extends AppError {
  constructor(message = '数据库操作失败', operation = null, originalError = null) {
    super(message, 'DATABASE_ERROR', 500, {
      operation,
      originalError: originalError?.message
    })
    this.name = 'DatabaseError'
  }
}

/**
 * 全局错误处理器
 */
class ErrorHandler {
  /**
   * 处理错误并返回标准格式响应
   */
  static handleError(error, context = 'Unknown') {
    logger.error(`Error in ${context}`, error)

    // 如果已是AppError，直接返回
    if (error instanceof AppError) {
      return {
        success: false,
        error: error.toJSON()
      }
    }

    // 处理原生错误
    if (error instanceof SyntaxError) {
      return {
        success: false,
        error: new AppError('语法错误', 'SYNTAX_ERROR', 400, {
          message: error.message
        }).toJSON()
      }
    }

    if (error instanceof TypeError) {
      return {
        success: false,
        error: new AppError('类型错误', 'TYPE_ERROR', 400, {
          message: error.message
        }).toJSON()
      }
    }

    // 默认处理
    return {
      success: false,
      error: new AppError(
        error.message || '未知错误',
        'INTERNAL_ERROR',
        500,
        { originalMessage: error.toString() }
      ).toJSON()
    }
  }

  /**
   * 验证输入数据
   */
  static validateInput(data, schema) {
    const errors = {}
    let hasError = false

    for (const [key, rules] of Object.entries(schema)) {
      const value = data[key]

      // 必填验证
      if (rules.required && (value === undefined || value === null || value === '')) {
        errors[key] = `${rules.label || key}是必填项`
        hasError = true
        continue
      }

      // 如果不是必填但也没有值，跳过验证
      if (!rules.required && (value === undefined || value === null)) {
        continue
      }

      // 类型验证
      if (rules.type) {
        const actualType = Array.isArray(value) ? 'array' : typeof value
        if (actualType !== rules.type) {
          errors[key] = `${rules.label || key}类型应为${rules.type}`
          hasError = true
          continue
        }
      }

      // 长度验证
      if (rules.minLength && value.length < rules.minLength) {
        errors[key] = `${rules.label || key}长度最少${rules.minLength}个字符`
        hasError = true
      }

      if (rules.maxLength && value.length > rules.maxLength) {
        errors[key] = `${rules.label || key}长度最多${rules.maxLength}个字符`
        hasError = true
      }

      // 范围验证
      if (rules.min !== undefined && value < rules.min) {
        errors[key] = `${rules.label || key}最小值为${rules.min}`
        hasError = true
      }

      if (rules.max !== undefined && value > rules.max) {
        errors[key] = `${rules.label || key}最大值为${rules.max}`
        hasError = true
      }

      // 正则验证
      if (rules.pattern && !rules.pattern.test(value)) {
        errors[key] = rules.patternMessage || `${rules.label || key}格式不正确`
        hasError = true
      }

      // 自定义验证
      if (rules.custom) {
        const customError = rules.custom(value, data)
        if (customError) {
          errors[key] = customError
          hasError = true
        }
      }
    }

    if (hasError) {
      throw new ValidationError('输入数据验证失败', errors)
    }

    return true
  }

  /**
   * 安全地执行异步操作
   */
  static async safeAsync(fn, context = 'AsyncOperation') {
    try {
      return await fn()
    } catch (error) {
      return this.handleError(error, context)
    }
  }

  /**
   * 重试机制
   */
  static async retryAsync(fn, maxRetries = 3, delay = 1000, context = 'RetryOperation') {
    let lastError

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        logger.debug(`${context} - 尝试 ${attempt}/${maxRetries}`)
        return await fn()
      } catch (error) {
        lastError = error
        logger.warn(`${context} - 第${attempt}次尝试失败`, error)

        if (attempt < maxRetries) {
          // 指数退避延迟
          const waitTime = delay * Math.pow(2, attempt - 1)
          await new Promise(resolve => setTimeout(resolve, waitTime))
        }
      }
    }

    logger.error(`${context} - 已达到最大重试次数`, lastError)
    throw lastError
  }

  /**
   * 超时包装
   */
  static async withTimeout(promise, timeoutMs = 30000, context = 'TimeoutOperation') {
    return Promise.race([
      promise,
      new Promise((_, reject) =>
        setTimeout(() => {
          const error = new AppError(
            `${context}操作超时(${timeoutMs}ms)`,
            'TIMEOUT_ERROR',
            504
          )
          reject(error)
        }, timeoutMs)
      )
    ])
  }
}

module.exports = {
  AppError,
  BusinessError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
  NetworkError,
  DatabaseError,
  ErrorHandler
}
