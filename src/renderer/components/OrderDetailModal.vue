<template>
  <el-dialog
    title="订单详情"
    v-model="isVisible"
    width="800px"
    @close="handleClose"
  >
    <div v-if="order" class="order-detail-container">
      <!-- 标签页 -->
      <el-tabs v-model="activeTab" class="order-tabs">
        <!-- 基础信息标签 -->
        <el-tab-pane label="基础信息" name="basic">
          <div class="detail-grid">
            <div class="detail-row">
              <div class="detail-item">
                <label>订单号:</label>
                <span>{{ order.orderSn }}</span>
              </div>
              <div class="detail-item">
                <label>订单状态:</label>
                <el-tag :type="getStatusTagType(order.orderStatus)">
                  {{ order.orderStatusDesc }}
                </el-tag>
              </div>
            </div>

            <div class="detail-row">
              <div class="detail-item">
                <label>商品名称:</label>
                <span>{{ order.goodsName }}</span>
              </div>
              <div class="detail-item">
                <label>商品ID:</label>
                <span>{{ order.goodsId }}</span>
              </div>
            </div>

            <div class="detail-row">
              <div class="detail-item">
                <label>商户名称:</label>
                <span>{{ order.mallName }}</span>
              </div>
              <div class="detail-item">
                <label>商户ID:</label>
                <span>{{ order.mallId }}</span>
              </div>
            </div>

            <div class="detail-row">
              <div class="detail-item">
                <label>商品单价:</label>
                <span>¥{{ order.goodsPrice?.toFixed(2) }}</span>
              </div>
              <div class="detail-item">
                <label>商品数量:</label>
                <span>{{ order.goodsQuantity }}</span>
              </div>
            </div>

            <div class="detail-row">
              <div class="detail-item">
                <label>订单金额:</label>
                <span class="amount">¥{{ order.orderAmount?.toFixed(2) }}</span>
              </div>
              <div class="detail-item">
                <label>推广渠道:</label>
                <span>{{ order.pId || '-' }}</span>
              </div>
            </div>

            <div class="detail-row">
              <div class="detail-item">
                <label>推广位ID:</label>
                <span>{{ order.customParameters || '-' }}</span>
              </div>
              <div class="detail-item">
                <label>批次号:</label>
                <span>{{ order.batchNo || '-' }}</span>
              </div>
            </div>

            <div class="detail-row">
              <div class="detail-item">
                <label>商品缩略图:</label>
                <div class="thumbnail">
                  <img
                    v-if="order.goodsThumbnailUrl"
                    :src="order.goodsThumbnailUrl"
                    alt="商品缩略图"
                    @error="onImageError"
                  />
                  <span v-else>暂无图片</span>
                </div>
              </div>
            </div>
          </div>
        </el-tab-pane>

        <!-- 时间轴标签 -->
        <el-tab-pane label="订单进度" name="timeline">
          <OrderTimeline :order="order" />
        </el-tab-pane>

        <!-- 佣金分析标签 -->
        <el-tab-pane label="佣金分析" name="commission">
          <CommissionAnalysis :order="order" />
        </el-tab-pane>

        <!-- 高级信息标签 -->
        <el-tab-pane label="高级信息" name="advanced">
          <div class="detail-grid">
            <div class="detail-row">
              <div class="detail-item">
                <label>是否新用户:</label>
                <span>{{ order.cpaNew ? '是' : '否' }}</span>
              </div>
              <div class="detail-item">
                <label>是否直接推广:</label>
                <span>{{ order.isDirect ? '是' : '否' }}</span>
              </div>
            </div>

            <div class="detail-row">
              <div class="detail-item">
                <label>CPS等级:</label>
                <span>{{ order.cpsLevel || '-' }}</span>
              </div>
              <div class="detail-item">
                <label>价格比对状态:</label>
                <span>{{ order.priceCompareStatus || '-' }}</span>
              </div>
            </div>

            <div class="detail-row">
              <div class="detail-item">
                <label>活动标签:</label>
                <span>{{ order.activityTags || '-' }}</span>
              </div>
              <div class="detail-item">
                <label>商品分类ID:</label>
                <span>{{ order.catIds || '-' }}</span>
              </div>
            </div>

            <div class="detail-row">
              <div class="detail-item">
                <label>授权ID:</label>
                <span>{{ order.authDuoId || '-' }}</span>
              </div>
              <div class="detail-item">
                <label>直播间ID:</label>
                <span>{{ order.zsDuoId || '-' }}</span>
              </div>
            </div>

            <div class="detail-row">
              <div class="detail-item">
                <label>订单类型:</label>
                <span>{{ getOrderType(order.type) }}</span>
              </div>
              <div class="detail-item">
                <label>补贴类型:</label>
                <span>{{ order.subsidyType || '-' }}</span>
              </div>
            </div>

            <div class="detail-row">
              <div class="detail-item full-width">
                <label>记录创建时间:</label>
                <span>{{ formatDateTime(order.createdAt) }}</span>
              </div>
            </div>

            <div class="detail-row">
              <div class="detail-item full-width">
                <label>记录最后更新:</label>
                <span>{{ formatDateTime(order.updatedAt) }}</span>
              </div>
            </div>

            <div class="detail-row">
              <div class="detail-item full-width">
                <label>数据同步时间:</label>
                <span>{{ formatDateTime(order.syncedAt) }}</span>
              </div>
            </div>
          </div>
        </el-tab-pane>
      </el-tabs>
    </div>

    <template #footer>
      <div class="dialog-footer">
        <el-button @click="handleClose">关闭</el-button>
        <el-button type="primary" @click="handlePrint">打印</el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, watch } from 'vue'
import OrderTimeline from './OrderTimeline.vue'
import CommissionAnalysis from './CommissionAnalysis.vue'

const props = defineProps({
  order: {
    type: Object,
    default: null
  }
})

const emit = defineEmits(['close'])

const isVisible = ref(!!props.order)
const activeTab = ref('basic')

// 监听 order 属性变化
watch(
  () => props.order,
  (newVal) => {
    if (newVal) {
      isVisible.value = true
      activeTab.value = 'basic'
    }
  }
)

// 关闭弹窗
const handleClose = () => {
  isVisible.value = false
  emit('close')
}

// 获取订单状态标签类型
const getStatusTagType = (status) => {
  const statusMap = {
    0: 'info',      // 已支付
    1: 'warning',   // 审核中
    3: 'success',   // 审核成功
    4: 'danger',    // 审核失败
    5: 'success'    // 已结算
  }
  return statusMap[status] || 'info'
}

// 获取订单类型文本
const getOrderType = (type) => {
  const typeMap = {
    1: '推广订单',
    2: '直播间订单'
  }
  return typeMap[type] || '-'
}

// 格式化时间
const formatDateTime = (timestamp) => {
  if (!timestamp) return '-'
  if (typeof timestamp === 'string') {
    return new Date(timestamp).toLocaleString('zh-CN')
  }
  return new Date(timestamp).getTime() > 0
    ? new Date(timestamp).toLocaleString('zh-CN')
    : '-'
}

// 图片加载错误
const onImageError = (e) => {
  e.target.style.display = 'none'
}

// 打印订单
const handlePrint = () => {
  window.print()
}
</script>

<style scoped lang="scss">
.order-detail-container {
  padding: 20px 0;

  .order-tabs {
    :deep(.el-tabs__header) {
      margin-bottom: 20px;
      border-bottom: 2px solid #ebeef5;
    }

    :deep(.el-tabs__nav) {
      display: flex;
      gap: 0;
    }

    :deep(.el-tabs__item) {
      padding: 0 20px;
      height: 40px;
      line-height: 40px;
      font-weight: 500;
      color: #606266;
      border-bottom: 2px solid transparent;
      margin-bottom: -2px;
      cursor: pointer;
      transition: all 0.3s;

      &.is-active {
        color: #409eff;
        border-bottom-color: #409eff;
      }

      &:hover {
        color: #409eff;
      }
    }
  }

  .detail-grid {
    display: flex;
    flex-direction: column;
    gap: 20px;

    .detail-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 30px;

      .detail-item {
        display: flex;
        flex-direction: column;
        gap: 8px;

        &.full-width {
          grid-column: 1 / -1;
        }

        label {
          font-weight: 600;
          color: #606266;
          font-size: 14px;
        }

        span {
          color: #303133;
          font-size: 14px;
          word-break: break-word;
        }

        .amount {
          color: #f56c6c;
          font-weight: 500;
          font-size: 16px;
        }

        .thumbnail {
          display: flex;
          align-items: center;
          gap: 10px;

          img {
            max-width: 100px;
            max-height: 100px;
            border-radius: 4px;
            border: 1px solid #ebeef5;
          }

          span {
            color: #909399;
          }
        }

        :deep(.el-tag) {
          width: fit-content;
        }
      }
    }
  }
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 20px;
  border-top: 1px solid #ebeef5;
}

@media print {
  .dialog-footer {
    display: none;
  }

  :deep(.el-dialog__header) {
    display: none;
  }

  :deep(.el-overlay-dialog) {
    box-shadow: none;
  }

  :deep(.el-dialog) {
    width: 100% !important;
  }
}
</style>
