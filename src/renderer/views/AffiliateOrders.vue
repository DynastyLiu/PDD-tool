<template>
  <div class="affiliate-orders">
    <!-- 页面标题 -->
    <div class="page-header">
      <h2 class="page-title">推广订单</h2>
      <div class="header-actions">
        <el-button type="primary" @click="handleExport" :loading="exporting">
          <el-icon><Download /></el-icon>
          导出数据
        </el-button>
        <el-button @click="refreshData">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
      </div>
    </div>

    <!-- 搜索和筛选区域 -->
    <div class="filter-section">
      <div class="filter-row">
        <div class="filter-item">
          <label>搜索:</label>
          <el-input
            v-model="searchKeyword"
            placeholder="搜索订单号、商品名、商户名"
            clearable
            @keyup.enter="handleSearch"
          >
            <template #suffix>
              <el-icon class="is-clickable" @click="handleSearch">
                <Search />
              </el-icon>
            </template>
          </el-input>
        </div>

        <div class="filter-item">
          <label>订单状态:</label>
          <el-select v-model="filterStatus" placeholder="选择状态" clearable @change="refreshData">
            <el-option label="全部" value="" />
            <el-option label="已支付" :value="0" />
            <el-option label="审核中" :value="1" />
            <el-option label="审核成功" :value="3" />
            <el-option label="审核失败" :value="4" />
            <el-option label="已结算" :value="5" />
          </el-select>
        </div>

        <div class="filter-item">
          <label>时间范围:</label>
          <el-date-picker
            v-model="dateRange"
            type="daterange"
            range-separator="至"
            start-placeholder="开始日期"
            end-placeholder="结束日期"
            format="YYYY-MM-DD"
            value-format="YYYY-MM-DD"
            @change="refreshData"
          />
        </div>

        <div class="filter-item">
          <label>佣金范围:</label>
          <el-input-number
            v-model="minCommission"
            placeholder="最小佣金"
            :min="0"
            :step="0.01"
            @change="refreshData"
          />
          <span class="separator">-</span>
          <el-input-number
            v-model="maxCommission"
            placeholder="最大佣金"
            :min="0"
            :step="0.01"
            @change="refreshData"
          />
        </div>
      </div>

      <div class="filter-row">
        <div class="filter-item">
          <label>排序:</label>
          <el-select v-model="sortBy" placeholder="选择排序字段" @change="refreshData">
            <el-option label="最近修改" value="updatedAt" />
            <el-option label="创建时间" value="order_create_time" />
            <el-option label="佣金金额" value="promotion_amount" />
            <el-option label="订单金额" value="order_amount" />
          </el-select>
        </div>

        <div class="filter-item">
          <el-select v-model="sortOrder" placeholder="排序顺序" @change="refreshData">
            <el-option label="降序" value="desc" />
            <el-option label="升序" value="asc" />
          </el-select>
        </div>
      </div>
    </div>

    <!-- 订单表格 -->
    <div class="orders-table-section">
      <el-table
        :data="ordersList"
        stripe
        style="width: 100%"
        :loading="loading"
        row-key="_id"
        @row-click="handleRowClick"
      >
        <el-table-column prop="orderSn" label="订单号" width="140" />
        <el-table-column prop="goodsName" label="商品名称" min-width="200" />
        <el-table-column prop="mallName" label="商户" width="120" />
        <el-table-column prop="orderAmount" label="订单金额" width="100" align="right">
          <template #default="scope">¥{{ scope.row.orderAmount?.toFixed(2) }}</template>
        </el-table-column>
        <el-table-column prop="promotionAmount" label="佣金" width="100" align="right">
          <template #default="scope">
            <span class="commission-value">¥{{ scope.row.promotionAmount?.toFixed(2) }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="orderStatusDesc" label="状态" width="100">
          <template #default="scope">
            <el-tag :type="getStatusTagType(scope.row.orderStatus)">
              {{ scope.row.orderStatusDesc }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="orderCreateTime" label="下单时间" width="180">
          <template #default="scope">
            {{ formatDateTime(scope.row.orderCreateTime) }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="120" fixed="right">
          <template #default="scope">
            <el-button link type="primary" @click="handleViewDetail(scope.row)">
              查看详情
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <!-- 分页 -->
      <div class="pagination-section">
        <el-pagination
          v-model:current-page="currentPage"
          v-model:page-size="pageSize"
          :page-sizes="[10, 20, 50, 100]"
          :total="totalOrders"
          layout="total, sizes, prev, pager, next, jumper"
          @change="refreshData"
        />
      </div>
    </div>

    <!-- 订单详情弹窗 -->
    <OrderDetailModal
      v-if="selectedOrder"
      :order="selectedOrder"
      @close="selectedOrder = null"
    />
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Download, Refresh, Search } from '@element-plus/icons-vue'
import OrderDetailModal from '../components/OrderDetailModal.vue'

// 数据状态
const loading = ref(false)
const exporting = ref(false)
const ordersList = ref([])
const totalOrders = ref(0)
const selectedOrder = ref(null)

// 分页
const currentPage = ref(1)
const pageSize = ref(20)

// 搜索和筛选
const searchKeyword = ref('')
const filterStatus = ref('')
const dateRange = ref([])
const minCommission = ref(null)
const maxCommission = ref(null)

// 排序
const sortBy = ref('updatedAt')
const sortOrder = ref('desc')

// 获取订单列表
const fetchOrdersList = async () => {
  loading.value = true
  try {
    // 构建查询参数
    const queryParams = {
      page: currentPage.value,
      pageSize: pageSize.value,
      sortBy: sortBy.value,
      sortOrder: sortOrder.value
    }

    // 添加可选的筛选条件
    if (filterStatus.value !== '') {
      queryParams.status = Number(filterStatus.value)
    }

    if (dateRange.value && dateRange.value.length === 2) {
      const [startDate, endDate] = dateRange.value
      queryParams.startTime = Math.floor(new Date(startDate).getTime() / 1000)
      queryParams.endTime = Math.floor(new Date(endDate).getTime() / 1000)
    }

    if (minCommission.value !== null && minCommission.value >= 0) {
      queryParams.minCommission = Math.round(minCommission.value * 100)
    }

    if (maxCommission.value !== null && maxCommission.value >= 0) {
      queryParams.maxCommission = Math.round(maxCommission.value * 100)
    }

    const result = await window.ipc.invoke('pdd_affiliate_orders_query', queryParams)

    if (result.success) {
      ordersList.value = result.orders || []
      totalOrders.value = result.total || 0
    } else {
      ElMessage.error(result.errors?.[0] || '查询订单失败')
    }
  } catch (error) {
    ElMessage.error(error.message || '查询订单失败')
    console.error('查询订单出错:', error)
  } finally {
    loading.value = false
  }
}

// 搜索订单
const handleSearch = async () => {
  if (!searchKeyword.value.trim()) {
    ElMessage.warning('请输入搜索关键词')
    return
  }

  loading.value = true
  try {
    const result = await window.ipc.invoke('pdd_affiliate_orders_search', {
      keyword: searchKeyword.value,
      page: 1,
      pageSize: pageSize.value
    })

    if (result.success) {
      ordersList.value = result.orders || []
      totalOrders.value = result.total || 0
      currentPage.value = 1
      ElMessage.success(`搜索到 ${result.total} 条订单`)
    } else {
      ElMessage.error(result.errors?.[0] || '搜索失败')
    }
  } catch (error) {
    ElMessage.error(error.message || '搜索失败')
    console.error('搜索订单出错:', error)
  } finally {
    loading.value = false
  }
}

// 刷新数据
const refreshData = () => {
  currentPage.value = 1
  fetchOrdersList()
}

// 查看详情
const handleViewDetail = (order) => {
  selectedOrder.value = order
}

// 导出数据
const handleExport = async () => {
  ElMessageBox.confirm('确定要导出当前筛选条件下的所有订单数据吗？', '确认导出', {
    confirmButtonText: '确定',
    cancelButtonText: '取消',
    type: 'warning'
  }).then(async () => {
    exporting.value = true
    try {
      const exportParams = {}

      if (filterStatus.value !== '') {
        exportParams.status = Number(filterStatus.value)
      }

      if (dateRange.value && dateRange.value.length === 2) {
        const [startDate, endDate] = dateRange.value
        exportParams.startTime = Math.floor(new Date(startDate).getTime() / 1000)
        exportParams.endTime = Math.floor(new Date(endDate).getTime() / 1000)
      }

      const result = await window.ipc.invoke('pdd_affiliate_orders_export', exportParams)

      if (result.success && result.csvData) {
        // 创建 Blob 和下载链接
        const blob = new Blob([result.csvData], { type: 'text/csv;charset=utf-8' })
        const link = document.createElement('a')
        const url = URL.createObjectURL(blob)
        link.href = url
        link.download = `affiliate-orders-${new Date().toISOString().split('T')[0]}.csv`
        document.body.appendChild(link)
        link.click()
        document.body.removeChild(link)
        URL.revokeObjectURL(url)
        ElMessage.success('导出成功')
      } else {
        ElMessage.error(result.errors?.[0] || '导出失败')
      }
    } catch (error) {
      ElMessage.error(error.message || '导出失败')
      console.error('导出订单出错:', error)
    } finally {
      exporting.value = false
    }
  }).catch(() => {
    // 用户点击了取消
  })
}

// 获取状态标签类型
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

// 格式化时间
const formatDateTime = (timestamp) => {
  if (!timestamp) return '-'
  if (typeof timestamp === 'string') {
    return new Date(timestamp).toLocaleString('zh-CN')
  }
  return new Date(timestamp * 1000).toLocaleString('zh-CN')
}

// 生命周期
onMounted(() => {
  fetchOrdersList()
})
</script>

<style scoped lang="scss">
.affiliate-orders {
  padding: 20px;
  background-color: #f5f7fa;
  min-height: 100vh;

  .page-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 20px;

    .page-title {
      font-size: 24px;
      font-weight: bold;
      color: #333;
      margin: 0;
    }

    .header-actions {
      display: flex;
      gap: 10px;
    }
  }

  .filter-section {
    background-color: white;
    padding: 20px;
    border-radius: 4px;
    margin-bottom: 20px;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);

    .filter-row {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
      gap: 16px;
      margin-bottom: 16px;

      &:last-child {
        margin-bottom: 0;
      }
    }

    .filter-item {
      display: flex;
      align-items: center;
      gap: 8px;

      label {
        font-weight: 500;
        color: #666;
        white-space: nowrap;
        width: 80px;
      }

      :deep(.el-input),
      :deep(.el-select),
      :deep(.el-date-picker),
      :deep(.el-input-number) {
        flex: 1;
      }

      .separator {
        margin: 0 8px;
        color: #999;
      }
    }
  }

  .orders-table-section {
    background-color: white;
    padding: 20px;
    border-radius: 4px;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);

    :deep(.el-table) {
      font-size: 14px;

      .commission-value {
        color: #f56c6c;
        font-weight: 500;
      }

      thead tr {
        background-color: #f5f7fa;

        th {
          background-color: #f5f7fa;
          font-weight: 600;
          color: #333;
          border-bottom: 1px solid #dcdfe6;
        }
      }

      tbody tr {
        cursor: pointer;
        transition: background-color 0.2s;

        &:hover {
          background-color: #f5f7fa;
        }

        td {
          border-bottom: 1px solid #ebeef5;
        }
      }
    }
  }

  .pagination-section {
    margin-top: 20px;
    display: flex;
    justify-content: flex-end;

    :deep(.el-pagination) {
      justify-content: flex-end;
    }
  }
}
</style>
