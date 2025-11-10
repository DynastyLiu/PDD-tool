/**
 * 权限验证服务
 * 用于在前端进行权限检查和访问控制
 */

// 权限常量定义
export const PERMISSIONS = {
  // 用户管理权限
  USER_VIEW: 'user.view',
  USER_CREATE: 'user.create',
  USER_UPDATE: 'user.update',
  USER_DELETE: 'user.delete',
  USER_ASSIGN_ROLE: 'user.assign_role',

  // 角色管理权限
  ROLE_VIEW: 'role.view',
  ROLE_CREATE: 'role.create',
  ROLE_UPDATE: 'role.update',
  ROLE_DELETE: 'role.delete',

  // 店铺管理权限
  SHOP_VIEW: 'shop.view',
  SHOP_CREATE: 'shop.create',
  SHOP_UPDATE: 'shop.update',
  SHOP_DELETE: 'shop.delete',
  SHOP_SYNC: 'shop.sync',

  // 分组管理权限
  GROUP_VIEW: 'group.view',
  GROUP_CREATE: 'group.create',
  GROUP_UPDATE: 'group.update',
  GROUP_DELETE: 'group.delete',

  // 操作日志权限
  LOG_VIEW: 'log.view',
  LOG_DELETE: 'log.delete',

  // 自动化操作权限
  AUTOMATION_VIEW: 'automation.view',
  AUTOMATION_EXECUTE: 'automation.execute',
  AUTOMATION_MANAGE: 'automation.manage',

  // 数据导出权限
  EXPORT_VIEW: 'export.view',
  EXPORT_EXECUTE: 'export.execute',

  // 系统管理权限
  SYSTEM_VIEW: 'system.view',
  SYSTEM_MANAGE: 'system.manage'
}

// 权限模块分组
export const PERMISSION_MODULES = {
  USER: 'user',
  ROLE: 'role',
  SHOP: 'shop',
  GROUP: 'group',
  LOG: 'log',
  AUTOMATION: 'automation',
  EXPORT: 'export',
  SYSTEM: 'system'
}

class PermissionService {
  constructor() {
    this.currentUser = null
    this.userPermissions = new Set()
    this.userRoles = []
    this.permissionCache = new Map()
    this.cacheTimeout = 5 * 60 * 1000 // 5分钟缓存
  }

  /**
   * 设置当前用户
   * @param {Object} user - 用户信息
   */
  setCurrentUser(user) {
    this.currentUser = user
    this.clearCache()
  }

  /**
   * 获取当前用户
   * @returns {Object|null} 当前用户信息
   */
  getCurrentUser() {
    return this.currentUser
  }

  /**
   * 检查用户是否有指定权限
   * @param {string} permission - 权限标识
   * @param {boolean} useCache - 是否使用缓存
   * @returns {Promise<boolean>} 是否有权限
   */
  async hasPermission(permission, useCache = true) {
    if (!this.currentUser) {
      return false
    }

    // 检查缓存
    if (useCache && this.permissionCache.has(permission)) {
      const cached = this.permissionCache.get(permission)
      if (Date.now() - cached.timestamp < this.cacheTimeout) {
        return cached.hasPermission
      }
    }

    try {
      const response = await window.electronAPI.userCheckPermission({
        userId: this.currentUser.id,
        permission: permission
      })

      const hasPermission = response.success ? response.data.hasPermission : false

      // 缓存结果
      this.permissionCache.set(permission, {
        hasPermission,
        timestamp: Date.now()
      })

      return hasPermission
    } catch (error) {
      console.error('检查权限失败:', error)
      return false
    }
  }

  /**
   * 检查用户是否有任一权限
   * @param {Array<string>} permissions - 权限列表
   * @returns {Promise<boolean>} 是否有任一权限
   */
  async hasAnyPermission(permissions) {
    if (!permissions || permissions.length === 0) {
      return true
    }

    for (const permission of permissions) {
      if (await this.hasPermission(permission)) {
        return true
      }
    }

    return false
  }

  /**
   * 检查用户是否有所有权限
   * @param {Array<string>} permissions - 权限列表
   * @returns {Promise<boolean>} 是否有所有权限
   */
  async hasAllPermissions(permissions) {
    if (!permissions || permissions.length === 0) {
      return true
    }

    for (const permission of permissions) {
      if (!(await this.hasPermission(permission))) {
        return false
      }
    }

    return true
  }

  /**
   * 加载用户权限
   * @returns {Promise<void>}
   */
  async loadUserPermissions() {
    if (!this.currentUser) {
      this.userPermissions.clear()
      return
    }

    try {
      // 获取用户角色
      const rolesResponse = await window.electronAPI.userGetRoles({
        userId: this.currentUser.id
      })

      if (rolesResponse.success) {
        this.userRoles = rolesResponse.data

        // 收集所有权限
        const allPermissions = new Set()
        this.userRoles.forEach(role => {
          if (role.permissions && Array.isArray(role.permissions)) {
            role.permissions.forEach(permission => {
              allPermissions.add(permission)
            })
          }
        })

        this.userPermissions = allPermissions
        this.clearCache()
      }
    } catch (error) {
      console.error('加载用户权限失败:', error)
      this.userPermissions.clear()
    }
  }

  /**
   * 获取用户权限列表
   * @returns {Array<string>} 用户权限列表
   */
  getUserPermissions() {
    return Array.from(this.userPermissions)
  }

  /**
   * 获取用户角色列表
   * @returns {Array<Object>} 用户角色列表
   */
  getUserRoles() {
    return this.userRoles
  }

  /**
   * 检查用户是否为超级管理员
   * @returns {boolean} 是否为超级管理员
   */
  isSuperAdmin() {
    if (!this.currentUser) {
      return false
    }

    // 检查是否有超级管理员角色
    return this.userRoles.some(role =>
      role.name.toLowerCase().includes('admin') ||
      role.name.toLowerCase().includes('super') ||
      role.name.toLowerCase().includes('root')
    )
  }

  /**
   * 清除权限缓存
   */
  clearCache() {
    this.permissionCache.clear()
  }

  /**
   * 权限检查装饰器
   * @param {string|Array<string>} requiredPermissions - 所需权限
   * @param {string} fallbackMessage - 权限不足时的提示信息
   * @returns {Function} 装饰器函数
   */
  requirePermission(requiredPermissions, fallbackMessage = '权限不足') {
    return (target, propertyKey, descriptor) => {
      const originalMethod = descriptor.value

      descriptor.value = async function(...args) {
        const hasPermission = Array.isArray(requiredPermissions)
          ? await permissionService.hasAnyPermission(requiredPermissions)
          : await permissionService.hasPermission(requiredPermissions)

        if (!hasPermission) {
          throw new Error(fallbackMessage)
        }

        return originalMethod.apply(this, args)
      }

      return descriptor
    }
  }

  /**
   * 创建权限检查的高阶组件
   * @param {string|Array<string>} requiredPermissions - 所需权限
   * @param {Vue.Component} component - 要包装的组件
   * @returns {Vue.Component} 包装后的组件
   */
  withPermission(requiredPermissions, component) {
    return {
      name: `WithPermission_${component.name}`,
      data() {
        return {
          hasRequiredPermission: false,
          loading: true
        }
      },
      async created() {
        this.loading = true
        try {
          this.hasRequiredPermission = Array.isArray(requiredPermissions)
            ? await permissionService.hasAnyPermission(requiredPermissions)
            : await permissionService.hasPermission(requiredPermissions)
        } catch (error) {
          console.error('权限检查失败:', error)
          this.hasRequiredPermission = false
        } finally {
          this.loading = false
        }
      },
      render() {
        if (this.loading) {
          return h('div', '权限检查中...')
        }

        if (!this.hasRequiredPermission) {
          return h('div', { style: 'padding: 20px; text-align: center; color: #999;' }, '权限不足')
        }

        return h(component)
      }
    }
  }

  /**
   * 权限检查的Vue指令
   * @returns {Object} Vue指令对象
   */
  createPermissionDirective() {
    return {
      async mounted(el, binding) {
        const { value, modifiers } = binding
        const permission = Array.isArray(value) ? value : [value]

        try {
          const hasPermission = modifiers.any
            ? await permissionService.hasAnyPermission(permission)
            : await permissionService.hasAllPermissions(permission)

          if (!hasPermission) {
            el.style.display = 'none'
          }
        } catch (error) {
          console.error('权限检查失败:', error)
          el.style.display = 'none'
        }
      }
    }
  }

  /**
   * 检查路由权限
   * @param {Object} route - 路由对象
   * @returns {Promise<boolean>} 是否有权限访问路由
   */
  async checkRoutePermission(route) {
    if (!route || !route.meta) {
      return true
    }

    const requiredPermissions = route.meta.permissions
    if (!requiredPermissions || requiredPermissions.length === 0) {
      return true
    }

    return await this.hasAnyPermission(requiredPermissions)
  }

  /**
   * 权限错误处理
   * @param {Error} error - 错误对象
   * @param {Function} fallback - 回调函数
   */
  handlePermissionError(error, fallback) {
    if (error.message && error.message.includes('权限')) {
      // 权限不足错误
      console.warn('权限不足:', error.message)
      if (typeof fallback === 'function') {
        fallback(error)
      }
    } else {
      // 其他错误，正常抛出
      throw error
    }
  }
}

// 创建全局权限服务实例
const permissionService = new PermissionService()

// 导出便捷方法
export const hasPermission = (permission) => permissionService.hasPermission(permission)
export const hasAnyPermission = (permissions) => permissionService.hasAnyPermission(permissions)
export const hasAllPermissions = (permissions) => permissionService.hasAllPermissions(permissions)
export const isSuperAdmin = () => permissionService.isSuperAdmin()

// 初始化权限服务
export const initPermissionService = async (user) => {
  permissionService.setCurrentUser(user)
  await permissionService.loadUserPermissions()
}

export default permissionService