<template>
  <div class="main-content">
    <div class="content-header">
      <div class="breadcrumb">
        <span class="breadcrumb-item">首页</span>
        <span class="breadcrumb-separator">/</span>
        <span class="breadcrumb-item current">{{ currentPageTitle }}</span>
      </div>
      <div class="header-actions">
        <el-button type="primary" size="small" @click="refreshData">
          <el-icon><Refresh /></el-icon>
          刷新数据
        </el-button>
      </div>
    </div>
    <div class="content-body">
      <router-view />
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { Refresh } from '@element-plus/icons-vue'

const route = useRoute()

const currentPageTitle = computed(() => {
  const titleMap = {
    'Dashboard': '数据总览',
    'Shops': '店铺管理',
    'AffiliateOrders': '推广订单',
    'ProductDiscovery': '商品发现',
    'Automation': '自动化操作',
    'OperationLogs': '操作日志',
    'PermissionManagement': '权限管理',
    'BackupManagement': '备份管理',
    'LinkTools': '链接工具',
    'MallPromotions': '商城推广',
    'PromotionPositions': '推广位管理',
    'SystemSettingsView': '系统设置'
  }
  return titleMap[route.name] || '数据总览'
})

const refreshData = () => {
  // 触发数据刷新事件
  window.dispatchEvent(new CustomEvent('refresh-data'))
}
</script>

<style scoped>
.main-content {
  flex: 1;
  display: flex;
  flex-direction: column;
  background-color: #f0f2f5;
  overflow: hidden;
}

.content-header {
  height: 56px;
  background: white;
  border-bottom: 1px solid #e8e8e8;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24px;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.04);
}

.breadcrumb {
  display: flex;
  align-items: center;
  gap: 8px;
}

.breadcrumb-item {
  font-size: 14px;
  color: #666;
  transition: color 0.2s ease;
}

.breadcrumb-item.current {
  color: #1890ff;
  font-weight: 500;
}

.breadcrumb-separator {
  color: #bfbfbf;
  font-size: 12px;
  margin: 0 4px;
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.content-body {
  flex: 1;
  padding: 24px;
  overflow-y: auto;
  background-color: #f0f2f5;
}

/* 响应式优化 */
@media (max-width: 768px) {
  .content-header {
    padding: 0 16px;
    height: 48px;
  }

  .content-body {
    padding: 16px;
  }
}

/* 滚动条样式 */
.content-body::-webkit-scrollbar {
  width: 6px;
}

.content-body::-webkit-scrollbar-track {
  background: #f1f1f1;
  border-radius: 3px;
}

.content-body::-webkit-scrollbar-thumb {
  background: #c1c1c1;
  border-radius: 3px;
}

.content-body::-webkit-scrollbar-thumb:hover {
  background: #a8a8a8;
}
</style>