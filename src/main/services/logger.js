const fs = require('fs')
const path = require('path')
const { app } = require('electron')

/**
 * 应用日志系统
 * 提供统一的日志记录、文件持久化和控制台输出功能
 */
class Logger {
  constructor() {
    // 设置编码环境
    this.setupEncoding()

    this.logsDir = path.join(app ? app.getPath('userData') : path.join(__dirname, '../../data'), 'logs')
    this.maxLogSize = 10 * 1024 * 1024 // 10MB
    this.maxLogFiles = 7 // 保留最近7天的日志

    // 确保日志目录存在
    this.ensureLogDirectory()

    // 清理旧日志文件
    this.cleanOldLogs()

    // 日志级别
    this.levels = {
      ERROR: 0,
      WARN: 1,
      INFO: 2,
      DEBUG: 3
    }

    // 当前日志级别
    this.currentLevel = this.levels.INFO
  }

  /**
   * 设置UTF-8编码环境
   */
  setupEncoding() {
    try {
      // Windows系统设置控制台编码
      if (process.platform === 'win32') {
        // 设置环境变量
        process.env.NODE_OPTIONS = '--experimental-modules'

        // 尝试设置控制台代码页为UTF-8
        const { spawn } = require('child_process')
        spawn('chcp', ['65001'], {
          stdio: 'ignore',
          shell: true,
          detached: true
        }).unref()

        // 设置进程编码
        if (process.stdout) {
          process.stdout.setDefaultEncoding('utf8')
        }
        if (process.stderr) {
          process.stderr.setDefaultEncoding('utf8')
        }
      }
    } catch (error) {
      // 忽略编码设置错误，不影响日志系统启动
    }
  }

  /**
   * 确保日志目录存在
   */
  ensureLogDirectory() {
    if (!fs.existsSync(this.logsDir)) {
      fs.mkdirSync(this.logsDir, { recursive: true })
    }
  }

  /**
   * 清理旧日志文件
   */
  cleanOldLogs() {
    try {
      const files = fs.readdirSync(this.logsDir)
      const logFiles = files
        .filter(file => file.endsWith('.log'))
        .map(file => ({
          name: file,
          path: path.join(this.logsDir, file),
          stat: fs.statSync(path.join(this.logsDir, file))
        }))
        .sort((a, b) => b.stat.mtime - a.stat.mtime)

      // 删除超过最大保留数量的日志文件
      logFiles.slice(this.maxLogFiles).forEach(file => {
        try {
          fs.unlinkSync(file.path)
          console.log(`已删除旧日志文件: ${file.name}`)
        } catch (error) {
          console.error(`删除日志文件失败: ${file.name}`, error)
        }
      })
    } catch (error) {
      console.error('清理旧日志文件失败:', error)
    }
  }

  /**
   * 获取当前日志文件路径
   */
  getCurrentLogFilePath() {
    const today = new Date().toISOString().split('T')[0]
    return path.join(this.logsDir, `app-${today}.log`)
  }

  /**
   * 格式化日志消息
   */
  formatMessage(level, message, data = null) {
    const timestamp = new Date().toISOString()
    const pid = process.pid
    let formatted = `[${timestamp}] [${level}] [PID:${pid}] ${message}`

    if (data) {
      if (data instanceof Error) {
        formatted += `\n  Error: ${data.message}\n  Stack: ${data.stack}`
      } else if (typeof data === 'object') {
        formatted += `\n  Data: ${JSON.stringify(data, null, 2)}`
      } else {
        formatted += `\n  Data: ${data}`
      }
    }

    return formatted
  }

  /**
   * 写入日志到文件
   */
  writeToFile(message) {
    try {
      const logFilePath = this.getCurrentLogFilePath()
      const logMessage = message + '\n'

      // 检查文件大小，如果超过限制则轮转
      if (fs.existsSync(logFilePath)) {
        const stats = fs.statSync(logFilePath)
        if (stats.size >= this.maxLogSize) {
          const backupPath = logFilePath.replace('.log', `.${Date.now()}.log`)
          fs.renameSync(logFilePath, backupPath)
        }
      }

      // 确保UTF-8编码正确写入
      const { Buffer } = require('buffer')
      const utf8Buffer = Buffer.from(logMessage, 'utf8')
      fs.appendFileSync(logFilePath, utf8Buffer)
    } catch (error) {
      console.error('写入日志文件失败:', error)
    }
  }

  /**
   * 日志记录核心方法
   */
  log(level, levelName, message, data) {
    if (this.levels[levelName] > this.currentLevel) {
      return
    }

    const formattedMessage = this.formatMessage(levelName, message, data)

    // 输出到控制台 - 处理UTF-8编码
    try {
      // 确保UTF-8编码正确输出
      const { Buffer } = require('buffer')
      const buffer = Buffer.from(formattedMessage, 'utf8')
      const utf8String = buffer.toString('utf8')
      console[level](utf8String)
    } catch (e) {
      // 如果UTF-8处理失败，则直接输出
      console[level](formattedMessage)
    }

    // 写入到文件
    this.writeToFile(formattedMessage)
  }

  /**
   * 错误日志
   */
  error(message, data) {
    this.log('error', 'ERROR', message, data)
  }

  /**
   * 警告日志
   */
  warn(message, data) {
    this.log('warn', 'WARN', message, data)
  }

  /**
   * 信息日志
   */
  info(message, data) {
    this.log('info', 'INFO', message, data)
  }

  /**
   * 调试日志
   */
  debug(message, data) {
    this.log('log', 'DEBUG', message, data)
  }

  /**
   * 设置日志级别
   */
  setLevel(level) {
    if (this.levels[level] !== undefined) {
      this.currentLevel = this.levels[level]
      this.info(`日志级别已设置为: ${level}`)
    }
  }

  /**
   * 获取最近的日志内容
   */
  getRecentLogs(lines = 100) {
    try {
      const logFilePath = this.getCurrentLogFilePath()
      if (!fs.existsSync(logFilePath)) {
        return []
      }

      const content = fs.readFileSync(logFilePath, 'utf8')
      const allLines = content.split('\n').filter(line => line.trim())
      return allLines.slice(-lines)
    } catch (error) {
      this.error('读取日志文件失败', error)
      return []
    }
  }

  /**
   * 导出所有日志文件列表
   */
  getLogFiles() {
    try {
      const files = fs.readdirSync(this.logsDir)
      return files
        .filter(file => file.endsWith('.log'))
        .map(file => ({
          name: file,
          path: path.join(this.logsDir, file),
          size: fs.statSync(path.join(this.logsDir, file)).size,
          mtime: fs.statSync(path.join(this.logsDir, file)).mtime
        }))
        .sort((a, b) => b.mtime - a.mtime)
    } catch (error) {
      this.error('获取日志文件列表失败', error)
      return []
    }
  }

  /**
   * 清除所有日志
   */
  clearAllLogs() {
    try {
      const files = fs.readdirSync(this.logsDir)
      files.forEach(file => {
        if (file.endsWith('.log')) {
          fs.unlinkSync(path.join(this.logsDir, file))
        }
      })
      this.info('所有日志文件已清除')
      return { success: true }
    } catch (error) {
      this.error('清除日志文件失败', error)
      return { success: false, error: error.message }
    }
  }
}

// 创建全局logger实例
const logger = new Logger()

// 捕获未处理的错误
process.on('uncaughtException', (error) => {
  logger.error('未捕获的异常', error)
})

process.on('unhandledRejection', (reason, promise) => {
  logger.error('未处理的Promise拒绝', { reason, promise })
})

module.exports = { logger }
