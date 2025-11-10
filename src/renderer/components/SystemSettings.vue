<template>
  <div class="system-settings">
    <div class="settings-header">
      <h3>系统设置</h3>
      <div class="header-actions">
        <el-button @click="resetAllSettings" type="danger" plain>
          <el-icon><RefreshLeft /></el-icon>
          重置所有设置
        </el-button>
        <el-button @click="exportSettings">
          <el-icon><Download /></el-icon>
          导出设置
        </el-button>
        <el-button @click="showImportDialog">
          <el-icon><Upload /></el-icon>
          导入设置
        </el-button>
        <el-button @click="saveAllSettings" type="primary" :loading="saving">
          <el-icon><Check /></el-icon>
          保存设置
        </el-button>
      </div>
    </div>

    <div class="settings-content">
      <el-tabs v-model="activeTab" tab-position="left">
        <!-- 基本设置 -->
        <el-tab-pane :label="tabLabels.basic" name="basic">
          <div class="settings-panel">
            <h4>
              <span class="tab-icon">⚙️</span>
              基本设置
            </h4>
            <p class="tab-description">应用的基本配置选项</p>

            <el-form :model="settings.basic" label-width="140px">
              <el-form-item label="应用名称">
                <el-input v-model="settings.basic.appName" placeholder="拼多多工具箱" />
              </el-form-item>

              <el-form-item label="界面语言">
                <el-select v-model="settings.basic.language">
                  <el-option label="简体中文" value="zh-CN" />
                  <el-option label="English" value="en-US" />
                </el-select>
              </el-form-item>

              <el-form-item label="主题模式">
                <el-radio-group v-model="settings.basic.theme">
                  <el-radio value="light">浅色主题</el-radio>
                  <el-radio value="dark">深色主题</el-radio>
                  <el-radio value="auto">跟随系统</el-radio>
                </el-radio-group>
              </el-form-item>

              <el-form-item label="开机自启">
                <el-switch v-model="settings.basic.autoStart" />
                <span class="setting-desc">应用启动时自动运行</span>
              </el-form-item>

              <el-form-item label="最小化到托盘">
                <el-switch v-model="settings.basic.minimizeToTray" />
                <span class="setting-desc">最小化窗口时显示在系统托盘</span>
              </el-form-item>

              <el-form-item label="关闭到托盘">
                <el-switch v-model="settings.basic.closeToTray" />
                <span class="setting-desc">关闭窗口时最小化到托盘而非退出</span>
              </el-form-item>

              <el-form-item label="通知提醒">
                <el-switch v-model="settings.basic.notifications" />
                <span class="setting-desc">接收系统通知和提醒</span>
              </el-form-item>
            </el-form>
          </div>
        </el-tab-pane>

        <!-- 同步设置 -->
        <el-tab-pane :label="tabLabels.sync" name="sync">
          <div class="settings-panel">
            <h4>
              <span class="tab-icon">🔄</span>
              同步设置
            </h4>
            <p class="tab-description">数据同步相关配置</p>

            <el-form :model="settings.sync" label-width="140px">
              <el-form-item label="自动同步">
                <el-switch v-model="settings.sync.autoSync" />
                <span class="setting-desc">启用定时自动数据同步</span>
              </el-form-item>

              <el-form-item label="同步间隔" v-if="settings.sync.autoSync">
                <el-input-number
                  v-model="settings.sync.syncInterval"
                  :min="1"
                  :max="1440"
                  :step="1"
                />
                <span class="setting-desc">分钟</span>
              </el-form-item>

              <el-form-item label="启动时同步">
                <el-switch v-model="settings.sync.syncOnStartup" />
                <span class="setting-desc">应用启动时自动同步数据</span>
              </el-form-item>

              <el-form-item label="实时同步">
                <el-switch v-model="settings.sync.realTimeSync" />
                <span class="setting-desc">数据变更时立即同步</span>
              </el-form-item>

              <el-form-item label="最大重试次数">
                <el-input-number
                  v-model="settings.sync.maxRetries"
                  :min="0"
                  :max="10"
                  :step="1"
                />
                <span class="setting-desc">同步失败时的重试次数</span>
              </el-form-item>

              <el-form-item label="请求超时">
                <el-input-number
                  v-model="settings.sync.timeout"
                  :min="1000"
                  :max="300000"
                  :step="1000"
                />
                <span class="setting-desc">毫秒</span>
              </el-form-item>
            </el-form>
          </div>
        </el-tab-pane>

        <!-- 备份设置 -->
        <el-tab-pane :label="tabLabels.backup" name="backup">
          <div class="settings-panel">
            <h4>
              <span class="tab-icon">💾</span>
              备份设置
            </h4>
            <p class="tab-description">数据备份和恢复配置</p>

            <el-form :model="settings.backup" label-width="140px">
              <el-form-item label="自动备份">
                <el-switch v-model="settings.backup.autoBackup" />
                <span class="setting-desc">启用定时自动备份</span>
              </el-form-item>

              <el-form-item label="备份间隔" v-if="settings.backup.autoBackup">
                <el-select v-model="settings.backup.backupInterval">
                  <el-option label="每日" value="daily" />
                  <el-option label="每周" value="weekly" />
                  <el-option label="每月" value="monthly" />
                </el-select>
              </el-form-item>

              <el-form-item label="最大备份数">
                <el-input-number
                  v-model="settings.backup.maxBackups"
                  :min="1"
                  :max="100"
                  :step="1"
                />
                <span class="setting-desc">保留的备份数量</span>
              </el-form-item>

              <el-form-item label="包含配置文件">
                <el-switch v-model="settings.backup.includeConfig" />
                <span class="setting-desc">备份时包含应用配置</span>
              </el-form-item>

              <el-form-item label="压缩备份">
                <el-switch v-model="settings.backup.compressBackups" />
                <span class="setting-desc">压缩备份文件以节省空间</span>
              </el-form-item>
            </el-form>
          </div>
        </el-tab-pane>

        <!-- 界面设置 -->
        <el-tab-pane :label="tabLabels.ui" name="ui">
          <div class="settings-panel">
            <h4>
              <span class="tab-icon">🎨</span>
              界面设置
            </h4>
            <p class="tab-description">界面显示和交互配置</p>

            <el-form :model="settings.ui" label-width="140px">
              <el-form-item label="字体大小">
                <el-select v-model="settings.ui.fontSize">
                  <el-option label="小" value="small" />
                  <el-option label="中" value="medium" />
                  <el-option label="大" value="large" />
                </el-select>
              </el-form-item>

              <el-form-item label="紧凑模式">
                <el-switch v-model="settings.ui.compactMode" />
                <span class="setting-desc">减少界面元素的间距</span>
              </el-form-item>

              <el-form-item label="显示店铺数量">
                <el-switch v-model="settings.ui.showShopsCount" />
                <span class="setting-desc">在菜单中显示店铺数量徽章</span>
              </el-form-item>

              <el-form-item label="显示统计卡片">
                <el-switch v-model="settings.ui.showStatsCards" />
                <span class="setting-desc">在仪表板显示统计卡片</span>
              </el-form-item>

              <el-form-item label="默认页面">
                <el-select v-model="settings.ui.defaultPage">
                  <el-option label="数据总览" value="dashboard" />
                  <el-option label="店铺管理" value="shops" />
                  <el-option label="自动化操作" value="automation" />
                </el-select>
              </el-form-item>

              <el-form-item label="侧边栏折叠">
                <el-switch v-model="settings.ui.sidebarCollapsed" />
                <span class="setting-desc">默认折叠侧边栏</span>
              </el-form-item>

              <el-form-item label="启用动画">
                <el-switch v-model="settings.ui.animationsEnabled" />
                <span class="setting-desc">启用界面过渡动画</span>
              </el-form-item>
            </el-form>
          </div>
        </el-tab-pane>

        <!-- 数据设置 -->
        <el-tab-pane :label="tabLabels.data" name="data">
          <div class="settings-panel">
            <h4>
              <span class="tab-icon">📊</span>
              数据设置
            </h4>
            <p class="tab-description">数据处理和存储配置</p>

            <el-form :model="settings.data" label-width="140px">
              <el-form-item label="自动清理">
                <el-switch v-model="settings.data.autoCleanup" />
                <span class="setting-desc">自动清理过期数据</span>
              </el-form-item>

              <el-form-item label="数据保留天数" v-if="settings.data.autoCleanup">
                <el-input-number
                  v-model="settings.data.dataRetentionDays"
                  :min="1"
                  :max="3650"
                  :step="1"
                />
                <span class="setting-desc">天</span>
              </el-form-item>

              <el-form-item label="最大日志条数">
                <el-input-number
                  v-model="settings.data.maxLogEntries"
                  :min="100"
                  :max="100000"
                  :step="100"
                />
                <span class="setting-desc">日志记录的最大条数</span>
              </el-form-item>

              <el-form-item label="压缩旧数据">
                <el-switch v-model="settings.data.compressOldData" />
                <span class="setting-desc">压缩历史数据以节省空间</span>
              </el-form-item>

              <el-form-item label="默认导出格式">
                <el-select v-model="settings.data.exportFormat">
                  <el-option label="Excel (.xlsx)" value="xlsx" />
                  <el-option label="CSV (.csv)" value="csv" />
                  <el-option label="JSON (.json)" value="json" />
                </el-select>
              </el-form-item>
            </el-form>
          </div>
        </el-tab-pane>

        <!-- 安全设置 -->
        <el-tab-pane :label="tabLabels.security" name="security">
          <div class="settings-panel">
            <h4>
              <span class="tab-icon">🔒</span>
              安全设置
            </h4>
            <p class="tab-description">应用安全和权限配置</p>

            <el-form :model="settings.security" label-width="140px">
              <el-form-item label="会话超时">
                <el-input-number
                  v-model="settings.security.sessionTimeout"
                  :min="1"
                  :max="168"
                  :step="1"
                />
                <span class="setting-desc">小时</span>
              </el-form-item>

              <el-form-item label="需要身份验证">
                <el-switch v-model="settings.security.requireAuth" />
                <span class="setting-desc">访问敏感功能时需要验证</span>
              </el-form-item>

              <el-form-item label="加密备份">
                <el-switch v-model="settings.security.encryptBackups" />
                <span class="setting-desc">使用密码加密备份文件</span>
              </el-form-item>

              <el-form-item label="自动锁定">
                <el-switch v-model="settings.security.autoLock" />
                <span class="setting-desc">闲置时自动锁定应用</span>
              </el-form-item>

              <el-form-item label="密码保护">
                <el-switch v-model="settings.security.passwordProtection" />
                <span class="setting-desc">启用应用密码保护</span>
              </el-form-item>
            </el-form>
          </div>
        </el-tab-pane>

        <!-- 主题定制 -->
        <el-tab-pane :label="tabLabels.theme" name="theme">
          <div class="settings-panel theme-panel">
            <ThemeCustomizer />
          </div>
        </el-tab-pane>

        <!-- 高级设置 -->
        <el-tab-pane :label="tabLabels.advanced" name="advanced">
          <div class="settings-panel">
            <h4>
              <span class="tab-icon">🔧</span>
              高级设置
            </h4>
            <p class="tab-description">开发者和高阶用户选项</p>

            <el-alert
              title="警告"
              type="warning"
              description="修改这些设置可能影响应用稳定性，请谨慎操作。"
              show-icon
              :closable="false"
              style="margin-bottom: 20px;"
            />

            <el-form :model="settings.advanced" label-width="140px">
              <el-form-item label="调试模式">
                <el-switch v-model="settings.advanced.debugMode" />
                <span class="setting-desc">启用详细的调试日志</span>
              </el-form-item>

              <el-form-item label="日志级别">
                <el-select v-model="settings.advanced.logLevel">
                  <el-option label="调试 (Debug)" value="debug" />
                  <el-option label="信息 (Info)" value="info" />
                  <el-option label="警告 (Warning)" value="warn" />
                  <el-option label="错误 (Error)" value="error" />
                </el-select>
              </el-form-item>

              <el-form-item label="最大并发操作">
                <el-input-number
                  v-model="settings.advanced.maxConcurrentOperations"
                  :min="1"
                  :max="20"
                  :step="1"
                />
                <span class="setting-desc">同时执行的最大操作数</span>
              </el-form-item>

              <el-form-item label="启用遥测">
                <el-switch v-model="settings.advanced.enableTelemetry" />
                <span class="setting-desc">发送使用统计数据</span>
              </el-form-item>

              <el-form-item label="API超时">
                <el-input-number
                  v-model="settings.advanced.apiTimeout"
                  :min="1000"
                  :max="60000"
                  :step="1000"
                />
                <span class="setting-desc">毫秒</span>
              </el-form-item>

              <el-form-item label="启用缓存">
                <el-switch v-model="settings.advanced.cacheEnabled" />
                <span class="setting-desc">启用数据缓存以提高性能</span>
              </el-form-item>

              <el-form-item label="缓存大小" v-if="settings.advanced.cacheEnabled">
                <el-input-number
                  v-model="settings.advanced.cacheSize"
                  :min="1"
                  :max="1000"
                  :step="1"
                />
                <span class="setting-desc">MB</span>
              </el-form-item>
            </el-form>
          </div>
        </el-tab-pane>
      </el-tabs>
    </div>

    <!-- 导入设置对话框 -->
    <el-dialog
      v-model="importDialogVisible"
      title="导入设置"
      width="500px"
      :close-on-click-modal="false"
    >
      <el-form :model="importForm" label-width="100px">
        <el-form-item label="导入方式">
          <el-radio-group v-model="importForm.merge">
            <el-radio :label="false">完全替换</el-radio>
            <el-radio :label="true">合并导入</el-radio>
          </el-radio-group>
          <div class="form-help">
            <el-text size="small" type="info">
              {{ importForm.merge ? '保留现有设置，只导入设置文件中的配置' : '清除所有现有设置，使用导入的设置' }}
            </el-text>
          </div>
        </el-form-item>
        <el-form-item label="设置文件">
          <el-input
            v-model="importForm.filePath"
            placeholder="请选择设置文件"
            readonly
          >
            <template #append>
              <el-button @click="selectSettingsFile">选择文件</el-button>
            </template>
          </el-input>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="importDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="importSettings" :loading="importing">
          导入
        </el-button>
      </template>
    </el-dialog>

    <!-- 隐藏的文件输入 -->
    <input
      ref="fileInput"
      type="file"
      accept=".json"
      style="display: none"
      @change="handleFileSelect"
    />
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  RefreshLeft, Download, Upload, Check
} from '@element-plus/icons-vue'
import ThemeCustomizer from './ThemeCustomizer.vue'

const activeTab = ref('basic')
const saving = ref(false)
const importing = ref(false)
const importDialogVisible = ref(false)
const fileInput = ref(null)

// 设置数据
const settings = reactive({
  basic: {
    appName: '拼多多工具箱',
    language: 'zh-CN',
    theme: 'light',
    autoStart: false,
    minimizeToTray: true,
    closeToTray: false,
    notifications: true
  },
  sync: {
    autoSync: false,
    syncInterval: 5,
    syncOnStartup: false,
    realTimeSync: false,
    maxRetries: 3,
    timeout: 30000
  },
  backup: {
    autoBackup: false,
    backupInterval: 'daily',
    maxBackups: 10,
    includeConfig: true,
    compressBackups: true,
    backupPath: ''
  },
  ui: {
    fontSize: 'medium',
    compactMode: false,
    showShopsCount: true,
    showStatsCards: true,
    defaultPage: 'dashboard',
    sidebarCollapsed: false,
    animationsEnabled: true
  },
  data: {
    autoCleanup: false,
    dataRetentionDays: 90,
    maxLogEntries: 10000,
    compressOldData: false,
    exportFormat: 'xlsx'
  },
  security: {
    sessionTimeout: 24,
    requireAuth: false,
    encryptBackups: false,
    autoLock: false,
    passwordProtection: false
  },
  advanced: {
    debugMode: false,
    logLevel: 'info',
    maxConcurrentOperations: 5,
    enableTelemetry: false,
    apiTimeout: 10000,
    cacheEnabled: true,
    cacheSize: 100
  }
})

// 导入表单
const importForm = reactive({
  merge: false,
  filePath: ''
})

// 标签标签
const tabLabels = computed(() => {
  return {
    basic: '⚙️ 基本设置',
    sync: '🔄 同步设置',
    backup: '💾 备份设置',
    ui: '🎨 界面设置',
    data: '📊 数据设置',
    security: '🔒 安全设置',
    theme: '🎨 主题定制',
    advanced: '🔧 高级设置'
  }
})

// 原始设置数据（用于检测变更）
const originalSettings = ref({})

onMounted(() => {
  loadSettings()
})

// 加载设置
const loadSettings = async () => {
  try {
    const response = await window.electronAPI.settingsGetAll()
    if (response.success) {
      // 合并加载的设置到当前设置对象
      Object.assign(settings, response.data)
      // 保存原始设置副本
      originalSettings.value = JSON.parse(JSON.stringify(response.data))
    }
  } catch (error) {
    console.error('加载设置失败:', error)
    ElMessage.error('加载设置失败')
  }
}

// 保存单个设置
const saveSetting = async (category, key, value) => {
  try {
    const response = await window.electronAPI.settingsUpdate({
      category,
      key,
      value
    })

    if (response.success) {
      ElMessage.success('设置已保存')
    } else {
      ElMessage.error('保存设置失败：' + response.error)
    }
  } catch (error) {
    console.error('保存设置失败:', error)
    ElMessage.error('保存设置失败')
  }
}

// 保存所有设置
const saveAllSettings = async () => {
  saving.value = true
  try {
    const promises = []

    // 为每个分类批量保存设置
    for (const [category, categorySettings] of Object.entries(settings)) {
      promises.push(
        window.electronAPI.settingsUpdateBatch({
          category,
          settings: categorySettings
        })
      )
    }

    const results = await Promise.all(promises)
    const failed = results.filter(result => !result.success)

    if (failed.length === 0) {
      ElMessage.success('所有设置已保存')
      originalSettings.value = JSON.parse(JSON.stringify(settings))
    } else {
      ElMessage.error(`${failed.length} 个设置保存失败`)
    }
  } catch (error) {
    console.error('保存设置失败:', error)
    ElMessage.error('保存设置失败')
  } finally {
    saving.value = false
  }
}

// 重置所有设置
const resetAllSettings = async () => {
  try {
    await ElMessageBox.confirm(
      '确定要重置所有设置吗？此操作将恢复所有设置为默认值，且不可恢复。',
      '确认重置',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )

    const response = await window.electronAPI.settingsReset()
    if (response.success) {
      ElMessage.success('设置已重置')
      await loadSettings()
    } else {
      ElMessage.error('重置设置失败：' + response.error)
    }
  } catch (error) {
    if (error !== 'cancel') {
      console.error('重置设置失败:', error)
      ElMessage.error('重置设置失败')
    }
  }
}

// 导出设置
const exportSettings = async () => {
  try {
    const response = await window.electronAPI.settingsExport()
    if (response.success) {
      const dataStr = JSON.stringify(response.data, null, 2)
      const dataBlob = new Blob([dataStr], { type: 'application/json' })

      const link = document.createElement('a')
      link.href = URL.createObjectURL(dataBlob)
      link.download = `settings_${new Date().toISOString().split('T')[0]}.json`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(link.href)

      ElMessage.success('设置导出成功')
    } else {
      ElMessage.error('导出设置失败：' + response.error)
    }
  } catch (error) {
    console.error('导出设置失败:', error)
    ElMessage.error('导出设置失败')
  }
}

// 显示导入对话框
const showImportDialog = () => {
  importForm.merge = false
  importForm.filePath = ''
  importDialogVisible.value = true
}

// 选择设置文件
const selectSettingsFile = () => {
  fileInput.value?.click()
}

// 处理文件选择
const handleFileSelect = (event) => {
  const file = event.target.files[0]
  if (file) {
    importForm.filePath = file.name

    const reader = new FileReader()
    reader.onload = (e) => {
      try {
        const settingsData = JSON.parse(e.target.result)
        importSettingsFile(settingsData)
      } catch (error) {
        ElMessage.error('无效的设置文件格式')
      }
    }
    reader.readAsText(file)
  }

  // 清空文件输入
  event.target.value = ''
}

// 导入设置文件
const importSettingsFile = async (settingsData) => {
  importing.value = true
  try {
    const response = await window.electronAPI.settingsImport({
      settingsData,
      merge: importForm.merge
    })

    if (response.success) {
      ElMessage.success('设置导入成功')
      importDialogVisible.value = false
      await loadSettings()
    } else {
      ElMessage.error('导入设置失败：' + response.error)
    }
  } catch (error) {
    console.error('导入设置失败:', error)
    ElMessage.error('导入设置失败')
  } finally {
    importing.value = false
  }
}

// 导入设置（从对话框）
const importSettings = () => {
  if (!importForm.filePath) {
    ElMessage.warning('请选择设置文件')
    return
  }
}
</script>

<style scoped>
.system-settings {
  display: flex;
  flex-direction: column;
  gap: 20px;
  height: 100%;
}

.settings-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.settings-header h3 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: #333;
}

.header-actions {
  display: flex;
  gap: 12px;
}

.settings-content {
  flex: 1;
  display: flex;
}

.settings-panel {
  padding: 20px;
  background: white;
  border-radius: 8px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
  border: 1px solid #f0f0f0;
}

.settings-panel h4 {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 8px 0;
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.tab-icon {
  font-size: 18px;
}

.tab-description {
  margin: 0 0 20px 0;
  color: #666;
  font-size: 14px;
}

.setting-desc {
  margin-left: 8px;
  color: #999;
  font-size: 12px;
}

.form-help {
  margin-top: 4px;
}

/* 自定义标签页样式 */
:deep(.el-tabs--left) {
  height: 100%;
}

:deep(.el-tabs__content) {
  height: 100%;
  overflow-y: auto;
}

:deep(.el-tab-pane) {
  height: 100%;
}

:deep(.el-tabs__nav-wrap.is-left) {
  margin-right: 20px;
}

:deep(.el-tabs__item) {
  text-align: left;
  padding: 12px 20px;
}

:deep(.el-form-item) {
  margin-bottom: 18px;
}

:deep(.el-form-item__label) {
  font-weight: 500;
  color: #333;
}

/* 表单控件样式 */
:deep(.el-input-number) {
  width: 200px;
}

:deep(.el-select) {
  width: 200px;
}

:deep(.el-switch) {
  margin-right: 8px;
}

/* 警告样式 */
:deep(.el-alert--warning) {
  border-color: #faad14;
  background-color: #fffbe6;
}

:deep(.el-alert--warning .el-alert__icon) {
  color: #faad14;
}

/* 主题面板样式 */
.theme-panel {
  padding: 0 !important;
  height: 100%;
  display: flex;
  flex-direction: column;
}

.theme-panel :deep(.theme-customizer) {
  height: 100%;
}

/* 响应式设计 */
@media (max-width: 1200px) {
  .settings-content {
    flex-direction: column;
  }

  :deep(.el-tabs--left .el-tabs__nav-wrap.is-left) {
    margin-right: 0;
    margin-bottom: 20px;
  }

  :deep(.el-tabs__content) {
    height: auto;
  }
}
</style>