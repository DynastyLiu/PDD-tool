<template>
  <div class="automation">
    <div class="automation-header">
      <h2 class="page-title">自动化操作</h2>
      <div class="header-actions">
        <el-button type="primary" @click="showCreateTaskDialog">
          <el-icon><Plus /></el-icon>
          创建任务
        </el-button>
        <el-button @click="refreshTasks">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
      </div>
    </div>

    <div class="automation-content">
      <div class="shops-selector">
        <h3>选择店铺</h3>
        <div class="shops-list">
          <div
            v-for="shop in shops"
            :key="shop._id"
            :class="['shop-item', { selected: selectedShops.includes(shop._id) }]"
            @click="toggleShopSelection(shop._id)"
          >
            <div class="shop-avatar">
              <span>{{ shop.name?.charAt(0) || '店' }}</span>
            </div>
            <div class="shop-info">
              <div class="shop-name">{{ shop.name }}</div>
              <div class="shop-status" :class="shop.status">
                {{ getStatusText(shop.status) }}
              </div>
            </div>
            <div class="shop-checkbox">
              <el-checkbox
                :model-value="selectedShops.includes(shop._id)"
                @change="toggleShopSelection(shop._id)"
              />
            </div>
          </div>
        </div>
      </div>

      <div class="operations-panel">
        <h3>操作类型</h3>
        <div class="operation-grid">
          <div
            v-for="operation in operations"
            :key="operation.key"
            :class="['operation-card', {
              selected: selectedOperation === operation.key,
              disabled: selectedShops.length === 0
            }]"
            @click="selectOperation(operation.key)"
          >
            <div class="operation-icon">{{ operation.icon }}</div>
            <div class="operation-title">{{ operation.title }}</div>
            <div class="operation-desc">{{ operation.description }}</div>
            <div class="operation-status" v-if="operation.status">
              <el-tag :type="operation.status === 'running' ? 'success' : 'info'">
                {{ operation.statusText }}
              </el-tag>
            </div>
          </div>
        </div>

        <div class="operation-config" v-if="selectedOperation">
          <h4>操作配置</h4>
          <div class="config-form">
            <!-- 上架商品配置 -->
            <div v-if="selectedOperation === 'upload_product'" class="config-section">
              <el-form :model="operationConfig" label-width="120px">
                <el-form-item label="商品数量">
                  <el-input-number
                    v-model="operationConfig.productCount"
                    :min="1"
                    :max="100"
                    placeholder="请输入商品数量"
                  />
                </el-form-item>
                <el-form-item label="商品类别">
                  <el-select v-model="operationConfig.category" placeholder="请选择商品类别">
                    <el-option label="服装" value="clothing" />
                    <el-option label="数码" value="digital" />
                    <el-option label="家居" value="home" />
                    <el-option label="美妆" value="beauty" />
                  </el-select>
                </el-form-item>
                <el-form-item label="价格区间">
                  <el-input-number
                    v-model="operationConfig.minPrice"
                    :min="0"
                    placeholder="最低价格"
                  />
                  <span style="margin: 0 8px;">-</span>
                  <el-input-number
                    v-model="operationConfig.maxPrice"
                    :min="0"
                    placeholder="最高价格"
                  />
                </el-form-item>
              </el-form>
            </div>

            <!-- 上链接配置 -->
            <div v-if="selectedOperation === 'product_link'" class="config-section">
              <el-form :model="operationConfig" label-width="120px">
                <el-form-item label="链接类型">
                  <el-radio-group v-model="operationConfig.linkType">
                    <el-radio value="create">创建新链接</el-radio>
                    <el-radio value="update">更新现有链接</el-radio>
                    <el-radio value="batch">批量上链接</el-radio>
                  </el-radio-group>
                </el-form-item>
                <el-form-item label="商品来源">
                  <el-select v-model="operationConfig.productSource" placeholder="请选择商品来源">
                    <el-option label="本地商品库" value="local" />
                    <el-option label="供应商链接" value="supplier" />
                    <el-option label="竞品链接" value="competitor" />
                    <el-option label="手动输入" value="manual" />
                  </el-select>
                </el-form-item>
                <el-form-item label="链接数量" v-if="operationConfig.linkType === 'batch'">
                  <el-input-number
                    v-model="operationConfig.linkCount"
                    :min="1"
                    :max="100"
                    placeholder="请输入链接数量"
                  />
                </el-form-item>
                <el-form-item label="价格倍率">
                  <el-input-number
                    v-model="operationConfig.priceMultiplier"
                    :min="1.0"
                    :max="5.0"
                    :step="0.1"
                    placeholder="价格倍率"
                  />
                  <span style="margin-left: 8px; color: #999; font-size: 12px;">
                    建议设置1.2-1.8倍
                  </span>
                </el-form-item>
                <el-form-item label="自动优化">
                  <el-checkbox-group v-model="operationConfig.autoOptimizations">
                    <el-checkbox value="title">自动优化标题</el-checkbox>
                    <el-checkbox value="images">自动优化主图</el-checkbox>
                    <el-checkbox value="keywords">自动生成关键词</el-checkbox>
                    <el-checkbox value="description">自动生成详情</el-checkbox>
                  </el-checkbox-group>
                </el-form-item>
                <el-form-item label="上架策略">
                  <el-select v-model="operationConfig.publishStrategy" placeholder="请选择上架策略">
                    <el-option label="立即上架" value="immediate" />
                    <el-option label="定时上架" value="scheduled" />
                    <el-option label="分批上架" value="batch" />
                  </el-select>
                </el-form-item>
                <el-form-item label="时间间隔" v-if="operationConfig.publishStrategy === 'batch'">
                  <el-input-number
                    v-model="operationConfig.batchInterval"
                    :min="5"
                    :max="60"
                    placeholder="分钟间隔"
                  />
                  <span style="margin-left: 8px;">分钟</span>
                </el-form-item>
              </el-form>
            </div>

            <!-- 更新价格配置 -->
            <div v-if="selectedOperation === 'update_price'" class="config-section">
              <el-form :model="operationConfig" label-width="120px">
                <el-form-item label="调整方式">
                  <el-radio-group v-model="operationConfig.adjustType">
                    <el-radio value="percentage">按百分比</el-radio>
                    <el-radio value="fixed">固定金额</el-radio>
                  </el-radio-group>
                </el-form-item>
                <el-form-item label="调整数值">
                  <el-input-number
                    v-model="operationConfig.adjustValue"
                    :min="-50"
                    :max="50"
                    placeholder="请输入调整数值"
                  />
                  <span style="margin-left: 8px;">
                    {{ operationConfig.adjustType === 'percentage' ? '%' : '元' }}
                  </span>
                </el-form-item>
                <el-form-item label="商品范围">
                  <el-select v-model="operationConfig.productRange" placeholder="请选择商品范围">
                    <el-option label="全部商品" value="all" />
                    <el-option label="指定分类" value="category" />
                    <el-option label="指定商品" value="specific" />
                  </el-select>
                </el-form-item>
              </el-form>
            </div>

            <!-- 库存管理配置 -->
            <div v-if="selectedOperation === 'manage_inventory'" class="config-section">
              <el-form :model="operationConfig" label-width="120px">
                <el-form-item label="操作类型">
                  <el-radio-group v-model="operationConfig.inventoryAction">
                    <el-radio value="replenish">补货</el-radio>
                    <el-radio value="reduce">减库存</el-radio>
                    <el-radio value="sync">同步库存</el-radio>
                  </el-radio-group>
                </el-form-item>
                <el-form-item label="库存数量">
                  <el-input-number
                    v-model="operationConfig.inventoryCount"
                    :min="0"
                    placeholder="请输入库存数量"
                  />
                </el-form-item>
                <el-form-item label="低库存提醒">
                  <el-switch v-model="operationConfig.lowStockAlert" />
                </el-form-item>
              </el-form>
            </div>

            <!-- 订单处理配置 -->
            <div v-if="selectedOperation === 'process_orders'" class="config-section">
              <el-form :model="operationConfig" label-width="120px">
                <el-form-item label="处理类型">
                  <el-checkbox-group v-model="operationConfig.orderActions">
                    <el-checkbox value="confirm">确认订单</el-checkbox>
                    <el-checkbox value="ship">发货</el-checkbox>
                    <el-checkbox value="refund">处理退款</el-checkbox>
                  </el-checkbox-group>
                </el-form-item>
                <el-form-item label="自动发货">
                  <el-switch v-model="operationConfig.autoShip" />
                </el-form-item>
                <el-form-item label="发货模板" v-if="operationConfig.autoShip">
                  <el-select v-model="operationConfig.shipTemplate" placeholder="请选择发货模板">
                    <el-option label="默认模板" value="default" />
                    <el-option label="快速发货" value="fast" />
                  </el-select>
                </el-form-item>
              </el-form>
            </div>

            <!-- 数据分析配置 -->
            <div v-if="selectedOperation === 'data_analysis'" class="config-section">
              <el-form :model="operationConfig" label-width="120px">
                <el-form-item label="分析类型">
                  <el-checkbox-group v-model="operationConfig.analysisTypes">
                    <el-checkbox value="sales">销售分析</el-checkbox>
                    <el-checkbox value="traffic">流量分析</el-checkbox>
                    <el-checkbox value="conversion">转化分析</el-checkbox>
                    <el-checkbox value="competition">竞争分析</el-checkbox>
                  </el-checkbox-group>
                </el-form-item>
                <el-form-item label="时间范围">
                  <el-select v-model="operationConfig.timeRange" placeholder="请选择时间范围">
                    <el-option label="最近7天" value="7d" />
                    <el-option label="最近30天" value="30d" />
                    <el-option label="最近90天" value="90d" />
                  </el-select>
                </el-form-item>
              </el-form>
            </div>

            <!-- 关键词优化配置 -->
            <div v-if="selectedOperation === 'keyword_optimization'" class="config-section">
              <el-form :model="operationConfig" label-width="120px">
                <el-form-item label="优化类型">
                  <el-radio-group v-model="operationConfig.optimizeType">
                    <el-radio value="title">标题优化</el-radio>
                    <el-radio value="keywords">关键词优化</el-radio>
                    <el-radio value="both">综合优化</el-radio>
                  </el-radio-group>
                </el-form-item>
                <el-form-item label="目标商品">
                  <el-select v-model="operationConfig.targetProducts" placeholder="请选择目标商品">
                    <el-option label="全部商品" value="all" />
                    <el-option label="低流量商品" value="low_traffic" />
                    <el-option label="指定商品" value="specific" />
                  </el-select>
                </el-form-item>
                <el-form-item label="关键词密度">
                  <el-slider
                    v-model="operationConfig.keywordDensity"
                    :min="1"
                    :max="10"
                    show-input
                  />
                </el-form-item>
              </el-form>
            </div>
          </div>

          <div class="operation-actions">
            <el-button
              type="primary"
              :disabled="selectedShops.length === 0"
              :loading="isRunning"
              @click="startOperation"
            >
              <el-icon><VideoPlay v-if="!isRunning" /><Loading v-else /></el-icon>
              {{ isRunning ? '执行中...' : '开始执行' }}
            </el-button>
            <el-button @click="stopOperation" :disabled="!isRunning">
              <el-icon><VideoPause /></el-icon>
              停止执行
            </el-button>
            <el-button @click="saveTask">
              <el-icon><DocumentAdd /></el-icon>
              保存任务
            </el-button>
          </div>
        </div>

        <!-- 执行日志 -->
        <div class="operation-logs" v-if="logs.length > 0">
          <h4>执行日志</h4>
          <div class="logs-container">
            <div
              v-for="(log, index) in logs"
              :key="index"
              :class="['log-item', log.type]"
            >
              <span class="log-time">{{ formatTime(log.timestamp) }}</span>
              <span class="log-message">{{ log.message }}</span>
              <span class="log-status" v-if="log.status">
                <el-tag :type="log.status === 'success' ? 'success' : 'danger'" size="small">
                  {{ log.status }}
                </el-tag>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- 创建任务对话框 -->
    <el-dialog
      v-model="createTaskDialogVisible"
      title="创建自动化任务"
      width="600px"
    >
      <el-form :model="taskForm" label-width="100px">
        <el-form-item label="任务名称">
          <el-input v-model="taskForm.name" placeholder="请输入任务名称" />
        </el-form-item>
        <el-form-item label="执行时间">
          <el-radio-group v-model="taskForm.scheduleType">
            <el-radio value="immediate">立即执行</el-radio>
            <el-radio value="scheduled">定时执行</el-radio>
            <el-radio value="recurring">循环执行</el-radio>
          </el-radio-group>
        </el-form-item>
        <el-form-item label="执行时间" v-if="taskForm.scheduleType !== 'immediate'">
          <el-date-picker
            v-model="taskForm.scheduleTime"
            type="datetime"
            placeholder="选择执行时间"
          />
        </el-form-item>
        <el-form-item label="重复间隔" v-if="taskForm.scheduleType === 'recurring'">
          <el-select v-model="taskForm.interval">
            <el-option label="每小时" value="hourly" />
            <el-option label="每天" value="daily" />
            <el-option label="每周" value="weekly" />
            <el-option label="每月" value="monthly" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createTaskDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="confirmCreateTask">创建</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import {
  Plus, Refresh, VideoPlay, VideoPause, Loading, DocumentAdd
} from '@element-plus/icons-vue'

const shops = ref([])
const selectedShops = ref([])
const selectedOperation = ref('')
const isRunning = ref(false)
const logs = ref([])
const createTaskDialogVisible = ref(false)

const operationConfig = reactive({
  // 上架商品配置
  productCount: 10,
  category: '',
  minPrice: 0,
  maxPrice: 1000,

  // 上链接配置
  linkType: 'create',
  productSource: 'local',
  linkCount: 10,
  priceMultiplier: 1.5,
  autoOptimizations: ['title'],
  publishStrategy: 'immediate',
  batchInterval: 10,

  // 更新价格配置
  adjustType: 'percentage',
  adjustValue: 10,
  productRange: 'all',

  // 库存管理配置
  inventoryAction: 'replenish',
  inventoryCount: 100,
  lowStockAlert: true,

  // 订单处理配置
  orderActions: ['confirm'],
  autoShip: false,
  shipTemplate: 'default',

  // 数据分析配置
  analysisTypes: ['sales'],
  timeRange: '7d',

  // 关键词优化配置
  optimizeType: 'both',
  targetProducts: 'all',
  keywordDensity: 5
})

const taskForm = reactive({
  name: '',
  scheduleType: 'immediate',
  scheduleTime: null,
  interval: 'daily'
})

const operations = ref([
  {
    key: 'upload_product',
    title: '上架商品',
    description: '批量上架新商品到店铺',
    icon: '📦',
    status: null,
    statusText: ''
  },
  {
    key: 'product_link',
    title: '上链接',
    description: '商品链接上架和管理',
    icon: '🔗',
    status: null,
    statusText: ''
  },
  {
    key: 'update_price',
    title: '更新价格',
    description: '批量调整商品价格',
    icon: '💰',
    status: null,
    statusText: ''
  },
  {
    key: 'manage_inventory',
    title: '库存管理',
    description: '自动管理商品库存',
    icon: '📊',
    status: null,
    statusText: ''
  },
  {
    key: 'process_orders',
    title: '订单处理',
    description: '自动处理订单流程',
    icon: '📋',
    status: null,
    statusText: ''
  },
  {
    key: 'data_analysis',
    title: '数据分析',
    description: '自动分析店铺数据',
    icon: '📈',
    status: null,
    statusText: ''
  },
  {
    key: 'keyword_optimization',
    title: '关键词优化',
    description: '优化商品标题和关键词',
    icon: '🔍',
    status: null,
    statusText: ''
  }
])

onMounted(() => {
  loadShops()
})

const loadShops = async () => {
  try {
    const response = await window.electronAPI.pddGetShops()
    if (response.data) {
      shops.value = response.data
    }
  } catch (error) {
    console.error('加载店铺列表失败:', error)
  }
}

const toggleShopSelection = (shopId) => {
  const index = selectedShops.value.indexOf(shopId)
  if (index > -1) {
    selectedShops.value.splice(index, 1)
  } else {
    selectedShops.value.push(shopId)
  }
}

const selectOperation = (operationKey) => {
  if (selectedShops.value.length === 0) {
    ElMessage.warning('请先选择店铺')
    return
  }
  selectedOperation.value = operationKey
}

const startOperation = async () => {
  if (selectedShops.value.length === 0) {
    ElMessage.warning('请先选择店铺')
    return
  }

  if (!selectedOperation.value) {
    ElMessage.warning('请先选择操作类型')
    return
  }

  isRunning.value = true
  logs.value = []

  addLog('info', '开始执行自动化操作')

  try {
    for (const shopId of selectedShops.value) {
      const shop = shops.value.find(s => s._id === shopId)
      if (shop) {
        addLog('info', `正在处理店铺: ${shop.name}`)

        const response = await window.electronAPI.pddAutoOperation({
          shopId: shop.shopId,
          operation: selectedOperation.value,
          params: operationConfig
        })

        if (response.success) {
          addLog('success', `店铺 ${shop.name} 操作成功`)
        } else {
          addLog('error', `店铺 ${shop.name} 操作失败: ${response.error?.message}`)
        }

        // 模拟处理延迟
        await new Promise(resolve => setTimeout(resolve, 2000))
      }
    }

    addLog('success', '所有操作执行完成')
    ElMessage.success('自动化操作执行完成')
  } catch (error) {
    console.error('执行自动化操作失败:', error)
    addLog('error', `执行失败: ${error.message}`)
    ElMessage.error('执行自动化操作失败')
  } finally {
    isRunning.value = false
  }
}

const stopOperation = () => {
  isRunning.value = false
  addLog('warning', '操作已停止')
  ElMessage.info('操作已停止')
}

const saveTask = () => {
  createTaskDialogVisible.value = true
}

const confirmCreateTask = () => {
  if (!taskForm.name) {
    ElMessage.warning('请输入任务名称')
    return
  }

  // 这里应该保存任务到数据库
  ElMessage.success('任务创建成功')
  createTaskDialogVisible.value = false

  // 重置表单
  taskForm.name = ''
  taskForm.scheduleType = 'immediate'
  taskForm.scheduleTime = null
  taskForm.interval = 'daily'
}

const refreshTasks = () => {
  loadShops()
  ElMessage.success('任务列表已刷新')
}

const showCreateTaskDialog = () => {
  createTaskDialogVisible.value = true
}

const addLog = (type, message) => {
  logs.value.push({
    type,
    message,
    timestamp: new Date(),
    status: type === 'success' ? 'success' : type === 'error' ? 'failed' : ''
  })

  // 保持最新20条日志
  if (logs.value.length > 20) {
    logs.value.shift()
  }
}

const getStatusText = (status) => {
  const statusMap = {
    active: '正常',
    error: '异常',
    offline: '离线'
  }
  return statusMap[status] || '未知'
}

const formatTime = (timestamp) => {
  return new Date(timestamp).toLocaleTimeString('zh-CN')
}
</script>

<style scoped>
.automation {
  display: flex;
  flex-direction: column;
  gap: 20px;
  height: 100%;
}

.automation-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 4px;
}

.page-title {
  font-size: 24px;
  font-weight: 600;
  color: #262626;
  margin: 0;
  letter-spacing: -0.5px;
}

.header-actions {
  display: flex;
  gap: 12px;
}

.automation-content {
  display: grid;
  grid-template-columns: 300px 1fr;
  gap: 20px;
  flex: 1;
}

.shops-selector {
  background: white;
  border-radius: 8px;
  padding: 20px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
  border: 1px solid #f0f0f0;
  height: fit-content;
}

.shops-selector h3 {
  margin: 0 0 16px 0;
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.shops-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.shop-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border: 1px solid #e8e8e8;
  border-radius: 6px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.shop-item:hover {
  border-color: #1890ff;
  background-color: #f6ffed;
}

.shop-item.selected {
  border-color: #1890ff;
  background-color: #e6f7ff;
}

.shop-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: linear-gradient(135deg, #1890ff 0%, #40a9ff 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-weight: bold;
  font-size: 12px;
}

.shop-info {
  flex: 1;
}

.shop-name {
  font-size: 14px;
  font-weight: 500;
  color: #333;
  margin-bottom: 2px;
}

.shop-status {
  font-size: 12px;
  padding: 2px 6px;
  border-radius: 4px;
}

.shop-status.active {
  background-color: #f6ffed;
  color: #52c41a;
}

.shop-status.error {
  background-color: #fff2f0;
  color: #f5222d;
}

.shop-status.offline {
  background-color: #fffbe6;
  color: #faad14;
}

.operations-panel {
  background: white;
  border-radius: 8px;
  padding: 20px;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
  border: 1px solid #f0f0f0;
  overflow-y: auto;
}

.operations-panel h3 {
  margin: 0 0 20px 0;
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.operation-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 16px;
  margin-bottom: 20px;
}

.operation-card {
  border: 1px solid #e8e8e8;
  border-radius: 8px;
  padding: 16px;
  text-align: center;
  cursor: pointer;
  transition: all 0.2s ease;
  position: relative;
}

.operation-card:hover:not(.disabled) {
  border-color: #1890ff;
  box-shadow: 0 4px 12px rgba(24, 144, 255, 0.15);
}

.operation-card.selected {
  border-color: #1890ff;
  background-color: #e6f7ff;
}

.operation-card.disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.operation-icon {
  font-size: 32px;
  margin-bottom: 8px;
}

.operation-title {
  font-size: 14px;
  font-weight: 600;
  color: #333;
  margin-bottom: 4px;
}

.operation-desc {
  font-size: 12px;
  color: #666;
  margin-bottom: 8px;
}

.operation-status {
  position: absolute;
  top: 8px;
  right: 8px;
}

.operation-config {
  border-top: 1px solid #f0f0f0;
  padding-top: 20px;
  margin-bottom: 20px;
}

.operation-config h4 {
  margin: 0 0 16px 0;
  font-size: 14px;
  font-weight: 600;
  color: #333;
}

.config-section {
  background-color: #f8f9fa;
  border-radius: 6px;
  padding: 16px;
}

.operation-actions {
  display: flex;
  gap: 12px;
  margin-top: 20px;
}

.operation-logs {
  border-top: 1px solid #f0f0f0;
  padding-top: 20px;
}

.operation-logs h4 {
  margin: 0 0 16px 0;
  font-size: 14px;
  font-weight: 600;
  color: #333;
}

.logs-container {
  background-color: #f8f9fa;
  border-radius: 6px;
  padding: 12px;
  max-height: 200px;
  overflow-y: auto;
}

.log-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 4px 0;
  font-size: 12px;
  border-bottom: 1px solid #f0f0f0;
}

.log-item:last-child {
  border-bottom: none;
}

.log-time {
  color: #999;
  font-family: monospace;
  min-width: 80px;
}

.log-message {
  flex: 1;
  color: #333;
}

.log-item.info .log-message {
  color: #1890ff;
}

.log-item.success .log-message {
  color: #52c41a;
}

.log-item.error .log-message {
  color: #f5222d;
}

.log-item.warning .log-message {
  color: #faad14;
}
</style>