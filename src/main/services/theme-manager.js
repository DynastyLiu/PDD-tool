const Store = require('electron-store')
const { logger } = require('./logger')
const { ErrorHandler, BusinessError } = require('./error-handler')
const path = require('path')
const fs = require('fs-extra')

/**
 * 主题管理服务
 * 负责应用主题的创建、管理和应用
 */
class ThemeManager {
  constructor() {
    // 主题配置存储
    this.store = new Store({
      name: 'theme-config',
      defaults: this.getDefaultThemeConfig()
    })

    // 主题目录
    this.themeDir = path.join(__dirname, '../../themes')
    this.ensureThemeDir()

    logger.info('ThemeManager 初始化完成')
  }

  /**
   * 获取默认主题配置
   */
  getDefaultThemeConfig() {
    return {
      // 当前活跃主题
      currentTheme: 'light',

      // 预设主题
      presetThemes: {
        light: {
          name: '浅色主题',
          type: 'preset',
          colors: {
            primary: '#1890ff',
            success: '#52c41a',
            warning: '#faad14',
            error: '#f5222d',
            info: '#13c2c2',
            background: '#ffffff',
            surface: '#f5f5f5',
            text: '#333333',
            textSecondary: '#666666',
            border: '#e8e8e8'
          },
          layout: {
            sidebarWidth: 240,
            headerHeight: 60,
            borderRadius: 8,
            spacing: 16
          }
        },
        dark: {
          name: '深色主题',
          type: 'preset',
          colors: {
            primary: '#1890ff',
            success: '#52c41a',
            warning: '#faad14',
            error: '#f5222d',
            info: '#13c2c2',
            background: '#141414',
            surface: '#1f1f1f',
            text: '#ffffff',
            textSecondary: '#a6a6a6',
            border: '#303030'
          },
          layout: {
            sidebarWidth: 240,
            headerHeight: 60,
            borderRadius: 8,
            spacing: 16
          }
        },
        blue: {
          name: '蓝色商务',
          type: 'preset',
          colors: {
            primary: '#2c5cc5',
            success: '#389e0d',
            warning: '#d48806',
            error: '#cf1322',
            info: '#0958d9',
            background: '#f0f8ff',
            surface: '#e6f7ff',
            text: '#262626',
            textSecondary: '#595959',
            border: '#91caff'
          },
          layout: {
            sidebarWidth: 240,
            headerHeight: 60,
            borderRadius: 8,
            spacing: 16
          }
        },
        green: {
          name: '绿色自然',
          type: 'preset',
          colors: {
            primary: '#52c41a',
            success: '#73d13d',
            warning: '#d4b106',
            error: '#ff4d4f',
            info: '#13c2c2',
            background: '#f6ffed',
            surface: '#f0f9ff',
            text: '#262626',
            textSecondary: '#595959',
            border: '#b7eb8f'
          },
          layout: {
            sidebarWidth: 240,
            headerHeight: 60,
            borderRadius: 8,
            spacing: 16
          }
        }
      },

      // 自定义主题
      customThemes: {},

      // 主题设置
      settings: {
        autoSwitchTheme: false,
        followSystemTheme: true,
        enableCustomThemes: true,
        enableThemeAnimation: true
      }
    }
  }

  /**
   * 确保主题目录存在
   */
  async ensureThemeDir() {
    try {
      await fs.ensureDir(this.themeDir)
      logger.info('主题目录创建成功', { dir: this.themeDir })
    } catch (error) {
      logger.error('创建主题目录失败', { error })
      throw new BusinessError('创建主题目录失败')
    }
  }

  /**
   * 获取所有主题
   */
  async getAllThemes() {
    try {
      const config = this.store.store
      const themes = {
        ...config.presetThemes,
        ...config.customThemes
      }

      return {
        success: true,
        themes,
        currentTheme: config.currentTheme
      }
    } catch (error) {
      logger.error('获取主题列表失败', error)
      throw new BusinessError(`获取主题失败: ${error.message}`)
    }
  }

  /**
   * 获取当前主题
   */
  async getCurrentTheme() {
    try {
      const config = this.store.store
      const themeName = config.currentTheme
      const allThemes = {
        ...config.presetThemes,
        ...config.customThemes
      }

      return {
        success: true,
        theme: allThemes[themeName] || allThemes.light,
        themeName
      }
    } catch (error) {
      logger.error('获取当前主题失败', error)
      throw new BusinessError(`获取当前主题失败: ${error.message}`)
    }
  }

  /**
   * 切换主题
   */
  async switchTheme(themeName) {
    try {
      const config = this.store.store
      const allThemes = {
        ...config.presetThemes,
        ...config.customThemes
      }

      if (!allThemes[themeName]) {
        throw new BusinessError(`主题不存在: ${themeName}`)
      }

      this.store.set('currentTheme', themeName)

      logger.info('主题切换成功', { from: config.currentTheme, to: themeName })

      return {
        success: true,
        themeName,
        theme: allThemes[themeName]
      }
    } catch (error) {
      logger.error('切换主题失败', error)
      throw new BusinessError(`切换主题失败: ${error.message}`)
    }
  }

  /**
   * 创建自定义主题
   */
  async createCustomTheme(themeData) {
    try {
      const { name, colors, layout } = themeData

      if (!name || !name.trim()) {
        throw new BusinessError('主题名称不能为空')
      }

      const config = this.store.store
      const themeId = `custom_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

      const newTheme = {
        name: name.trim(),
        type: 'custom',
        colors: {
          ...config.presetThemes.light.colors,
          ...colors
        },
        layout: {
          ...config.presetThemes.light.layout,
          ...layout
        },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }

      // 保存自定义主题
      const customThemes = config.customThemes || {}
      customThemes[themeId] = newTheme
      this.store.set('customThemes', customThemes)

      logger.info('自定义主题创建成功', { themeId, name: newTheme.name })

      return {
        success: true,
        themeId,
        theme: newTheme
      }
    } catch (error) {
      logger.error('创建自定义主题失败', error)
      throw new BusinessError(`创建主题失败: ${error.message}`)
    }
  }

  /**
   * 更新自定义主题
   */
  async updateCustomTheme(themeId, updates) {
    try {
      const config = this.store.store
      const customThemes = config.customThemes || {}

      if (!customThemes[themeId]) {
        throw new BusinessError(`自定义主题不存在: ${themeId}`)
      }

      const updatedTheme = {
        ...customThemes[themeId],
        ...updates,
        updatedAt: new Date().toISOString()
      }

      customThemes[themeId] = updatedTheme
      this.store.set('customThemes', customThemes)

      logger.info('自定义主题更新成功', { themeId, updates })

      return {
        success: true,
        themeId,
        theme: updatedTheme
      }
    } catch (error) {
      logger.error('更新自定义主题失败', error)
      throw new BusinessError(`更新主题失败: ${error.message}`)
    }
  }

  /**
   * 删除自定义主题
   */
  async deleteCustomTheme(themeId) {
    try {
      const config = this.store.store
      const customThemes = config.customThemes || {}

      if (!customThemes[themeId]) {
        throw new BusinessError(`自定义主题不存在: ${themeId}`)
      }

      const themeName = customThemes[themeId].name
      delete customThemes[themeId]
      this.store.set('customThemes', customThemes)

      // 如果删除的是当前主题，切换回默认主题
      if (config.currentTheme === themeId) {
        this.store.set('currentTheme', 'light')
      }

      logger.info('自定义主题删除成功', { themeId, name: themeName })

      return {
        success: true,
        themeId,
        themeName
      }
    } catch (error) {
      logger.error('删除自定义主题失败', error)
      throw new BusinessError(`删除主题失败: ${error.message}`)
    }
  }

  /**
   * 获取主题设置
   */
  async getThemeSettings() {
    try {
      const config = this.store.store
      return {
        success: true,
        settings: config.settings
      }
    } catch (error) {
      logger.error('获取主题设置失败', error)
      throw new BusinessError(`获取主题设置失败: ${error.message}`)
    }
  }

  /**
   * 更新主题设置
   */
  async updateThemeSettings(settings) {
    try {
      const validSettings = {}

      // 验证设置项
      if (settings.autoSwitchTheme !== undefined) {
        validSettings.autoSwitchTheme = settings.autoSwitchTheme
      }
      if (settings.followSystemTheme !== undefined) {
        validSettings.followSystemTheme = settings.followSystemTheme
      }
      if (settings.enableCustomThemes !== undefined) {
        validSettings.enableCustomThemes = settings.enableCustomThemes
      }
      if (settings.enableThemeAnimation !== undefined) {
        validSettings.enableThemeAnimation = settings.enableThemeAnimation
      }

      this.store.set('settings', { ...this.store.get('settings'), ...validSettings })

      logger.info('主题设置更新成功', validSettings)

      return {
        success: true,
        settings: validSettings
      }
    } catch (error) {
      logger.error('更新主题设置失败', error)
      throw new BusinessError(`更新主题设置失败: ${error.message}`)
    }
  }

  /**
   * 导出主题
   */
  async exportTheme(themeId) {
    try {
      const config = this.store.store
      const allThemes = {
        ...config.presetThemes,
        ...config.customThemes
      }

      if (!allThemes[themeId]) {
        throw new BusinessError(`主题不存在: ${themeId}`)
      }

      const theme = allThemes[themeId]
      const exportData = {
        version: '1.0.0',
        exportedAt: new Date().toISOString(),
        theme
      }

      logger.info('主题导出成功', { themeId, name: theme.name })

      return {
        success: true,
        data: exportData
      }
    } catch (error) {
      logger.error('导出主题失败', error)
      throw new BusinessError(`导出主题失败: ${error.message}`)
    }
  }

  /**
   * 导入主题
   */
  async importTheme(themeData) {
    try {
      if (!themeData || !themeData.theme) {
        throw new BusinessError('无效的主题数据格式')
      }

      const { theme } = themeData
      const themeId = `imported_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

      const newTheme = {
        ...theme,
        type: 'imported',
        importedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }

      // 保存导入的主题
      const customThemes = this.store.get('customThemes') || {}
      customThemes[themeId] = newTheme
      this.store.set('customThemes', customThemes)

      logger.info('主题导入成功', { themeId, name: theme.name })

      return {
        success: true,
        themeId,
        theme: newTheme
      }
    } catch (error) {
      logger.error('导入主题失败', error)
      throw new BusinessError(`导入主题失败: ${error.message}`)
    }
  }

  /**
   * 生成主题CSS变量
   */
  generateThemeCSS(theme) {
    if (!theme || !theme.colors) {
      return ''
    }

    const { colors, layout } = theme

    return `
      :root {
        /* 颜色变量 */
        --theme-primary: ${colors.primary};
        --theme-success: ${colors.success};
        --theme-warning: ${colors.warning};
        --theme-error: ${colors.error};
        --theme-info: ${colors.info};
        --theme-background: ${colors.background};
        --theme-surface: ${colors.surface};
        --theme-text: ${colors.text};
        --theme-text-secondary: ${colors.textSecondary};
        --theme-border: ${colors.border};

        /* 布局变量 */
        --theme-sidebar-width: ${layout?.sidebarWidth || 240}px;
        --theme-header-height: ${layout?.headerHeight || 60}px;
        --theme-border-radius: ${layout?.borderRadius || 8}px;
        --theme-spacing: ${layout?.spacing || 16}px;
      }
    `
  }

  /**
   * 应用主题到界面
   */
  async applyTheme(themeName) {
    try {
      const themeResult = await this.getCurrentTheme()
      const css = this.generateThemeCSS(themeResult.theme)

      // 这里可以通过IPC发送CSS到渲染进程
      // 实际应用需要在渲染进程中处理

      logger.info('主题应用成功', { themeName })

      return {
        success: true,
        themeName,
        css
      }
    } catch (error) {
      logger.error('应用主题失败', error)
      throw new BusinessError(`应用主题失败: ${error.message}`)
    }
  }

  /**
   * 验证主题数据
   */
  validateTheme(themeData) {
    const errors = []

    if (!themeData.name || typeof themeData.name !== 'string') {
      errors.push('主题名称无效')
    }

    if (themeData.colors && typeof themeData.colors === 'object') {
      const requiredColors = ['primary', 'background', 'text']
      for (const color of requiredColors) {
        if (!themeData.colors[color]) {
          errors.push(`缺少必需的颜色: ${color}`)
        }
      }
    }

    if (themeData.layout && typeof themeData.layout === 'object') {
      if (themeData.layout.sidebarWidth && typeof themeData.layout.sidebarWidth !== 'number') {
        errors.push('侧边栏宽度必须是数字')
      }
      if (themeData.layout.headerHeight && typeof themeData.layout.headerHeight !== 'number') {
        errors.push('头部高度必须是数字')
      }
    }

    return {
      valid: errors.length === 0,
      errors
    }
  }
}

// 创建单例实例
const themeManager = new ThemeManager()

module.exports = themeManager