/**
 * 格式化工具类
 */

class Format {
  /**
   * 格式化货币
   */
  currency(amount, currency = '¥') {
    if (amount === null || amount === undefined) return `${currency}0.00`
    return `${currency}${this.number(amount, 2)}`
  }

  /**
   * 格式化数字
   */
  number(num, decimals = 0) {
    if (num === null || num === undefined) return '0'
    const value = typeof num === 'string' ? parseFloat(num) : num
    if (isNaN(value)) return '0'
    return value.toLocaleString('zh-CN', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    })
  }

  /**
   * 格式化百分比
   */
  percentage(value, decimals = 2) {
    if (value === null || value === undefined) return '0%'
    const num = typeof value === 'string' ? parseFloat(value) : value
    if (isNaN(num)) return '0%'
    return `${num.toFixed(decimals)}%`
  }

  /**
   * 格式化日期时间
   */
  datetime(date, format = 'YYYY-MM-DD HH:mm:ss') {
    if (!date) return '-'
    const d = new Date(date)
    if (isNaN(d.getTime())) return '-'

    const year = d.getFullYear()
    const month = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    const hours = String(d.getHours()).padStart(2, '0')
    const minutes = String(d.getMinutes()).padStart(2, '0')
    const seconds = String(d.getSeconds()).padStart(2, '0')

    return format
      .replace('YYYY', year)
      .replace('MM', month)
      .replace('DD', day)
      .replace('HH', hours)
      .replace('mm', minutes)
      .replace('ss', seconds)
  }

  /**
   * 格式化日期
   */
  date(date) {
    return this.datetime(date, 'YYYY-MM-DD')
  }

  /**
   * 格式化时间
   */
  time(date) {
    return this.datetime(date, 'HH:mm:ss')
  }

  /**
   * 格式化文件大小
   */
  fileSize(bytes) {
    if (bytes === 0) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
  }

  /**
   * 格式化持续时间
   */
  duration(seconds) {
    if (!seconds || seconds < 0) return '0秒'

    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const secs = Math.floor(seconds % 60)

    const parts = []
    if (hours > 0) parts.push(`${hours}小时`)
    if (minutes > 0) parts.push(`${minutes}分钟`)
    if (secs > 0 || parts.length === 0) parts.push(`${secs}秒`)

    return parts.join('')
  }

  /**
   * 格式化电话号码
   */
  phone(phone) {
    if (!phone) return '-'
    const cleaned = phone.replace(/\D/g, '')
    if (cleaned.length === 11) {
      return cleaned.replace(/(\d{3})(\d{4})(\d{4})/, '$1-$2-$3')
    }
    return phone
  }

  /**
   * 格式化状态文本
   */
  status(status, statusMap = {}) {
    const defaultMap = {
      active: '正常',
      inactive: '停用',
      pending: '待处理',
      success: '成功',
      error: '错误',
      warning: '警告',
      info: '信息'
    }

    const map = { ...defaultMap, ...statusMap }
    return map[status] || status
  }

  /**
   * 截断文本
   */
  truncate(text, length = 50, suffix = '...') {
    if (!text) return ''
    if (text.length <= length) return text
    return text.substring(0, length) + suffix
  }

  /**
   * 首字母大写
   */
  capitalize(text) {
    if (!text) return ''
    return text.charAt(0).toUpperCase() + text.slice(1).toLowerCase()
  }

  /**
   * 驼峰转下划线
   */
  camelToSnake(str) {
    return str.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`)
  }

  /**
   * 下划线转驼峰
   */
  snakeToCamel(str) {
    return str.replace(/_([a-z])/g, (match, letter) => letter.toUpperCase())
  }

  /**
   * 生成随机ID
   */
  generateId(length = 8) {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
    let result = ''
    for (let i = 0; i < length; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length))
    }
    return result
  }
}

export default new Format()