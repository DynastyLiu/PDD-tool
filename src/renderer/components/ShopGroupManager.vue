<template>
  <div class="shop-group-manager">
    <div class="group-header">
      <h3>店铺分组管理</h3>
      <el-button type="primary" @click="showCreateGroupDialog">
        <el-icon><Plus /></el-icon>
        新建分组
      </el-button>
    </div>

    <div class="group-content">
      <div class="groups-list">
        <div class="list-header">
          <h4>分组列表</h4>
          <el-button text @click="refreshGroups">
            <el-icon><Refresh /></el-icon>
            刷新
          </el-button>
        </div>

        <div class="groups-container">
          <div class="group-item" v-for="group in groups" :key="group.id">
            <div class="group-info" @click="selectGroup(group)">
              <div class="group-icon" :style="{ backgroundColor: group.color }">
                <span>{{ group.icon || '📁' }}</span>
              </div>
              <div class="group-details">
                <div class="group-name">{{ group.groupName }}</div>
                <div class="group-desc">{{ group.description || '暂无描述' }}</div>
                <div class="shop-count">{{ (group.shops || []).length }} 个店铺</div>
              </div>
            </div>
            <div class="group-actions">
              <el-dropdown @command="(command) => handleGroupAction(command, group)">
                <el-button text>
                  <el-icon><MoreFilled /></el-icon>
                </el-button>
                <template #dropdown>
                  <el-dropdown-menu>
                    <el-dropdown-item command="edit">
                      <el-icon><Edit /></el-icon>
                      编辑
                    </el-dropdown-item>
                    <el-dropdown-item command="delete">
                      <el-icon><Delete /></el-icon>
                      删除
                    </el-dropdown-item>
                  </el-dropdown-menu>
                </template>
              </el-dropdown>
            </div>
          </div>

          <div class="group-item ungrouped" @click="selectGroup(null)">
            <div class="group-info">
              <div class="group-icon" style="background-color: #f0f0f0;">
                <span>📂</span>
              </div>
              <div class="group-details">
                <div class="group-name">未分组店铺</div>
                <div class="group-desc">没有分组的店铺</div>
                <div class="shop-count">{{ ungroupedShops.length }} 个店铺</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div class="group-shops" v-if="selectedGroup || showUngrouped">
        <div class="shops-header">
          <h4>{{ currentGroupTitle }}</h4>
          <div class="shops-actions">
            <el-button
              type="primary"
              size="small"
              @click="showAddShopsDialog"
              :disabled="!selectedGroup"
            >
              <el-icon><Plus /></el-icon>
              添加店铺
            </el-button>
            <el-button
              type="danger"
              size="small"
              @click="showRemoveShopsDialog"
              :disabled="selectedShops.length === 0"
            >
              <el-icon><Minus /></el-icon>
              移除店铺 ({{ selectedShops.length }})
            </el-button>
          </div>
        </div>

        <div class="shops-table">
          <el-table
            :data="currentGroupShops"
            style="width: 100%"
            @selection-change="handleShopSelection"
            v-loading="loadingShops"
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
                <el-tag :type="getStatusType(row.status)" size="small">
                  {{ getStatusText(row.status) }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="loginTime" label="登录时间" width="160">
              <template #default="{ row }">
                {{ formatDateTime(row.loginTime) }}
              </template>
            </el-table-column>
            <el-table-column prop="lastSyncTime" label="最后同步" width="160">
              <template #default="{ row }">
                {{ formatDateTime(row.lastSyncTime) }}
              </template>
            </el-table-column>
          </el-table>
        </div>
      </div>
    </div>

    <!-- 创建分组对话框 -->
    <el-dialog
      v-model="createGroupDialogVisible"
      title="创建分组"
      width="500px"
      :close-on-click-modal="false"
    >
      <el-form :model="groupForm" label-width="80px">
        <el-form-item label="分组名称" required>
          <el-input
            v-model="groupForm.groupName"
            placeholder="请输入分组名称"
            maxlength="20"
            show-word-limit
          />
        </el-form-item>
        <el-form-item label="描述">
          <el-input
            v-model="groupForm.description"
            type="textarea"
            placeholder="请输入分组描述（可选）"
            :rows="3"
            maxlength="100"
            show-word-limit
          />
        </el-form-item>
        <el-form-item label="颜色">
          <el-color-picker v-model="groupForm.color" />
        </el-form-item>
        <el-form-item label="图标">
          <el-select v-model="groupForm.icon" placeholder="选择图标">
            <el-option value="📁" label="📁 文件夹" />
            <el-option value="🏪" label="🏪 店铺" />
            <el-option value="💼" label="💼 公文包" />
            <el-option value="🎯" label="🎯 目标" />
            <el-option value="⭐" label="⭐ 星星" />
            <el-option value="🔥" label="🔥 火焰" />
            <el-option value="💎" label="💎 钻石" />
            <el-option value="🚀" label="🚀 火箭" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <span class="dialog-footer">
          <el-button @click="createGroupDialogVisible = false">取消</el-button>
          <el-button type="primary" @click="confirmCreateGroup">创建</el-button>
        </span>
      </template>
    </el-dialog>

    <!-- 编辑分组对话框 -->
    <el-dialog
      v-model="editGroupDialogVisible"
      title="编辑分组"
      width="500px"
      :close-on-click-modal="false"
    >
      <el-form :model="editGroupForm" label-width="80px">
        <el-form-item label="分组名称" required>
          <el-input
            v-model="editGroupForm.groupName"
            placeholder="请输入分组名称"
            maxlength="20"
            show-word-limit
          />
        </el-form-item>
        <el-form-item label="描述">
          <el-input
            v-model="editGroupForm.description"
            type="textarea"
            placeholder="请输入分组描述（可选）"
            :rows="3"
            maxlength="100"
            show-word-limit
          />
        </el-form-item>
        <el-form-item label="颜色">
          <el-color-picker v-model="editGroupForm.color" />
        </el-form-item>
        <el-form-item label="图标">
          <el-select v-model="editGroupForm.icon" placeholder="选择图标">
            <el-option value="📁" label="📁 文件夹" />
            <el-option value="🏪" label="🏪 店铺" />
            <el-option value="💼" label="💼 公文包" />
            <el-option value="🎯" label="🎯 目标" />
            <el-option value="⭐" label="⭐ 星星" />
            <el-option value="🔥" label="🔥 火焰" />
            <el-option value="💎" label="💎 钻石" />
            <el-option value="🚀" label="🚀 火箭" />
          </el-select>
        </el-form-item>
      </el-form>
      <template #footer>
        <span class="dialog-footer">
          <el-button @click="editGroupDialogVisible = false">取消</el-button>
          <el-button type="primary" @click="confirmEditGroup">保存</el-button>
        </span>
      </template>
    </el-dialog>

    <!-- 添加店铺对话框 -->
    <el-dialog
      v-model="addShopsDialogVisible"
      title="添加店铺到分组"
      width="600px"
      :close-on-click-modal="false"
    >
      <div class="add-shops-content">
        <el-input
          v-model="shopSearchText"
          placeholder="搜索店铺名称或ID"
          style="margin-bottom: 16px"
        >
          <template #prefix>
            <el-icon><Search /></el-icon>
          </template>
        </el-input>

        <el-table
          :data="filteredAvailableShops"
          style="width: 100%"
          max-height="300"
          @selection-change="handleAddShopSelection"
        >
          <el-table-column type="selection" width="55" />
          <el-table-column prop="name" label="店铺名称" />
          <el-table-column prop="shopId" label="店铺ID" />
          <el-table-column prop="status" label="状态" width="80">
            <template #default="{ row }">
              <el-tag :type="getStatusType(row.status)" size="small">
                {{ getStatusText(row.status) }}
              </el-tag>
            </template>
          </el-table-column>
        </el-table>
      </div>
      <template #footer>
        <span class="dialog-footer">
          <el-button @click="addShopsDialogVisible = false">取消</el-button>
          <el-button
            type="primary"
            @click="confirmAddShops"
            :disabled="selectedAddShops.length === 0"
          >
            添加 ({{ selectedAddShops.length }})
          </el-button>
        </span>
      </template>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import {
  Plus, Refresh, MoreFilled, Edit, Delete, Search, Minus
} from '@element-plus/icons-vue'
import operationLogger, {
  logGroupCreate,
  logGroupUpdate,
  logGroupDelete,
  logViewOperation,
  OPERATION_TYPES,
  MODULES
} from '../services/operationLogger'

// Props
const props = defineProps({
  onGroupChange: {
    type: Function,
    default: () => {}
  }
})

// 响应式数据
const groups = ref([])
const selectedGroup = ref(null)
const ungroupedShops = ref([])
const currentGroupShops = ref([])
const selectedShops = ref([])
const loadingShops = ref(false)

// 对话框状态
const createGroupDialogVisible = ref(false)
const editGroupDialogVisible = ref(false)
const addShopsDialogVisible = ref(false)
const removeShopsDialogVisible = ref(false)

// 表单数据
const groupForm = reactive({
  groupName: '',
  description: '',
  color: '#1890ff',
  icon: '📁'
})

const editGroupForm = reactive({
  id: '',
  groupName: '',
  description: '',
  color: '#1890ff',
  icon: '📁'
})

// 搜索相关
const shopSearchText = ref('')
const selectedAddShops = ref([])

// 计算属性
const showUngrouped = computed(() => !selectedGroup.value)

const currentGroupTitle = computed(() => {
  if (selectedGroup.value) {
    return `${selectedGroup.value.groupName} (${currentGroupShops.value.length}个店铺)`
  }
  return `未分组店铺 (${ungroupedShops.value.length}个)`
})

const filteredAvailableShops = computed(() => {
  if (!shopSearchText.value) {
    return ungroupedShops.value
  }

  const searchLower = shopSearchText.value.toLowerCase()
  return ungroupedShops.value.filter(shop =>
    shop.name?.toLowerCase().includes(searchLower) ||
    shop.shopId?.toLowerCase().includes(searchLower)
  )
})

// 方法
const refreshGroups = async () => {
  await loadGroups()
  await loadUngroupedShops()
}

const loadGroups = async () => {
  try {
    const response = await window.electronAPI.shopGroupGetAll()
    if (response.success) {
      groups.value = response.data || []
    }
  } catch (error) {
    console.error('加载分组失败:', error)
    ElMessage.error('加载分组失败')
  }
}

const loadUngroupedShops = async () => {
  try {
    const response = await window.electronAPI.shopGroupGetShops()
    if (response.success) {
      ungroupedShops.value = response.data.shops || []
    }
  } catch (error) {
    console.error('加载未分组店铺失败:', error)
    ElMessage.error('加载未分组店铺失败')
  }
}

const selectGroup = async (group) => {
  selectedGroup.value = group
  loadingShops.value = true
  selectedShops.value = []

  try {
    let response
    if (group) {
      // 加载指定分组的店铺
      response = await window.electronAPI.shopGroupGetShops({ groupId: group.id })
    } else {
      // 加载未分组店铺
      response = await window.electronAPI.shopGroupGetShops()
    }

    if (response.success) {
      currentGroupShops.value = response.data.shops || []
    }
  } catch (error) {
    console.error('加载店铺失败:', error)
    ElMessage.error('加载店铺失败')
  } finally {
    loadingShops.value = false
  }

  // 通知父组件分组变化
  if (props.onGroupChange) {
    props.onGroupChange(group)
  }
}

const showCreateGroupDialog = () => {
  groupForm.groupName = ''
  groupForm.description = ''
  groupForm.color = '#1890ff'
  groupForm.icon = '📁'
  createGroupDialogVisible.value = true
}

const confirmCreateGroup = async () => {
  if (!groupForm.groupName.trim()) {
    ElMessage.warning('请输入分组名称')
    return
  }

  try {
    const response = await window.electronAPI.shopGroupCreate(groupForm)
    if (response.success) {
      ElMessage.success('分组创建成功')
      createGroupDialogVisible.value = false
      await loadGroups()
    } else {
      ElMessage.error(response.error || '创建分组失败')
    }
  } catch (error) {
    console.error('创建分组失败:', error)
    ElMessage.error('创建分组失败')
  }
}

const handleGroupAction = async (command, group) => {
  if (command === 'edit') {
    editGroupForm.id = group.id
    editGroupForm.groupName = group.groupName
    editGroupForm.description = group.description
    editGroupForm.color = group.color
    editGroupForm.icon = group.icon
    editGroupDialogVisible.value = true
  } else if (command === 'delete') {
    try {
      await ElMessageBox.confirm(
        `确定要删除分组 "${group.groupName}" 吗？删除后店铺将变为未分组状态。`,
        '确认删除',
        {
          confirmButtonText: '确定',
          cancelButtonText: '取消',
          type: 'warning'
        }
      )

      const response = await window.electronAPI.shopGroupDelete({ id: group.id })
      if (response.success) {
        ElMessage.success('分组删除成功')
        await loadGroups()
        if (selectedGroup.value?.id === group.id) {
          await selectGroup(null)
        }
      } else {
        ElMessage.error(response.error || '删除分组失败')
      }
    } catch (error) {
      if (error !== 'cancel') {
        console.error('删除分组失败:', error)
        ElMessage.error('删除分组失败')
      }
    }
  }
}

const confirmEditGroup = async () => {
  if (!editGroupForm.groupName.trim()) {
    ElMessage.warning('请输入分组名称')
    return
  }

  try {
    const response = await window.electronAPI.shopGroupUpdate(editGroupForm)
    if (response.success) {
      ElMessage.success('分组更新成功')
      editGroupDialogVisible.value = false
      await loadGroups()
      if (selectedGroup.value?.id === editGroupForm.id) {
        selectedGroup.value = { ...selectedGroup.value, ...editGroupForm }
      }
    } else {
      ElMessage.error(response.error || '更新分组失败')
    }
  } catch (error) {
    console.error('更新分组失败:', error)
    ElMessage.error('更新分组失败')
  }
}

const showAddShopsDialog = () => {
  shopSearchText.value = ''
  selectedAddShops.value = []
  addShopsDialogVisible.value = true
}

const handleAddShopSelection = (selection) => {
  selectedAddShops.value = selection
}

const confirmAddShops = async () => {
  if (selectedAddShops.value.length === 0) {
    ElMessage.warning('请选择要添加的店铺')
    return
  }

  try {
    const shopIds = selectedAddShops.value.map(shop => shop.shopId || shop._id)
    const response = await window.electronAPI.shopGroupAddShops({
      groupId: selectedGroup.value.id,
      shopIds
    })

    if (response.success) {
      ElMessage.success(`成功添加 ${selectedAddShops.value.length} 个店铺到分组`)
      addShopsDialogVisible.value = false
      await selectGroup(selectedGroup.value)
      await loadUngroupedShops()
    } else {
      ElMessage.error(response.error || '添加店铺失败')
    }
  } catch (error) {
    console.error('添加店铺失败:', error)
    ElMessage.error('添加店铺失败')
  }
}

const showRemoveShopsDialog = async () => {
  if (selectedShops.value.length === 0) {
    ElMessage.warning('请选择要移除的店铺')
    return
  }

  try {
    await ElMessageBox.confirm(
      `确定要从分组中移除选中的 ${selectedShops.value.length} 个店铺吗？`,
      '确认移除',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )

    const shopIds = selectedShops.value.map(shop => shop.shopId || shop._id)
    const response = await window.electronAPI.shopGroupRemoveShops({
      groupId: selectedGroup.value.id,
      shopIds
    })

    if (response.success) {
      ElMessage.success(`成功移除 ${selectedShops.value.length} 个店铺`)
      await selectGroup(selectedGroup.value)
      await loadUngroupedShops()
      selectedShops.value = []
    } else {
      ElMessage.error(response.error || '移除店铺失败')
    }
  } catch (error) {
    if (error !== 'cancel') {
      console.error('移除店铺失败:', error)
      ElMessage.error('移除店铺失败')
    }
  }
}

const handleShopSelection = (selection) => {
  selectedShops.value = selection
}

// 工具方法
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

// 生命周期
onMounted(async () => {
  await refreshGroups()
  // 默认选择未分组
  await selectGroup(null)
})
</script>

<style scoped>
.shop-group-manager {
  height: 100%;
  display: flex;
  flex-direction: column;
}

.group-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px 0;
  border-bottom: 1px solid #f0f0f0;
}

.group-header h3 {
  margin: 0;
  font-size: 18px;
  font-weight: 600;
}

.group-content {
  display: flex;
  gap: 20px;
  flex: 1;
  min-height: 0;
}

.groups-list {
  width: 300px;
  background: white;
  border-radius: 8px;
  border: 1px solid #f0f0f0;
  overflow: hidden;
}

.list-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  border-bottom: 1px solid #f0f0f0;
}

.list-header h4 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}

.groups-container {
  max-height: 500px;
  overflow-y: auto;
}

.group-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 16px;
  border-bottom: 1px solid #f5f5f5;
  cursor: pointer;
  transition: background-color 0.2s;
}

.group-item:hover {
  background-color: #f8f9fa;
}

.group-item.ungrouped {
  border-top: 2px solid #1890ff;
  margin-top: 8px;
}

.group-info {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
}

.group-icon {
  width: 36px;
  height: 36px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 18px;
  color: white;
}

.group-details {
  flex: 1;
}

.group-name {
  font-size: 14px;
  font-weight: 600;
  color: #333;
  margin-bottom: 2px;
}

.group-desc {
  font-size: 12px;
  color: #999;
  margin-bottom: 2px;
}

.shop-count {
  font-size: 12px;
  color: #666;
}

.group-shops {
  flex: 1;
  background: white;
  border-radius: 8px;
  border: 1px solid #f0f0f0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
}

.shops-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  border-bottom: 1px solid #f0f0f0;
}

.shops-header h4 {
  margin: 0;
  font-size: 16px;
  font-weight: 600;
}

.shops-actions {
  display: flex;
  gap: 8px;
}

.shops-table {
  flex: 1;
  padding: 16px;
  overflow: hidden;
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

.add-shops-content {
  max-height: 400px;
  overflow: hidden;
}

.dialog-footer {
  display: flex;
  gap: 12px;
}
</style>