const { ValidationError, ErrorHandler } = require('./error-handler')
const { logger } = require('./logger')

/**
 * 数据验证器
 * 提供统一的数据验证和清理功能
 */
class Validator {
  /**
   * 验证字符串
   */
  static string(value, options = {}) {
    if (typeof value !== 'string') {
      throw new ValidationError(`应为字符串类型，实际: ${typeof value}`)
    }

    if (options.required && !value.trim()) {
      throw new ValidationError('字符串不能为空')
    }

    if (options.minLength && value.length < options.minLength) {
      throw new ValidationError(`最小长度为 ${options.minLength}`)
    }

    if (options.maxLength && value.length > options.maxLength) {
      throw new ValidationError(`最大长度为 ${options.maxLength}`)
    }

    if (options.pattern && !options.pattern.test(value)) {
      throw new ValidationError(`格式不匹配: ${options.pattern}`)
    }

    return value.trim()
  }

  /**
   * 验证数字
   */
  static number(value, options = {}) {
    const num = Number(value)

    if (isNaN(num)) {
      throw new ValidationError(`应为有效的数字，实际: ${value}`)
    }

    if (options.min !== undefined && num < options.min) {
      throw new ValidationError(`最小值为 ${options.min}`)
    }

    if (options.max !== undefined && num > options.max) {
      throw new ValidationError(`最大值为 ${options.max}`)
    }

    if (options.integer && !Number.isInteger(num)) {
      throw new ValidationError('应为整数')
    }

    return num
  }

  /**
   * 验证布尔值
   */
  static boolean(value) {
    if (typeof value !== 'boolean') {
      if (value === 'true' || value === '1' || value === 1) return true
      if (value === 'false' || value === '0' || value === 0) return false
      throw new ValidationError(`应为布尔值，实际: ${typeof value}`)
    }
    return value
  }

  /**
   * 验证数组
   */
  static array(value, options = {}) {
    if (!Array.isArray(value)) {
      throw new ValidationError(`应为数组类型，实际: ${typeof value}`)
    }

    if (options.minLength && value.length < options.minLength) {
      throw new ValidationError(`最小长度为 ${options.minLength}`)
    }

    if (options.maxLength && value.length > options.maxLength) {
      throw new ValidationError(`最大长度为 ${options.maxLength}`)
    }

    if (options.items) {
      return value.map(item => this.validate(item, options.items))
    }

    return value
  }

  /**
   * 验证对象
   */
  static object(value, options = {}) {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      throw new ValidationError(`应为对象类型，实际: ${typeof value}`)
    }

    return value
  }

  /**
   * 验证邮箱
   */
  static email(value) {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(value)) {
      throw new ValidationError(`邮箱格式不正确: ${value}`)
    }
    return value.toLowerCase()
  }

  /**
   * 验证URL
   */
  static url(value) {
    try {
      new URL(value)
      return value
    } catch {
      throw new ValidationError(`URL格式不正确: ${value}`)
    }
  }

  /**
   * 验证日期
   */
  static date(value) {
    const date = new Date(value)
    if (isNaN(date.getTime())) {
      throw new ValidationError(`日期格式不正确: ${value}`)
    }
    return date
  }

  /**
   * 验证ID
   */
  static id(value) {
    const id = this.string(value, { minLength: 1, maxLength: 100 })
    // MongoDB ObjectId格式验证
    if (!/^[a-f0-9]{24}$|^[a-z0-9_-]{1,100}$/i.test(id)) {
      throw new ValidationError(`ID格式不正确: ${value}`)
    }
    return id
  }

  /**
   * 验证对象键值
   */
  static validate(data, schema) {
    if (typeof data !== 'object' || data === null) {
      throw new ValidationError('输入数据必须是对象')
    }

    const result = {}
    const errors = {}

    for (const [key, rules] of Object.entries(schema)) {
      try {
        const value = data[key]

        // 必填检查
        if (rules.required !== false && (value === undefined || value === null || value === '')) {
          if (rules.required === true) {
            throw new ValidationError(`${key} 是必填项`)
          } else if (rules.required === 'sometimes' && value !== undefined) {
            // sometimes: 仅当提供了值时才验证
          } else if (rules.required !== 'sometimes') {
            throw new ValidationError(`${key} 是必填项`)
          }
        }

        // 如果非必填且没有值，跳过验证
        if (!rules.required && (value === undefined || value === null || value === '')) {
          continue
        }

        // 类型验证
        if (rules.type === 'string') {
          result[key] = this.string(value, rules)
        } else if (rules.type === 'number') {
          result[key] = this.number(value, rules)
        } else if (rules.type === 'boolean') {
          result[key] = this.boolean(value)
        } else if (rules.type === 'array') {
          result[key] = this.array(value, rules)
        } else if (rules.type === 'object') {
          result[key] = this.object(value, rules)
        } else if (rules.type === 'email') {
          result[key] = this.email(value)
        } else if (rules.type === 'url') {
          result[key] = this.url(value)
        } else if (rules.type === 'date') {
          result[key] = this.date(value)
        } else if (rules.type === 'id') {
          result[key] = this.id(value)
        } else {
          result[key] = value
        }

        // 自定义验证器
        if (rules.custom && typeof rules.custom === 'function') {
          const customError = rules.custom(result[key], data)
          if (customError) {
            throw new ValidationError(customError)
          }
        }

      } catch (error) {
        if (error instanceof ValidationError) {
          errors[key] = error.message
        } else {
          errors[key] = error.message
        }
      }
    }

    if (Object.keys(errors).length > 0) {
      const error = new ValidationError('数据验证失败')
      error.details.errors = errors
      throw error
    }

    return result
  }

  /**
   * 健全性检查
   */
  static sanitize(data) {
    if (typeof data !== 'object' || data === null) {
      return data
    }

    if (Array.isArray(data)) {
      return data.map(item => this.sanitize(item))
    }

    const sanitized = {}
    for (const [key, value] of Object.entries(data)) {
      // 移除SQL注入可能的关键词
      if (typeof value === 'string') {
        // 基本的XSS防护
        sanitized[key] = value
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
          .replace(/'/g, '&#39;')
      } else {
        sanitized[key] = this.sanitize(value)
      }
    }

    return sanitized
  }

  /**
   * 创建IPC处理器包装
   */
  static createHandler(schema, handler) {
    return async (event, data) => {
      try {
        // 验证输入
        const validated = this.validate(data || {}, schema)

        // 执行处理器
        const result = await handler(validated)

        return {
          success: true,
          data: result
        }
      } catch (error) {
        logger.error(`IPC处理器错误`, error)
        return ErrorHandler.handleError(error, 'IPC Handler')
      }
    }
  }
}

module.exports = { Validator }
