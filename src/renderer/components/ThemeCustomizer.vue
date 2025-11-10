<template>
  <div class="theme-customizer">
    <!-- 主题预览区 -->
    <el-card class="preview-card" shadow="never">
      <template #header>
        <div class="card-header">
          <span>主题预览</span>
          <el-button type="primary" size="small" @click="applyTheme" :loading="applying">
            应用主题
          </el-button>
        </div>
      </template>

      <div class="theme-preview" :style="previewStyle">
        <div class="preview-header">
          <div class="preview-nav">
            <span class="nav-item active">仪表盘</span>
            <span class="nav-item">店铺管理</span>
            <span class="nav-item">自动化</span>
          </div>
        </div>
        <div class="preview-content">
          <div class="preview-sidebar">
            <div class="sidebar-item">
              <i class="el-icon-s-grid"></i>
              <span>概览</span>
            </div>
            <div class="sidebar-item">
              <i class="el-icon-s-shop"></i>
              <span>店铺</span>
            </div>
            <div class="sidebar-item">
              <i class="el-icon-s-operation"></i>
              <span>自动化</span>
            </div>
          </div>
          <div class="preview-main">
            <div class="preview-stats">
              <div class="stat-card primary">店铺总数: 12</div>
              <div class="stat-card success">在线: 8</div>
              <div class="stat-card warning">离线: 4</div>
            </div>
            <div class="preview-table">
              <table>
                <thead>
                  <tr>
                    <th>店铺名称</th>
                    <th>状态</th>
                    <th>操作</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>示例店铺</td>
                    <td><span class="status-tag success">正常</span></td>
                    <td><button class="action-btn">管理</button></td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </el-card>

    <div class="customizer-content">
      <!-- 预设主题选择 -->
      <el-card class="preset-themes-card" shadow="never">
        <template #header>
          <span>预设主题</span>
        </template>

        <div class="preset-themes">
          <div
            v-for="theme in presetThemes"
            :key="theme.id"
            class="theme-option"
            :class="{ active: currentThemeId === theme.id }"
            @click="selectPresetTheme(theme.id)"
          >
            <div class="theme-preview-mini" :style="getThemePreviewStyle(theme)">
              <div class="preview-header-bar"></div>
              <div class="preview-sidebar-bar"></div>
              <div class="preview-content-bar"></div>
            </div>
            <span class="theme-name">{{ theme.name }}</span>
          </div>
        </div>
      </el-card>

      <!-- 自定义主题编辑器 -->
      <el-card class="custom-theme-card" shadow="never">
        <template #header>
          <div class="card-header">
            <span>自定义主题</span>
            <el-button type="primary" size="small" @click="createCustomTheme" :disabled="!hasCustomChanges">
              保存自定义主题
            </el-button>
          </div>
        </template>

        <el-tabs v-model="activeTab" type="border-card">
          <!-- 颜色配置 -->
          <el-tab-pane label="颜色配置" name="colors">
            <div class="color-config">
              <div class="color-section">
                <h4>主色调</h4>
                <div class="color-items">
                  <div class="color-item">
                    <label>主色</label>
                    <el-color-picker v-model="customTheme.colors.primary" @change="onColorChange" />
                    <span class="color-value">{{ customTheme.colors.primary }}</span>
                  </div>
                  <div class="color-item">
                    <label>辅助色</label>
                    <el-color-picker v-model="customTheme.colors.secondary" @change="onColorChange" />
                    <span class="color-value">{{ customTheme.colors.secondary }}</span>
                  </div>
                  <div class="color-item">
                    <label>强调色</label>
                    <el-color-picker v-model="customTheme.colors.accent" @change="onColorChange" />
                    <span class="color-value">{{ customTheme.colors.accent }}</span>
                  </div>
                </div>
              </div>

              <div class="color-section">
                <h4>背景色</h4>
                <div class="color-items">
                  <div class="color-item">
                    <label>主背景</label>
                    <el-color-picker v-model="customTheme.colors.background" @change="onColorChange" />
                    <span class="color-value">{{ customTheme.colors.background }}</span>
                  </div>
                  <div class="color-item">
                    <label>次要背景</label>
                    <el-color-picker v-model="customTheme.colors.surface" @change="onColorChange" />
                    <span class="color-value">{{ customTheme.colors.surface }}</span>
                  </div>
                  <div class="color-item">
                    <label>卡片背景</label>
                    <el-color-picker v-model="customTheme.colors.card" @change="onColorChange" />
                    <span class="color-value">{{ customTheme.colors.card }}</span>
                  </div>
                </div>
              </div>

              <div class="color-section">
                <h4>文字色</h4>
                <div class="color-items">
                  <div class="color-item">
                    <label>主文字</label>
                    <el-color-picker v-model="customTheme.colors.text" @change="onColorChange" />
                    <span class="color-value">{{ customTheme.colors.text }}</span>
                  </div>
                  <div class="color-item">
                    <label>次要文字</label>
                    <el-color-picker v-model="customTheme.colors.textSecondary" @change="onColorChange" />
                    <span class="color-value">{{ customTheme.colors.textSecondary }}</span>
                  </div>
                  <div class="color-item">
                    <label>禁用文字</label>
                    <el-color-picker v-model="customTheme.colors.textDisabled" @change="onColorChange" />
                    <span class="color-value">{{ customTheme.colors.textDisabled }}</span>
                  </div>
                </div>
              </div>

              <div class="color-section">
                <h4>状态色</h4>
                <div class="color-items">
                  <div class="color-item">
                    <label>成功</label>
                    <el-color-picker v-model="customTheme.colors.success" @change="onColorChange" />
                    <span class="color-value">{{ customTheme.colors.success }}</span>
                  </div>
                  <div class="color-item">
                    <label>警告</label>
                    <el-color-picker v-model="customTheme.colors.warning" @change="onColorChange" />
                    <span class="color-value">{{ customTheme.colors.warning }}</span>
                  </div>
                  <div class="color-item">
                    <label>错误</label>
                    <el-color-picker v-model="customTheme.colors.error" @change="onColorChange" />
                    <span class="color-value">{{ customTheme.colors.error }}</span>
                  </div>
                  <div class="color-item">
                    <label>信息</label>
                    <el-color-picker v-model="customTheme.colors.info" @change="onColorChange" />
                    <span class="color-value">{{ customTheme.colors.info }}</span>
                  </div>
                </div>
              </div>
            </div>
          </el-tab-pane>

          <!-- 布局配置 -->
          <el-tab-pane label="布局配置" name="layout">
            <div class="layout-config">
              <div class="layout-section">
                <h4>圆角设置</h4>
                <div class="layout-items">
                  <div class="layout-item">
                    <label>小圆角</label>
                    <el-slider v-model="customTheme.layout.borderRadiusSmall" :min="0" :max="8" :step="1" @change="onLayoutChange" />
                    <span class="layout-value">{{ customTheme.layout.borderRadiusSmall }}px</span>
                  </div>
                  <div class="layout-item">
                    <label>中圆角</label>
                    <el-slider v-model="customTheme.layout.borderRadiusMedium" :min="0" :max="16" :step="1" @change="onLayoutChange" />
                    <span class="layout-value">{{ customTheme.layout.borderRadiusMedium }}px</span>
                  </div>
                  <div class="layout-item">
                    <label>大圆角</label>
                    <el-slider v-model="customTheme.layout.borderRadiusLarge" :min="0" :max="24" :step="1" @change="onLayoutChange" />
                    <span class="layout-value">{{ customTheme.layout.borderRadiusLarge }}px</span>
                  </div>
                </div>
              </div>

              <div class="layout-section">
                <h4>间距设置</h4>
                <div class="layout-items">
                  <div class="layout-item">
                    <label>内边距</label>
                    <el-slider v-model="customTheme.layout.padding" :min="8" :max="32" :step="2" @change="onLayoutChange" />
                    <span class="layout-value">{{ customTheme.layout.padding }}px</span>
                  </div>
                  <div class="layout-item">
                    <label>外边距</label>
                    <el-slider v-model="customTheme.layout.margin" :min="8" :max="32" :step="2" @change="onLayoutChange" />
                    <span class="layout-value">{{ customTheme.layout.margin }}px</span>
                  </div>
                  <div class="layout-item">
                    <label>组件间距</label>
                    <el-slider v-model="customTheme.layout.spacing" :min="4" :max="24" :step="2" @change="onLayoutChange" />
                    <span class="layout-value">{{ customTheme.layout.spacing }}px</span>
                  </div>
                </div>
              </div>

              <div class="layout-section">
                <h4>字体设置</h4>
                <div class="layout-items">
                  <div class="layout-item">
                    <label>基础字号</label>
                    <el-slider v-model="customTheme.layout.fontSize" :min="12" :max="20" :step="1" @change="onLayoutChange" />
                    <span class="layout-value">{{ customTheme.layout.fontSize }}px</span>
                  </div>
                  <div class="layout-item">
                    <label>行高</label>
                    <el-slider v-model="customTheme.layout.lineHeight" :min="1.2" :max="2" :step="0.1" @change="onLayoutChange" />
                    <span class="layout-value">{{ customTheme.layout.lineHeight }}</span>
                  </div>
                </div>
              </div>

              <div class="layout-section">
                <h4>阴影设置</h4>
                <div class="layout-items">
                  <div class="layout-item">
                    <label>卡片阴影</label>
                    <el-select v-model="customTheme.layout.shadow" @change="onLayoutChange">
                      <el-option label="无阴影" value="none" />
                      <el-option label="轻微阴影" value="light" />
                      <el-option label="标准阴影" value="medium" />
                      <el-option label="深度阴影" value="heavy" />
                    </el-select>
                  </div>
                </div>
              </div>
            </div>
          </el-tab-pane>
        </el-tabs>
      </el-card>
    </div>

    <!-- 自定义主题管理对话框 -->
    <el-dialog v-model="showCustomThemeDialog" title="保存自定义主题" width="400px">
      <el-form :model="customThemeForm" label-width="80px">
        <el-form-item label="主题名称">
          <el-input v-model="customThemeForm.name" placeholder="请输入主题名称" />
        </el-form-item>
        <el-form-item label="主题描述">
          <el-input v-model="customThemeForm.description" type="textarea" rows="3" placeholder="请输入主题描述" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="showCustomThemeDialog = false">取消</el-button>
        <el-button type="primary" @click="saveCustomTheme" :loading="saving">保存</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script>
import { ref, reactive, computed, onMounted, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { useTheme } from '../composables/useTheme.js'

export default {
  name: 'ThemeCustomizer',
  setup() {
    // 使用主题管理组合式函数
    const {
      currentTheme,
      themes,
      isLoading,
      switchTheme,
      applyTheme,
      previewTheme,
      loadThemes
    } = useTheme()
    // 响应式数据
    const applying = ref(false)
    const saving = ref(false)
    const activeTab = ref('colors')
    const showCustomThemeDialog = ref(false)
    const hasCustomChanges = ref(false)

    // 计算属性
    const presetThemes = computed(() => {
      return Object.values(themes.value).filter(theme => !theme.isCustom)
    })

    const customThemes = computed(() => {
      return Object.values(themes.value).filter(theme => theme.isCustom)
    })

    const currentThemeId = computed(() => currentTheme.value)

    // 主题表单
    const customThemeForm = reactive({
      name: '',
      description: ''
    })

    // 自定义主题配置
    const customTheme = reactive({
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
    })

    // 原始主题配置（用于检测变更）
    const originalTheme = JSON.parse(JSON.stringify(customTheme))

    // 计算预览样式
    const previewStyle = computed(() => {
      const theme = currentThemeId.value === 'custom' ? customTheme : getCurrentThemeConfig()
      return generatePreviewCSS(theme)
    })

    // 获取当前主题配置
    const getCurrentThemeConfig = () => {
      return themes.value[currentTheme.value] || presetThemes.value[0]
    }

    // 生成预览CSS
    const generatePreviewCSS = (theme) => {
      return {
        '--primary-color': theme.colors.primary,
        '--secondary-color': theme.colors.secondary,
        '--accent-color': theme.colors.accent,
        '--background-color': theme.colors.background,
        '--surface-color': theme.colors.surface,
        '--card-color': theme.colors.card,
        '--text-color': theme.colors.text,
        '--text-secondary-color': theme.colors.textSecondary,
        '--success-color': theme.colors.success,
        '--warning-color': theme.colors.warning,
        '--error-color': theme.colors.error,
        '--border-radius-small': `${theme.layout.borderRadiusSmall}px`,
        '--border-radius-medium': `${theme.layout.borderRadiusMedium}px`,
        '--border-radius-large': `${theme.layout.borderRadiusLarge}px`,
        '--padding': `${theme.layout.padding}px`,
        '--margin': `${theme.layout.margin}px`,
        '--spacing': `${theme.layout.spacing}px`,
        '--font-size': `${theme.layout.fontSize}px`,
        '--line-height': theme.layout.lineHeight
      }
    }

    // 获取主题预览样式
    const getThemePreviewStyle = (theme) => {
      return {
        '--preview-bg': theme.colors.background,
        '--preview-primary': theme.colors.primary,
        '--preview-surface': theme.colors.surface,
        '--preview-text': theme.colors.text
      }
    }

    // 加载所有主题
    const loadAllThemes = async () => {
      try {
        await loadThemes()
      } catch (error) {
        console.error('加载主题失败:', error)
        ElMessage.error('加载主题失败')
      }
    }

    // 选择预设主题
    const selectPresetTheme = (themeId) => {
      const theme = themes.value[themeId]
      if (theme) {
        Object.assign(customTheme, JSON.parse(JSON.stringify(theme)))
        Object.assign(originalTheme, JSON.parse(JSON.stringify(theme)))
        hasCustomChanges.value = false
        // 预览主题但不切换
        previewTheme(customTheme)
      }
    }

    // 颜色变更处理
    const onColorChange = () => {
      checkCustomChanges()
      // 实时预览颜色变更
      previewTheme(customTheme)
    }

    // 布局变更处理
    const onLayoutChange = () => {
      checkCustomChanges()
      // 实时预览布局变更
      previewTheme(customTheme)
    }

    // 检查自定义变更
    const checkCustomChanges = () => {
      const changed = JSON.stringify(customTheme) !== JSON.stringify(originalTheme)
      hasCustomChanges.value = changed
    }

    // 应用主题
    const applyThemeFunc = async () => {
      applying.value = true
      try {
        if (hasCustomChanges.value) {
          // 如果有自定义变更，先应用自定义主题预览
          await previewTheme(customTheme)
          ElMessage.success('自定义主题预览已应用')
        } else {
          // 应用选中的预设主题
          await switchTheme(currentTheme.value)
        }
      } catch (error) {
        console.error('应用主题失败:', error)
        ElMessage.error('应用主题失败')
      } finally {
        applying.value = false
      }
    }

    // 应用主题CSS
    const applyThemeCSS = (css) => {
      let themeStyle = document.getElementById('custom-theme-style')
      if (!themeStyle) {
        themeStyle = document.createElement('style')
        themeStyle.id = 'custom-theme-style'
        document.head.appendChild(themeStyle)
      }
      themeStyle.textContent = css
    }

    // 创建自定义主题
    const createCustomTheme = () => {
      customThemeForm.name = ''
      customThemeForm.description = ''
      showCustomThemeDialog.value = true
    }

    // 保存自定义主题
    const saveCustomTheme = async () => {
      if (!customThemeForm.name.trim()) {
        ElMessage.warning('请输入主题名称')
        return
      }

      saving.value = true
      try {
        const themeData = {
          name: customThemeForm.name,
          description: customThemeForm.description,
          colors: { ...customTheme.colors },
          layout: { ...customTheme.layout }
        }

        const result = await window.electronAPI.themeCreateCustom(themeData)
        if (result.success) {
          ElMessage.success('自定义主题保存成功')
          showCustomThemeDialog.value = false
          await loadAllThemes() // 重新加载主题列表
        }
      } catch (error) {
        console.error('保存自定义主题失败:', error)
        ElMessage.error('保存自定义主题失败')
      } finally {
        saving.value = false
      }
    }

    // 组件挂载时加载主题
    onMounted(() => {
      loadAllThemes()
    })

    // 监听自定义主题变更
    watch(customTheme, () => {
      checkCustomChanges()
    }, { deep: true })

    return {
      // 响应式数据
      applying,
      saving,
      activeTab,
      showCustomThemeDialog,
      presetThemes,
      customThemes,
      currentThemeId,
      hasCustomChanges,
      customThemeForm,
      customTheme,
      previewStyle,

      // 方法
      selectPresetTheme,
      onColorChange,
      onLayoutChange,
      applyTheme: applyThemeFunc,
      createCustomTheme,
      saveCustomTheme,
      getThemePreviewStyle,
      getCurrentThemeConfig
    }
  }
}
</script>

<style scoped>
.theme-customizer {
  display: flex;
  flex-direction: column;
  gap: 20px;
  height: 100%;
}

.preview-card {
  flex-shrink: 0;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.theme-preview {
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid #e4e7ed;
  height: 200px;
  background: var(--background-color, #ffffff);
}

.preview-header {
  background: var(--primary-color, #409EFF);
  color: white;
  padding: 8px 16px;
}

.preview-nav {
  display: flex;
  gap: 20px;
}

.nav-item {
  padding: 4px 8px;
  border-radius: 4px;
  cursor: pointer;
  transition: all 0.3s;
}

.nav-item.active {
  background: rgba(255, 255, 255, 0.2);
}

.preview-content {
  display: flex;
  height: calc(100% - 40px);
}

.preview-sidebar {
  width: 120px;
  background: var(--surface-color, #f5f7fa);
  padding: 8px;
  border-right: 1px solid #e4e7ed;
}

.sidebar-item {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px;
  margin-bottom: 4px;
  border-radius: 4px;
  cursor: pointer;
  color: var(--text-color, #303133);
  font-size: 12px;
}

.sidebar-item:hover {
  background: var(--card-color, #ffffff);
}

.preview-main {
  flex: 1;
  padding: 12px;
  background: var(--background-color, #ffffff);
}

.preview-stats {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}

.stat-card {
  padding: 8px 12px;
  border-radius: var(--border-radius-small, 2px);
  font-size: 12px;
  color: white;
}

.stat-card.primary {
  background: var(--primary-color, #409EFF);
}

.stat-card.success {
  background: var(--success-color, #67c23a);
}

.stat-card.warning {
  background: var(--warning-color, #e6a23c);
}

.preview-table {
  font-size: 12px;
}

.preview-table table {
  width: 100%;
  border-collapse: collapse;
}

.preview-table th,
.preview-table td {
  padding: 4px 8px;
  text-align: left;
  border-bottom: 1px solid #e4e7ed;
  color: var(--text-color, #303133);
}

.status-tag {
  padding: 2px 6px;
  border-radius: 2px;
  font-size: 10px;
  color: white;
}

.status-tag.success {
  background: var(--success-color, #67c23a);
}

.action-btn {
  padding: 2px 8px;
  border: 1px solid var(--primary-color, #409EFF);
  color: var(--primary-color, #409EFF);
  border-radius: 2px;
  background: transparent;
  cursor: pointer;
}

.customizer-content {
  display: flex;
  gap: 20px;
  flex: 1;
  min-height: 0;
}

.preset-themes-card {
  width: 300px;
  flex-shrink: 0;
}

.preset-themes {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.theme-option {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 12px;
  border: 1px solid #e4e7ed;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.3s;
}

.theme-option:hover {
  border-color: var(--primary-color, #409EFF);
  background: var(--surface-color, #f5f7fa);
}

.theme-option.active {
  border-color: var(--primary-color, #409EFF);
  background: var(--surface-color, #f5f7fa);
  box-shadow: 0 0 0 2px rgba(64, 158, 255, 0.1);
}

.theme-preview-mini {
  width: 60px;
  height: 40px;
  border-radius: 4px;
  overflow: hidden;
  border: 1px solid #e4e7ed;
  position: relative;
  background: var(--preview-bg, #ffffff);
}

.preview-header-bar {
  height: 8px;
  background: var(--preview-primary, #409EFF);
}

.preview-sidebar-bar {
  position: absolute;
  left: 0;
  top: 8px;
  width: 12px;
  height: 28px;
  background: var(--preview-surface, #f5f7fa);
  border-right: 1px solid #e4e7ed;
}

.preview-content-bar {
  position: absolute;
  left: 13px;
  top: 8px;
  right: 0;
  height: 28px;
  background: var(--preview-bg, #ffffff);
}

.theme-name {
  font-size: 12px;
  color: var(--text-color, #303133);
}

.custom-theme-card {
  flex: 1;
  min-width: 0;
}

.color-config,
.layout-config {
  max-height: 400px;
  overflow-y: auto;
}

.color-section,
.layout-section {
  margin-bottom: 24px;
}

.color-section h4,
.layout-section h4 {
  margin-bottom: 12px;
  color: var(--text-color, #303133);
  font-size: 14px;
  font-weight: 600;
}

.color-items,
.layout-items {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.color-item,
.layout-item {
  display: flex;
  align-items: center;
  gap: 12px;
}

.color-item label,
.layout-item label {
  min-width: 80px;
  font-size: 12px;
  color: var(--text-secondary-color, #909399);
}

.color-value,
.layout-value {
  min-width: 60px;
  font-size: 12px;
  color: var(--text-secondary-color, #909399);
}

.layout-item .el-slider {
  flex: 1;
}

.layout-item .el-select {
  width: 120px;
}
</style>