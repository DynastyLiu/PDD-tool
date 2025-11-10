<template>
  <div class="shops">
    <div class="shops-header">
      <h2 class="page-title">店铺管理</h2>
      <div class="header-actions">
        <el-dropdown @command="handleAddShopCommand" split-button type="primary">
          <el-icon><Plus /></el-icon>
          添加店铺
          <template #dropdown>
            <el-dropdown-menu>
              <el-dropdown-item command="qr">
                <el-icon><Grid /></el-icon>
                扫码添加
              </el-dropdown-item>
              <el-dropdown-item command="manual">
                <el-icon><EditPen /></el-icon>
                手动添加
              </el-dropdown-item>
            </el-dropdown-menu>
          </template>
        </el-dropdown>
        <el-button @click="refreshShops">
          <el-icon><Refresh /></el-icon>
          刷新
        </el-button>
      </div>
    </div>

    <div class="shops-toolbar">
      <div class="toolbar-left">
        <div class="search-box">
          <el-input
            v-model="searchText"
            placeholder="搜索店铺名称或ID"
            style="width: 300px"
            @input="onSearch"
          >
            <template #prefix>
              <el-icon><Search /></el-icon>
            </template>
          </el-input>
        </div>
        <div class="filter-box">
          <el-select v-model="statusFilter" placeholder="店铺状态" style="width: 120px">
            <el-option label="全部" value="" />
            <el-option label="正常" value="active" />
            <el-option label="异常" value="error" />
            <el-option label="离线" value="offline" />
          </el-select>
        </div>
        <div class="group-filter">
          <el-select v-model="groupFilter" placeholder="选择分组" style="width: 140px" @change="onGroupFilterChange">
            <el-option label="全部分组" value="" />
            <el-option label="未分组" value="ungrouped" />
            <el-option
              v-for="group in groups"
              :key="group.id"
              :label="group.groupName"
              :value="group.id"
            />
          </el-select>
        </div>
      </div>
      <div class="toolbar-right">
        <el-button @click="showGroupManager" type="primary" plain>
          <el-icon><Folder /></el-icon>
          分组管理
        </el-button>
      </div>
    </div>

    <div class="shops-table">
      <el-table
        :data="filteredShops"
        style="width: 100%"
        v-loading="loading"
        @selection-change="handleSelectionChange"
      >
        <el-table-column type="selection" width="55" />
        <el-table-column prop="name" label="店铺名称" min-width="200">
          <template #default="{ row }">
            <div class="shop-info">
              <div class="shop-avatar">
                <span>{{ row.name?.charAt(0) || '店' }}</span>
              </div>
              <div class="shop-details">
                <div class="shop-name">{{ row.name }}</div>
                <div class="shop-id">ID: {{ row.shopId }}</div>
              </div>
            </div>
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="getStatusType(row.status)">
              {{ getStatusText(row.status) }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="group" label="分组" width="120">
          <template #default="{ row }">
            <div class="group-tag" v-if="getShopGroup(row)">
              <span class="group-icon" :style="{ backgroundColor: getShopGroup(row).color }">
                {{ getShopGroup(row).icon || '📁' }}
              </span>
              <span class="group-name">{{ getShopGroup(row).groupName }}</span>
            </div>
            <el-tag v-else type="info" size="small">未分组</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="loginTime" label="登录时间" width="180">
          <template #default="{ row }">
            {{ formatDateTime(row.loginTime) }}
          </template>
        </el-table-column>
        <el-table-column prop="lastSyncTime" label="最后同步" width="180">
          <template #default="{ row }">
            {{ formatDateTime(row.lastSyncTime) }}
          </template>
        </el-table-column>
        <el-table-column prop="todaySales" label="今日销售额" width="120">
          <template #default="{ row }">
            <span class="amount">¥{{ formatNumber(row.todaySales || 0) }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="todayOrders" label="今日订单" width="100">
          <template #default="{ row }">
            {{ row.todayOrders || 0 }}
          </template>
        </el-table-column>
        <el-table-column label="操作" width="420" fixed="right">
          <template #default="{ row }">
            <el-button-group size="small">
              <el-button type="primary" @click="openShopWindow(row)" :loading="row.openingWindow">
                <el-icon><Monitor /></el-icon>
                打开店铺
              </el-button>
              <el-button type="success" @click="viewShopData(row)">
                数据
              </el-button>
              <el-dropdown @command="(command) => handleExportData(command, row)">
                <el-button type="info">
                  导出<el-icon class="el-icon--right"><arrow-down /></el-icon>
                </el-button>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item command="sales">销售数据</el-dropdown-item>
                    <el-dropdown-item command="products">商品数据</el-dropdown-item>
                    <el-dropdown-item command="orders">订单数据</el-dropdown-item>
                    <el-dropdown-item command="all">全部数据</el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
              <el-button type="warning" @click="syncShopData(row)">
                同步
              </el-button>
              <el-button type="danger" @click="deleteShop(row)">
                删除
              </el-button>
            </el-button-group>
          </template>
        </el-table-column>
      </el-table>
    </div>

    <div class="shops-footer">
      <div class="batch-actions">
        <el-button
          type="primary"
          :disabled="selectedShops.length === 0"
          @click="batchSync"
        >
          批量同步 ({{ selectedShops.length }})
        </el-button>
        <el-button
          type="danger"
          :disabled="selectedShops.length === 0"
          @click="batchDelete"
        >
          批量删除
        </el-button>
      </div>
    </div>

    <!-- 添加店铺对话框 -->
    <el-dialog
      v-model="addShopDialogVisible"
      title="添加店铺"
      width="500px"
      :close-on-click-modal="false"
    >
      <div class="add-shop-form">
        <el-form :model="shopForm" label-width="80px">
          <el-form-item label="店铺名称">
            <el-input
              v-model="shopForm.name"
              placeholder="请输入店铺名称"
              required
            />
          </el-form-item>
          <el-form-item label="备注">
            <el-input
              v-model="shopForm.remark"
              type="textarea"
              placeholder="请输入备注信息（可选）"
              :rows="3"
            />
          </el-form-item>
        </el-form>
      </div>
      <template #footer>
        <span class="dialog-footer">
          <el-button @click="addShopDialogVisible = false">取消</el-button>
          <el-button type="primary" @click="confirmAddShop">确认添加</el-button>
        </span>
      </template>
    </el-dialog>

    <!-- 店铺数据对话框 -->
    <el-dialog
      v-model="shopDataDialogVisible"
      :title="`${currentShop?.name} - 店铺数据`"
      width="800px"
      top="5vh"
    >
      <ShopData :shop="currentShop" v-if="currentShop" />
    </el-dialog>

    <!-- 分组管理对话框 -->
    <el-dialog
      v-model="groupManagerDialogVisible"
      title="店铺分组管理"
      width="1200px"
      top="5vh"
      :close-on-click-modal="false"
    >
      <ShopGroupManager
        v-if="groupManagerDialogVisible"
        @group-change="handleGroupChange"
      />
    </el-dialog>

    <!-- 二维码登录对话框 -->
    <QRLoginDialog
      v-model="qrLoginDialogVisible"
      :shop-id="qrLoginShopId"
      :shop-name="qrLoginShopName"
      @login-success="handleQRLoginSuccess"
      @login-error="handleQRLoginError"
      @login-cancel="handleQRLoginCancel"
    />
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Plus, Refresh, Search, ArrowDown, Monitor, Grid, EditPen, Folder } from '@element-plus/icons-vue'
import ShopData from '../components/ShopData.vue'
import QRLoginDialog from '../components/QRLoginDialog.vue'
import ShopGroupManager from '../components/ShopGroupManager.vue'
import operationLogger, {
  logShopCreate,
  logShopUpdate,
  logShopDelete,
  logPddLogin,
  logPddLogout,
  logViewOperation,
  OPERATION_TYPES,
  MODULES
} from '../services/operationLogger'

const loading = ref(false)
const searchText = ref('')
const statusFilter = ref('')
const groupFilter = ref('')
const shops = ref([])
const selectedShops = ref([])
const addShopDialogVisible = ref(false)
const shopDataDialogVisible = ref(false)
const qrLoginDialogVisible = ref(false)
const groupManagerDialogVisible = ref(false)
const qrLoginShopId = ref('')
const qrLoginShopName = ref('')
const currentShop = ref(null)
const groups = ref([])

const shopForm = reactive({
  name: '',
  remark: ''
})

const filteredShops = computed(() => {
  let result = shops.value

  // 搜索过滤
  if (searchText.value) {
    const searchLower = searchText.value.toLowerCase()
    result = result.filter(shop =>
      shop.name?.toLowerCase().includes(searchLower) ||
      shop.shopId?.toLowerCase().includes(searchLower)
    )
  }

  // 状态过滤
  if (statusFilter.value) {
    result = result.filter(shop => shop.status === statusFilter.value)
  }

  // 分组过滤
  if (groupFilter.value) {
    if (groupFilter.value === 'ungrouped') {
      result = result.filter(shop => !shop.groupId)
    } else {
      result = result.filter(shop => shop.groupId === groupFilter.value)
    }
  }

  return result
})

onMounted(() => {
  loadShops()
  loadGroups()

  // 记录页面访问日志
  logViewOperation(MODULES.SHOP, '访问店铺管理页面')
})

const loadShops = async () => {
  loading.value = true
  try {
    const response = await window.electronAPI.pddGetShops()
    if (response.data) {
      shops.value = response.data
    } else {
      shops.value = []
    }
  } catch (error) {
    console.error('加载店铺列表失败:', error)
    ElMessage.error('加载店铺列表失败')
  } finally {
    loading.value = false
  }
}

const onSearch = () => {
  // 搜索逻辑已在computed中实现
}

const handleSelectionChange = (selection) => {
  selectedShops.value = selection
}

// 处理添加店铺命令
const handleAddShopCommand = (command) => {
  if (command === 'qr') {
    showQRLoginDialog()
  } else if (command === 'manual') {
    showAddShopDialog()
  }
}

// 显示二维码登录对话框
const showQRLoginDialog = () => {
  // 生成临时店铺ID用于登录
  qrLoginShopId.value = `shop_${Date.now()}`
  qrLoginShopName.value = '新店铺'
  qrLoginDialogVisible.value = true
}

const showAddShopDialog = () => {
  shopForm.name = ''
  shopForm.remark = ''
  addShopDialogVisible.value = true
}

// 处理QR码登录成功
const handleQRLoginSuccess = async (result) => {
  console.log('QR码登录成功:', result)

  try {
    // 保存店铺信息到数据库
    const shopData = {
      shopId: result.shopId,
      name: result.shopName || '新店铺',
      status: 'active',
      loginTime: new Date(),
      lastSyncTime: new Date(),
      todaySales: 0,
      todayOrders: 0,
      bindStatus: result.bindStatus
    }

    const response = await window.electronAPI.db({
      dbName: 'shops',
      cmd: 'insert',
      data: shopData
    })

    if (response) {
      ElMessage.success('店铺添加成功！')
      // 刷新店铺列表
      await loadShops()

      // 自动打开店铺窗口
      setTimeout(() => {
        const newShop = shops.value.find(s => s.shopId === result.shopId)
        if (newShop) {
          openShopWindow(newShop)
        }
      }, 1000)
    }
  } catch (error) {
    console.error('保存店铺信息失败:', error)
    ElMessage.error('保存店铺信息失败')
  }
}

// 处理QR码登录错误
const handleQRLoginError = (error) => {
  console.error('QR码登录失败:', error)
  ElMessage.error(error.message || 'QR码登录失败')
}

// 处理QR码登录取消
const handleQRLoginCancel = () => {
  console.log('用户取消了QR码登录')
}

const confirmAddShop = async () => {
  if (!shopForm.name.trim()) {
    ElMessage.warning('请输入店铺名称')
    return
  }

  try {
    const response = await window.electronAPI.pddLogin({
      shopName: shopForm.name
    })

    if (response.success) {
      ElMessage.success('店铺添加成功，请在新窗口中完成登录')
      addShopDialogVisible.value = false

      // 刷新店铺列表
      setTimeout(() => {
        loadShops()
      }, 2000)
    } else {
      ElMessage.error(response.error?.message || '添加店铺失败')
    }
  } catch (error) {
    console.error('添加店铺失败:', error)
    ElMessage.error('添加店铺失败')
  }
}

const viewShopData = (shop) => {
  currentShop.value = shop
  shopDataDialogVisible.value = true
}

const openShopWindow = async (shop) => {
  try {
    // 设置加载状态
    const shopIndex = shops.value.findIndex(s => s._id === shop._id)
    if (shopIndex !== -1) {
      shops.value[shopIndex].openingWindow = true
    }

    const response = await window.electronAPI.shopWindowCreate({
      shopId: shop._id || shop.shopId,
      shopName: shop.name
    })

    if (response.success) {
      ElMessage.success(`${shop.name} 店铺窗口已打开`)

      if (!response.existed) {
        ElMessage.info('请在新窗口中完成二维码登录')
      }
    } else {
      ElMessage.error(response.error || '打开店铺窗口失败')
    }
  } catch (error) {
    console.error('打开店铺窗口失败:', error)
    ElMessage.error('打开店铺窗口失败')
  } finally {
    // 清除加载状态
    const shopIndex = shops.value.findIndex(s => s._id === shop._id)
    if (shopIndex !== -1) {
      shops.value[shopIndex].openingWindow = false
    }
  }
}

const syncShopData = async (shop) => {
  try {
    ElMessage.info(`正在同步 ${shop.name} 的数据...`)

    const response = await window.electronAPI.pddSyncShop({
      shopId: shop._id,
      dataType: 'basic',
      dateRange: {
        start: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 7天前
        end: new Date().toISOString().split('T')[0] // 今天
      }
    })

    if (response.success) {
      // 更新最后同步时间
      const shopIndex = shops.value.findIndex(s => s._id === shop._id)
      if (shopIndex !== -1) {
        shops.value[shopIndex].lastSyncTime = new Date()

        // 更新销售数据（如果返回了相关数据）
        if (response.data && response.data.sales) {
          shops.value[shopIndex].todaySales = response.data.sales.todaySales || 0
          shops.value[shopIndex].todayOrders = response.data.sales.todayOrders || 0
        }
      }

      ElMessage.success('数据同步完成')
    } else {
      ElMessage.error(response.error?.message || '同步失败')
    }
  } catch (error) {
    console.error('同步数据失败:', error)
    ElMessage.error('同步数据失败')
  }
}

const deleteShop = async (shop) => {
  try {
    await ElMessageBox.confirm(
      `确定要删除店铺 "${shop.name}" 吗？此操作不可恢复。`,
      '确认删除',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )

    // 首先调用PDD API取消用户消息服务
    ElMessage.info('正在取消消息服务...')

    let apiCallSucceeded = true
    try {
      const pddResponse = await window.electronAPI.invoke('pdd_cancel_user_message', {
        owner_id: shop.mallId || shop.shopId || shop._id
      })

      if (!pddResponse.success) {
        console.warn('PDD API取消消息服务失败:', pddResponse.error)
        // 如果API调用失败但继续删除（因为这可能是授权问题）
        ElMessage.warning(`PDD消息服务取消失败: ${pddResponse.error}，但继续本地删除`)
        apiCallSucceeded = false
      } else {
        console.log('PDD API取消消息服务成功:', pddResponse.data)
      }
    } catch (apiError) {
      console.error('调用PDD API失败:', apiError)
      // 如果API调用异常，继续删除本地数据
      ElMessage.warning('PDD API调用失败，但继续本地删除')
      apiCallSucceeded = false
    }

    // 然后删除本地数据库记录
    const response = await window.electronAPI.db({
      dbName: 'shops',
      cmd: 'delete',
      id: shop._id
    })

    if (response !== undefined) {
      shops.value = shops.value.filter(s => s._id !== shop._id)

      if (apiCallSucceeded) {
        ElMessage.success('店铺删除成功（消息服务已取消）')
      } else {
        ElMessage.success('店铺已从本地删除（消息服务取消失败，请稍后手动处理）')
      }

      // 记录操作日志
      await logShopDelete(shop, {
        shopId: shop._id,
        shopName: shop.name,
        shopType: shop.type || 'unknown',
        apiCallSucceeded: apiCallSucceeded
      })
    }
  } catch (error) {
    if (error !== 'cancel') {
      console.error('删除店铺失败:', error)
      ElMessage.error('删除店铺失败')

      // 记录失败日志
      await operationLogger.logFailed(
        OPERATION_TYPES.DELETE,
        MODULES.SHOP,
        `删除店铺 "${shop.name}" 失败`,
        error.message
      )
    }
  }
}

const batchSync = async () => {
  try {
    ElMessage.info(`正在同步 ${selectedShops.value.length} 个店铺的数据...`)

    for (const shop of selectedShops.value) {
      await syncShopData(shop)
    }

    ElMessage.success('批量同步完成')
    selectedShops.value = []
  } catch (error) {
    console.error('批量同步失败:', error)
    ElMessage.error('批量同步失败')
  }
}

const batchDelete = async () => {
  try {
    await ElMessageBox.confirm(
      `确定要删除选中的 ${selectedShops.value.length} 个店铺吗？此操作不可恢复。`,
      '确认批量删除',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )

    let successCount = 0
    let failureCount = 0
    const shopsToDelete = [...selectedShops.value]

    for (const shop of shopsToDelete) {
      try {
        // 首先调用PDD API取消用户消息服务
        try {
          const pddResponse = await window.electronAPI.invoke('pdd_cancel_user_message', {
            owner_id: shop.mallId || shop.shopId || shop._id
          })

          if (!pddResponse.success) {
            console.warn(`店铺 ${shop.name} PDD消息服务取消失败:`, pddResponse.error)
          }
        } catch (apiError) {
          console.error(`店铺 ${shop.name} PDD API调用失败:`, apiError)
        }

        // 然后删除本地数据库记录
        await window.electronAPI.db({
          dbName: 'shops',
          cmd: 'delete',
          id: shop._id
        })

        successCount++
      } catch (error) {
        console.error(`删除店铺 ${shop.name} 失败:`, error)
        failureCount++
      }
    }

    // 更新店铺列表
    shops.value = shops.value.filter(shop =>
      !shopsToDelete.some(deleted => deleted._id === shop._id)
    )

    selectedShops.value = []

    if (failureCount === 0) {
      ElMessage.success(`批量删除成功（${successCount}个店铺）`)
    } else {
      ElMessage.warning(
        `批量删除完成：${successCount}个成功，${failureCount}个失败`
      )
    }
  } catch (error) {
    if (error !== 'cancel') {
      console.error('批量删除失败:', error)
      ElMessage.error('批量删除失败')
    }
  }
}

const refreshShops = () => {
  loadShops()

  // 记录刷新操作日志
  logViewOperation(MODULES.SHOP, '刷新店铺列表')
}

const getStatusType = (status) => {
  const typeMap = {
    active: 'success',
    error: 'danger',
    offline: 'warning'
  }
  return typeMap[status] || 'info'
}

const getStatusText = (status) => {
  const textMap = {
    active: '正常',
    error: '异常',
    offline: '离线'
  }
  return textMap[status] || '未知'
}

const formatDateTime = (dateTime) => {
  if (!dateTime) return '-'
  return new Date(dateTime).toLocaleString('zh-CN')
}

const formatNumber = (num) => {
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

// 数据导出功能
const handleExportData = async (exportType, shop) => {
  try {
    ElMessage.info(`正在导出 ${shop.name} 的${getExportTypeName(exportType)}...`)

    const response = await window.electronAPI.pddExportData({
      shopId: shop._id,
      exportType,
      dateRange: {
        start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 30天前
        end: new Date().toISOString().split('T')[0] // 今天
      }
    })

    if (response.success) {
      // 触发文件下载
      const downloadUrl = response.data.downloadUrl
      const link = document.createElement('a')
      link.href = downloadUrl
      link.download = `${shop.name}_${getExportTypeName(exportType)}_${new Date().toISOString().split('T')[0]}.xlsx`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)

      ElMessage.success(`${getExportTypeName(exportType)}导出成功`)
    } else {
      ElMessage.error(response.error?.message || '导出失败')
    }
  } catch (error) {
    console.error('导出数据失败:', error)
    ElMessage.error('导出数据失败')
  }
}

// 下载店铺报表
const downloadShopReport = async (shop) => {
  try {
    ElMessage.info(`正在生成 ${shop.name} 的综合报表...`)

    const response = await window.electronAPI.pddGenerateReport({
      shopId: shop._id,
      reportType: 'comprehensive',
      dateRange: {
        start: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        end: new Date().toISOString().split('T')[0]
      }
    })

    if (response.success) {
      const downloadUrl = response.data.downloadUrl
      const link = document.createElement('a')
      link.href = downloadUrl
      link.download = `${shop.name}_综合报表_${new Date().toISOString().split('T')[0]}.pdf`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)

      ElMessage.success('报表生成成功')
    } else {
      ElMessage.error(response.error?.message || '报表生成失败')
    }
  } catch (error) {
    console.error('生成报表失败:', error)
    ElMessage.error('生成报表失败')
  }
}

const getExportTypeName = (exportType) => {
  const typeMap = {
    sales: '销售数据',
    products: '商品数据',
    orders: '订单数据',
    all: '全部数据'
  }
  return typeMap[exportType] || '数据'
}

// 分组相关方法
const loadGroups = async () => {
  try {
    const response = await window.electronAPI.shopGroupGetAll()
    if (response.success) {
      groups.value = response.data || []
    }
  } catch (error) {
    console.error('加载分组失败:', error)
  }
}

const showGroupManager = () => {
  groupManagerDialogVisible.value = true
}

const handleGroupChange = () => {
  loadGroups()
  loadShops()
}

const onGroupFilterChange = () => {
  // 分组过滤逻辑已在computed中实现
}

const getShopGroup = (shop) => {
  if (!shop.groupId) return null
  return groups.value.find(group => group.id === shop.groupId)
}
</script>

<style scoped>
.shops {
  display: flex;
  flex-direction: column;
  gap: 20px;
  height: 100%;
}

.shops-header {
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

.shops-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
}

.toolbar-left {
  display: flex;
  gap: 16px;
  align-items: center;
}

.toolbar-right {
  display: flex;
  gap: 12px;
  align-items: center;
}

.shops-table {
  flex: 1;
  background: white;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.05);
  border: 1px solid #f0f0f0;
}

.shop-info {
  display: flex;
  align-items: center;
  gap: 12px;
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

.shop-details {
  display: flex;
  flex-direction: column;
}

.shop-name {
  font-size: 14px;
  font-weight: 500;
  color: #333;
}

.shop-id {
  font-size: 12px;
  color: #999;
}

.amount {
  font-weight: 600;
  color: #52c41a;
}

.shops-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 0;
}

.add-shop-form {
  padding: 20px 0;
}

.dialog-footer {
  display: flex;
  gap: 12px;
}

.group-tag {
  display: flex;
  align-items: center;
  gap: 6px;
}

.group-icon {
  width: 20px;
  height: 20px;
  border-radius: 4px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
  color: white;
}

.group-name {
  font-size: 12px;
  color: #666;
}
</style>
