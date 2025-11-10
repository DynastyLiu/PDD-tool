<template>
  <div class="promotion-position-manager">
    <el-card class="manager-card">
      <template #header>
        <div class="card-header">
          <h3>推广位管理</h3>
          <el-button type="primary" @click="showCreateDialog = true">
            <el-icon><Plus /></el-icon>
            创建推广位
          </el-button>
        </div>
      </template>

      <!-- 推广位列表 -->
      <div class="position-list">
        <el-table
          :data="promotionPositions"
          v-loading="loading"
          style="width: 100%"
        >
          <el-table-column prop="p_id" label="推广位ID" width="200">
            <template #default="{ row }">
              <el-tag type="info" size="small">{{ row.p_id }}</el-tag>
            </template>
          </el-table-column>

          <el-table-column prop="pid_name" label="推广位名称" width="150">
            <template #default="{ row }">
              <span>{{ row.pid_name || '未命名' }}</span>
            </template>
          </el-table-column>

          <el-table-column prop="media_id" label="媒体ID" width="120">
            <template #default="{ row }">
              <span v-if="row.media_id">{{ row.media_id }}</span>
              <span v-else class="text-muted">-</span>
            </template>
          </el-table-column>

          <el-table-column prop="create_time" label="创建时间" width="180">
            <template #default="{ row }">
              <span v-if="row.create_time">
                {{ formatTime(row.create_time) }}
              </span>
              <span v-else class="text-muted">-</span>
            </template>
          </el-table-column>

          <el-table-column label="状态" width="100">
            <template #default="{ row }">
              <el-tag :type="getStatusType(row)" size="small">
                {{ getStatusText(row) }}
              </el-tag>
            </template>
          </el-table-column>

          <el-table-column label="操作" width="200">
            <template #default="{ row }">
              <el-button
                type="primary"
                size="small"
                @click="copyPositionId(row.p_id)"
              >
                复制ID
              </el-button>
              <el-button
                type="success"
                size="small"
                @click="setAsDefault(row)"
                :disabled="isDefaultPosition(row)"
              >
                {{ isDefaultPosition(row) ? '默认' : '设为默认' }}
              </el-button>
            </template>
          </el-table-column>
        </el-table>

        <!-- 空状态 -->
        <el-empty
          v-if="!loading && promotionPositions.length === 0"
          description="暂无推广位数据"
        >
          <el-button type="primary" @click="showCreateDialog = true">
            创建第一个推广位
          </el-button>
        </el-empty>
      </div>
    </el-card>

    <!-- 创建推广位弹窗 -->
    <el-dialog
      v-model="showCreateDialog"
      title="创建推广位"
      width="600px"
      :close-on-click-modal="false"
    >
      <el-form
        ref="createFormRef"
        :model="createForm"
        :rules="createRules"
        label-width="120px"
      >
        <!-- 创建方式选择 -->
        <el-form-item label="创建方式" required>
          <el-radio-group v-model="createForm.createType">
            <el-radio label="single">单个创建</el-radio>
            <el-radio label="batch">批量创建</el-radio>
          </el-radio-group>
        </el-form-item>

        <!-- 单个创建 -->
        <template v-if="createForm.createType === 'single'">
          <el-form-item label="推广位名称" prop="singleName" required>
            <el-input
              v-model="createForm.singleName"
              placeholder="请输入推广位名称"
              clearable
            />
          </el-form-item>
        </template>

        <!-- 批量创建 -->
        <template v-else>
          <el-form-item label="推广位名称" prop="batchNames" required>
            <el-input
              v-model="createForm.batchNamesText"
              type="textarea"
              :rows="4"
              placeholder="请输入推广位名称，每行一个"
              @input="handleBatchNamesInput"
            />
            <div class="input-help">
              已输入 {{ parsedBatchNames.length }} 个名称
            </div>
          </el-form-item>

          <el-form-item label="创建数量" prop="batchNumber">
            <el-input-number
              v-model="createForm.batchNumber"
              :min="1"
              :max="100"
              placeholder="1-100"
            />
            <div class="input-help">
              每个名称将生成指定数量的推广位
            </div>
          </el-form-item>
        </template>

        <!-- 媒体ID -->
        <el-form-item label="媒体ID">
          <el-input
            v-model="createForm.mediaId"
            placeholder="可选，请输入媒体ID"
            clearable
          />
        </el-form-item>
      </el-form>

      <template #footer>
        <div class="dialog-footer">
          <el-button @click="showCreateDialog = false">取消</el-button>
          <el-button
            type="primary"
            :loading="creating"
            @click="handleCreatePosition"
          >
            {{ createForm.createType === 'single' ? '创建推广位' : '批量创建' }}
          </el-button>
        </div>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus } from '@element-plus/icons-vue'

// 响应式数据
const loading = ref(false)
const creating = ref(false)
const showCreateDialog = ref(false)
const promotionPositions = ref([])
const defaultPositionId = ref(localStorage.getItem('default_pid') || 'default_pid')

// 表单引用
const createFormRef = ref(null)

// 创建表单
const createForm = reactive({
  createType: 'single',
  singleName: '',
  batchNames: [],
  batchNamesText: '',
  batchNumber: 10,
  mediaId: ''
})

// 解析的批量名称
const parsedBatchNames = computed(() => {
  if (createForm.batchNamesText.trim()) {
    return createForm.batchNamesText
      .split('\n')
      .map(name => name.trim())
      .filter(name => name.length > 0)
  }
  return []
})

// 表单验证规则
const createRules = reactive({
  singleName: [
    { required: true, message: '请输入推广位名称', trigger: 'blur' }
  ],
  batchNames: [
    { required: true, message: '请输入至少一个推广位名称', trigger: 'blur' }
  ],
  batchNumber: [
    { required: true, message: '请输入创建数量', trigger: 'blur' },
    { type: 'number', min: 1, max: 100, message: '数量范围为1-100', trigger: 'blur' }
  ]
})

// 处理批量名称输入
const handleBatchNamesInput = () => {
  createForm.batchNames = parsedBatchNames.value
}

// 查询推广位列表
const queryPromotionPositions = async () => {
  loading.value = true
  try {
    const result = await window.electronAPI.invoke('pdd_api_query_promotion_positions')

    if (result.success && result.data) {
      const responseData = result.data.pid_query_response?.pid_list || []
      promotionPositions.value = responseData
    } else {
      ElMessage.error(result.error || '查询推广位失败')
    }
  } catch (error) {
    console.error('查询推广位失败:', error)
    ElMessage.error('查询推广位失败，请重试')
  } finally {
    loading.value = false
  }
}

// 创建推广位
const handleCreatePosition = async () => {
  if (!createFormRef.value) return

  try {
    await createFormRef.value.validate()
  } catch (error) {
    return
  }

  creating.value = true

  try {
    let pidNameList, number, mediaId

    if (createForm.createType === 'single') {
      pidNameList = [createForm.singleName]
      number = 1
    } else {
      pidNameList = parsedBatchNames.value
      number = createForm.batchNumber
    }

    mediaId = createForm.mediaId ? parseInt(createForm.mediaId) : undefined

    const result = await window.electronAPI.invoke('pdd_api_create_promotion_position', {
      pidNameList: pidNameList,
      number: number,
      mediaId: mediaId
    })

    if (result.success && result.data) {
      const responseData = result.data.p_id_generate_response
      const createdPositions = responseData?.p_id_list || []
      const remainCount = responseData?.remain_pid_count || 0

      if (createdPositions.length > 0) {
        ElMessage.success(`成功创建 ${createdPositions.length} 个推广位`)

        // 如果只创建了一个，询问是否设为默认
        if (createdPositions.length === 1) {
          const newPosition = createdPositions[0]
          try {
            await ElMessageBox.confirm(
              `推广位 "${newPosition.pid_name}" 创建成功，是否设为默认推广位？`,
              '设置默认推广位',
              {
                confirmButtonText: '设为默认',
                cancelButtonText: '暂不设置',
                type: 'info'
              }
            )
            setAsDefault(newPosition)
          } catch (error) {
            // 用户选择不设为默认
          }
        }

        if (remainCount > 0) {
          ElMessage.info(`剩余可创建推广位数量：${remainCount}`)
        }

        // 刷新列表
        await queryPromotionPositions()

        // 重置表单并关闭弹窗
        resetCreateForm()
        showCreateDialog.value = false
      } else {
        ElMessage.error('创建推广位失败，返回数据异常')
      }
    } else {
      ElMessage.error(result.error || '创建推广位失败')
    }
  } catch (error) {
    console.error('创建推广位失败:', error)
    ElMessage.error('创建推广位失败，请重试')
  } finally {
    creating.value = false
  }
}

// 重置创建表单
const resetCreateForm = () => {
  createForm.createType = 'single'
  createForm.singleName = ''
  createForm.batchNames = []
  createForm.batchNamesText = ''
  createForm.batchNumber = 10
  createForm.mediaId = ''

  if (createFormRef.value) {
    createFormRef.value.resetFields()
  }
}

// 复制推广位ID
const copyPositionId = async (positionId) => {
  try {
    await navigator.clipboard.writeText(positionId)
    ElMessage.success('推广位ID已复制到剪贴板')
  } catch (error) {
    console.error('复制失败:', error)
    ElMessage.error('复制失败')
  }
}

// 设为默认推广位
const setAsDefault = (position) => {
  defaultPositionId.value = position.p_id
  localStorage.setItem('default_pid', position.p_id)
  ElMessage.success(`已将 "${position.pid_name}" 设为默认推广位`)
}

// 判断是否为默认推广位
const isDefaultPosition = (position) => {
  return position.p_id === defaultPositionId.value
}

// 获取状态类型
const getStatusType = (position) => {
  if (isDefaultPosition(position)) {
    return 'success'
  }
  return 'info'
}

// 获取状态文本
const getStatusText = (position) => {
  if (isDefaultPosition(position)) {
    return '默认'
  }
  return '正常'
}

// 格式化时间
const formatTime = (timestamp) => {
  if (!timestamp) return '-'
  const date = new Date(timestamp * 1000)
  return date.toLocaleString('zh-CN')
}

// 组件挂载时查询推广位
onMounted(() => {
  queryPromotionPositions()
})
</script>

<style scoped lang="scss">
.promotion-position-manager {
  .manager-card {
    .card-header {
      display: flex;
      justify-content: space-between;
      align-items: center;

      h3 {
        margin: 0;
        color: #303133;
      }
    }
  }

  .position-list {
    .text-muted {
      color: #909399;
    }
  }

  .input-help {
    font-size: 12px;
    color: #909399;
    margin-top: 4px;
  }

  .dialog-footer {
    text-align: right;
  }
}

@media (max-width: 768px) {
  .promotion-position-manager {
    .card-header {
      flex-direction: column;
      gap: 12px;
      align-items: stretch;
    }
  }
}
</style>