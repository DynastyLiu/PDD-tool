import { createApp } from 'vue'
import { globalTheme } from '../composables/useTheme.js'

/**
 * 主题插件
 * 为整个应用提供主题管理功能
 */
export const ThemePlugin = {
  async install(app) {
    // 初始��主题
    await globalTheme.initTheme()

    // 提供全局主题实例
    app.provide('theme', globalTheme)
    app.config.globalProperties.$theme = globalTheme

    // 添加全局主题指令
    app.directive('theme-class', {
      mounted(el, binding) {
        updateThemeClass(el, binding.value)
      },
      updated(el, binding) {
        updateThemeClass(el, binding.value)
      }
    })

    // 监听主题变化，更新body类名
    globalTheme.currentTheme.value && document.body.classList.add(`theme-${globalTheme.currentTheme.value}`)

    const unwatch = globalTheme.currentTheme && globalTheme.currentTheme.value &&
      app.config.globalProperties.$watch &&
      app.config.globalProperties.$watch.call(app, () => globalTheme.currentTheme.value, (newTheme, oldTheme) => {
        if (oldTheme) {
          document.body.classList.remove(`theme-${oldTheme}`)
        }
        if (newTheme) {
          document.body.classList.add(`theme-${newTheme}`)
        }
      })

    // 在应用卸载时清理监听器
    if (unwatch) {
      app.unmount = ((originalUnmount) => function() {
        unwatch()
        return originalUnmount.call(this)
      })(app.unmount)
    }
  }
}

/**
 * 更新主题类名
 */
function updateThemeClass(el, themeClass) {
  if (!themeClass) return

  // 移除现有的主题类名
  el.className = el.className.replace(/theme-\w+/g, '')

  // 添加新的主题类名
  el.classList.add(`theme-${themeClass}`)
}

/**
 * 主题混入，供组件使用
 */
export const ThemeMixin = {
  inject: ['theme'],
  computed: {
    $currentTheme() {
      return this.theme?.currentTheme.value || 'light'
    },
    $isDarkTheme() {
      return this.theme?.isDarkTheme.value || false
    },
    $themes() {
      return this.theme?.themes.value || {}
    }
  },
  methods: {
    $switchTheme(themeId) {
      return this.theme?.switchTheme?.(themeId)
    },
    $previewTheme(theme) {
      return this.theme?.previewTheme?.(theme)
    },
    $applyTheme(theme) {
      return this.theme?.applyTheme?.(theme)
    }
  }
}

/**
 * 主题工具函数
 */
export const themeUtils = {
  /**
   * 获取当前主题的CSS变量值
   */
  getCSSVariable(variableName) {
    return getComputedStyle(document.documentElement)
      .getPropertyValue(variableName).trim()
  },

  /**
   * 设置CSS变量
   */
  setCSSVariable(variableName, value) {
    document.documentElement.style.setProperty(variableName, value)
  },

  /**
   * 批量设置CSS变量
   */
  setCSSVariables(variables) {
    Object.entries(variables).forEach(([name, value]) => {
      this.setCSSVariable(name, value)
    })
  },

  /**
   * 生成主题过渡动画
   */
  createThemeTransition(duration = 300) {
    const style = document.createElement('style')
    style.textContent = `
      * {
        transition: background-color ${duration}ms ease-in-out,
                   border-color ${duration}ms ease-in-out,
                   color ${duration}ms ease-in-out,
                   box-shadow ${duration}ms ease-in-out !important;
      }
    `
    document.head.appendChild(style)

    setTimeout(() => {
      document.head.removeChild(style)
    }, duration)
  },

  /**
   * 应用主题动画效果
   */
  async animateThemeChange(callback, duration = 300) {
    this.createThemeTransition(duration)
    await callback()
  },

  /**
   * 检测系统主题偏好
   */
  getSystemThemePreference() {
    if (window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
    }
    return 'light'
  },

  /**
   * 监听系统主题变化
   */
  watchSystemTheme(callback) {
    if (window.matchMedia) {
      const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
      mediaQuery.addEventListener('change', (e) => {
        callback(e.matches ? 'dark' : 'light')
      })

      return () => {
        mediaQuery.removeEventListener('change', callback)
      }
    }
    return () => {}
  }
}

/**
 * 预定义主题CSS变量映射
 */
export const ThemeVariables = {
  // Element Plus 主题变量
  element: {
    primary: '--el-color-primary',
    primaryLight: '--el-color-primary-light-3',
    primaryDark: '--el-color-primary-dark-2',
    success: '--el-color-success',
    warning: '--el-color-warning',
    danger: '--el-color-danger',
    info: '--el-color-info',
    bgColor: '--el-bg-color',
    textColor: '--el-text-color-primary'
  },

  // 自定义主题变量
  custom: {
    primary: '--theme-primary',
    secondary: '--theme-secondary',
    accent: '--theme-accent',
    background: '--theme-background',
    surface: '--theme-surface',
    card: '--theme-card',
    text: '--theme-text',
    textSecondary: '--theme-text-secondary',
    success: '--theme-success',
    warning: '--theme-warning',
    error: '--theme-error',
    info: '--theme-info'
  },

  // 布局变量
  layout: {
    borderRadiusSmall: '--theme-border-radius-small',
    borderRadiusMedium: '--theme-border-radius-medium',
    borderRadiusLarge: '--theme-border-radius-large',
    padding: '--theme-padding',
    margin: '--theme-margin',
    spacing: '--theme-spacing',
    fontSize: '--theme-font-size',
    lineHeight: '--theme-line-height'
  }
}

/**
 * 主题预设配置
 */
export const ThemePresets = {
  light: {
    name: '浅色主题',
    colors: {
      primary: '#409EFF',
      secondary: '#79bbff',
      accent: '#337ecc',
      background: '#ffffff',
      surface: '#f5f7fa',
      card: '#ffffff',
      text: '#303133',
      textSecondary: '#909399',
      textDisabled: '#c0c4cc',
      success: '#67c23a',
      warning: '#e6a23c',
      error: '#f56c6c',
      info: '#909399'
    },
    layout: {
      borderRadiusSmall: 2,
      borderRadiusMedium: 4,
      borderRadiusLarge: 8,
      padding: 16,
      margin: 16,
      spacing: 8,
      fontSize: 14,
      lineHeight: 1.5,
      shadow: 'light'
    }
  },

  dark: {
    name: '深色主题',
    colors: {
      primary: '#409EFF',
      secondary: '#79bbff',
      accent: '#337ecc',
      background: '#1a1a1a',
      surface: '#2a2a2a',
      card: '#333333',
      text: '#ffffff',
      textSecondary: '#cccccc',
      textDisabled: '#666666',
      success: '#67c23a',
      warning: '#e6a23c',
      error: '#f56c6c',
      info: '#909399'
    },
    layout: {
      borderRadiusSmall: 2,
      borderRadiusMedium: 4,
      borderRadiusLarge: 8,
      padding: 16,
      margin: 16,
      spacing: 8,
      fontSize: 14,
      lineHeight: 1.5,
      shadow: 'medium'
    }
  },

  blue: {
    name: '蓝色主题',
    colors: {
      primary: '#1890ff',
      secondary: '#40a9ff',
      accent: '#096dd9',
      background: '#ffffff',
      surface: '#f0f5ff',
      card: '#ffffff',
      text: '#262626',
      textSecondary: '#8c8c8c',
      textDisabled: '#bfbfbf',
      success: '#52c41a',
      warning: '#faad14',
      error: '#ff4d4f',
      info: '#1890ff'
    },
    layout: {
      borderRadiusSmall: 2,
      borderRadiusMedium: 6,
      borderRadiusLarge: 8,
      padding: 16,
      margin: 16,
      spacing: 8,
      fontSize: 14,
      lineHeight: 1.5,
      shadow: 'light'
    }
  }
}

// 导出默认主题插件
export default ThemePlugin