import { ref, reactive, computed, watch, onMounted, onUnmounted } from 'vue'
import { ElMessage } from 'element-plus'

/**
 * 主题管理组合式函数
 * 提供主题切换、应用、CSS变量管理等功能
 */
export function useTheme() {
  // 响应式状态
  const currentTheme = ref('light')
  const themes = ref({})
  const isLoading = ref(false)
  const customThemeCSS = ref('')

  // 主题CSS变量映射
  const cssVariables = reactive({
    // 主色调
    '--el-color-primary': '#409EFF',
    '--el-color-primary-light-3': '#79bbff',
    '--el-color-primary-light-5': '#a0cfff',
    '--el-color-primary-light-7': '#c6e2ff',
    '--el-color-primary-light-8': '#d9ecff',
    '--el-color-primary-light-9': '#ecf5ff',
    '--el-color-primary-dark-2': '#337ecc',

    // 背景色
    '--el-bg-color': '#ffffff',
    '--el-bg-color-page': '#f2f3f5',
    '--el-bg-color-overlay': '#ffffff',

    // 文字色
    '--el-text-color-primary': '#303133',
    '--el-text-color-regular': '#606266',
    '--el-text-color-secondary': '#909399',
    '--el-text-color-placeholder': '#a8abb2',
    '--el-text-color-disabled': '#c0c4cc',

    // 边框色
    '--el-border-color': '#dcdfe6',
    '--el-border-color-light': '#e4e7ed',
    '--el-border-color-lighter': '#ebeef5',
    '--el-border-color-extra-light': '#f2f6fc',
    '--el-border-color-dark': '#dcdfe6',
    '--el-border-color-darker': '#cdd0d6',

    // 填充色
    '--el-fill-color': '#f0f2f5',
    '--el-fill-color-light': '#f5f7fa',
    '--el-fill-color-lighter': '#fafafa',
    '--el-fill-color-extra-light': '#fafcff',
    '--el-fill-color-dark': '#ebedf0',
    '--el-fill-color-darker': '#e6e8eb',
    '--el-fill-color-blank': '#ffffff',

    // 阴影
    '--el-box-shadow': '0px 12px 32px 4px rgba(0, 0, 0, .04), 0px 8px 20px rgba(0, 0, 0, .08)',
    '--el-box-shadow-light': '0px 0px 12px rgba(0, 0, 0, .12)',
    '--el-box-shadow-lighter': '0px 0px 6px rgba(0, 0, 0, .04)',
    '--el-box-shadow-dark': '0px 16px 48px 16px rgba(0, 0, 0, .08), 0px 12px 32px rgba(0, 0, 0, .12), 0px 8px 16px -8px rgba(0, 0, 0, .16)',

    // 自定义主题变量
    '--theme-primary': '#409EFF',
    '--theme-secondary': '#79bbff',
    '--theme-accent': '#337ecc',
    '--theme-background': '#ffffff',
    '--theme-surface': '#f5f7fa',
    '--theme-card': '#ffffff',
    '--theme-text': '#303133',
    '--theme-text-secondary': '#909399',
    '--theme-text-disabled': '#c0c4cc',
    '--theme-success': '#67c23a',
    '--theme-warning': '#e6a23c',
    '--theme-error': '#f56c6c',
    '--theme-info': '#909399',

    // 布局变量
    '--theme-border-radius-small': '2px',
    '--theme-border-radius-medium': '4px',
    '--theme-border-radius-large': '8px',
    '--theme-padding': '16px',
    '--theme-margin': '16px',
    '--theme-spacing': '8px',
    '--theme-font-size': '14px',
    '--theme-line-height': '1.5'
  })

  // 计算属性
  const isDarkTheme = computed(() => currentTheme.value === 'dark')
  const currentThemeConfig = computed(() => themes.value[currentTheme.value] || {})

  /**
   * 获取所有主题
   */
  const loadThemes = async () => {
    isLoading.value = true
    try {
      const response = await window.electronAPI.themeGetAll()
      if (response.success) {
        themes.value = {
          ...response.data.presetThemes.reduce((acc, theme) => {
            acc[theme.id] = theme
            return acc
          }, {}),
          ...response.data.customThemes.reduce((acc, theme) => {
            acc[theme.id] = theme
            return acc
          }, {})
        }
        currentTheme.value = response.data.currentTheme || 'light'
      }
    } catch (error) {
      console.error('加载主题失败:', error)
      ElMessage.error('加载主题失败')
    } finally {
      isLoading.value = false
    }
  }

  /**
   * 切换主题
   */
  const switchTheme = async (themeId) => {
    if (themeId === currentTheme.value) return

    isLoading.value = true
    try {
      const response = await window.electronAPI.themeSwitch({ themeId })
      if (response.success) {
        currentTheme.value = themeId
        await applyTheme(themes.value[themeId])
        ElMessage.success('主题切换成功')

        // 保存到本地存储
        localStorage.setItem('current-theme', themeId)
      } else {
        ElMessage.error('主题切换失败: ' + response.error)
      }
    } catch (error) {
      console.error('切换主题失败:', error)
      ElMessage.error('切换主题失败')
    } finally {
      isLoading.value = false
    }
  }

  /**
   * 应用主题到DOM
   */
  const applyTheme = async (theme) => {
    if (!theme) return

    try {
      // 更新CSS变量
      updateCSSVariables(theme.colors, theme.layout)

      // 如果是自定义主题，生成并应用自定义CSS
      if (theme.id === 'custom' || theme.isCustom) {
        const cssResponse = await window.electronAPI.themeGenerateCSS(theme)
        if (cssResponse.success) {
          applyCustomCSS(cssResponse.data.css)
        }
      }

      // 添加主题类名到body
      document.body.className = document.body.className.replace(/theme-\w+/g, '')
      document.body.classList.add(`theme-${theme.id}`)

      // 如果是深色主题，添加dark类
      if (theme.id === 'dark' || theme.mode === 'dark') {
        document.body.classList.add('dark')
      } else {
        document.body.classList.remove('dark')
      }

    } catch (error) {
      console.error('应用主题失败:', error)
    }
  }

  /**
   * 更新CSS变量
   */
  const updateCSSVariables = (colors = {}, layout = {}) => {
    const root = document.documentElement

    // 更新颜色变量
    const colorMap = {
      primary: '--el-color-primary',
      secondary: '--el-color-primary-light-3',
      accent: '--el-color-primary-dark-2',
      background: '--el-bg-color',
      surface: '--el-bg-color-page',
      card: '--el-bg-color-overlay',
      text: '--el-text-color-primary',
      textSecondary: '--el-text-color-regular',
      textDisabled: '--el-text-color-disabled',
      success: '--el-color-success',
      warning: '--el-color-warning',
      error: '--el-color-danger',
      info: '--el-color-info'
    }

    Object.entries(colors).forEach(([key, value]) => {
      const cssVar = colorMap[key] || `--theme-${key}`
      root.style.setProperty(cssVar, value)
      cssVariables[cssVar] = value
    })

    // 更新布局变量
    const layoutMap = {
      borderRadiusSmall: '--theme-border-radius-small',
      borderRadiusMedium: '--theme-border-radius-medium',
      borderRadiusLarge: '--theme-border-radius-large',
      padding: '--theme-padding',
      margin: '--theme-margin',
      spacing: '--theme-spacing',
      fontSize: '--theme-font-size',
      lineHeight: '--theme-line-height'
    }

    Object.entries(layout).forEach(([key, value]) => {
      const cssVar = layoutMap[key] || `--theme-${key}`
      const cssValue = typeof value === 'number' && key.includes('Radius') ? `${value}px` :
                      typeof value === 'number' && key.includes('Size') ? `${value}px` :
                      typeof value === 'number' && (key.includes('padding') || key.includes('margin') || key.includes('spacing')) ? `${value}px` :
                      value
      root.style.setProperty(cssVar, cssValue)
      cssVariables[cssVar] = cssValue
    })
  }

  /**
   * 应用自定义CSS
   */
  const applyCustomCSS = (css) => {
    customThemeCSS.value = css

    let styleElement = document.getElementById('custom-theme-style')
    if (!styleElement) {
      styleElement = document.createElement('style')
      styleElement.id = 'custom-theme-style'
      document.head.appendChild(styleElement)
    }

    styleElement.textContent = css
  }

  /**
   * 实时预览主题（不保存）
   */
  const previewTheme = (theme) => {
    applyTheme(theme)
  }

  /**
   * 重置主题
   */
  const resetTheme = async () => {
    try {
      const response = await window.electronAPI.themeReset()
      if (response.success) {
        await loadThemes()
        await applyTheme(themes.value[currentTheme.value])
        ElMessage.success('主题已重置')
      }
    } catch (error) {
      console.error('重置主题失败:', error)
      ElMessage.error('重置主题失败')
    }
  }

  /**
   * 获取主题CSS
   */
  const getThemeCSS = async (theme) => {
    try {
      const response = await window.electronAPI.themeGenerateCSS(theme)
      return response.success ? response.data.css : ''
    } catch (error) {
      console.error('获取主题CSS失败:', error)
      return ''
    }
  }

  /**
   * 监听系统主题变化
   */
  const watchSystemTheme = () => {
    if (window.matchMedia) {
      const darkModeQuery = window.matchMedia('(prefers-color-scheme: dark)')

      const handleThemeChange = (e) => {
        if (currentTheme.value === 'auto') {
          const targetTheme = e.matches ? 'dark' : 'light'
          switchTheme(targetTheme)
        }
      }

      darkModeQuery.addEventListener('change', handleThemeChange)

      // 初始检查
      if (currentTheme.value === 'auto') {
        const targetTheme = darkModeQuery.matches ? 'dark' : 'light'
        switchTheme(targetTheme)
      }

      return () => {
        darkModeQuery.removeEventListener('change', handleThemeChange)
      }
    }
  }

  /**
   * 初始化主题
   */
  const initTheme = async () => {
    // 从本地存储加载当前主题
    const savedTheme = localStorage.getItem('current-theme')
    if (savedTheme) {
      currentTheme.value = savedTheme
    }

    // 加载所有主题
    await loadThemes()

    // 应用当前主题
    if (themes.value[currentTheme.value]) {
      await applyTheme(themes.value[currentTheme.value])
    }

    // 监听系统主题变化
    const unwatch = watchSystemTheme()

    return unwatch
  }

  // 监听主题变化
  watch(currentTheme, async (newTheme) => {
    if (themes.value[newTheme]) {
      await applyTheme(themes.value[newTheme])
    }
  })

  return {
    // 状态
    currentTheme,
    themes,
    isLoading,
    customThemeCSS,
    cssVariables,
    isDarkTheme,
    currentThemeConfig,

    // 方法
    loadThemes,
    switchTheme,
    applyTheme,
    previewTheme,
    resetTheme,
    getThemeCSS,
    updateCSSVariables,
    initTheme
  }
}

/**
 * 创建全局主题实例
 */
export const globalTheme = useTheme()

/**
 * 主题工具函数
 */
export const themeUtils = {
  /**
   * 生成主题对比色
   */
  getContrastColor: (hexColor) => {
    const r = parseInt(hexColor.slice(1, 3), 16)
    const g = parseInt(hexColor.slice(3, 5), 16)
    const b = parseInt(hexColor.slice(5, 7), 16)
    const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
    return luminance > 0.5 ? '#000000' : '#ffffff'
  },

  /**
   * 调整颜色亮度
   */
  adjustColorBrightness: (hexColor, percent) => {
    const num = parseInt(hexColor.slice(1), 16)
    const amt = Math.round(2.55 * percent)
    const R = (num >> 16) + amt
    const G = (num >> 8 & 0x00FF) + amt
    const B = (num & 0x0000FF) + amt
    return '#' + (0x1000000 + (R < 255 ? R < 1 ? 0 : R : 255) * 0x10000 +
      (G < 255 ? G < 1 ? 0 : G : 255) * 0x100 +
      (B < 255 ? B < 1 ? 0 : B : 255))
      .toString(16).slice(1)
  },

  /**
   * 颜色格式转换
   */
  hexToRgb: (hex) => {
    const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
    return result ? {
      r: parseInt(result[1], 16),
      g: parseInt(result[2], 16),
      b: parseInt(result[3], 16)
    } : null
  },

  /**
   * RGB转HEX
   */
  rgbToHex: (r, g, b) => {
    return "#" + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)
  }
}