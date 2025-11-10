<template>
  <div class="backup-manager">
    <div class="backup-header">
      <h3>数据备份管理</h3>
      <div class="header-actions">
        <el-button type="primary" @click="showCreateBackupDialog">
          <el-icon><Plus /></el-icon>
          创建备份
        </el-button>
        <el-button @click="refreshBackups">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button @click="showScheduleDialog">
          <el-icon><Clock /></el-icon>
          自动备份设置
        </el-button>
      </div>
    </div>

    <div class="backup-content">
      <!-- 备份统计信息 -->
      <div class="backup-stats">
        <el-row :gutter="20">
          <el-col :span="6">
            <el-card class="stat-card">
              <div class="stat-item">
                <div class="stat-icon" style="background-color: #1890ff;">
                  <el-icon><Document /></el-icon>
                </div>
                <div class="stat-content">
                  <div class="stat-value">{{ backupStats.totalBackups }}</div>
                  <div class="stat-label">总备份数</div>
                </div>
              </div>
            </el-card>
          </el-col>
          <el-col :span="6">
            <el-card class="stat-card">
              <div class="stat-item">
                <div class="stat-icon" style="background-color: #52c41a;">
                  <el-icon><Check /></el-icon>
                </div>
                <div class="stat-content">
                  <div class="stat-value">{{ formatFileSize(backupStats.totalSize) }}</div>
                  <div class="stat-label">占用空间</div>
                </div>
              </div>
            </el-card>
          </el-col>
          <el-col :span="6">
            <el-card class="stat-card">
              <div class="stat-item">
                <div class="stat-icon" style="background-color: #fa8c16;">
                  <el-icon><Clock /></el-icon>
                </div>
                <div class="stat-content">
                  <div class="stat-value">{{ backupConfig.autoBackup ? '启用' : '禁用' }}</div>
                  <div class="stat-label">自动备份</div>
                </div>
              </div>
            </el-card>
          </el-col>
          <el-col :span="6">
            <el-card class="stat-card">
              <div class="stat-item">
                <div class="stat-icon" style="background-color: #13c2c2;">
                  <el-icon><Calendar /></el-icon>
                </div>
                <div class="stat-content">
                  <div class="stat-value">{{ formatDate(backupConfig.lastBackupTime) }}</div>
                  <div class="stat-label">最后备份</div>
                </div>
              </div>
            </el-card>
          </el-col>
        </el-row>
      </div>

      <!-- 备份列表 -->
      <div class="backup-list">
        <el-card>
          <template #header>
            <div class="card-header">
              <span>备份列表</span>
              <el-button type="danger" text @click="cleanupOldBackups">
                <el-icon><Delete /></el-icon>
                清理旧备份
              </el-button>
            </div>
          </template>

          <el-table :data="backups" v-loading="loading" stripe>
            <el-table-column prop="name" label="备份名称" min-width="200">
              <template #default="{ row }">
                <div class="backup-name">
                  <el-icon class="backup-icon"><Folder /></el-icon>
                  <div>
                    <div class="name">{{ row.name }}</div>
                    <div class="description">{{ row.info.description || '无描述' }}</div>
                  </div>
                </div>
              </template>
            </el-table-column>

            <el-table-column label="包含数据" min-width="180">
              <template #default="{ row }">
                <div class="backup-data">
                  <el-tag size="small" type="success">
                    数据库 {{ Object.keys(row.info.databases).length }}个
                  </el-tag>
                  <el-tag size="small" type="info" v-if="Object.keys(row.info.configFiles).length > 0">
                    配置文件 {{ Object.keys(row.info.configFiles).length }}个
                  </el-tag>
                </div>
              </template>
            </el-table-column>

            <el-table-column prop="info.totalSize" label="文件大小" width="120">
              <template #default="{ row }">
                {{ formatFileSize(row.info.totalSize) }}
              </template>
            </el-table-column>

            <el-table-column prop="info.createdAt" label="创建时间" width="180">
              <template #default="{ row }">
                {{ formatDateTime(row.info.createdAt) }}
              </template>
            </el-table-column>

            <el-table-column label="版本" width="100">
              <template #default="{ row }">
                v{{ row.info.version }}
              </template>
            </el-table-column>

            <el-table-column label="操作" width="200" fixed="right">
              <template #default="{ row }">
                <el-button-group size="small">
                  <el-button type="success" @click="showRestoreDialog(row)">
                    <el-icon><RefreshRight /></el-icon>
                    恢复
                  </el-button>
                  <el-button type="info" @click="showBackupInfo(row)">
                    <el-icon><InfoFilled /></el-icon>
                    详情
                  </el-button>
                  <el-button type="danger" @click="deleteBackup(row)">
                    <el-icon><Delete /></el-icon>
                    删除
                  </el-button>
                </el-button-group>
              </template>
            </el-table-column>
          </el-table>
        </el-card>
      </div>
    </div>

    <!-- 创建备份对话框 -->
    <el-dialog
      v-model="createBackupDialogVisible"
      title="创建数据备份"
      width="500px"
      :close-on-click-modal="false"
    >
      <el-form :model="backupForm" label-width="100px">
        <el-form-item label="备份名称">
          <el-input
            v-model="backupForm.name"
            placeholder="留空将自动生成名称"
          />
        </el-form-item>
        <el-form-item label="备份描述">
          <el-input
            v-model="backupForm.description"
            type="textarea"
            :rows="3"
            placeholder="请输入备份描述（可选）"
          />
        </el-form-item>
        <el-form-item label="备份选项">
          <el-checkbox-group v-model="backupForm.options">
            <el-checkbox value="includeConfig">包含配置文件</el-checkbox>
            <el-checkbox value="compress">压缩备份文件</el-checkbox>
          </el-checkbox-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createBackupDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="createBackup" :loading="creatingBackup">
          创建备份
        </el-button>
      </template>
    </el-dialog>

    <!-- 恢复备份对话框 -->
    <el-dialog
      v-model="restoreDialogVisible"
      title="恢复数据备份"
      width="500px"
      :close-on-click-modal="false"
    >
      <div class="restore-warning">
        <el-alert
          title="警告"
          type="warning"
          description="恢复备份将覆盖当前数据，建议先创建当前数据的备份。"
          show-icon
          :closable="false"
        />
      </div>

      <el-form :model="restoreForm" label-width="120px" style="margin-top: 20px;">
        <el-form-item label="备份名称">
          <el-input :value="selectedBackup?.name" disabled />
        </el-form-item>
        <el-form-item label="恢复选项">
          <el-checkbox-group v-model="restoreForm.options">
            <el-checkbox value="restoreDatabases">恢复数据库</el-checkbox>
            <el-checkbox value="restoreConfig">恢复配置文件</el-checkbox>
            <el-checkbox value="backupExisting">备份当前数据</el-checkbox>
          </el-checkbox-group>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="restoreDialogVisible = false">取消</el-button>
        <el-button type="danger" @click="restoreBackup" :loading="restoringBackup">
          确认恢复
        </el-button>
      </template>
    </el-dialog>

    <!-- 自动备份设置对话框 -->
    <el-dialog
      v-model="scheduleDialogVisible"
      title="自动备份设置"
      width="500px"
      :close-on-click-modal="false"
    >
      <el-form :model="scheduleForm" label-width="120px">
        <el-form-item label="启用自动备份">
          <el-switch v-model="scheduleForm.enabled" />
        </el-form-item>
        <el-form-item label="备份间隔" v-if="scheduleForm.enabled">
          <el-select v-model="scheduleForm.interval">
            <el-option label="每日" value="daily" />
            <el-option label="每周" value="weekly" />
            <el-option label="每月" value="monthly" />
          </el-select>
        </el-form-item>
        <el-form-item label="最大备份数" v-if="scheduleForm.enabled">
          <el-input-number
            v-model="scheduleForm.maxBackups"
            :min="1"
            :max="50"
          />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="scheduleDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="saveScheduleSettings">
          保存设置
        </el-button>
      </template>
    </el-dialog>

    <!-- 备份详情对话框 -->
    <el-dialog
      v-model="infoDialogVisible"
      title="备份详情"
      width="800px"
    >
      <div v-if="selectedBackup" class="backup-info">
        <el-descriptions :column="2" border>
          <el-descriptions-item label="备份名称">{{ selectedBackup.name }}</el-descriptions-item>
          <el-descriptions-item label="版本号">v{{ selectedBackup.info.version }}</el-descriptions-item>
          <el-descriptions-item label="创建时间">{{ formatDateTime(selectedBackup.info.createdAt) }}</el-descriptions-item>
          <el-descriptions-item label="文件大小">{{ formatFileSize(selectedBackup.info.totalSize) }}</el-descriptions-item>
          <el-descriptions-item label="数据库数量">{{ Object.keys(selectedBackup.info.databases).length }}</el-descriptions-item>
          <el-descriptions-item label="配置文件数量">{{ Object.keys(selectedBackup.info.configFiles).length }}</el-descriptions-item>
          <el-descriptions-item label="压缩状态" :span="2">
            {{ selectedBackup.info.compressed ? '已压缩' : '未压缩' }}
          </el-descriptions-item>
          <el-descriptions-item label="描述" :span="2">
            {{ selectedBackup.info.description || '无描述' }}
          </el-descriptions-item>
        </el-descriptions>

        <div class="backup-details" style="margin-top: 20px;">
          <h4>数据库文件</h4>
          <el-table :data="databaseList" size="small">
            <el-table-column prop="file" label="文件名" />
            <el-table-column prop="size" label="大小">
              <template #default="{ row }">
                {{ formatFileSize(row.size) }}
              </template>
            </el-table-column>
            <el-table-column prop="modified" label="修改时间">
              <template #default="{ row }">
                {{ formatDateTime(row.modified) }}
              </template>
            </el-table-column>
          </el-table>

          <h4 style="margin-top: 20px;">配置文件</h4>
          <el-table :data="configList" size="small">
            <el-table-column prop="file" label="文件名" />
            <el-table-column prop="size" label="大小">
              <template #default="{ row }">
                {{ formatFileSize(row.size) }}
              </template>
            </el-table-column>
            <el-table-column prop="modified" label="修改时间">
              <template #default="{ row }">
                {{ formatDateTime(row.modified) }}
              </template>
            </el-table-column>
          </el-table>
        </div>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  Plus, Refresh, Clock, Document, Check, Calendar, Folder, Delete,
  RefreshRight, InfoFilled
} from '@element-plus/icons-vue'

const loading = ref(false)
const backups = ref([])
const backupConfig = ref({})
const createBackupDialogVisible = ref(false)
const restoreDialogVisible = ref(false)
const scheduleDialogVisible = ref(false)
const infoDialogVisible = ref(false)
const selectedBackup = ref(null)
const creatingBackup = ref(false)
const restoringBackup = ref(false)

const backupForm = reactive({
  name: '',
  description: '',
  options: ['includeConfig', 'compress']
})

const restoreForm = reactive({
  options: ['restoreDatabases', 'backupExisting']
})

const scheduleForm = reactive({
  enabled: false,
  interval: 'daily',
  maxBackups: 10
})

// 备份统计信息
const backupStats = computed(() => {
  const totalBackups = backups.value.length
  const totalSize = backups.value.reduce((sum, backup) => {
    return sum + (backup.info.totalSize || 0)
  }, 0)

  return {
    totalBackups,
    totalSize
  }
})

// 数据库列表
const databaseList = computed(() => {
  if (!selectedBackup.value) return []
  return Object.values(selectedBackup.value.info.databases)
})

// 配置文件列表
const configList = computed(() => {
  if (!selectedBackup.value) return []
  return Object.values(selectedBackup.value.info.configFiles)
})

onMounted(() => {
  loadBackups()
  loadBackupConfig()
})

// 加载备份列表
const loadBackups = async () => {
  loading.value = true
  try {
    const response = await window.electronAPI.backupList()
    if (response.success) {
      backups.value = response.data.backups
    } else {
      ElMessage.error('加载备份列表失败：' + response.error)
    }
  } catch (error) {
    console.error('加载备份列表失败:', error)
    ElMessage.error('加载备份列表失败')
  } finally {
    loading.value = false
  }
}

// 加载备份配置
const loadBackupConfig = async () => {
  try {
    const response = await window.electronAPI.backupConfig()
    if (response.success) {
      backupConfig.value = response.data
      scheduleForm.enabled = response.data.autoBackup
      scheduleForm.interval = response.data.backupInterval
      scheduleForm.maxBackups = response.data.maxBackups
    }
  } catch (error) {
    console.error('加载备份配置失败:', error)
  }
}

// 刷新备份列表
const refreshBackups = () => {
  loadBackups()
}

// 显示创建备份对话框
const showCreateBackupDialog = () => {
  backupForm.name = ''
  backupForm.description = ''
  backupForm.options = ['includeConfig', 'compress']
  createBackupDialogVisible.value = true
}

// 创建备份
const createBackup = async () => {
  creatingBackup.value = true
  try {
    const options = {
      name: backupForm.name,
      description: backupForm.description,
      includeConfig: backupForm.options.includes('includeConfig'),
      compress: backupForm.options.includes('compress')
    }

    const response = await window.electronAPI.backupCreate(options)
    if (response.success) {
      ElMessage.success('备份创建成功')
      createBackupDialogVisible.value = false
      await loadBackups()
      await loadBackupConfig()
    } else {
      ElMessage.error('创建备份失败：' + response.error)
    }
  } catch (error) {
    console.error('创建备份失败:', error)
    ElMessage.error('创建备份失败')
  } finally {
    creatingBackup.value = false
  }
}

// 显示恢复对话框
const showRestoreDialog = (backup) => {
  selectedBackup.value = backup
  restoreForm.options = ['restoreDatabases', 'backupExisting']
  restoreDialogVisible.value = true
}

// 恢复备份
const restoreBackup = async () => {
  restoringBackup.value = true
  try {
    const options = {
      restoreDatabases: restoreForm.options.includes('restoreDatabases'),
      restoreConfig: restoreForm.options.includes('restoreConfig'),
      backupExisting: restoreForm.options.includes('backupExisting')
    }

    const response = await window.electronAPI.backupRestore({
      backupName: selectedBackup.value.name,
      options
    })

    if (response.success) {
      ElMessage.success('备份恢复成功，建议重启应用以确保数据完全加载')
      restoreDialogVisible.value = false
    } else {
      ElMessage.error('恢复备份失败：' + response.error)
    }
  } catch (error) {
    console.error('恢复备份失败:', error)
    ElMessage.error('恢复备份失败')
  } finally {
    restoringBackup.value = false
  }
}

// 删除备份
const deleteBackup = async (backup) => {
  try {
    await ElMessageBox.confirm(
      `确定要删除备份 "${backup.name}" 吗？此操作不可恢复。`,
      '确认删除',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )

    const response = await window.electronAPI.backupDelete({
      backupName: backup.name
    })

    if (response.success) {
      ElMessage.success('备份删除成功')
      await loadBackups()
    } else {
      ElMessage.error('删除备份失败：' + response.error)
    }
  } catch (error) {
    if (error !== 'cancel') {
      console.error('删除备份失败:', error)
      ElMessage.error('删除备份失败')
    }
  }
}

// 显示自动备份设置对话框
const showScheduleDialog = () => {
  scheduleDialogVisible.value = true
}

// 保存自动备份设置
const saveScheduleSettings = async () => {
  try {
    const response = await window.electronAPI.backupSchedule({
      enabled: scheduleForm.enabled,
      interval: scheduleForm.interval,
      maxBackups: scheduleForm.maxBackups
    })

    if (response.success) {
      ElMessage.success('自动备份设置保存成功')
      scheduleDialogVisible.value = false
      await loadBackupConfig()
    } else {
      ElMessage.error('保存设置失败：' + response.error)
    }
  } catch (error) {
    console.error('保存自动备份设置失败:', error)
    ElMessage.error('保存设置失败')
  }
}

// 清理旧备份
const cleanupOldBackups = async () => {
  try {
    await ElMessageBox.confirm(
      '确定要清理旧备份吗？将删除超出最大备份数量限制的旧备份。',
      '确认清理',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )

    const response = await window.electronAPI.backupCleanup()
    if (response.success) {
      ElMessage.success('旧备份清理完成')
      await loadBackups()
    } else {
      ElMessage.error('清理失败：' + response.error)
    }
  } catch (error) {
    if (error !== 'cancel') {
      console.error('清理旧备份失败:', error)
      ElMessage.error('清理失败')
    }
  }
}

// 显示备份详情
const showBackupInfo = (backup) => {
  selectedBackup.value = backup
  infoDialogVisible.value = true
}

// 格式化文件大小
const formatFileSize = (bytes) => {
  if (!bytes) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

// 格式化日期时间
const formatDateTime = (dateTime) => {
  if (!dateTime) return '-'
  return new Date(dateTime).toLocaleString('zh-CN')
}

// 格式化日期
const formatDate = (dateTime) => {
  if (!dateTime) return '-'
  return new Date(dateTime).toLocaleDateString('zh-CN')
}
</script>

<style scoped>
.backup-manager {
  display: flex;
  flex-direction: column;
  gap: 20px;
  height: 100%;
}

.backup-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.backup-header h3 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
  color: #333;
}

.header-actions {
  display: flex;
  gap: 12px;
}

.backup-content {
  display: flex;
  flex-direction: column;
  gap: 20px;
  flex: 1;
}

.backup-stats {
  margin-bottom: 10px;
}

.stat-card {
  height: 100px;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 16px;
  height: 100%;
}

.stat-icon {
  width: 60px;
  height: 60px;
  border-radius: 12px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-size: 24px;
}

.stat-content {
  flex: 1;
}

.stat-value {
  font-size: 24px;
  font-weight: 600;
  color: #333;
  line-height: 1;
}

.stat-label {
  font-size: 14px;
  color: #666;
  margin-top: 4px;
}

.backup-list {
  flex: 1;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.backup-name {
  display: flex;
  align-items: center;
  gap: 8px;
}

.backup-icon {
  color: #1890ff;
  font-size: 16px;
}

.backup-name .name {
  font-weight: 500;
  color: #333;
}

.backup-name .description {
  font-size: 12px;
  color: #666;
}

.backup-data {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.restore-warning {
  margin-bottom: 20px;
}

.backup-info {
  max-height: 600px;
  overflow-y: auto;
}

.backup-details h4 {
  margin: 20px 0 10px 0;
  font-size: 16px;
  font-weight: 600;
  color: #333;
}
</style>