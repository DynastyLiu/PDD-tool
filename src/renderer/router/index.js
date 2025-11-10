import { createRouter, createWebHashHistory } from 'vue-router'

const routes = [
  {
    path: '/',
    redirect: '/dashboard'
  },
  {
    path: '/dashboard',
    name: 'Dashboard',
    component: () => import('../views/Dashboard.vue')
  },
  {
    path: '/shops',
    name: 'Shops',
    component: () => import('../views/Shops.vue')
  },
  {
    path: '/affiliate-orders',
    name: 'AffiliateOrders',
    component: () => import('../views/AffiliateOrders.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/product-discovery',
    name: 'ProductDiscovery',
    component: () => import('../views/ProductDiscovery.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/automation',
    name: 'Automation',
    component: () => import('../views/Automation.vue')
  },
  {
    path: '/operation-logs',
    name: 'OperationLogs',
    component: () => import('../views/OperationLogs.vue')
  },
  {
    path: '/permission-management',
    name: 'PermissionManagement',
    component: () => import('../views/PermissionManagement.vue')
  },
  {
    path: '/backup-management',
    name: 'BackupManagement',
    component: () => import('../views/BackupManagement.vue')
  },
  {
    path: '/system-settings',
    name: 'SystemSettingsView',
    component: () => import('../views/SystemSettingsView.vue')
  },
  {
    path: '/link-tools',
    name: 'LinkTools',
    component: () => import('../views/LinkTools.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/promotion-positions',
    name: 'PromotionPositions',
    component: () => import('../views/PromotionPositions.vue'),
    meta: { requiresAuth: true }
  },
  {
    path: '/mall-promotions',
    name: 'MallPromotions',
    component: () => import('../views/MallPromotions.vue'),
    meta: { requiresAuth: true }
  }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes
})

export default router