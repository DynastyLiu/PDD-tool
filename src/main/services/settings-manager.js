const Store = require('electron-store')
const { logger } = require('./logger')
const { ErrorHandler, BusinessError } = require('./error-handler')

/**
 * 系统设置管理服务
 * 负责应用全局配置的管理和持久化
 */
class SettingsManager {
  constructor() {
    // 主配置存储
    this.store = new Store({
      name: 'system-settings',
      defaults: this.getDefaultSettings()
    })

    logger.info('SettingsManager 初始化完成')
  }

  /**
   * 获取默认设置
   */
  getDefaultSettings() {
    return {
      // 基本设置
      basic: {
        appName: '拼多多工具箱',
        language: 'zh-CN',
        theme: 'light', // light, dark, auto
        autoStart: false,
        minimizeToTray: true,
        closeToTray: false,
        notifications: true
      },

      // 同步设置
      sync: {
        autoSync: false,
        syncInterval: 5, // 分钟
        syncOnStartup: false,
        realTimeSync: false,
        maxRetries: 3,
        timeout: 30000 // 毫秒
      },

      // 备份设置
      backup: {
        autoBackup: false,
        backupInterval: 'daily', // daily, weekly, monthly
        maxBackups: 10,
        includeConfig: true,
        compressBackups: true,
        backupPath: ''
      },

      // 界面设置
      ui: {
        fontSize: 'medium', // small, medium, large
        compactMode: false,
        showShopsCount: true,
        showStatsCards: true,
        defaultPage: 'dashboard',
        sidebarCollapsed: false,
        animationsEnabled: true
      },

      // 数据设置
      data: {
        autoCleanup: false,
        dataRetentionDays: 90,
        maxLogEntries: 10000,
        compressOldData: false,
        exportFormat: 'xlsx' // xlsx, csv, json
      },

      // 安全设置
      security: {
        sessionTimeout: 24, // 小时
        requireAuth: false,
        encryptBackups: false,
        autoLock: false,
        passwordProtection: false
      },

      // 高级设置
      advanced: {
        debugMode: false,
        logLevel: 'info', // debug, info, warn, error
        maxConcurrentOperations: 5,
        enableTelemetry: false,
        apiTimeout: 10000,
        cacheEnabled: true,
        cacheSize: 100 // MB
      }
    }
  }

  /**
   * 获取指定设置项
   */
  async getSetting(category, key = null) {
    try {
      if (key) {
        const value = this.store.get(`${category}.${key}`)
        logger.debug('获取设置项', { category, key, value })
        return value
      } else {
        const categorySettings = this.store.get(category)
        logger.debug('获取设置分类', { category, settings: categorySettings })
        return categorySettings
      }
    } catch (error) {
      logger.error('获取设置失败', { category, key, error })
      throw new BusinessError(`获取设置失败: ${error.message}`)
    }
  }

  /**
   * 获取所有设置
   */
  async getAllSettings() {
    try {
      const settings = this.store.store
      logger.debug('获取所有设置', { settings })
      return settings
    } catch (error) {
      logger.error('获取所有设置失败', error)
      throw new BusinessError(`获取设置失败: ${error.message}`)
    }
  }

  /**
   * 更新设置项
   */
  async updateSetting(category, key, value) {
    try {
      const oldValue = this.store.get(`${category}.${key}`)
      this.store.set(`${category}.${key}`, value)

      logger.info('设置项更新成功', {
        category,
        key,
        oldValue,
        newValue: value
      })

      return {
        success: true,
        category,
        key,
        oldValue,
        newValue: value
      }
    } catch (error) {
      logger.error('更新设置失败', { category, key, value, error })
      throw new BusinessError(`更新设置失败: ${error.message}`)
    }
  }

  /**
   * 批量更新设置
   */
  async updateSettings(category, settings) {
    try {
      const oldSettings = this.store.get(category) || {}
      const updatedKeys = []

      for (const [key, value] of Object.entries(settings)) {
        this.store.set(`${category}.${key}`, value)
        updatedKeys.push(key)
      }

      logger.info('批量设置更新成功', {
        category,
        updatedKeys,
        settingsCount: updatedKeys.length
      })

      return {
        success: true,
        category,
        updatedKeys,
        settingsCount: updatedKeys.length
      }
    } catch (error) {
      logger.error('批量更新设置失败', { category, settings, error })
      throw new BusinessError(`批量更新设置失败: ${error.message}`)
    }
  }

  /**
   * 重置设置分类
   */
  async resetSettings(category = null) {
    try {
      if (category) {
        const defaultSettings = this.getDefaultSettings()
        if (defaultSettings[category]) {
          this.store.set(category, defaultSettings[category])
          logger.info('设置分类重置成功', { category })
        } else {
          throw new BusinessError(`未知的设置分类: ${category}`)
        }
      } else {
        // 重置所有设置
        const defaultSettings = this.getDefaultSettings()
        for (const [cat, settings] of Object.entries(defaultSettings)) {
          this.store.set(cat, settings)
        }
        logger.info('所有设置重置成功')
      }

      return {
        success: true,
        category
      }
    } catch (error) {
      logger.error('重置设置失败', { category, error })
      throw new BusinessError(`重置设置失败: ${error.message}`)
    }
  }

  /**
   * 导出设置
   */
  async exportSettings() {
    try {
      const settings = this.store.store
      const exportData = {
        version: '1.0.0',
        exportedAt: new Date().toISOString(),
        settings
      }

      logger.info('设置导出成功', {
        categoriesCount: Object.keys(settings).length,
        totalSettings: Object.keys(settings).reduce((count, cat) => {
          return count + Object.keys(settings[cat]).length
        }, 0)
      })

      return {
        success: true,
        data: exportData
      }
    } catch (error) {
      logger.error('导出设置失败', error)
      throw new BusinessError(`导出设置失败: ${error.message}`)
    }
  }

  /**
   * 导入设置
   */
  async importSettings(settingsData, merge = false) {
    try {
      if (!settingsData || !settingsData.settings) {
        throw new BusinessError('无效的设置数据格式')
      }

      if (!merge) {
        // 完全替换设置
        this.store.clear()
      }

      // 导入设置
      for (const [category, settings] of Object.entries(settingsData.settings)) {
        if (typeof settings === 'object' && settings !== null) {
          this.store.set(category, settings)
        }
      }

      logger.info('设置导入成功', {
        merge,
        importedAt: settingsData.exportedAt,
        version: settingsData.version
      })

      return {
        success: true,
        merge,
        importedCategories: Object.keys(settingsData.settings)
      }
    } catch (error) {
      logger.error('导入设置失败', { error, merge })
      throw new BusinessError(`导入设置失败: ${error.message}`)
    }
  }

  /**
   * 获取设置分类信息
   */
  getSettingsCategories() {
    const categories = {
      basic: {
        title: '基本设置',
        description: '应用的基本配置选项',
        icon: '⚙️',
        order: 1
      },
      sync: {
        title: '同步设置',
        description: '数据同步相关配置',
        icon: '🔄',
        order: 2
      },
      backup: {
        title: '备份设置',
        description: '数据备份和恢复配置',
        icon: '💾',
        order: 3
      },
      ui: {
        title: '界面设置',
        description: '界面显示和交互配置',
        icon: '🎨',
        order: 4
      },
      data: {
        title: '数据设置',
        description: '数据处理和存储配置',
        icon: '📊',
        order: 5
      },
      security: {
        title: '安全设置',
        description: '应用安全和权限配置',
        icon: '🔒',
        order: 6
      },
      advanced: {
        title: '高级设置',
        description: '开发者和高阶用户选项',
        icon: '🔧',
        order: 7
      }
    }

    return categories
  }

  /**
   * 验证设置值
   */
  validateSetting(category, key, value) {
    const validationRules = {
      basic: {
        language: (val) => ['zh-CN', 'en-US'].includes(val),
        theme: (val) => ['light', 'dark', 'auto'].includes(val),
        autoStart: (val) => typeof val === 'boolean',
        minimizeToTray: (val) => typeof val === 'boolean',
        closeToTray: (val) => typeof val === 'boolean',
        notifications: (val) => typeof val === 'boolean'
      },
      sync: {
        autoSync: (val) => typeof val === 'boolean',
        syncInterval: (val) => typeof val === 'number' && val >= 1 && val <= 1440,
        syncOnStartup: (val) => typeof val === 'boolean',
        realTimeSync: (val) => typeof val === 'boolean',
        maxRetries: (val) => typeof val === 'number' && val >= 0 && val <= 10,
        timeout: (val) => typeof val === 'number' && val >= 1000 && val <= 300000
      },
      backup: {
        autoBackup: (val) => typeof val === 'boolean',
        backupInterval: (val) => ['daily', 'weekly', 'monthly'].includes(val),
        maxBackups: (val) => typeof val === 'number' && val >= 1 && val <= 100,
        includeConfig: (val) => typeof val === 'boolean',
        compressBackups: (val) => typeof val === 'boolean'
      },
      ui: {
        fontSize: (val) => ['small', 'medium', 'large'].includes(val),
        compactMode: (val) => typeof val === 'boolean',
        showShopsCount: (val) => typeof val === 'boolean',
        showStatsCards: (val) => typeof val === 'boolean',
        sidebarCollapsed: (val) => typeof val === 'boolean',
        animationsEnabled: (val) => typeof val === 'boolean'
      },
      data: {
        autoCleanup: (val) => typeof val === 'boolean',
        dataRetentionDays: (val) => typeof val === 'number' && val >= 1 && val <= 3650,
        maxLogEntries: (val) => typeof val === 'number' && val >= 100 && val <= 100000,
        compressOldData: (val) => typeof val === 'boolean'
      },
      security: {
        sessionTimeout: (val) => typeof val === 'number' && val >= 1 && val <= 168,
        requireAuth: (val) => typeof val === 'boolean',
        encryptBackups: (val) => typeof val === 'boolean',
        autoLock: (val) => typeof val === 'boolean',
        passwordProtection: (val) => typeof val === 'boolean'
      },
      advanced: {
        debugMode: (val) => typeof val === 'boolean',
        logLevel: (val) => ['debug', 'info', 'warn', 'error'].includes(val),
        maxConcurrentOperations: (val) => typeof val === 'number' && val >= 1 && val <= 20,
        enableTelemetry: (val) => typeof val === 'boolean',
        apiTimeout: (val) => typeof val === 'number' && val >= 1000 && val <= 60000,
        cacheEnabled: (val) => typeof val === 'boolean',
        cacheSize: (val) => typeof val === 'number' && val >= 1 && val <= 1000
      }
    }

    const rules = validationRules[category]
    if (!rules || !rules[key]) {
      return { valid: true, message: '无验证规则' }
    }

    const isValid = rules[key](value)
    return {
      valid: isValid,
      message: isValid ? '验证通过' : '设置值不符合要求'
    }
  }

  /**
   * 应用设置到相关服务
   */
  async applySettings(category, settings) {
    try {
      // 根据设置分类应用到相关服务
      switch (category) {
        case 'sync':
          await this.applySyncSettings(settings)
          break
        case 'backup':
          await this.applyBackupSettings(settings)
          break
        case 'ui':
          await this.applyUISettings(settings)
          break
        default:
          logger.debug('设置分类无需特殊应用', { category })
      }

      logger.info('设置应用成功', { category, settings })
    } catch (error) {
      logger.error('应用设置失败', { category, settings, error })
      throw new BusinessError(`应用设置失败: ${error.message}`)
    }
  }

  /**
   * 应用同步设置
   */
  async applySyncSettings(settings) {
    // 通知同步服务更新配置
    const { pddRealSyncService } = require('./pdd-real-sync')
    if (settings.autoSync !== undefined) {
      // 更新自动同步配置
      logger.info('应用同步设置', { autoSync: settings.autoSync })
    }
  }

  /**
   * 应用备份设置
   */
  async applyBackupSettings(settings) {
    // 通知备份服务更新配置
    const backupManager = require('./backup-manager')
    if (settings.autoBackup !== undefined || settings.backupInterval !== undefined) {
      await backupManager.scheduleBackup({
        enabled: settings.autoBackup,
        interval: settings.backupInterval,
        maxBackups: settings.maxBackups
      })
      logger.info('应用备份设置', settings)
    }
  }

  /**
   * 应用界面设置
   */
  async applyUISettings(settings) {
    // 界面设置通常在前端直接应用
    logger.info('应用界面设置', settings)
  }
}

// 创建单例实例
const settingsManager = new SettingsManager()

module.exports = settingsManager