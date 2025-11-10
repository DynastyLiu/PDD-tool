<template>
  <div class="promotion-position-selector">
    <el-select
      v-model="selectedPositionId"
      placeholder="请选择推广位"
      :loading="loading"
      :disabled="disabled"
      :clearable="clearable"
      :size="size"
      @change="handleChange"
      style="width: 100%"
    >
      <el-option
        v-for="position in promotionPositions"
        :key="position.p_id"
        :label="formatOptionLabel(position)"
        :value="position.p_id"
      >
        <div class="option-content">
          <div class="option-main">
            <span class="option-name">{{ position.pid_name || '未命名' }}</span>
            <el-tag
              v-if="isDefaultPosition(position)"
              type="success"
              size="small"
              class="option-tag"
            >
              默认
            </el-tag>
          </div>
          <div class="option-sub">
            <span class="option-id">{{ position.p_id }}</span>
            <span v-if="position.media_id" class="option-media">媒体: {{ position.media_id }}</span>
          </div>
        </div>
      </el-option>

      <!-- 刷新按钮 -->
      <template #suffix>
        <el-button
          :icon="Refresh"
          size="small"
          circle
          @click.stop="refreshPositions"
          :loading="loading"
          class="refresh-btn"
        />
      </template>
    </el-select>

    <!-- 快捷操作 -->
    <div v-if="showQuickActions" class="quick-actions">
      <el-button
        type="text"
        size="small"
        @click="managePositions"
      >
        管理推广位
      </el-button>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Refresh } from '@element-plus/icons-vue'

const props = defineProps({
  // 当前选中的推广位ID
  modelValue: {
    type: String,
    default: ''
  },
  // 是否禁用
  disabled: {
    type: Boolean,
    default: false
  },
  // 是否可清空
  clearable: {
    type: Boolean,
    default: false
  },
  // 尺寸
  size: {
    type: String,
    default: 'default'
  },
  // 是否显示快捷操作
  showQuickActions: {
    type: Boolean,
    default: true
  }
})

const emit = defineEmits(['update:modelValue', 'change'])

const router = useRouter()

// 响应式数据
const loading = ref(false)
const promotionPositions = ref([])
const defaultPositionId = ref(localStorage.getItem('default_pid') || 'default_pid')

// 计算属性
const selectedPositionId = computed({
  get: () => props.modelValue || defaultPositionId.value,
  set: (value) => {
    emit('update:modelValue', value)
    emit('change', value)
  }
})

// 查询推广位列表
const queryPromotionPositions = async () => {
  loading.value = true
  try {
    const result = await window.electronAPI.invoke('pdd_api_query_promotion_positions')

    if (result.success && result.data) {
      const responseData = result.data.pid_query_response?.pid_list || []
      promotionPositions.value = responseData

      // 如果没有数据且未禁用，尝试创建一个默认推广位
      if (responseData.length === 0 && !props.disabled) {
        createDefaultPosition()
      }
    } else {
      console.error('查询推广位失败:', result.error)
    }
  } catch (error) {
    console.error('查询推广位失败:', error)
  } finally {
    loading.value = false
  }
}

// 创建默认推广位
const createDefaultPosition = async () => {
  try {
    const defaultName = `默认推广位_${new Date().toLocaleDateString()}`
    const result = await window.electronAPI.invoke('pdd_api_create_promotion_position', {
      pidNameList: [defaultName],
      number: 1
    })

    if (result.success && result.data) {
      const createdPositions = result.data.p_id_generate_response?.p_id_list || []
      if (createdPositions.length > 0) {
        // 刷新列表
        await queryPromotionPositions()
      }
    }
  } catch (error) {
    console.error('创建默认推广位失败:', error)
  }
}

// 刷新推广位列表
const refreshPositions = () => {
  queryPromotionPositions()
}

// 处理选择变化
const handleChange = (value) => {
  emit('change', value)
}

// 管理推广位
const managePositions = () => {
  router.push('/promotion-positions')
}

// 格式化选项标签
const formatOptionLabel = (position) => {
  const name = position.pid_name || '未命名'
  const isDefault = isDefaultPosition(position)
  return `${name}${isDefault ? ' (默认)' : ''}`
}

// 判断是否为默认推广位
const isDefaultPosition = (position) => {
  return position.p_id === defaultPositionId.value
}

// 监听默认推广位变化
watch(defaultPositionId, (newVal) => {
  if (!props.modelValue) {
    emit('update:modelValue', newVal)
  }
})

// 组件挂载时查询推广位
onMounted(() => {
  queryPromotionPositions()
})
</script>

<style scoped lang="scss">
.promotion-position-selector {
  .option-content {
    .option-main {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 4px;

      .option-name {
        font-weight: 500;
        color: #303133;
      }

      .option-tag {
        font-size: 10px;
      }
    }

    .option-sub {
      display: flex;
      gap: 12px;
      font-size: 12px;
      color: #909399;

      .option-id {
        font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
      }

      .option-media {
        color: #606266;
      }
    }
  }

  .refresh-btn {
    margin-right: 8px;
  }

  .quick-actions {
    margin-top: 8px;
    text-align: right;
  }
}

:deep(.el-select-dropdown__item) {
  height: auto;
  padding: 12px 20px;
}
</style>