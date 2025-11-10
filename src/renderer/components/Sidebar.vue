<template>
  <div class="sidebar">
    <div class="sidebar-header">
      <div class="user-info">
        <div class="user-avatar">
          <span>管</span>
        </div>
        <div class="user-details">
          <div class="user-name">管理员</div>
          <div class="user-role">超级管理员</div>
        </div>
      </div>
    </div>

    <div class="sidebar-menu">
      <div
        v-for="item in menuItems"
        :key="item.key"
        :class="['menu-item', { active: currentRoute === item.key }]"
        @click="navigateTo(item.key)"
      >
        <div class="menu-icon">
          <span>{{ item.icon }}</span>
        </div>
        <div class="menu-title">{{ item.title }}</div>
        <div class="menu-badge" v-if="item.badge">{{ item.badge }}</div>
      </div>
    </div>

    <div class="sidebar-footer">
      <div
        :class="['footer-item', { active: currentRoute === 'system-settings' }]"
        @click="navigateTo('system-settings')"
      >
        <div class="footer-icon">⚙</div>
        <div class="footer-title">系统设置</div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useAppStore } from '../store'

const router = useRouter()
const route = useRoute()
const appStore = useAppStore()

const menuItems = ref([
  {
    key: 'dashboard',
    title: '数据总览',
    icon: '📊',
    badge: null
  },
  {
    key: 'shops',
    title: '店铺管理',
    icon: '🏪',
    badge: null
  },
  {
    key: 'affiliate-orders',
    title: '推广订单',
    icon: '📦',
    badge: null
  },
  {
    key: 'product-discovery',
    title: '商品发现',
    icon: '🔍',
    badge: null
  },
  {
    key: 'automation',
    title: '自动化操作',
    icon: '🤖',
    badge: null
  },
  {
    key: 'operation-logs',
    title: '操作日志',
    icon: '📝',
    badge: null
  },
  {
    key: 'permission-management',
    title: '权限管理',
    icon: '🔐',
    badge: null
  },
  {
    key: 'backup-management',
    title: '备份管理',
    icon: '💾',
    badge: null
  },
  {
    key: 'link-tools',
    title: '链接工具',
    icon: '🔗',
    badge: null
  },
  {
    key: 'mall-promotions',
    title: '商城推广',
    icon: '🛍️',
    badge: null
  },
  {
    key: 'promotion-positions',
    title: '推广位管理',
    icon: '📢',
    badge: null
  }
])

const currentRoute = computed(() => {
  return route.name?.toLowerCase() || 'dashboard'
})

const navigateTo = (key) => {
  router.push(`/${key}`)
  appStore.setCurrentPage(key)
}

onMounted(() => {
  // 检查店铺数量作为徽章
  updateBadges()
})

const updateBadges = async () => {
  try {
    const shops = await window.electronAPI.pddGetShops()
    if (shops.data) {
      const shopsItem = menuItems.value.find(item => item.key === 'shops')
      if (shopsItem) {
        shopsItem.badge = shops.data.length > 0 ? shops.data.length : null
      }
    }
  } catch (error) {
    console.error('获取店铺信息失败:', error)
  }
}
</script>

<style scoped>
.sidebar {
  width: 240px;
  height: 100%;
  background: white;
  border-right: 1px solid #e8e8e8;
  display: flex;
  flex-direction: column;
  box-shadow: 2px 0 8px rgba(0, 0, 0, 0.05);
}

.sidebar-header {
  padding: 20px;
  border-bottom: 1px solid #f0f0f0;
}

.user-info {
  display: flex;
  align-items: center;
  gap: 12px;
}

.user-avatar {
  width: 40px;
  height: 40px;
  background: linear-gradient(135deg, #1890ff 0%, #40a9ff 100%);
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  color: white;
  font-weight: bold;
  font-size: 14px;
}

.user-details {
  flex: 1;
}

.user-name {
  font-size: 14px;
  font-weight: 600;
  color: #333;
  margin-bottom: 2px;
}

.user-role {
  font-size: 12px;
  color: #999;
}

.sidebar-menu {
  flex: 1;
  padding: 16px 0;
}

.menu-item {
  display: flex;
  align-items: center;
  padding: 12px 20px;
  cursor: pointer;
  transition: all 0.2s ease;
  position: relative;
}

.menu-item:hover {
  background-color: #f5f5f5;
}

.menu-item.active {
  background-color: #e6f7ff;
  color: #1890ff;
}

.menu-item.active::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 3px;
  background-color: #1890ff;
}

.menu-icon {
  width: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  margin-right: 12px;
}

.menu-title {
  flex: 1;
  font-size: 14px;
  font-weight: 500;
}

.menu-badge {
  background-color: #ff4757;
  color: white;
  font-size: 12px;
  padding: 2px 6px;
  border-radius: 10px;
  min-width: 18px;
  text-align: center;
}

.sidebar-footer {
  padding: 16px;
  border-top: 1px solid #f0f0f0;
}

.footer-item {
  display: flex;
  align-items: center;
  padding: 10px;
  cursor: pointer;
  border-radius: 6px;
  transition: all 0.2s ease;
}

.footer-item:hover {
  background-color: #f5f5f5;
}

.footer-item.active {
  background-color: #e6f7ff;
}

.footer-item.active .footer-title {
  color: #1890ff;
  font-weight: 600;
}

.footer-icon {
  width: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 16px;
  margin-right: 12px;
}

.footer-title {
  font-size: 14px;
  font-weight: 500;
  color: #666;
}
</style>