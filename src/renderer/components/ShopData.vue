<template>
  <div class="shop-data">
    <div class="data-header">
      <div class="date-selector">
        <el-date-picker
          v-model="selectedDate"
          type="date"
          placeholder="选择日期"
          format="YYYY-MM-DD"
          value-format="YYYY-MM-DD"
          @change="loadShopData"
        />
      </div>
      <div class="data-actions">
        <el-button type="primary" @click="loadShopData">
          <el-icon><Refresh /></el-icon>
          刷新数据
        </el-button>
        <el-button @click="exportData">
          <el-icon><Download /></el-icon>
          导出数据
        </el-button>
      </div>
    </div>

    <div class="data-overview">
      <div class="overview-card" v-for="item in overviewData" :key="item.key">
        <div class="overview-icon" :style="{ backgroundColor: item.color }">
          <span>{{ item.icon }}</span>
        </div>
        <div class="overview-content">
          <div class="overview-title">{{ item.title }}</div>
          <div class="overview-value">{{ formatValue(item.value, item.format) }}</div>
        </div>
      </div>
    </div>

    <div class="data-charts">
      <div class="chart-section">
        <h3>销售趋势</h3>
        <div class="chart-placeholder">
          <div class="chart-content">
            <div class="chart-icon">📈</div>
            <div class="chart-text">销售趋势图表</div>
          </div>
        </div>
      </div>

      <div class="chart-section">
        <h3>商品排行</h3>
        <div class="product-ranking">
          <div
            v-for="(product, index) in topProducts"
            :key="product.id"
            class="product-item"
          >
            <div class="product-rank" :class="`rank-${index + 1}`">
              {{ index + 1 }}
            </div>
            <div class="product-info">
              <div class="product-name">{{ product.name }}</div>
              <div class="product-sales">销量: {{ product.sales }}</div>
            </div>
            <div class="product-revenue">
              ¥{{ formatNumber(product.revenue) }}
            </div>
          </div>
        </div>
      </div>
    </div>

    <div class="data-table">
      <h3>详细数据</h3>
      <el-table :data="detailData" style="width: 100%" v-loading="loading">
        <el-table-column prop="date" label="日期" width="120" />
        <el-table-column prop="sales" label="销售额" width="120">
          <template #default="{ row }">
            ¥{{ formatNumber(row.sales) }}
          </template>
        </el-table-column>
        <el-table-column prop="orders" label="订单数" width="100" />
        <el-table-column prop="visitors" label="访客数" width="100" />
        <el-table-column prop="conversion" label="转化率" width="100">
          <template #default="{ row }">
            {{ row.conversion }}%
          </template>
        </el-table-column>
        <el-table-column prop="promotion" label="推广费" width="120">
          <template #default="{ row }">
            ¥{{ formatNumber(row.promotion) }}
          </template>
        </el-table-column>
        <el-table-column prop="roi" label="ROI" width="80">
          <template #default="{ row }">
            {{ row.roi }}
          </template>
        </el-table-column>
        <el-table-column prop="refund" label="退款金额" width="120">
          <template #default="{ row }">
            ¥{{ formatNumber(row.refund) }}
          </template>
        </el-table-column>
        <el-table-column prop="profit" label="利润" width="120">
          <template #default="{ row }">
            <span :class="row.profit >= 0 ? 'profit-positive' : 'profit-negative'">
              ¥{{ formatNumber(row.profit) }}
            </span>
          </template>
        </el-table-column>
      </el-table>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { Refresh, Download } from '@element-plus/icons-vue'

const props = defineProps({
  shop: {
    type: Object,
    required: true
  }
})

const loading = ref(false)
const selectedDate = ref(new Date().toISOString().split('T')[0])

const overviewData = reactive([
  {
    key: 'sales',
    title: '销售额',
    value: 5850.30,
    format: 'currency',
    icon: '💰',
    color: '#1890ff'
  },
  {
    key: 'orders',
    title: '订单数',
    value: 125,
    format: 'number',
    icon: '📦',
    color: '#52c41a'
  },
  {
    key: 'visitors',
    title: '访客数',
    value: 3258,
    format: 'number',
    icon: '👥',
    color: '#722ed1'
  },
  {
    key: 'conversion',
    title: '转化率',
    value: 3.84,
    format: 'percentage',
    icon: '🎯',
    color: '#fa8c16'
  },
  {
    key: 'promotion',
    title: '推广费',
    value: 580.25,
    format: 'currency',
    icon: '📢',
    color: '#faad14'
  },
  {
    key: 'roi',
    title: 'ROI',
    value: 10.08,
    format: 'ratio',
    icon: '📈',
    color: '#13c2c2'
  }
])

const topProducts = reactive([
  { id: 1, name: '夏季新款T恤', sales: 158, revenue: 7850.00 },
  { id: 2, name: '休闲运动鞋', sales: 89, revenue: 12350.00 },
  { id: 3, name: '时尚背包', sales: 67, revenue: 5680.00 },
  { id: 4, name: '防晒霜', sales: 45, revenue: 2250.00 },
  { id: 5, name: '太阳镜', sales: 32, revenue: 2880.00 }
])

const detailData = reactive([
  {
    date: '2024-01-20',
    sales: 5850.30,
    orders: 125,
    visitors: 3258,
    conversion: 3.84,
    promotion: 580.25,
    roi: 10.08,
    refund: 280.50,
    profit: 4989.55
  },
  {
    date: '2024-01-19',
    sales: 4230.80,
    orders: 98,
    visitors: 2856,
    conversion: 3.43,
    promotion: 420.15,
    roi: 10.07,
    refund: 156.30,
    profit: 3654.35
  },
  {
    date: '2024-01-18',
    sales: 6780.90,
    orders: 142,
    visitors: 3689,
    conversion: 3.85,
    promotion: 680.50,
    roi: 9.97,
    refund: 325.60,
    profit: 5774.80
  }
])

watch(() => props.shop, () => {
  if (props.shop) {
    loadShopData()
  }
})

onMounted(() => {
  loadShopData()
})

const loadShopData = async () => {
  if (!props.shop) return

  loading.value = true
  try {
    const response = await window.electronAPI.pddGetShopData({
      shopId: props.shop.shopId,
      dateRange: {
        start: selectedDate.value,
        end: selectedDate.value
      }
    })

    if (response.data) {
      // 更新概览数据
      updateOverviewData(response.data)

      ElMessage.success('店铺数据加载完成')
    }
  } catch (error) {
    console.error('加载店铺数据失败:', error)
    ElMessage.error('加载店铺数据失败')
  } finally {
    loading.value = false
  }
}

const updateOverviewData = (data) => {
  // 根据API返回的数据更新概览
  overviewData[0].value = data.salesAmount || 0
  overviewData[1].value = data.orderCount || 0
  overviewData[2].value = data.visitors || 0
  overviewData[3].value = data.conversionRate || 0
  overviewData[4].value = data.promotionFee || 0
  overviewData[5].value = data.roi || 0
}

const exportData = () => {
  // 导出数据功能
  ElMessage.info('数据导出功能开发中...')
}

const formatValue = (value, format) => {
  switch (format) {
    case 'currency':
      return `¥${formatNumber(value)}`
    case 'number':
      return formatNumber(value)
    case 'percentage':
      return `${value}%`
    case 'ratio':
      return value.toFixed(2)
    default:
      return value
  }
}

const formatNumber = (num) => {
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}
</script>

<style scoped>
.shop-data {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.data-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding-bottom: 16px;
  border-bottom: 1px solid #f0f0f0;
}

.data-actions {
  display: flex;
  gap: 12px;
}

.data-overview {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 16px;
}

.overview-card {
  background: #f8f9fa;
  border-radius: 8px;
  padding: 16px;
  display: flex;
  align-items: center;
  gap: 12px;
}

.overview-icon {
  width: 40px;
  height: 40px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  color: white;
}

.overview-content {
  flex: 1;
}

.overview-title {
  font-size: 12px;
  color: #666;
  margin-bottom: 4px;
}

.overview-value {
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.data-charts {
  display: grid;
  grid-template-columns: 2fr 1fr;
  gap: 20px;
}

.chart-section {
  background: white;
  border-radius: 8px;
  padding: 20px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.chart-section h3 {
  margin: 0 0 20px 0;
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.chart-placeholder {
  height: 250px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.chart-content {
  text-align: center;
  color: #999;
}

.chart-icon {
  font-size: 48px;
  margin-bottom: 12px;
}

.chart-text {
  font-size: 16px;
}

.product-ranking {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.product-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  background: #f8f9fa;
  border-radius: 6px;
}

.product-rank {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  font-weight: bold;
  color: white;
}

.product-rank.rank-1 {
  background: #ffd700;
  color: #333;
}

.product-rank.rank-2 {
  background: #c0c0c0;
  color: #333;
}

.product-rank.rank-3 {
  background: #cd7f32;
  color: white;
}

.product-rank:not(.rank-1):not(.rank-2):not(.rank-3) {
  background: #1890ff;
}

.product-info {
  flex: 1;
}

.product-name {
  font-size: 14px;
  font-weight: 500;
  color: #333;
  margin-bottom: 2px;
}

.product-sales {
  font-size: 12px;
  color: #666;
}

.product-revenue {
  font-size: 14px;
  font-weight: 600;
  color: #52c41a;
}

.data-table {
  background: white;
  border-radius: 8px;
  padding: 20px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.06);
}

.data-table h3 {
  margin: 0 0 20px 0;
  font-size: 16px;
  font-weight: 600;
  color: #333;
}

.profit-positive {
  color: #52c41a;
  font-weight: 600;
}

.profit-negative {
  color: #f5222d;
  font-weight: 600;
}
</style>