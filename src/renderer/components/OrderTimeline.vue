<template>
  <div class="order-timeline">
    <div class="timeline-container">
      <div v-for="(step, index) in timelineSteps" :key="index" class="timeline-step">
        <!-- 步骤圆点 -->
        <div
          class="step-node"
          :class="{
            completed: step.completed,
            current: step.current,
            failed: step.failed
          }"
        >
          <el-icon class="step-icon">
            <component :is="step.icon" />
          </el-icon>
        </div>

        <!-- 连接线 -->
        <div
          v-if="index < timelineSteps.length - 1"
          class="step-connector"
          :class="{ completed: step.completed }"
        />

        <!-- 步骤信息 -->
        <div class="step-info">
          <div class="step-title">{{ step.title }}</div>
          <div class="step-description">{{ step.description }}</div>
          <div v-if="step.time" class="step-time">
            {{ formatDateTime(step.time) }}
          </div>
          <div v-if="step.failReason" class="step-fail-reason">
            失败原因: {{ step.failReason }}
          </div>
        </div>
      </div>
    </div>

    <!-- 订单统计信息 -->
    <div class="order-statistics">
      <div class="stat-item">
        <span class="stat-label">订单状态:</span>
        <span class="stat-value">{{ order.orderStatusDesc }}</span>
      </div>
      <div class="stat-item">
        <span class="stat-label">创建时间:</span>
        <span class="stat-value">{{ formatDateTime(order.orderCreateTime) }}</span>
      </div>
      <div class="stat-item">
        <span class="stat-label">最后更新:</span>
        <span class="stat-value">{{ formatDateTime(order.orderModifyAt) }}</span>
      </div>
    </div>

    <!-- 订单详细进度 -->
    <div class="timeline-details">
      <el-collapse accordion>
        <el-collapse-item title="订单流转详情" name="details">
          <div class="details-content">
            <table class="details-table">
              <tr v-if="order.orderPayTime">
                <td class="label">支付时间:</td>
                <td>{{ formatDateTime(order.orderPayTime) }}</td>
                <td class="duration" v-if="order.orderCreateTime && order.orderPayTime">
                  <span class="time-diff">{{ getTimeDifference(order.orderCreateTime, order.orderPayTime) }}</span>
                </td>
              </tr>
              <tr v-if="order.orderReceiveTime">
                <td class="label">收货时间:</td>
                <td>{{ formatDateTime(order.orderReceiveTime) }}</td>
                <td class="duration" v-if="order.orderPayTime && order.orderReceiveTime">
                  <span class="time-diff">{{ getTimeDifference(order.orderPayTime, order.orderReceiveTime) }}</span>
                </td>
              </tr>
              <tr v-if="order.orderSettleTime">
                <td class="label">结算时间:</td>
                <td>{{ formatDateTime(order.orderSettleTime) }}</td>
                <td class="duration" v-if="order.orderReceiveTime && order.orderSettleTime">
                  <span class="time-diff">{{ getTimeDifference(order.orderReceiveTime, order.orderSettleTime) }}</span>
                </td>
              </tr>
              <tr>
                <td class="label">总耗时:</td>
                <td colspan="2">
                  {{ calculateTotalDuration() }}
                </td>
              </tr>
            </table>
          </div>
        </el-collapse-item>
      </el-collapse>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import {
  Check,
  Clock,
  Loading,
  Document,
  SuccessFilled,
  CircleCheckFilled,
  Close
} from '@element-plus/icons-vue'

const props = defineProps({
  order: {
    type: Object,
    required: true
  }
})

// 计算时间轴步骤
const timelineSteps = computed(() => {
  const status = props.order.orderStatus
  const steps = [
    {
      title: '订单已下单',
      description: '订单成功创建',
      time: props.order.orderCreateTime,
      completed: true,
      icon: 'Document'
    },
    {
      title: '订单已支付',
      description: '买家已支付订单',
      time: props.order.orderPayTime,
      completed: [3, 4, 5].includes(status),
      current: status === 0,
      icon: 'SuccessFilled'
    },
    {
      title: '订单审核',
      description: status === 4 ? '审核失败' : '审核中',
      time: null,
      completed: [3, 5].includes(status),
      current: status === 1,
      failed: status === 4,
      failReason: status === 4 ? '订单未通过平台审核' : null,
      icon: status === 4 ? 'Close' : 'Clock'
    },
    {
      title: '订单已收货',
      description: '买家已收货',
      time: props.order.orderReceiveTime,
      completed: [3, 5].includes(status),
      icon: 'Check'
    },
    {
      title: '佣金已结算',
      description: '佣金到账',
      time: props.order.orderSettleTime,
      completed: status === 5,
      current: false,
      icon: 'CircleCheckFilled'
    }
  ]

  return steps
})

// 格式化时间
const formatDateTime = (timestamp) => {
  if (!timestamp) return '-'
  if (typeof timestamp === 'string') {
    return new Date(timestamp).toLocaleString('zh-CN')
  }
  if (typeof timestamp === 'number' && timestamp > 0) {
    return new Date(timestamp * 1000).toLocaleString('zh-CN')
  }
  return '-'
}

// 计算两个时间戳之间的差值
const getTimeDifference = (startTime, endTime) => {
  if (!startTime || !endTime) return '-'

  let startTimestamp = startTime
  let endTimestamp = endTime

  if (typeof startTime === 'string') {
    startTimestamp = new Date(startTime).getTime() / 1000
  }
  if (typeof endTime === 'string') {
    endTimestamp = new Date(endTime).getTime() / 1000
  }

  const diff = Math.abs(endTimestamp - startTimestamp)
  const days = Math.floor(diff / 86400)
  const hours = Math.floor((diff % 86400) / 3600)
  const minutes = Math.floor((diff % 3600) / 60)

  if (days > 0) {
    return `${days}天${hours}小时`
  } else if (hours > 0) {
    return `${hours}小时${minutes}分钟`
  } else {
    return `${minutes}分钟`
  }
}

// 计算总耗时
const calculateTotalDuration = () => {
  const createTime = props.order.orderCreateTime
  const endTime = props.order.orderSettleTime || props.order.orderReceiveTime || props.order.orderPayTime || null

  if (!createTime || !endTime) {
    return '-'
  }

  let startTimestamp = createTime
  let endTimestamp = endTime

  if (typeof createTime === 'string') {
    startTimestamp = new Date(createTime).getTime() / 1000
  }
  if (typeof endTime === 'string') {
    endTimestamp = new Date(endTime).getTime() / 1000
  }

  const diff = Math.abs(endTimestamp - startTimestamp)
  const days = Math.floor(diff / 86400)
  const hours = Math.floor((diff % 86400) / 3600)
  const minutes = Math.floor((diff % 3600) / 60)

  if (days > 0) {
    return `${days}天${hours}小时${minutes}分钟`
  } else if (hours > 0) {
    return `${hours}小时${minutes}分钟`
  } else {
    return `${minutes}分钟`
  }
}
</script>

<style scoped lang="scss">
.order-timeline {
  padding: 20px 0;

  .timeline-container {
    position: relative;
    padding: 20px 0;

    .timeline-step {
      display: flex;
      align-items: flex-start;
      gap: 20px;
      margin-bottom: 30px;
      position: relative;

      .step-node {
        position: relative;
        width: 40px;
        height: 40px;
        border-radius: 50%;
        background-color: #f0f0f0;
        border: 2px solid #dcdfe6;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
        transition: all 0.3s;

        .step-icon {
          font-size: 20px;
          color: #909399;
        }

        &.completed {
          background-color: #f0f9ff;
          border-color: #409eff;

          .step-icon {
            color: #409eff;
          }
        }

        &.current {
          background-color: #409eff;
          border-color: #409eff;
          animation: pulse 2s infinite;

          .step-icon {
            color: white;
          }
        }

        &.failed {
          background-color: #fef0f0;
          border-color: #f56c6c;

          .step-icon {
            color: #f56c6c;
          }
        }
      }

      .step-connector {
        position: absolute;
        left: 19px;
        top: 40px;
        width: 2px;
        height: 50px;
        background-color: #dcdfe6;
        transition: all 0.3s;

        &.completed {
          background-color: #409eff;
        }
      }

      .step-info {
        flex: 1;
        padding-top: 5px;

        .step-title {
          font-weight: 600;
          color: #303133;
          font-size: 16px;
          margin-bottom: 4px;
        }

        .step-description {
          color: #606266;
          font-size: 14px;
          margin-bottom: 8px;
        }

        .step-time {
          color: #909399;
          font-size: 13px;
          margin-bottom: 4px;
        }

        .step-fail-reason {
          color: #f56c6c;
          font-size: 13px;
          padding: 8px 12px;
          background-color: #fef0f0;
          border-radius: 4px;
          margin-top: 8px;
        }
      }
    }
  }

  .order-statistics {
    background-color: #f5f7fa;
    padding: 20px;
    border-radius: 4px;
    margin-top: 30px;
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 20px;

    .stat-item {
      display: flex;
      flex-direction: column;
      gap: 8px;

      .stat-label {
        font-weight: 600;
        color: #606266;
        font-size: 13px;
      }

      .stat-value {
        color: #303133;
        font-size: 14px;
        font-weight: 500;
      }
    }
  }

  .timeline-details {
    margin-top: 20px;

    :deep(.el-collapse) {
      border: 1px solid #ebeef5;
      border-radius: 4px;
    }

    :deep(.el-collapse-item__header) {
      padding: 0 20px;
      height: 48px;
      line-height: 48px;
      background-color: #f5f7fa;
      font-weight: 600;
      color: #606266;
    }

    :deep(.el-collapse-item__content) {
      padding: 20px;
    }

    .details-content {
      .details-table {
        width: 100%;
        border-collapse: collapse;

        tr {
          border-bottom: 1px solid #ebeef5;

          &:last-child {
            border-bottom: none;
          }

          td {
            padding: 12px 0;
            font-size: 14px;

            &.label {
              font-weight: 600;
              color: #606266;
              width: 100px;
            }

            &.duration {
              text-align: right;
              color: #909399;
              width: 120px;

              .time-diff {
                background-color: #f5f7fa;
                padding: 4px 8px;
                border-radius: 4px;
                font-size: 13px;
              }
            }
          }
        }
      }
    }
  }
}

@keyframes pulse {
  0% {
    box-shadow: 0 0 0 0 rgba(64, 158, 255, 0.7);
  }
  70% {
    box-shadow: 0 0 0 10px rgba(64, 158, 255, 0);
  }
  100% {
    box-shadow: 0 0 0 0 rgba(64, 158, 255, 0);
  }
}

@media print {
  .timeline-details {
    display: none;
  }
}
</style>
