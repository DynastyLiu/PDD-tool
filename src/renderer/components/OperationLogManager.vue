<template>
  <div class="operation-log-manager">
    <!-- 页面头部 -->
    <div class="log-header">
      <h2>操作日志管理</h2>
      <div class="header-actions">
        <el-button @click="refreshLogs" :loading="loading">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
        <el-button type="primary" @click="showStatsDialog = true">
          <el-icon><DataAnalysis /></el-icon>
          统计信息
        </el-button>
        <el-button type="danger" @click="showBatchDeleteDialog = true" :disabled="selectedLogs.length === 0">
          <el-icon><Delete /></el-icon>
          批量删除
        </el-button>
      </div>
    </div>

    <!-- 筛选区域 -->
    <div class="filter-section">
      <el-form :model="filters" :inline="true" class="filter-form">
        <el-form-item label="操作类型">
          <el-select v-model="filters.operation" placeholder="选择操作类型" clearable style="width: 150px">
            <el-option label="创建" value="create" />
            <el-option label="更新" value="update" />
            <el-option label="删除" value="delete" />
            <el-option label="查看" value="view" />
            <el-option label="登录" value="login" />
            <el-option label="登出" value="logout" />
            <el-option label="同步" value="sync" />
            <el-option label="导出" value="export" />
            <el-option label="其他" value="other" />
          </el-select>
        </el-form-item>
        <el-form-item label="模块">
          <el-select v-model="filters.module" placeholder="选择模块" clearable style="width: 150px">
            <el-option label="店铺管理" value="shop" />
            <el-option label="分组管理" value="group" />
            <el-option label="数据导出" value="export" />
            <el-option label="系统设置" value="system" />
            <el-option label="用户认证" value="auth" />
            <el-option label="仪表盘" value="dashboard" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="filters.status" placeholder="选择状态" clearable style="width: 120px">
            <el-option label="成功" value="success" />
            <el-option label="失败" value="failed" />
            <el-option label="进行中" value="pending" />
          </el-select>
        </el-form-item>
        <el-form-item label="时间范围">
          <el-date-picker
            v-model="dateRange"
            type="datetimerange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            format="YYYY-MM-DD HH:mm:ss"
            value-format="YYYY-MM-DD HH:mm:ss"
            @change="handleDateRangeChange"
            style="width: 350px"
          />
        </el-form-item>
        <el-form-item>
          <el-button type="primary" @click="applyFilters">
            <el-icon><Search /></el-icon>
            筛选
          </el-button>
          <el-button @click="resetFilters">
            <el-icon><RefreshLeft /></el-icon>
            重置
          </el-button>
        </el-form-item>
      </el-form>
    </div>

    <!-- 日志表格 -->
    <div class="table-section">
      <el-table
        :data="logs"
        v-loading="loading"
        @selection-change="handleSelectionChange"
        stripe
        style="width: 100%"
      >
        <el-table-column type="selection" width="55" />
        <el-table-column prop="operation" label="操作类型" width="100">
          <template #default="{ row }">
            <el-tag :type="getOperationTagType(row.operation)" size="small">
              {{ getOperationText(row.operation) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="module" label="模块" width="100">
          <template #default="{ row }">
            <el-tag :type="getModuleTagType(row.module)" size="small">
              {{ getModuleText(row.module) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="description" label="描述" min-width="200" show-overflow-tooltip />
        <el-table-column prop="userName" label="操作用户" width="100" />
        <el-table-column prop="shopName" label="关联店铺" width="120" show-overflow-tooltip />
        <el-table-column prop="status" label="状态" width="80">
          <template #default="{ row }">
            <el-tag :type="getStatusTagType(row.status)" size="small">
              {{ getStatusText(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="ipAddress" label="IP地址" width="130" />
        <el-table-column prop="createdAt" label="操作时间" width="160">
          <template #default="{ row }">
            {{ formatDateTime(row.createdAt) }}
          </template>
        </el-table-column>
        <el-table-column prop="duration" label="耗时" width="80">
          <template #default="{ row }">
            {{ formatDuration(row.duration) }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link size="small" @click="viewLogDetail(row)">
              <el-icon><View /></el-icon>
              详情
            </el-button>
            <el-button type="danger" link size="small" @click="deleteLog(row)">
              <el-icon><Delete /></el-icon>
              删除
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <!-- 分页 -->
      <div class="pagination-wrapper">
        <el-pagination
          v-model:current-page="pagination.currentPage"
          v-model:page-size="pagination.pageSize"
          :page-sizes="[20, 50, 100, 200]"
          :total="pagination.total"
          layout="total, sizes, prev, pager, next, jumper"
          @size-change="handleSizeChange"
          @current-change="handleCurrentChange"
        />
      </div>
    </div>

    <!-- 日志详情对话框 -->
    <el-dialog
      v-model="showDetailDialog"
      title="操作日志详情"
      width="800px"
      :destroy-on-close="true"
    >
      <div v-if="currentLog" class="log-detail">
        <el-descriptions :column="2" border>
          <el-descriptions-item label="日志ID">{{ currentLog.id }}</el-descriptions-item>
          <el-descriptions-item label="操作类型">
            <el-tag :type="getOperationTagType(currentLog.operation)">
              {{ getOperationText(currentLog.operation) }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="所属模块">
            <el-tag :type="getModuleTagType(currentLog.module)">
              {{ getModuleText(currentLog.module) }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="操作状态">
            <el-tag :type="getStatusTagType(currentLog.status)">
              {{ getStatusText(currentLog.status) }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="操作描述" :span="2">{{ currentLog.description }}</el-descriptions-item>
          <el-descriptions-item label="操作用户">{{ currentLog.userName }}</el-descriptions-item>
          <el-descriptions-item label="用户ID">{{ currentLog.userId }}</el-descriptions-item>
          <el-descriptions-item label="关联店铺">{{ currentLog.shopName || '无' }}</el-descriptions-item>
          <el-descriptions-item label="店铺ID">{{ currentLog.shopId || '无' }}</el-descriptions-item>
          <el-descriptions-item label="IP地址">{{ currentLog.ipAddress }}</el-descriptions-item>
          <el-descriptions-item label="操作耗时">{{ formatDuration(currentLog.duration) }}</el-descriptions-item>
          <el-descriptions-item label="操作时间" :span="2">{{ formatDateTime(currentLog.createdAt) }}</el-descriptions-item>
          <el-descriptions-item label="用户代理" :span="2">{{ currentLog.userAgent || '无' }}</el-descriptions-item>
          <el-descriptions-item v-if="currentLog.errorMessage" label="错误信息" :span="2">
            <el-text type="danger">{{ currentLog.errorMessage }}</el-text>
          </el-descriptions-item>
          <el-descriptions-item v-if="currentLog.errorCode" label="错误代码">{{ currentLog.errorCode }}</el-descriptions-item>
        </el-descriptions>

        <!-- 操作详情 -->
        <div v-if="currentLog.details && Object.keys(currentLog.details).length > 0" class="detail-section">
          <h4>操作详情</h4>
          <pre class="json-content">{{ JSON.stringify(currentLog.details, null, 2) }}</pre>
        </div>

        <!-- 操作结果 -->
        <div v-if="currentLog.result && Object.keys(currentLog.result).length > 0" class="detail-section">
          <h4>操作结果</h4>
          <pre class="json-content">{{ JSON.stringify(currentLog.result, null, 2) }}</pre>
        </div>
      </div>
      <template #footer>
        <el-button @click="showDetailDialog = false">关闭</el-button>
      </template>
    </el-dialog>

    <!-- 统计信息对话框 -->
    <el-dialog
      v-model="showStatsDialog"
      title="操作日志统计"
      width="600px"
      :destroy-on-close="true"
    >
      <div v-if="stats" class="stats-content">
        <el-row :gutter="20">
          <el-col :span="12">
            <el-statistic title="总操作数" :value="stats.total" />
          </el-col>
          <el-col :span="12">
            <el-statistic title="成功率" :value="getSuccessRate(stats)" suffix="%" />
          </el-col>
        </el-row>

        <el-row :gutter="20" style="margin-top: 20px">
          <el-col :span="8">
            <el-statistic title="成功" :value="stats.success">
              <template #suffix>
                <el-icon style="color: #67C23A"><CircleCheck /></el-icon>
              </template>
            </el-statistic>
          </el-col>
          <el-col :span="8">
            <el-statistic title="失败" :value="stats.failed">
              <template #suffix>
                <el-icon style="color: #F56C6C"><CircleClose /></el-icon>
              </template>
            </el-statistic>
          </el-col>
          <el-col :span="8">
            <el-statistic title="进行中" :value="stats.pending">
              <template #suffix>
                <el-icon style="color: #E6A23C"><Clock /></el-icon>
              </template>
            </el-statistic>
          </el-col>
        </el-row>

        <!-- 模块统计 -->
        <div v-if="Object.keys(stats.moduleStats).length > 0" class="stats-section">
          <h4>模块统计</h4>
          <div class="stats-chart">
            <div v-for="(count, module) in stats.moduleStats" :key="module" class="stat-item">
              <span>{{ getModuleText(module) }}:</span>
              <el-progress :percentage="(count / stats.total * 100).toFixed(1)" :color="getModuleColor(module)" />
              <span>{{ count }}次</span>
            </div>
          </div>
        </div>

        <!-- 操作类型统计 -->
        <div v-if="Object.keys(stats.operationStats).length > 0" class="stats-section">
          <h4>操作类型统计</h4>
          <div class="stats-chart">
            <div v-for="(count, operation) in stats.operationStats" :key="operation" class="stat-item">
              <span>{{ getOperationText(operation) }}:</span>
              <el-progress :percentage="(count / stats.total * 100).toFixed(1)" :color="getOperationColor(operation)" />
              <span>{{ count }}次</span>
            </div>
          </div>
        </div>
      </div>
      <template #footer>
        <el-button @click="showStatsDialog = false">关闭</el-button>
      </template>
    </el-dialog>

    <!-- 批量删除对话框 -->
    <el-dialog
      v-model="showBatchDeleteDialog"
      title="批量删除确认"
      width="400px"
    >
      <div>
        <p>确定要删除选中的 <strong>{{ selectedLogs.length }}</strong> 条日志记录吗？</p>
        <p style="color: #F56C6C; margin-top: 10px;">
          <el-icon><Warning /></el-icon>
          此操作不可撤销，请谨慎操作！
        </p>
      </div>
      <template #footer>
        <el-button @click="showBatchDeleteDialog = false">取消</el-button>
        <el-button type="danger" @click="batchDeleteLogs" :loading="deleting">
          确认删除
        </el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script>
import { ref, reactive, onMounted, computed } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  Refresh,
  DataAnalysis,
  Delete,
  Search,
  RefreshLeft,
  View,
  CircleCheck,
  CircleClose,
  Clock,
  Warning
} from '@element-plus/icons-vue'

export default {
  name: 'OperationLogManager',
  components: {
    Refresh,
    DataAnalysis,
    Delete,
    Search,
    RefreshLeft,
    View,
    CircleCheck,
    CircleClose,
    Clock,
    Warning
  },
  setup() {
    const loading = ref(false)
    const deleting = ref(false)
    const logs = ref([])
    const selectedLogs = ref([])
    const currentLog = ref(null)
    const stats = ref(null)
    const dateRange = ref([])

    const showDetailDialog = ref(false)
    const showStatsDialog = ref(false)
    const showBatchDeleteDialog = ref(false)

    const filters = reactive({
      operation: '',
      module: '',
      status: '',
      startDate: '',
      endDate: '',
      sortBy: 'createdAt',
      sortOrder: 'desc'
    })

    const pagination = reactive({
      currentPage: 1,
      pageSize: 50,
      total: 0
    })

    // 获取操作日志列表
    const fetchLogs = async () => {
      loading.value = true
      try {
        const params = {
          page: pagination.currentPage,
          limit: pagination.pageSize,
          ...filters
        }

        const response = await window.electronAPI.operationLogGetAll(params)
        if (response.success) {
          logs.value = response.data.logs
          pagination.total = response.data.pagination.totalCount
        } else {
          ElMessage.error('获取操作日志失败: ' + response.error)
        }
      } catch (error) {
        console.error('获取操作日志失败:', error)
        ElMessage.error('获取操作日志失败')
      } finally {
        loading.value = false
      }
    }

    // 刷新日志列表
    const refreshLogs = () => {
      fetchLogs()
    }

    // 应用筛选
    const applyFilters = () => {
      pagination.currentPage = 1
      fetchLogs()
    }

    // 重置筛选
    const resetFilters = () => {
      Object.keys(filters).forEach(key => {
        if (key === 'sortBy') {
          filters[key] = 'createdAt'
        } else if (key === 'sortOrder') {
          filters[key] = 'desc'
        } else {
          filters[key] = ''
        }
      })
      dateRange.value = []
      pagination.currentPage = 1
      fetchLogs()
    }

    // 处理日期范围变化
    const handleDateRangeChange = (dates) => {
      if (dates && dates.length === 2) {
        filters.startDate = dates[0]
        filters.endDate = dates[1]
      } else {
        filters.startDate = ''
        filters.endDate = ''
      }
    }

    // 处理选择变化
    const handleSelectionChange = (selection) => {
      selectedLogs.value = selection
    }

    // 分页处理
    const handleSizeChange = (size) => {
      pagination.pageSize = size
      pagination.currentPage = 1
      fetchLogs()
    }

    const handleCurrentChange = (page) => {
      pagination.currentPage = page
      fetchLogs()
    }

    // 查看日志详情
    const viewLogDetail = async (log) => {
      try {
        const response = await window.electronAPI.operationLogGetById({ id: log._id || log.id })
        if (response.success) {
          currentLog.value = response.data
          showDetailDialog.value = true
        } else {
          ElMessage.error('获取日志详情失败: ' + response.error)
        }
      } catch (error) {
        console.error('获取日志详情失败:', error)
        ElMessage.error('获取日志详情失败')
      }
    }

    // 删除单条日志
    const deleteLog = async (log) => {
      try {
        await ElMessageBox.confirm('确定要删除这条日志记录吗？', '确认删除', {
          type: 'warning'
        })

        const response = await window.electronAPI.operationLogDelete({ id: log._id || log.id })
        if (response.success) {
          ElMessage.success('删除成功')
          fetchLogs()
        } else {
          ElMessage.error('删除失败: ' + response.error)
        }
      } catch (error) {
        if (error !== 'cancel') {
          console.error('删除日志失败:', error)
          ElMessage.error('删除失败')
        }
      }
    }

    // 批量删除日志
    const batchDeleteLogs = async () => {
      deleting.value = true
      try {
        const ids = selectedLogs.value.map(log => log._id || log.id)
        const response = await window.electronAPI.operationLogBatchDelete({ ids })
        if (response.success) {
          ElMessage.success(`成功删除 ${response.data.deleteCount} 条日志`)
          showBatchDeleteDialog.value = false
          selectedLogs.value = []
          fetchLogs()
        } else {
          ElMessage.error('批量删除失败: ' + response.error)
        }
      } catch (error) {
        console.error('批量删除失败:', error)
        ElMessage.error('批量删除失败')
      } finally {
        deleting.value = false
      }
    }

    // 获取统计信息
    const fetchStats = async () => {
      try {
        const response = await window.electronAPI.operationLogGetStats({ days: 7 })
        if (response.success) {
          stats.value = response.data
        } else {
          ElMessage.error('获取统计信息失败: ' + response.error)
        }
      } catch (error) {
        console.error('获取统计信息失败:', error)
        ElMessage.error('获取统计信息失败')
      }
    }

    // 工具函数
    const formatDateTime = (dateString) => {
      if (!dateString) return ''
      const date = new Date(dateString)
      return date.toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      })
    }

    const formatDuration = (duration) => {
      if (!duration) return '0ms'
      if (duration < 1000) return `${duration}ms`
      if (duration < 60000) return `${(duration / 1000).toFixed(1)}s`
      return `${(duration / 60000).toFixed(1)}m`
    }

    const getSuccessRate = (stats) => {
      if (stats.total === 0) return 0
      return ((stats.success / stats.total) * 100).toFixed(1)
    }

    // 标签类型和文本映射
    const getOperationTagType = (operation) => {
      const typeMap = {
        create: 'success',
        update: 'warning',
        delete: 'danger',
        view: 'info',
        login: 'success',
        logout: 'info',
        sync: 'warning',
        export: 'primary',
        other: ''
      }
      return typeMap[operation] || ''
    }

    const getOperationText = (operation) => {
      const textMap = {
        create: '创建',
        update: '更新',
        delete: '删除',
        view: '查看',
        login: '登录',
        logout: '登出',
        sync: '同步',
        export: '导出',
        other: '其他'
      }
      return textMap[operation] || operation
    }

    const getModuleTagType = (module) => {
      const typeMap = {
        shop: 'primary',
        group: 'success',
        export: 'warning',
        system: 'info',
        auth: 'danger',
        dashboard: ''
      }
      return typeMap[module] || ''
    }

    const getModuleText = (module) => {
      const textMap = {
        shop: '店铺管理',
        group: '分组管理',
        export: '数据导出',
        system: '系统设置',
        auth: '用户认证',
        dashboard: '仪表盘'
      }
      return textMap[module] || module
    }

    const getStatusTagType = (status) => {
      const typeMap = {
        success: 'success',
        failed: 'danger',
        pending: 'warning'
      }
      return typeMap[status] || ''
    }

    const getStatusText = (status) => {
      const textMap = {
        success: '成功',
        failed: '失败',
        pending: '进行中'
      }
      return textMap[status] || status
    }

    const getModuleColor = (module) => {
      const colorMap = {
        shop: '#409EFF',
        group: '#67C23A',
        export: '#E6A23C',
        system: '#909399',
        auth: '#F56C6C',
        dashboard: '#606266'
      }
      return colorMap[module] || '#606266'
    }

    const getOperationColor = (operation) => {
      const colorMap = {
        create: '#67C23A',
        update: '#E6A23C',
        delete: '#F56C6C',
        view: '#909399',
        login: '#67C23A',
        logout: '#909399',
        sync: '#E6A23C',
        export: '#409EFF',
        other: '#606266'
      }
      return colorMap[operation] || '#606266'
    }

    onMounted(() => {
      fetchLogs()
    })

    return {
      loading,
      deleting,
      logs,
      selectedLogs,
      currentLog,
      stats,
      dateRange,
      filters,
      pagination,
      showDetailDialog,
      showStatsDialog,
      showBatchDeleteDialog,
      refreshLogs,
      applyFilters,
      resetFilters,
      handleDateRangeChange,
      handleSelectionChange,
      handleSizeChange,
      handleCurrentChange,
      viewLogDetail,
      deleteLog,
      batchDeleteLogs,
      fetchStats,
      formatDateTime,
      formatDuration,
      getSuccessRate,
      getOperationTagType,
      getOperationText,
      getModuleTagType,
      getModuleText,
      getStatusTagType,
      getStatusText,
      getModuleColor,
      getOperationColor
    }
  }
}
</script>

<style scoped>
.operation-log-manager {
  padding: 20px;
  background: #f5f5f5;
  min-height: 100vh;
}

.log-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 20px;
  padding: 20px;
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.log-header h2 {
  margin: 0;
  color: #303133;
}

.header-actions {
  display: flex;
  gap: 10px;
}

.filter-section {
  margin-bottom: 20px;
  padding: 20px;
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.filter-form {
  margin: 0;
}

.table-section {
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
  overflow: hidden;
}

.pagination-wrapper {
  padding: 20px;
  text-align: right;
  border-top: 1px solid #EBEEF5;
}

.log-detail {
  max-height: 60vh;
  overflow-y: auto;
}

.detail-section {
  margin-top: 20px;
}

.detail-section h4 {
  margin: 0 0 10px 0;
  color: #303133;
  border-bottom: 1px solid #EBEEF5;
  padding-bottom: 5px;
}

.json-content {
  background: #f8f9fa;
  border: 1px solid #e9ecef;
  border-radius: 4px;
  padding: 15px;
  font-size: 12px;
  line-height: 1.5;
  color: #495057;
  overflow-x: auto;
  white-space: pre-wrap;
  word-wrap: break-word;
}

.stats-content {
  max-height: 60vh;
  overflow-y: auto;
}

.stats-section {
  margin-top: 20px;
}

.stats-section h4 {
  margin: 0 0 15px 0;
  color: #303133;
  border-bottom: 1px solid #EBEEF5;
  padding-bottom: 5px;
}

.stats-chart {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.stat-item {
  display: flex;
  align-items: center;
  gap: 10px;
}

.stat-item span:first-child {
  min-width: 80px;
  font-size: 14px;
  color: #606266;
}

.stat-item .el-progress {
  flex: 1;
}

.stat-item span:last-child {
  min-width: 50px;
  font-size: 12px;
  color: #909399;
  text-align: right;
}

:deep(.el-table) {
  font-size: 14px;
}

:deep(.el-table th) {
  background: #fafafa;
  color: #606266;
  font-weight: 500;
}

:deep(.el-table .cell) {
  padding: 8px 12px;
}

:deep(.el-tag) {
  border-radius: 4px;
}

:deep(.el-descriptions__label) {
  font-weight: 500;
  color: #606266;
  width: 120px;
}

:deep(.el-descriptions__content) {
  color: #303133;
}
</style>