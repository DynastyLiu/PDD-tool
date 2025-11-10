/**
 * 权限系统初始化服务
 * 用于创建默认用户、角色和权限
 */

const database = require('../database')
const { logger } = require('./logger')

class PermissionInitializer {
  constructor() {
    this.initialized = false
  }

  /**
   * 初始化权限系统
   * 创建默认的管理员用户和角色
   */
  async initialize() {
    if (this.initialized) {
      return
    }

    try {
      logger.info('开始初始化权限系统...')

      await this.createDefaultRoles()
      await this.createDefaultUser()

      this.initialized = true
      logger.info('权限系统初始化完成')
    } catch (error) {
      logger.error('权限系统初始化失败:', error)
      throw error
    }
  }

  /**
   * 创建默认角色
   */
  async createDefaultRoles() {
    const roles = [
      {
        name: '超级管理员',
        description: '拥有系统所有权限',
        permissions: this.getAllPermissions(),
        status: 'active'
      },
      {
        name: '管理员',
        description: '拥有大部分管理权限，但无法管理系统设置',
        permissions: this.getAdminPermissions(),
        status: 'active'
      },
      {
        name: '操作员',
        description: '拥有店铺操作和数据查看权限',
        permissions: this.getOperatorPermissions(),
        status: 'active'
      },
      {
        name: '观察员',
        description: '只能查看数据，无操作权限',
        permissions: this.getViewerPermissions(),
        status: 'active'
      }
    ]

    for (const roleData of roles) {
      await this.createRoleIfNotExists(roleData)
    }
  }

  /**
   * 创建默认用户
   */
  async createDefaultUser() {
    const defaultUser = {
      username: 'admin',
      password: 'admin123', // 实际应用中应该要求用户首次登录时修改
      displayName: '系统管理员',
      email: 'admin@system.local',
      phone: '',
      status: 'active'
    }

    await this.createUserIfNotExists(defaultUser, ['超级管理员'])
  }

  /**
   * 如果角色不存在则创建
   */
  async createRoleIfNotExists(roleData) {
    try {
      // 检查角色是否已存在
      const existingRoles = await database.handleRequest({
        dbName: 'roles',
        cmd: 'search'
      })

      const existingRole = existingRoles.find(role => role.name === roleData.name)

      if (existingRole) {
        logger.info(`角色 "${roleData.name}" 已存在，跳过创建`)
        return existingRole
      }

      // 创建新角色
      const newRole = {
        id: `role_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        ...roleData,
        createdAt: new Date(),
        updatedAt: new Date()
      }

      const result = await database.handleRequest({
        dbName: 'roles',
        cmd: 'insert',
        row: newRole
      })

      logger.info(`创建角色 "${roleData.name}" 成功`)
      return result
    } catch (error) {
      logger.error(`创建角色 "${roleData.name}" 失败:`, error)
      throw error
    }
  }

  /**
   * 如果用户不存在则创建
   */
  async createUserIfNotExists(userData, roleNames) {
    try {
      // 检查用户是否已存在
      const existingUsers = await database.handleRequest({
        dbName: 'users',
        cmd: 'search'
      })

      const existingUser = existingUsers.find(user => user.username === userData.username)

      if (existingUser) {
        logger.info(`用户 "${userData.username}" 已存在，跳过创建`)
        return existingUser
      }

      // 创建新用户
      const newUser = {
        id: `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        ...userData,
        createdAt: new Date(),
        updatedAt: new Date(),
        lastLoginAt: null,
        loginCount: 0
      }

      const result = await database.handleRequest({
        dbName: 'users',
        cmd: 'insert',
        row: newUser
      })

      // 分配角色
      await this.assignRolesToUser(result, roleNames)

      logger.info(`创建用户 "${userData.username}" 成功`)
      return result
    } catch (error) {
      logger.error(`创建用户 "${userData.username}" 失败:`, error)
      throw error
    }
  }

  /**
   * 为用户分配角色
   */
  async assignRolesToUser(user, roleNames) {
    try {
      const roles = await database.handleRequest({
        dbName: 'roles',
        cmd: 'search'
      })

      for (const roleName of roleNames) {
        const role = roles.find(r => r.name === roleName)
        if (role) {
          const userRoleData = {
            id: `ur_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            userId: user.id,
            roleId: role.id,
            createdAt: new Date(),
            updatedAt: new Date()
          }

          await database.handleRequest({
            dbName: 'user_roles',
            cmd: 'insert',
            row: userRoleData
          })

          logger.info(`为用户 "${user.username}" 分配角色 "${roleName}" 成功`)
        }
      }
    } catch (error) {
      logger.error('分配用户角色失败:', error)
      throw error
    }
  }

  /**
   * 获取所有权限
   */
  getAllPermissions() {
    return [
      // 用户管理权限
      'user.view',
      'user.create',
      'user.update',
      'user.delete',
      'user.assign_role',

      // 角色管理权限
      'role.view',
      'role.create',
      'role.update',
      'role.delete',

      // 店铺管理权限
      'shop.view',
      'shop.create',
      'shop.update',
      'shop.delete',
      'shop.sync',

      // 分组管理权限
      'group.view',
      'group.create',
      'group.update',
      'group.delete',

      // 操作日志权限
      'log.view',
      'log.delete',

      // 自动化操作权限
      'automation.view',
      'automation.execute',
      'automation.manage',

      // 数据导出权限
      'export.view',
      'export.execute',

      // 系统管理权限
      'system.view',
      'system.manage'
    ]
  }

  /**
   * 获取管理员权限
   */
  getAdminPermissions() {
    return [
      // 用户管理权限（除了删除）
      'user.view',
      'user.create',
      'user.update',
      'user.assign_role',

      // 角色管理权限（除了删除）
      'role.view',
      'role.create',
      'role.update',

      // 店铺管理权限
      'shop.view',
      'shop.create',
      'shop.update',
      'shop.sync',

      // 分组管理权限
      'group.view',
      'group.create',
      'group.update',

      // 操作日志权限
      'log.view',

      // 自动化操作权限
      'automation.view',
      'automation.execute',
      'automation.manage',

      // 数据导出权限
      'export.view',
      'export.execute'
    ]
  }

  /**
   * 获取操作员权限
   */
  getOperatorPermissions() {
    return [
      // 店铺管理权限（除了删除）
      'shop.view',
      'shop.create',
      'shop.update',
      'shop.sync',

      // 分组管理权限（除了删除）
      'group.view',
      'group.create',
      'group.update',

      // 查看权限
      'log.view',
      'automation.view',
      'export.view',

      // 操作权限
      'automation.execute',
      'export.execute'
    ]
  }

  /**
   * 获取观察员权限
   */
  getViewerPermissions() {
    return [
      // 只有查看权限
      'shop.view',
      'group.view',
      'log.view',
      'automation.view',
      'export.view'
    ]
  }

  /**
   * 重置权限系统
   * 清除所有用户、角色和权限数据，重新初始化
   */
  async reset() {
    try {
      logger.warn('开始重置权限系统...')

      // 清除所有数据
      const databases = ['users', 'roles', 'user_roles', 'permissions', 'role_permissions']
      for (const dbName of databases) {
        try {
          const db = database.getDatabase(dbName)
          await new Promise((resolve, reject) => {
            db.remove({}, { multi: true }, (err, numRemoved) => {
              if (err) reject(err)
              else resolve(numRemoved)
            })
          })
          logger.info(`清除数据库 ${dbName} 成功`)
        } catch (error) {
          logger.error(`清除数据库 ${dbName} 失败:`, error)
        }
      }

      // 重新初始化
      this.initialized = false
      await this.initialize()

      logger.info('权限系统重置完成')
    } catch (error) {
      logger.error('权限系统重置失败:', error)
      throw error
    }
  }
}

// 创建单例实例
const permissionInitializer = new PermissionInitializer()

module.exports = permissionInitializer