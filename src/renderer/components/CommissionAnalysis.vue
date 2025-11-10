<template>
  <div class="commission-analysis">
    <!-- 佣金概览卡片 -->
    <div class="commission-cards">
      <div class="card">
        <div class="card-icon" style="background-color: #f0f9ff">
          <span>💰</span>
        </div>
        <div class="card-content">
          <div class="card-label">订单金额</div>
          <div class="card-value">¥{{ order.orderAmount?.toFixed(2) }}</div>
          <div class="card-sub">{{ order.goodsQuantity }} × ¥{{ order.goodsPrice?.toFixed(2) }}</div>
        </div>
      </div>

      <div class="card">
        <div class="card-icon" style="background-color: #fef0f0">
          <span>📊</span>
        </div>
        <div class="card-content">
          <div class="card-label">佣金比例</div>
          <div class="card-value">{{ order.promotionRate || 0 }}‰</div>
          <div class="card-sub">每 1000 元返 {{ order.promotionRate || 0 }} 元</div>
        </div>
      </div>

      <div class="card">
        <div class="card-icon" style="background-color: #f5f7fa">
          <span>💵</span>
        </div>
        <div class="card-content">
          <div class="card-label">推广佣金</div>
          <div class="card-value commission">¥{{ order.promotionAmount?.toFixed(2) }}</div>
          <div class="card-sub">{{ calculateCommissionDescription() }}</div>
        </div>
      </div>

      <div class="card">
        <div class="card-icon" style="background-color: #f0f9ff">
          <span>🎁</span>
        </div>
        <div class="card-content">
          <div class="card-label">平台补贴</div>
          <div class="card-value">¥{{ order.subsidyAmount?.toFixed(2) }}</div>
          <div class="card-sub">{{ order.subsidyType || '无' }}</div>
        </div>
      </div>

      <div class="card">
        <div class="card-icon" style="background-color: #fef0f0">
          <span>✅</span>
        </div>
        <div class="card-content">
          <div class="card-label">实际到账</div>
          <div class="card-value highlight">¥{{ calculateTotalAmount().toFixed(2) }}</div>
          <div class="card-sub">佣金 + 补贴</div>
        </div>
      </div>
    </div>

    <!-- 佣金计算详情 -->
    <div class="calculation-details">
      <h4 class="details-title">佣金计算公式</h4>

      <div class="formula-section">
        <div class="formula-item">
          <div class="formula-label">推广佣金计算:</div>
          <div class="formula-content">
            <div class="formula-step">
              <span class="step-num">1</span>
              <span class="step-text">订单金额 (¥{{ order.orderAmount?.toFixed(2) }})
                × 佣金比例 ({{ order.promotionRate || 0 }}‰)</span>
            </div>
            <div class="formula-step">
              <span class="step-num">2</span>
              <span class="step-text">= ¥{{ order.orderAmount?.toFixed(2) }}
                × {{ (order.promotionRate || 0) / 1000 }}</span>
            </div>
            <div class="formula-step result">
              <span class="step-num">3</span>
              <span class="step-text">= <strong>¥{{ order.promotionAmount?.toFixed(2) }}</strong></span>
            </div>
          </div>
        </div>
      </div>

      <!-- 补贴说明 -->
      <div class="subsidy-section" v-if="order.subsidyAmount > 0">
        <div class="subsidy-title">平台补贴说明</div>
        <div class="subsidy-content">
          <div class="subsidy-item">
            <span class="item-label">补贴类型:</span>
            <span class="item-value">{{ order.subsidyType || '无' }}</span>
          </div>
          <div class="subsidy-item">
            <span class="item-label">补贴金额:</span>
            <span class="item-value highlight">¥{{ order.subsidyAmount?.toFixed(2) }}</span>
          </div>
          <div class="subsidy-item">
            <span class="item-label">补贴来源:</span>
            <span class="item-value">拼多多平台补贴</span>
          </div>
        </div>
      </div>

      <!-- 到账说明 -->
      <div class="settlement-section">
        <div class="settlement-title">结算说明</div>
        <div class="settlement-timeline">
          <div class="timeline-item">
            <div class="timeline-icon">📝</div>
            <div class="timeline-content">
              <div class="timeline-label">1. 订单确认</div>
              <div class="timeline-desc">买家确认收货后，订单进入审核期</div>
            </div>
          </div>
          <div class="timeline-item">
            <div class="timeline-icon">✓</div>
            <div class="timeline-content">
              <div class="timeline-label">2. 审核通过</div>
              <div class="timeline-desc">平台审核通过，订单转为已结算</div>
            </div>
          </div>
          <div class="timeline-item">
            <div class="timeline-icon">🏦</div>
            <div class="timeline-content">
              <div class="timeline-label">3. 资金到账</div>
              <div class="timeline-desc">
                通常在订单结算后的下一个工作日到账
                <br />
                <small>具体时间请查看平台公告</small>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- 订单状态 -->
      <div class="status-section">
        <div class="status-title">当前订单状态</div>
        <div class="status-info">
          <el-alert
            :title="`订单状态: ${order.orderStatusDesc}`"
            :description="getStatusDescription()"
            :type="getStatusAlertType()"
            :closable="false"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  order: {
    type: Object,
    required: true
  }
})

// 计算总到账金额
const calculateTotalAmount = () => {
  const commission = props.order.promotionAmount || 0
  const subsidy = props.order.subsidyAmount || 0
  return commission + subsidy
}

// 佣金描述
const calculateCommissionDescription = () => {
  const rate = props.order.promotionRate || 0
  const amount = props.order.orderAmount || 0
  return `${rate}‰比例, 实收¥${(amount * rate / 1000).toFixed(2)}`
}

// 获取状态描述
const getStatusDescription = () => {
  const status = props.order.orderStatus
  const statusDescMap = {
    0: '订单已支付，等待平台审核。审核通过后佣金将转为已结算状态。',
    1: '订单正在平台审核中，请耐心等待审核结果。',
    3: '订单已通过平台审核，佣金状态转为已结算，将在1-3个工作日到账。',
    4: '订单未通过平台审核，佣金不会到账。请检查订单是否违规。',
    5: '订单已结算，佣金已到账或即将到账。'
  }
  return statusDescMap[status] || '订单处理中，请稍候...'
}

// 获取状态提示类型
const getStatusAlertType = () => {
  const status = props.order.orderStatus
  const typeMap = {
    0: 'warning',   // 已支付
    1: 'info',      // 审核中
    3: 'success',   // 审核成功
    4: 'error',     // 审核失败
    5: 'success'    // 已结算
  }
  return typeMap[status] || 'info'
}
</script>

<style scoped lang="scss">
.commission-analysis {
  padding: 20px 0;

  .commission-cards {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
    gap: 16px;
    margin-bottom: 30px;

    .card {
      display: flex;
      gap: 12px;
      padding: 16px;
      background-color: #f9f9f9;
      border-radius: 4px;
      border: 1px solid #ebeef5;
      transition: all 0.3s;

      &:hover {
        box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
        border-color: #dcdfe6;
      }

      .card-icon {
        width: 50px;
        height: 50px;
        border-radius: 8px;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 24px;
        flex-shrink: 0;
      }

      .card-content {
        flex: 1;
        display: flex;
        flex-direction: column;
        justify-content: center;

        .card-label {
          font-size: 12px;
          color: #909399;
          margin-bottom: 4px;
          font-weight: 500;
        }

        .card-value {
          font-size: 18px;
          font-weight: 600;
          color: #303133;
          margin-bottom: 4px;

          &.commission {
            color: #f56c6c;
          }

          &.highlight {
            color: #67c23a;
          }
        }

        .card-sub {
          font-size: 12px;
          color: #909399;
        }
      }
    }
  }

  .calculation-details {
    background-color: #f5f7fa;
    padding: 20px;
    border-radius: 4px;

    .details-title {
      font-size: 16px;
      font-weight: 600;
      color: #303133;
      margin: 0 0 20px 0;
      padding-bottom: 10px;
      border-bottom: 2px solid #dcdfe6;
    }

    .formula-section {
      margin-bottom: 30px;

      .formula-item {
        background-color: white;
        padding: 16px;
        border-radius: 4px;
        border-left: 4px solid #409eff;

        .formula-label {
          font-weight: 600;
          color: #303133;
          margin-bottom: 12px;
        }

        .formula-content {
          display: flex;
          flex-direction: column;
          gap: 8px;

          .formula-step {
            display: flex;
            align-items: center;
            gap: 12px;
            font-size: 14px;
            color: #606266;

            .step-num {
              display: flex;
              align-items: center;
              justify-content: center;
              width: 24px;
              height: 24px;
              background-color: #409eff;
              color: white;
              border-radius: 50%;
              font-weight: 600;
              font-size: 12px;
              flex-shrink: 0;
            }

            .step-text {
              flex: 1;

              strong {
                color: #f56c6c;
                font-size: 16px;
              }
            }

            &.result {
              background-color: #faf8f6;
              padding: 8px 12px;
              border-radius: 4px;
              margin-top: 4px;

              .step-text {
                color: #303133;
                font-weight: 600;
              }
            }
          }
        }
      }
    }

    .subsidy-section {
      background-color: white;
      padding: 16px;
      border-radius: 4px;
      border-left: 4px solid #67c23a;
      margin-bottom: 20px;

      .subsidy-title {
        font-weight: 600;
        color: #303133;
        margin-bottom: 12px;
        font-size: 14px;
      }

      .subsidy-content {
        display: flex;
        flex-direction: column;
        gap: 8px;

        .subsidy-item {
          display: flex;
          gap: 12px;
          font-size: 13px;

          .item-label {
            color: #606266;
            font-weight: 500;
            width: 80px;
          }

          .item-value {
            color: #303133;
            flex: 1;

            &.highlight {
              color: #67c23a;
              font-weight: 600;
            }
          }
        }
      }
    }

    .settlement-section {
      background-color: white;
      padding: 16px;
      border-radius: 4px;
      border-left: 4px solid #e6a23c;
      margin-bottom: 20px;

      .settlement-title {
        font-weight: 600;
        color: #303133;
        margin-bottom: 16px;
        font-size: 14px;
      }

      .settlement-timeline {
        display: flex;
        flex-direction: column;
        gap: 12px;

        .timeline-item {
          display: flex;
          gap: 12px;

          .timeline-icon {
            font-size: 20px;
            width: 30px;
            flex-shrink: 0;
            text-align: center;
          }

          .timeline-content {
            flex: 1;

            .timeline-label {
              font-weight: 600;
              color: #303133;
              font-size: 13px;
              margin-bottom: 4px;
            }

            .timeline-desc {
              color: #909399;
              font-size: 13px;
              line-height: 1.5;

              small {
                color: #c0c4cc;
                font-size: 12px;
              }
            }
          }
        }
      }
    }

    .status-section {
      background-color: white;
      padding: 16px;
      border-radius: 4px;

      .status-title {
        font-weight: 600;
        color: #303133;
        margin-bottom: 12px;
        font-size: 14px;
      }

      .status-info {
        :deep(.el-alert) {
          padding: 8px 16px;
          border-radius: 4px;

          .el-alert__title {
            font-weight: 600;
          }

          .el-alert__description {
            margin-top: 8px;
            font-size: 13px;
            line-height: 1.6;
          }
        }
      }
    }
  }
}

@media print {
  .commission-analysis {
    .commission-cards {
      .card {
        background-color: #f9f9f9;
        border: 1px solid #dcdfe6;
      }
    }

    .calculation-details {
      background-color: white;
    }
  }
}
</style>
