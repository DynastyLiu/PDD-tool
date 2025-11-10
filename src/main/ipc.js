const { ipcMain } = require('electron')
const database = require('./database')
const windowManager = require('./window')
const httpService = require('./services/http')
const cookieService = require('./services/cookie')
const fileService = require('./services/file')
const notificationService = require('./services/notification')
const pddService = require('./services/pdd')
const dataExportService = require('./services/data-export')
const pddCloudSyncService = require('./services/pdd-cloud-sync')
const { pddApiClient } = require('./services/pdd-api-client')
const { pddAuthService } = require('./services/pdd-auth')
const { pddRealSyncService } = require('./services/pdd-real-sync')
const { shopWindowManager } = require('./services/shop-window-manager')
const { qrLoginManager } = require('./services/qr-login-manager')
const { automationExecutor } = require('./services/automation-executor')
const { excelExportService } = require('./services/excel-export')
const { Validator } = require('./services/validator')
const { logger } = require('./services/logger')
const { dashboardService } = require('./services/dashboard')
const { BrowserWindow } = require('electron')
const { pddApiWrapper } = require('./services/pdd-api-wrapper')
const backupManager = require('./services/backup-manager')
const settingsManager = require('./services/settings-manager')
const themeManager = require('./services/theme-manager')
const analyticsService = require('./services/analytics-service')
const { automationEngine } = require('./services/automation-engine')
const { affiliateDataService } = require('./services/affiliate-data')
const productDatabase = require('./productDatabase')

function setupIPC() {
  // 检查ipcMain是否可用
  if (!ipcMain || !ipcMain.handle) {
    console.error('IPC模块不可用，跳过IPC处理器设置')
    return
  }

  // 数据库操作
  ipcMain.handle('db', async (event, args) => {
    return await database.handleRequest(args)
  })

  // ===== 店铺分组管理处理器 =====

  // 创建店铺分组
  ipcMain.handle('shop_group_create', async (event, args) => {
    const handler = Validator.createHandler(
      {
        groupName: { type: 'string', required: true },
        description: { type: 'string', required: false },
        color: { type: 'string', required: false },
        icon: { type: 'string', required: false },
        shops: { type: 'array', required: false }
      },
      async (validated) => {
        const groupData = {
          id: `group_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
          groupName: validated.groupName,
          description: validated.description || '',
          color: validated.color || '#1890ff',
          icon: validated.icon || 'folder',
          shops: validated.shops || [],
          sort: 1,
          createdAt: new Date(),
          updatedAt: new Date()
        }

        const result = await database.handleRequest({
          dbName: 'shop_groups',
          cmd: 'insert',
          row: groupData
        })

        return {
          success: true,
          data: result,
          message: '分组创建成功'
        }
      }
    )
    return await handler(event, args)
  })

  // 获取所有店铺分组
  ipcMain.handle('shop_group_get_all', async (event, args) => {
    try {
      const groups = await database.handleRequest({
        dbName: 'shop_groups',
        cmd: 'search'
      })

      // 按sort字段排序
      groups.sort((a, b) => (a.sort || 0) - (b.sort || 0))

      return {
        success: true,
        data: groups
      }
    } catch (error) {
      logger.error('获取店铺分组失败', error)
      return { success: false, error: error.message }
    }
  })

  // 更新店铺分组
  ipcMain.handle('shop_group_update', async (event, args) => {
    const handler = Validator.createHandler(
      {
        id: { type: 'string', required: true },
        groupName: { type: 'string', required: false },
        description: { type: 'string', required: false },
        color: { type: 'string', required: false },
        icon: { type: 'string', required: false },
        shops: { type: 'array', required: false },
        sort: { type: 'number', required: false }
      },
      async (validated) => {
        // 先获取现有分组
        const existingGroup = await database.handleRequest({
          dbName: 'shop_groups',
          cmd: 'findById',
          id: validated.id
        })

        if (!existingGroup) {
          return {
            success: false,
            error: '分组不存在'
          }
        }

        // 更新分组数据
        const updateData = {
          _id: validated.id,
          ...existingGroup,
          ...(validated.groupName && { groupName: validated.groupName }),
          ...(validated.description !== undefined && { description: validated.description }),
          ...(validated.color && { color: validated.color }),
          ...(validated.icon && { icon: validated.icon }),
          ...(validated.shops !== undefined && { shops: validated.shops }),
          ...(validated.sort !== undefined && { sort: validated.sort }),
          updatedAt: new Date()
        }

        const result = await database.handleRequest({
          dbName: 'shop_groups',
          cmd: 'update',
          row: updateData
        })

        return {
          success: true,
          data: updateData,
          message: '分组更新成功'
        }
      }
    )
    return await handler(event, args)
  })

  // 删除店铺分组
  ipcMain.handle('shop_group_delete', async (event, args) => {
    const handler = Validator.createHandler(
      {
        id: { type: 'string', required: true }
      },
      async (validated) => {
        // 检查分组是否存在
        const existingGroup = await database.handleRequest({
          dbName: 'shop_groups',
          cmd: 'findById',
          id: validated.id
        })

        if (!existingGroup) {
          return {
            success: false,
            error: '分组不存在'
          }
        }

        // 删除分组
        const result = await database.handleRequest({
          dbName: 'shop_groups',
          cmd: 'delete',
          id: validated.id
        })

        // 同时更新所有属于这个分组的店铺，将groupId设为null
        if (result > 0) {
          const shops = await database.handleRequest({
            dbName: 'shops',
            cmd: 'search'
          })

          for (const shop of shops) {
            if (shop.groupId === validated.id) {
              await database.handleRequest({
                dbName: 'shops',
                cmd: 'update',
                row: {
                  _id: shop._id,
                  groupId: null,
                  updatedAt: new Date()
                }
              })
            }
          }
        }

        return {
          success: true,
          message: '分组删除成功'
        }
      }
    )
    return await handler(event, args)
  })

  // 将店铺添加到分组
  ipcMain.handle('shop_group_add_shops', async (event, args) => {
    const handler = Validator.createHandler(
      {
        groupId: { type: 'string', required: true },
        shopIds: { type: 'array', required: true }
      },
      async (validated) => {
        // 获取分组信息
        const group = await database.handleRequest({
          dbName: 'shop_groups',
          cmd: 'findById',
          id: validated.groupId
        })

        if (!group) {
          return {
            success: false,
            error: '分组不存在'
          }
        }

        // 合并店铺ID列表，去重
        const existingShopIds = group.shops || []
        const newShopIds = [...new Set([...existingShopIds, ...validated.shopIds])]

        // 更新分组的店铺列表
        const result = await database.handleRequest({
          dbName: 'shop_groups',
          cmd: 'update',
          row: {
            _id: validated.groupId,
            shops: newShopIds,
            updatedAt: new Date()
          }
        })

        // 更新每个店铺的groupId
        for (const shopId of validated.shopIds) {
          const shops = await database.handleRequest({
            dbName: 'shops',
            cmd: 'search'
          })

          const shop = shops.find(s => s.shopId === shopId || s._id === shopId)
          if (shop) {
            await database.handleRequest({
              dbName: 'shops',
              cmd: 'update',
              row: {
                _id: shop._id,
                groupId: validated.groupId,
                updatedAt: new Date()
              }
            })
          }
        }

        return {
          success: true,
          data: { shops: newShopIds },
          message: `成功添加 ${validated.shopIds.length} 个店铺到分组`
        }
      }
    )
    return await handler(event, args)
  })

  // 从分组中移除店铺
  ipcMain.handle('shop_group_remove_shops', async (event, args) => {
    const handler = Validator.createHandler(
      {
        groupId: { type: 'string', required: true },
        shopIds: { type: 'array', required: true }
      },
      async (validated) => {
        // 获取分组信息
        const group = await database.handleRequest({
          dbName: 'shop_groups',
          cmd: 'findById',
          id: validated.groupId
        })

        if (!group) {
          return {
            success: false,
            error: '分组不存在'
          }
        }

        // 从分组店铺列表中移除指定店铺
        const remainingShopIds = (group.shops || []).filter(
          shopId => !validated.shopIds.includes(shopId)
        )

        // 更新分组的店铺列表
        await database.handleRequest({
          dbName: 'shop_groups',
          cmd: 'update',
          row: {
            _id: validated.groupId,
            shops: remainingShopIds,
            updatedAt: new Date()
          }
        })

        // 更新每个店铺的groupId为null
        for (const shopId of validated.shopIds) {
          const shops = await database.handleRequest({
            dbName: 'shops',
            cmd: 'search'
          })

          const shop = shops.find(s => s.shopId === shopId || s._id === shopId)
          if (shop && shop.groupId === validated.groupId) {
            await database.handleRequest({
              dbName: 'shops',
              cmd: 'update',
              row: {
                _id: shop._id,
                groupId: null,
                updatedAt: new Date()
              }
            })
          }
        }

        return {
          success: true,
          data: { shops: remainingShopIds },
          message: `成功从分组中移除 ${validated.shopIds.length} 个店铺`
        }
      }
    )
    return await handler(event, args)
  })

  // 获取分组的店铺信息
  ipcMain.handle('shop_group_get_shops', async (event, args) => {
    const handler = Validator.createHandler(
      {
        groupId: { type: 'string', required: false }
      },
      async (validated) => {
        try {
          if (validated.groupId) {
            // 获取指定分组的店铺
            const group = await database.handleRequest({
              dbName: 'shop_groups',
              cmd: 'findById',
              id: validated.groupId
            })

            if (!group) {
              return {
                success: false,
                error: '分组不存在'
              }
            }

            const allShops = await database.handleRequest({
              dbName: 'shops',
              cmd: 'search'
            })

            const groupShops = allShops.filter(shop =>
              (group.shops || []).includes(shop.shopId) ||
              (group.shops || []).includes(shop._id) ||
              shop.groupId === validated.groupId
            )

            return {
              success: true,
              data: {
                group: group,
                shops: groupShops
              }
            }
          } else {
            // 获取未分组店铺
            const allShops = await database.handleRequest({
              dbName: 'shops',
              cmd: 'search'
            })

            const allGroups = await database.handleRequest({
              dbName: 'shop_groups',
              cmd: 'search'
            })

            const groupedShopIds = new Set()
            allGroups.forEach(group => {
              (group.shops || []).forEach(shopId => groupedShopIds.add(shopId))
            })

            const ungroupedShops = allShops.filter(shop =>
              !groupedShopIds.has(shop.shopId) &&
              !groupedShopIds.has(shop._id) &&
              !shop.groupId
            )

            return {
              success: true,
              data: {
                shops: ungroupedShops
              }
            }
          }
        } catch (error) {
          logger.error('获取分组店铺失败', error)
          return { success: false, error: error.message }
        }
      }
    )
    return await handler(event, args)
  })

  // ===== 操作日志管理处理器 =====

  // 创建操作日志
  ipcMain.handle('operation_log_create', async (event, args) => {
    const handler = Validator.createHandler(
      {
        operation: { type: 'string', required: true },
        module: { type: 'string', required: true },
        description: { type: 'string', required: false },
        shopId: { type: 'string', required: false },
        shopName: { type: 'string', required: false },
        userId: { type: 'string', required: false },
        userName: { type: 'string', required: false },
        details: { type: 'object', required: false },
        status: { type: 'string', required: false, enum: ['success', 'failed', 'pending'] },
        ipAddress: { type: 'string', required: false },
        userAgent: { type: 'string', required: false },
        duration: { type: 'number', required: false },
        result: { type: 'object', required: false },
        errorCode: { type: 'string', required: false },
        errorMessage: { type: 'string', required: false }
      },
      async (validated) => {
        try {
          const logData = {
            id: `log_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            operation: validated.operation,
            module: validated.module,
            description: validated.description || '',
            shopId: validated.shopId || '',
            shopName: validated.shopName || '',
            userId: validated.userId || 'system',
            userName: validated.userName || '系统',
            details: validated.details || {},
            status: validated.status || 'success',
            ipAddress: validated.ipAddress || '127.0.0.1',
            userAgent: validated.userAgent || '',
            duration: validated.duration || 0,
            result: validated.result || {},
            errorCode: validated.errorCode || '',
            errorMessage: validated.errorMessage || '',
            createdAt: new Date(),
            updatedAt: new Date()
          }

          const result = await database.handleRequest({
            dbName: 'operation_logs',
            cmd: 'insert',
            row: logData
          })

          logger.info('操作日志创建成功', { logId: logData.id, operation: validated.operation })

          return {
            success: true,
            data: result
          }
        } catch (error) {
          logger.error('创建操作日志失败', error)
          return { success: false, error: error.message }
        }
      }
    )
    return await handler(event, args)
  })

  // 获取操作日志列表
  ipcMain.handle('operation_log_get_all', async (event, args) => {
    const handler = Validator.createHandler(
      {
        page: { type: 'number', required: false, default: 1 },
        limit: { type: 'number', required: false, default: 50 },
        operation: { type: 'string', required: false },
        module: { type: 'string', required: false },
        status: { type: 'string', required: false, enum: ['success', 'failed', 'pending'] },
        userId: { type: 'string', required: false },
        shopId: { type: 'string', required: false },
        startDate: { type: 'string', required: false },
        endDate: { type: 'string', required: false },
        sortBy: { type: 'string', required: false, default: 'createdAt' },
        sortOrder: { type: 'string', required: false, default: 'desc', enum: ['asc', 'desc'] }
      },
      async (validated) => {
        try {
          // 构建查询条件
          const query = {}

          if (validated.operation) {
            query.operation = { $regex: validated.operation, $options: 'i' }
          }

          if (validated.module) {
            query.module = { $regex: validated.module, $options: 'i' }
          }

          if (validated.status) {
            query.status = validated.status
          }

          if (validated.userId) {
            query.userId = validated.userId
          }

          if (validated.shopId) {
            query.shopId = validated.shopId
          }

          // 日期范围查询
          if (validated.startDate || validated.endDate) {
            query.createdAt = {}
            if (validated.startDate) {
              query.createdAt.$gte = new Date(validated.startDate)
            }
            if (validated.endDate) {
              query.createdAt.$lte = new Date(validated.endDate)
            }
          }

          // 排序条件
          const sort = {}
          sort[validated.sortBy] = validated.sortOrder === 'asc' ? 1 : -1

          // 分页查询
          const skip = (validated.page - 1) * validated.limit

          const logs = await database.handleRequest({
            dbName: 'operation_logs',
            cmd: 'findLimit',
            query: query,
            sort: sort,
            skip: skip,
            limit: validated.limit
          })

          // 获取总数
          const totalCount = await database.handleRequest({
            dbName: 'operation_logs',
            cmd: 'count',
            query: query
          })

          // 计算分页信息
          const totalPages = Math.ceil(totalCount / validated.limit)

          return {
            success: true,
            data: {
              logs: logs,
              pagination: {
                currentPage: validated.page,
                totalPages: totalPages,
                totalCount: totalCount,
                limit: validated.limit,
                hasNext: validated.page < totalPages,
                hasPrev: validated.page > 1
              }
            }
          }
        } catch (error) {
          logger.error('获取操作日志列表失败', error)
          return { success: false, error: error.message }
        }
      }
    )
    return await handler(event, args)
  })

  // 获取单个操作日志
  ipcMain.handle('operation_log_get_by_id', async (event, args) => {
    const handler = Validator.createHandler(
      {
        id: { type: 'string', required: true }
      },
      async (validated) => {
        try {
          const log = await database.handleRequest({
            dbName: 'operation_logs',
            cmd: 'findById',
            id: validated.id
          })

          if (!log) {
            return {
              success: false,
              error: '操作日志不存在'
            }
          }

          return {
            success: true,
            data: log
          }
        } catch (error) {
          logger.error('获取操作日志失败', error)
          return { success: false, error: error.message }
        }
      }
    )
    return await handler(event, args)
  })

  // 更新操作日志
  ipcMain.handle('operation_log_update', async (event, args) => {
    const handler = Validator.createHandler(
      {
        id: { type: 'string', required: true },
        status: { type: 'string', required: false, enum: ['success', 'failed', 'pending'] },
        errorMessage: { type: 'string', required: false },
        errorCode: { type: 'string', required: false },
        result: { type: 'object', required: false },
        duration: { type: 'number', required: false }
      },
      async (validated) => {
        try {
          // 检查日志是否存在
          const existingLog = await database.handleRequest({
            dbName: 'operation_logs',
            cmd: 'findById',
            id: validated.id
          })

          if (!existingLog) {
            return {
              success: false,
              error: '操作日志不存在'
            }
          }

          // 构建更新数据
          const updateData = {
            ...existingLog,
            updatedAt: new Date()
          }

          // 只更新提供的字段
          if (validated.status !== undefined) {
            updateData.status = validated.status
          }

          if (validated.errorMessage !== undefined) {
            updateData.errorMessage = validated.errorMessage
          }

          if (validated.errorCode !== undefined) {
            updateData.errorCode = validated.errorCode
          }

          if (validated.result !== undefined) {
            updateData.result = validated.result
          }

          if (validated.duration !== undefined) {
            updateData.duration = validated.duration
          }

          const result = await database.handleRequest({
            dbName: 'operation_logs',
            cmd: 'update',
            row: updateData
          })

          logger.info('操作日志更新成功', { logId: validated.id })

          return {
            success: true,
            data: result
          }
        } catch (error) {
          logger.error('更新操作日志失败', error)
          return { success: false, error: error.message }
        }
      }
    )
    return await handler(event, args)
  })

  // ===== 权限管理处理器 =====

  // 创建用户
  ipcMain.handle('user_create', async (event, args) => {
    const handler = Validator.createHandler(
      {
        username: { type: 'string', required: true },
        password: { type: 'string', required: true },
        email: { type: 'string', required: false },
        displayName: { type: 'string', required: false },
        avatar: { type: 'string', required: false },
        status: { type: 'string', required: false, enum: ['active', 'inactive', 'locked'] },
        phone: { type: 'string', required: false }
      },
      async (validated) => {
        try {
          // 检查用户名是否已存在
          const existingUsers = await database.handleRequest({
            dbName: 'users',
            cmd: 'search'
          })

          const usernameExists = existingUsers.some(user => user.username === validated.username)
          if (usernameExists) {
            return {
              success: false,
              error: '用户名已存在'
            }
          }

          const userData = {
            id: `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            username: validated.username,
            password: validated.password, // 在实际应用中应该加密
            email: validated.email || '',
            displayName: validated.displayName || validated.username,
            avatar: validated.avatar || '',
            status: validated.status || 'active',
            phone: validated.phone || '',
            createdAt: new Date(),
            updatedAt: new Date(),
            lastLoginAt: null,
            loginCount: 0
          }

          const result = await database.handleRequest({
            dbName: 'users',
            cmd: 'insert',
            row: userData
          })

          logger.info('用户创建成功', { userId: userData.id, username: validated.username })

          return {
            success: true,
            data: result
          }
        } catch (error) {
          logger.error('创建用户失败', error)
          return { success: false, error: error.message }
        }
      }
    )
    return await handler(event, args)
  })

  // 获取所有用户
  ipcMain.handle('user_get_all', async (event, args) => {
    const handler = Validator.createHandler(
      {
        page: { type: 'number', required: false, default: 1 },
        limit: { type: 'number', required: false, default: 50 },
        status: { type: 'string', required: false },
        username: { type: 'string', required: false },
        sortBy: { type: 'string', required: false, default: 'createdAt' },
        sortOrder: { type: 'string', required: false, default: 'desc', enum: ['asc', 'desc'] }
      },
      async (validated) => {
        try {
          const query = {}

          if (validated.status) {
            query.status = validated.status
          }

          if (validated.username) {
            query.username = { $regex: validated.username, $options: 'i' }
          }

          const sort = {}
          sort[validated.sortBy] = validated.sortOrder === 'asc' ? 1 : -1
          const skip = (validated.page - 1) * validated.limit

          const users = await database.handleRequest({
            dbName: 'users',
            cmd: 'findLimit',
            query: query,
            sort: sort,
            skip: skip,
            limit: validated.limit
          })

          const totalCount = await database.handleRequest({
            dbName: 'users',
            cmd: 'count',
            query: query
          })

          const totalPages = Math.ceil(totalCount / validated.limit)

          // 移除密码字段
          const safeUsers = users.map(user => {
            const { password, ...safeUser } = user
            return safeUser
          })

          return {
            success: true,
            data: {
              users: safeUsers,
              pagination: {
                currentPage: validated.page,
                totalPages: totalPages,
                totalCount: totalCount,
                limit: validated.limit,
                hasNext: validated.page < totalPages,
                hasPrev: validated.page > 1
              }
            }
          }
        } catch (error) {
          logger.error('获取用户列表失败', error)
          return { success: false, error: error.message }
        }
      }
    )
    return await handler(event, args)
  })

  // 更新用户
  ipcMain.handle('user_update', async (event, args) => {
    const handler = Validator.createHandler(
      {
        id: { type: 'string', required: true },
        email: { type: 'string', required: false },
        displayName: { type: 'string', required: false },
        avatar: { type: 'string', required: false },
        status: { type: 'string', required: false, enum: ['active', 'inactive', 'locked'] },
        phone: { type: 'string', required: false },
        password: { type: 'string', required: false }
      },
      async (validated) => {
        try {
          const existingUser = await database.handleRequest({
            dbName: 'users',
            cmd: 'findById',
            id: validated.id
          })

          if (!existingUser) {
            return {
              success: false,
              error: '用户不存在'
            }
          }

          const updateData = {
            ...existingUser,
            updatedAt: new Date()
          }

          // 只更新提供的字段
          if (validated.email !== undefined) updateData.email = validated.email
          if (validated.displayName !== undefined) updateData.displayName = validated.displayName
          if (validated.avatar !== undefined) updateData.avatar = validated.avatar
          if (validated.status !== undefined) updateData.status = validated.status
          if (validated.phone !== undefined) updateData.phone = validated.phone
          if (validated.password !== undefined) updateData.password = validated.password

          const result = await database.handleRequest({
            dbName: 'users',
            cmd: 'update',
            row: updateData
          })

          logger.info('用户更新成功', { userId: validated.id })

          return {
            success: true,
            data: result
          }
        } catch (error) {
          logger.error('更新用户失败', error)
          return { success: false, error: error.message }
        }
      }
    )
    return await handler(event, args)
  })

  // 删除用户
  ipcMain.handle('user_delete', async (event, args) => {
    const handler = Validator.createHandler(
      {
        id: { type: 'string', required: true }
      },
      async (validated) => {
        try {
          const existingUser = await database.handleRequest({
            dbName: 'users',
            cmd: 'findById',
            id: validated.id
          })

          if (!existingUser) {
            return {
              success: false,
              error: '用户不存在'
            }
          }

          const result = await database.handleRequest({
            dbName: 'users',
            cmd: 'delete',
            id: validated.id
          })

          // 删除用户角色关联
          await database.handleRequest({
            dbName: 'user_roles',
            cmd: 'search'
          }).then(userRoles => {
            const userRoleRelations = userRoles.filter(ur => ur.userId === validated.id)
            userRoleRelations.forEach(ur => {
              database.handleRequest({
                dbName: 'user_roles',
                cmd: 'delete',
                id: ur._id
              })
            })
          })

          logger.info('用户删除成功', { userId: validated.id })

          return {
            success: true,
            data: result
          }
        } catch (error) {
          logger.error('删除用户失败', error)
          return { success: false, error: error.message }
        }
      }
    )
    return await handler(event, args)
  })

  // 创建角色
  ipcMain.handle('role_create', async (event, args) => {
    const handler = Validator.createHandler(
      {
        name: { type: 'string', required: true },
        description: { type: 'string', required: false },
        permissions: { type: 'array', required: false },
        status: { type: 'string', required: false, enum: ['active', 'inactive'] }
      },
      async (validated) => {
        try {
          // 检查角色名是否已存在
          const existingRoles = await database.handleRequest({
            dbName: 'roles',
            cmd: 'search'
          })

          const nameExists = existingRoles.some(role => role.name === validated.name)
          if (nameExists) {
            return {
              success: false,
              error: '角色名称已存在'
            }
          }

          const roleData = {
            id: `role_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            name: validated.name,
            description: validated.description || '',
            permissions: validated.permissions || [],
            status: validated.status || 'active',
            createdAt: new Date(),
            updatedAt: new Date()
          }

          const result = await database.handleRequest({
            dbName: 'roles',
            cmd: 'insert',
            row: roleData
          })

          logger.info('角色创建成功', { roleId: roleData.id, roleName: validated.name })

          return {
            success: true,
            data: result
          }
        } catch (error) {
          logger.error('创建角色失败', error)
          return { success: false, error: error.message }
        }
      }
    )
    return await handler(event, args)
  })

  // 获取所有角色
  ipcMain.handle('role_get_all', async (event, args) => {
    const handler = Validator.createHandler(
      {
        status: { type: 'string', required: false }
      },
      async (validated) => {
        try {
          const query = {}
          if (validated.status) {
            query.status = validated.status
          }

          const roles = await database.handleRequest({
            dbName: 'roles',
            cmd: 'search'
          })

          const activeRoles = validated.status
            ? roles.filter(role => role.status === validated.status)
            : roles

          return {
            success: true,
            data: activeRoles
          }
        } catch (error) {
          logger.error('获取角色列表失败', error)
          return { success: false, error: error.message }
        }
      }
    )
    return await handler(event, args)
  })

  // 更新角色
  ipcMain.handle('role_update', async (event, args) => {
    const handler = Validator.createHandler(
      {
        id: { type: 'string', required: true },
        name: { type: 'string', required: false },
        description: { type: 'string', required: false },
        permissions: { type: 'array', required: false },
        status: { type: 'string', required: false, enum: ['active', 'inactive'] }
      },
      async (validated) => {
        try {
          const existingRole = await database.handleRequest({
            dbName: 'roles',
            cmd: 'findById',
            id: validated.id
          })

          if (!existingRole) {
            return {
              success: false,
              error: '角色不存在'
            }
          }

          const updateData = {
            ...existingRole,
            updatedAt: new Date()
          }

          if (validated.name !== undefined) updateData.name = validated.name
          if (validated.description !== undefined) updateData.description = validated.description
          if (validated.permissions !== undefined) updateData.permissions = validated.permissions
          if (validated.status !== undefined) updateData.status = validated.status

          const result = await database.handleRequest({
            dbName: 'roles',
            cmd: 'update',
            row: updateData
          })

          logger.info('角色更新成功', { roleId: validated.id })

          return {
            success: true,
            data: result
          }
        } catch (error) {
          logger.error('更新角色失败', error)
          return { success: false, error: error.message }
        }
      }
    )
    return await handler(event, args)
  })

  // 删除角色
  ipcMain.handle('role_delete', async (event, args) => {
    const handler = Validator.createHandler(
      {
        id: { type: 'string', required: true }
      },
      async (validated) => {
        try {
          const existingRole = await database.handleRequest({
            dbName: 'roles',
            cmd: 'findById',
            id: validated.id
          })

          if (!existingRole) {
            return {
              success: false,
              error: '角色不存在'
            }
          }

          const result = await database.handleRequest({
            dbName: 'roles',
            cmd: 'delete',
            id: validated.id
          })

          // 删除用户角色关联
          await database.handleRequest({
            dbName: 'user_roles',
            cmd: 'search'
          }).then(userRoles => {
            const userRoleRelations = userRoles.filter(ur => ur.roleId === validated.id)
            userRoleRelations.forEach(ur => {
              database.handleRequest({
                dbName: 'user_roles',
                cmd: 'delete',
                id: ur._id
              })
            })
          })

          logger.info('角色删除成功', { roleId: validated.id })

          return {
            success: true,
            data: result
          }
        } catch (error) {
          logger.error('删除角色失败', error)
          return { success: false, error: error.message }
        }
      }
    )
    return await handler(event, args)
  })

  // 分配用户角色
  ipcMain.handle('user_role_assign', async (event, args) => {
    const handler = Validator.createHandler(
      {
        userId: { type: 'string', required: true },
        roleIds: { type: 'array', required: true }
      },
      async (validated) => {
        try {
          // 删除现有的用户角色关联
          const existingUserRoles = await database.handleRequest({
            dbName: 'user_roles',
            cmd: 'search'
          })

          const currentUserRoles = existingUserRoles.filter(ur => ur.userId === validated.userId)
          currentUserRoles.forEach(ur => {
            database.handleRequest({
              dbName: 'user_roles',
              cmd: 'delete',
              id: ur._id
            })
          })

          // 创建新的用户角色关联
          for (const roleId of validated.roleIds) {
            const userRoleData = {
              id: `ur_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
              userId: validated.userId,
              roleId: roleId,
              createdAt: new Date(),
              updatedAt: new Date()
            }

            await database.handleRequest({
              dbName: 'user_roles',
              cmd: 'insert',
              row: userRoleData
            })
          }

          logger.info('用户角色分配成功', { userId: validated.userId, roleIds: validated.roleIds })

          return {
            success: true,
            data: { assignedRoles: validated.roleIds }
          }
        } catch (error) {
          logger.error('分配用户角色失败', error)
          return { success: false, error: error.message }
        }
      }
    )
    return await handler(event, args)
  })

  // 获取用户角色
  ipcMain.handle('user_get_roles', async (event, args) => {
    const handler = Validator.createHandler(
      {
        userId: { type: 'string', required: true }
      },
      async (validated) => {
        try {
          const userRoles = await database.handleRequest({
            dbName: 'user_roles',
            cmd: 'search'
          })

          const userRoleRelations = userRoles.filter(ur => ur.userId === validated.userId)
          const roleIds = userRoleRelations.map(ur => ur.roleId)

          if (roleIds.length === 0) {
            return {
              success: true,
              data: []
            }
          }

          const roles = await database.handleRequest({
            dbName: 'roles',
            cmd: 'search'
          })

          const userRolesData = roles.filter(role => roleIds.includes(role.id))

          return {
            success: true,
            data: userRolesData
          }
        } catch (error) {
          logger.error('获取用户角色失败', error)
          return { success: false, error: error.message }
        }
      }
    )
    return await handler(event, args)
  })

  // 检查用户权限
  ipcMain.handle('user_check_permission', async (event, args) => {
    const handler = Validator.createHandler(
      {
        userId: { type: 'string', required: true },
        permission: { type: 'string', required: true }
      },
      async (validated) => {
        try {
          // 获取用户角色
          const userRolesResponse = await database.handleRequest({
            dbName: 'user_roles',
            cmd: 'search'
          })

          const userRoleRelations = userRolesResponse.filter(ur => ur.userId === validated.userId)
          const roleIds = userRoleRelations.map(ur => ur.roleId)

          if (roleIds.length === 0) {
            return {
              success: true,
              data: { hasPermission: false }
            }
          }

          // 获取角色信息
          const roles = await database.handleRequest({
            dbName: 'roles',
            cmd: 'search'
          })

          const userRolesData = roles.filter(role =>
            roleIds.includes(role.id) && role.status === 'active'
          )

          // 检查是否有权限
          for (const role of userRolesData) {
            if (role.permissions && role.permissions.includes(validated.permission)) {
              return {
                success: true,
                data: { hasPermission: true }
              }
            }
          }

          return {
            success: true,
            data: { hasPermission: false }
          }
        } catch (error) {
          logger.error('检查用户权限失败', error)
          return { success: false, error: error.message }
        }
      }
    )
    return await handler(event, args)
  })

  // 获取权限列表
  ipcMain.handle('permission_get_all', async (event, args) => {
    const handler = Validator.createHandler(
      {},
      async (validated) => {
        try {
          // 返回系统预定义的权限列表
          const permissions = [
            // 用户管理权限
            { id: 'user.view', name: '查看用户', module: 'user', description: '查看用户列表和详情' },
            { id: 'user.create', name: '创建用户', module: 'user', description: '创建新用户' },
            { id: 'user.update', name: '更新用户', module: 'user', description: '更新用户信息' },
            { id: 'user.delete', name: '删除用户', module: 'user', description: '删除用户' },
            { id: 'user.assign_role', name: '分配用户角色', module: 'user', description: '为用户分配角色' },

            // 角色管理权限
            { id: 'role.view', name: '查看角色', module: 'role', description: '查看角色列表和详情' },
            { id: 'role.create', name: '创建角色', module: 'role', description: '创建新角色' },
            { id: 'role.update', name: '更新角色', module: 'role', description: '更新角色信息' },
            { id: 'role.delete', name: '删除角色', module: 'role', description: '删除角色' },

            // 店铺管理权限
            { id: 'shop.view', name: '查看店铺', module: 'shop', description: '查看店铺列表和详情' },
            { id: 'shop.create', name: '创建店铺', module: 'shop', description: '添加新店铺' },
            { id: 'shop.update', name: '更新店铺', module: 'shop', description: '更新店铺信息' },
            { id: 'shop.delete', name: '删除店铺', module: 'shop', description: '删除店铺' },
            { id: 'shop.sync', name: '同步店铺', module: 'shop', description: '同步店铺数据' },

            // 分组管理权限
            { id: 'group.view', name: '查看分组', module: 'group', description: '查看店铺分组' },
            { id: 'group.create', name: '创建分组', module: 'group', description: '创建店铺分组' },
            { id: 'group.update', name: '更新分组', module: 'group', description: '更新店铺分组' },
            { id: 'group.delete', name: '删除分组', module: 'group', description: '删除店铺分组' },

            // 操作日志权限
            { id: 'log.view', name: '查看日志', module: 'log', description: '查看操作日志' },
            { id: 'log.delete', name: '删除日志', module: 'log', description: '删除操作日志' },

            // 自动化操作权限
            { id: 'automation.view', name: '查看自动化', module: 'automation', description: '查看自动化设置' },
            { id: 'automation.execute', name: '执行自动化', module: 'automation', description: '执行自动化操作' },
            { id: 'automation.manage', name: '管理自动化', module: 'automation', description: '管理自动化设置' },

            // 数据导出权限
            { id: 'export.view', name: '查看导出', module: 'export', description: '查看导出记录' },
            { id: 'export.execute', name: '执行导出', module: 'export', description: '执行数据导出' },

            // 系统管理权限
            { id: 'system.view', name: '查看系统', module: 'system', description: '查看系统信息' },
            { id: 'system.manage', name: '管理系统', module: 'system', description: '管理系统设置' }
          ]

          return {
            success: true,
            data: permissions
          }
        } catch (error) {
          logger.error('获取权限列表失败', error)
          return { success: false, error: error.message }
        }
      }
    )
    return await handler(event, args)
  })

  // 窗口管理
  ipcMain.handle('openWindow', async (event, args) => {
    return await windowManager.openWindow(args)
  })

  ipcMain.handle('closeWindow', async (event, args) => {
    return await windowManager.closeWindow(args)
  })

  ipcMain.handle('getMainWindowInfo', async (event, args) => {
    const mainWindow = require('electron').BrowserWindow.getAllWindows()[0]
    if (!mainWindow) return { error: '找不到主窗口' }

    return {
      winId: mainWindow.id,
      winBounds: mainWindow.getBounds(),
      isMaximized: mainWindow.isMaximized(),
      isMinimized: mainWindow.isMinimized(),
      isFullScreen: mainWindow.isFullScreen(),
      isFocused: mainWindow.isFocused()
    }
  })

  // HTTP请求
  ipcMain.handle('http', async (event, args) => {
    return await httpService.request(args)
  })

  // Cookie管理
  ipcMain.handle('get_cookies', async (event, args) => {
    return await cookieService.getCookies(args)
  })

  ipcMain.handle('set_cookies', async (event, args) => {
    return await cookieService.setCookies(args)
  })

  ipcMain.handle('clear_session', async (event, args) => {
    return await cookieService.clearSession(args)
  })

  // 文件操作
  ipcMain.handle('uploadFile', async (event, args) => {
    return await fileService.uploadFile(args)
  })

  // 通知
  ipcMain.handle('send_notification', async (event, args) => {
    return await notificationService.sendNotification(args)
  })

  // 拼多多相关
  ipcMain.handle('pdd_login', async (event, args) => {
    return await pddService.login(args)
  })

  ipcMain.handle('pdd_get_shops', async (event, args) => {
    return await pddService.getShops(args)
  })

  ipcMain.handle('pdd_get_shop_data', async (event, args) => {
    return await pddService.getShopData(args)
  })

  ipcMain.handle('pdd_auto_operation', async (event, args) => {
    return await pddService.autoOperation(args)
  })

  // 拼多多登录管理
  ipcMain.handle('pdd_check_login_status', async (event, args) => {
    return await pddService.checkLoginStatus(args)
  })

  ipcMain.handle('pdd_refresh_login', async (event, args) => {
    return await pddService.refreshLogin(args)
  })

  ipcMain.handle('pdd_logout', async (event, args) => {
    return await pddService.logout(args)
  })

  // 拼多多数据同步
  ipcMain.handle('pdd_sync_shop_data', async (event, args) => {
    return await pddService.syncShopData(args)
  })

  ipcMain.handle('pdd_sync_all_shops', async (event, args) => {
    return await pddService.syncAllShops(args)
  })

  ipcMain.handle('pdd_start_auto_sync', async (event, args) => {
    return await pddService.startAutoSync(args)
  })

  ipcMain.handle('pdd_stop_auto_sync', async (event, args) => {
    return await pddService.stopAutoSync()
  })

  // 数据导出
  ipcMain.handle('export_shop_data', async (event, args) => {
    return await dataExportService.exportShopData(args)
  })

  ipcMain.handle('export_all_shops_data', async (event, args) => {
    return await dataExportService.exportAllShopsData(args)
  })

  ipcMain.handle('generate_data_report', async (event, args) => {
    return await dataExportService.generateDataReport(args)
  })

  ipcMain.handle('open_export_folder', async (event, args) => {
    return await dataExportService.openExportFolder()
  })

  ipcMain.handle('get_export_history', async (event, args) => {
    return await dataExportService.getExportHistory()
  })

  ipcMain.handle('delete_export_file', async (event, args) => {
    return await dataExportService.deleteExportFile(args.fileName)
  })

  // 拼多多云同步
  ipcMain.handle('pdd_cloud_sync_full', async (event, args) => {
    return await pddCloudSyncService.performFullSync()
  })

  ipcMain.handle('pdd_cloud_sync_shop', async (event, args) => {
    return await pddCloudSyncService.syncShopData(args)
  })

  ipcMain.handle('pdd_cloud_sync_trigger', async (event, args) => {
    return await pddCloudSyncService.triggerSync(args.shopIds)
  })

  ipcMain.handle('pdd_cloud_sync_status', async (event, args) => {
    return pddCloudSyncService.getSyncStatus()
  })

  // 应用信息
  ipcMain.handle('get_app_info', async (event, args) => {
    const { app } = require('electron')
    return {
      version: app.getVersion(),
      name: app.getName(),
      path: app.getAppPath()
    }
  })

  // ===== PDD API真实集成处理器 =====

  // OAuth授权处理
  ipcMain.handle('pdd_auth_get_auth_url', async (event, args) => {
    try {
      const scope = args?.scope || 'all'
      const authUrl = pddAuthService.generateAuthUrl(scope)
      return {
        success: true,
        data: { authUrl }
      }
    } catch (error) {
      logger.error('生成授权URL失败', error)
      return { success: false, error: error.message }
    }
  })

  // 打开OAuth授权浏览器窗口
  ipcMain.handle('pdd_auth_open_browser', async (event, args) => {
    try {
      const scope = args?.scope || 'all'
      const authUrl = pddAuthService.generateAuthUrl(scope)

      logger.info('正在打开OAuth授权浏览器窗口', { authUrl: authUrl.substring(0, 100) + '...' })

      // 创建用于授权的浏览器窗口
      const authWindow = new BrowserWindow({
        width: 1000,
        height: 700,
        webPreferences: {
          nodeIntegration: false,
          contextIsolation: true,
          sandbox: true
        },
        icon: require('./config').IconPath
      })

      // 加载授权URL
      await authWindow.loadURL(authUrl)

      // 监听窗口关闭
      authWindow.on('closed', () => {
        logger.info('OAuth授权窗口已关闭')
      })

      logger.info('OAuth授权窗口已打开')

      return {
        success: true,
        data: { message: '授权窗口已打开，请在浏览器中完成授权' }
      }
    } catch (error) {
      logger.error('打开OAuth授权窗口失败', error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('pdd_auth_handle_callback', async (event, args) => {
    const handler = Validator.createHandler(
      {
        callbackUrl: { type: 'url', required: true }
      },
      async (validated) => {
        const result = await pddAuthService.handleCallback(validated.callbackUrl)
        // 同步Token到API客户端
        pddApiClient.setAccessToken(result.accessToken, result.expiresIn)
        return result
      }
    )
    return await handler(event, args)
  })

  ipcMain.handle('pdd_auth_get_token_info', async (event, args) => {
    try {
      const tokenInfo = pddAuthService.getTokenInfo()
      return {
        success: true,
        data: tokenInfo
      }
    } catch (error) {
      logger.error('获取Token信息失败', error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('pdd_auth_check_auth', async (event, args) => {
    try {
      const isAuthenticated = pddAuthService.isAuthenticated()
      return {
        success: true,
        data: { isAuthenticated }
      }
    } catch (error) {
      logger.error('检查授权状态失败', error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('pdd_auth_logout', async (event, args) => {
    try {
      await pddAuthService.revokeAuthorization()
      return {
        success: true,
        data: { message: '已登出' }
      }
    } catch (error) {
      logger.error('登出失败', error)
      return { success: false, error: error.message }
    }
  })

  // 实时数据同步处理
  ipcMain.handle('pdd_real_sync_shop_stats', async (event, args) => {
    const handler = Validator.createHandler(
      {
        shopId: { type: 'id', required: true }
      },
      async (validated) => {
        return await pddRealSyncService.syncShopStats(validated.shopId)
      }
    )
    return await handler(event, args)
  })

  ipcMain.handle('pdd_real_sync_sales_data', async (event, args) => {
    const handler = Validator.createHandler(
      {
        shopId: { type: 'id', required: true },
        startDate: { type: 'date', required: true },
        endDate: { type: 'date', required: true }
      },
      async (validated) => {
        return await pddRealSyncService.syncSalesData(
          validated.shopId,
          validated.startDate,
          validated.endDate
        )
      }
    )
    return await handler(event, args)
  })

  ipcMain.handle('pdd_real_sync_products', async (event, args) => {
    const handler = Validator.createHandler(
      {
        shopId: { type: 'id', required: true },
        page: { type: 'number', required: false, min: 1 },
        pageSize: { type: 'number', required: false, min: 1, max: 100 }
      },
      async (validated) => {
        return await pddRealSyncService.syncProducts(
          validated.shopId,
          validated.page || 1,
          validated.pageSize || 100
        )
      }
    )
    return await handler(event, args)
  })

  ipcMain.handle('pdd_real_sync_orders', async (event, args) => {
    const handler = Validator.createHandler(
      {
        startDate: { type: 'date', required: true },
        endDate: { type: 'date', required: true },
        status: { type: 'number', required: false },
        page: { type: 'number', required: false, min: 1 },
        pageSize: { type: 'number', required: false, min: 1, max: 100 }
      },
      async (validated) => {
        return await pddRealSyncService.syncOrders(
          validated.startDate,
          validated.endDate,
          validated.status,
          validated.page || 1,
          validated.pageSize || 100
        )
      }
    )
    return await handler(event, args)
  })

  ipcMain.handle('pdd_real_batch_update_prices', async (event, args) => {
    const handler = Validator.createHandler(
      {
        priceUpdates: { type: 'array', required: true }
      },
      async (validated) => {
        return await pddRealSyncService.batchUpdatePrices(validated.priceUpdates)
      }
    )
    return await handler(event, args)
  })

  ipcMain.handle('pdd_real_sync_all_shops', async (event, args) => {
    const handler = Validator.createHandler(
      {
        shopIds: { type: 'array', required: true }
      },
      async (validated) => {
        return await pddRealSyncService.syncAllShops(validated.shopIds)
      }
    )
    return await handler(event, args)
  })

  ipcMain.handle('pdd_real_start_auto_sync', async (event, args) => {
    const handler = Validator.createHandler(
      {
        shopIds: { type: 'array', required: true },
        intervalMinutes: { type: 'number', required: false, min: 1, max: 60 }
      },
      async (validated) => {
        pddRealSyncService.startAutoSync(validated.shopIds, validated.intervalMinutes || 5)
        return { success: true, message: '自动同步已启动' }
      }
    )
    return await handler(event, args)
  })

  ipcMain.handle('pdd_real_stop_auto_sync', async (event, args) => {
    try {
      pddRealSyncService.stopAutoSync()
      return { success: true, message: '自动同步已停止' }
    } catch (error) {
      logger.error('停止自动同步失败', error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('pdd_real_get_sync_status', async (event, args) => {
    try {
      const status = pddRealSyncService.getSyncStatus()
      return { success: true, data: status }
    } catch (error) {
      logger.error('获取同步状态失败', error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('dashboard_get_summary', async (event, args) => {
    try {
      return await dashboardService.getDashboardSummary(args)
    } catch (error) {
      logger.error('获取仪表盘汇总失败', error)
      return { success: false, error: error.message }
    }
  })

  // API健康检查
  ipcMain.handle('pdd_api_health_check', async (event, args) => {
    try {
      const health = await pddApiClient.healthCheck()
      return {
        success: health.healthy,
        data: health
      }
    } catch (error) {
      logger.error('API健康检查失败', error)
      return { success: false, error: error.message }
    }
  })

  // ===== 新增数据获取处理器 =====

  ipcMain.handle('pdd_real_sync_promotion_data', async (event, args) => {
    const handler = Validator.createHandler(
      {
        shopId: { type: 'id', required: true },
        startDate: { type: 'date', required: true },
        endDate: { type: 'date', required: true }
      },
      async (validated) => {
        return await pddRealSyncService.syncPromotionData(
          validated.shopId,
          validated.startDate,
          validated.endDate
        )
      }
    )
    return await handler(event, args)
  })

  ipcMain.handle('pdd_real_sync_visitor_data', async (event, args) => {
    const handler = Validator.createHandler(
      {
        shopId: { type: 'id', required: true },
        date: { type: 'date', required: true }
      },
      async (validated) => {
        return await pddRealSyncService.syncVisitorData(
          validated.shopId,
          validated.date
        )
      }
    )
    return await handler(event, args)
  })

  ipcMain.handle('pdd_real_sync_penalty_data', async (event, args) => {
    const handler = Validator.createHandler(
      {
        shopId: { type: 'id', required: true },
        startDate: { type: 'date', required: true },
        endDate: { type: 'date', required: true }
      },
      async (validated) => {
        return await pddRealSyncService.syncPenaltyData(
          validated.shopId,
          validated.startDate,
          validated.endDate
        )
      }
    )
    return await handler(event, args)
  })

  ipcMain.handle('pdd_real_get_complete_shop_stats', async (event, args) => {
    const handler = Validator.createHandler(
      {
        shopId: { type: 'id', required: true },
        date: { type: 'date', required: true }
      },
      async (validated) => {
        return await pddRealSyncService.getCompleteShopStats(
          validated.shopId,
          validated.date
        )
      }
    )
    return await handler(event, args)
  })

  ipcMain.handle('pdd_real_sync_all_complete_stats', async (event, args) => {
    const handler = Validator.createHandler(
      {
        shopIds: { type: 'array', required: true },
        date: { type: 'date', required: true }
      },
      async (validated) => {
        const results = {
          success: true,
          data: {
            total: validated.shopIds.length,
            successStats: [],
            failedStats: []
          }
        }

        for (const shopId of validated.shopIds) {
          try {
            const result = await pddRealSyncService.getCompleteShopStats(shopId, validated.date)
            if (result.success) {
              results.data.successStats.push(result.data)
            } else {
              results.data.failedStats.push({ shopId, error: result.error })
            }
            // 避免频率限制
            await new Promise(resolve => setTimeout(resolve, 500))
          } catch (error) {
            results.data.failedStats.push({ shopId, error: error.message })
          }
        }

        return results
      }
    )
    return await handler(event, args)
  })

  // ===== 数据可视化API处理器 =====

  // 获取统计数据API
  ipcMain.handle('pdd_get_statistics_data', async (event, args) => {
    const handler = Validator.createHandler(
      {
        time: { type: 'string', required: true },
        period_type: { type: 'number', required: true },
        statistics_type: { type: 'number', required: true },
        page: { type: 'number', required: false, default: 1 },
        page_size: { type: 'number', required: false, default: 20 }
      },
      async (validated) => {
        try {
          const { PDDApiClient } = require('./services/pdd-api-client')
          const pddApiClient = new PDDApiClient()

          // 获取第一个有授权的店铺
          const shopDatabase = require('./database')
          const shops = await shopDatabase.getAllShops()

          if (!shops || shops.length === 0) {
            return {
              success: false,
              error: '没有找到店铺数据'
            }
          }

          const authShop = shops.find(shop => shop.accessToken)
          if (!authShop) {
            return {
              success: false,
              error: '没有已授权的店铺'
            }
          }

          // 设置访问令牌
          pddApiClient.accessToken = authShop.accessToken

          // 调用API获取统计数据
          const response = await pddApiClient.getStatisticsData(
            validated.time,
            validated.period_type,
            validated.statistics_type,
            validated.page,
            validated.page_size
          )

          return {
            success: true,
            data: response
          }
        } catch (error) {
          logger.error('获取统计数据失败:', error)
          return {
            success: false,
            error: error.message
          }
        }
      }
    )
    return await handler(event, args)
  })

  // 获取增量订单列表API
  ipcMain.handle('pdd_get_order_list_increment', async (event, args) => {
    const handler = Validator.createHandler(
      {
        start_update_time: { type: 'number', required: true },
        end_update_time: { type: 'number', required: true },
        page: { type: 'number', required: false, default: 1 },
        page_size: { type: 'number', required: false, default: 50 }
      },
      async (validated) => {
        try {
          const { PDDApiClient } = require('./services/pdd-api-client')
          const pddApiClient = new PDDApiClient()

          // 获取第一个有���权的店铺
          const shopDatabase = require('./database')
          const shops = await shopDatabase.getAllShops()

          if (!shops || shops.length === 0) {
            return {
              success: false,
              error: '没有找到店铺数据'
            }
          }

          const authShop = shops.find(shop => shop.accessToken)
          if (!authShop) {
            return {
              success: false,
              error: '没有已授权的店铺'
            }
          }

          // 设置访问令牌
          pddApiClient.accessToken = authShop.accessToken

          // 调用API获取增量订单列表
          const response = await pddApiClient.getOrderListIncrement(
            validated.start_update_time,
            validated.end_update_time,
            validated.page,
            validated.page_size
          )

          return {
            success: true,
            data: response
          }
        } catch (error) {
          logger.error('获取增量订单列表失败:', error)
          return {
            success: false,
            error: error.message
          }
        }
      }
    )
    return await handler(event, args)
  })

  // 取消用户消息服务API (用于店铺删除)
  ipcMain.handle('pdd_cancel_user_message', async (event, args) => {
    const handler = Validator.createHandler(
      {
        owner_id: { type: 'string', required: true }
      },
      async (validated) => {
        try {
          const { PDDApiClient } = require('./services/pdd-api-client')
          const pddApiClient = new PDDApiClient()

          // 获取第一个有授权的店铺
          const shopDatabase = require('./database')
          const shops = await shopDatabase.getAllShops()

          if (!shops || shops.length === 0) {
            return {
              success: false,
              error: '没有找到店铺数据'
            }
          }

          const authShop = shops.find(shop => shop.accessToken)
          if (!authShop) {
            return {
              success: false,
              error: '没有已授权的店铺'
            }
          }

          // 设置访问令牌
          pddApiClient.accessToken = authShop.accessToken

          // 调用API取消用户消息服务
          const response = await pddApiClient.cancelUserMessage(validated.owner_id)

          return {
            success: true,
            data: response
          }
        } catch (error) {
          logger.error('取消用户消息服务失败:', error)
          return {
            success: false,
            error: error.message
          }
        }
      }
    )
    return await handler(event, args)
  })

  // ===== 店铺窗口管理处理器 =====

  ipcMain.handle('shop_window_create', async (event, args) => {
    const handler = Validator.createHandler(
      {
        shopId: { type: 'id', required: true },
        shopName: { type: 'string', required: false }
      },
      async (validated) => {
        return await shopWindowManager.createShopWindow(
          validated.shopId,
          validated.shopName
        )
      }
    )
    return await handler(event, args)
  })

  ipcMain.handle('shop_window_close', async (event, args) => {
    const handler = Validator.createHandler(
      {
        shopId: { type: 'id', required: true }
      },
      async (validated) => {
        return await shopWindowManager.closeShopWindow(validated.shopId)
      }
    )
    return await handler(event, args)
  })

  ipcMain.handle('shop_window_refresh', async (event, args) => {
    const handler = Validator.createHandler(
      {
        shopId: { type: 'id', required: true }
      },
      async (validated) => {
        return await shopWindowManager.refreshShopWindow(validated.shopId)
      }
    )
    return await handler(event, args)
  })

  ipcMain.handle('shop_window_get_info', async (event, args) => {
    const handler = Validator.createHandler(
      {
        shopId: { type: 'id', required: false }
      },
      async (validated) => {
        if (validated.shopId) {
          const info = shopWindowManager.getShopWindowInfo(validated.shopId)
          return {
            success: info !== null,
            data: info,
            error: info ? null : '店铺窗口不存在'
          }
        } else {
          const allWindows = shopWindowManager.getAllShopWindows()
          return {
            success: true,
            data: allWindows
          }
        }
      }
    )
    return await handler(event, args)
  })

  ipcMain.handle('shop_window_toggle', async (event, args) => {
    const handler = Validator.createHandler(
      {
        shopId: { type: 'id', required: true }
      },
      async (validated) => {
        return await shopWindowManager.toggleShopWindow(validated.shopId)
      }
    )
    return await handler(event, args)
  })

  ipcMain.handle('shop_window_focus', async (event, args) => {
    const handler = Validator.createHandler(
      {
        shopId: { type: 'id', required: true }
      },
      async (validated) => {
        return await shopWindowManager.focusShopWindow(validated.shopId)
      }
    )
    return await handler(event, args)
  })

  ipcMain.handle('shop_window_execute_operation', async (event, args) => {
    const handler = Validator.createHandler(
      {
        shopId: { type: 'id', required: true },
        operation: { type: 'object', required: true }
      },
      async (validated) => {
        return await shopWindowManager.executeShopOperation(
          validated.shopId,
          validated.operation
        )
      }
    )
    return await handler(event, args)
  })

  ipcMain.handle('shop_window_close_all', async (event, args) => {
    try {
      return await shopWindowManager.closeAllShopWindows()
    } catch (error) {
      logger.error('关闭所有店铺窗口失败', error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('shop_window_get_stats', async (event, args) => {
    try {
      const stats = shopWindowManager.getStats()
      return {
        success: true,
        data: stats
      }
    } catch (error) {
      logger.error('获取店铺窗口统计失败', error)
      return { success: false, error: error.message }
    }
  })

  // ===== 自动化执行处理器 =====

  ipcMain.handle('automation_execute_operation', async (event, args) => {
    const handler = Validator.createHandler(
      {
        shopId: { type: 'id', required: true },
        operation: { type: 'string', required: true },
        params: { type: 'object', required: false }
      },
      async (validated) => {
        return await automationExecutor.executeOperation(
          validated.shopId,
          validated.operation,
          validated.params
        )
      }
    )
    return await handler(event, args)
  })

  ipcMain.handle('automation_get_task_status', async (event, args) => {
    const handler = Validator.createHandler(
      {
        taskId: { type: 'string', required: true }
      },
      async (validated) => {
        const taskStatus = automationExecutor.getTaskStatus(validated.taskId)
        return {
          success: taskStatus !== null,
          data: taskStatus,
          error: taskStatus ? null : '任务不存在'
        }
      }
    )
    return await handler(event, args)
  })

  ipcMain.handle('automation_get_all_tasks', async (event, args) => {
    try {
      const allTasks = automationExecutor.getAllTasks()
      return {
        success: true,
        data: allTasks
      }
    } catch (error) {
      logger.error('获取所有任务失败', error)
      return { success: false, error: error.message }
    }
  })

  ipcMain.handle('automation_cancel_task', async (event, args) => {
    const handler = Validator.createHandler(
      {
        taskId: { type: 'string', required: true }
      },
      async (validated) => {
        return await automationExecutor.cancelTask(validated.taskId)
      }
    )
    return await handler(event, args)
  })

  ipcMain.handle('automation_clean_history', async (event, args) => {
    const handler = Validator.createHandler(
      {
        olderThan: { type: 'number', required: false }
      },
      async (validated) => {
        return await automationExecutor.cleanHistory(validated.olderThan)
      }
    )
    return await handler(event, args)
  })

  // Excel导出操作
  ipcMain.handle('excel_export_shops', async (event, args) => {
    const handler = Validator.createHandler(
      {
        shops: { type: 'array', required: true }
      },
      async (validated) => {
        return await excelExportService.exportShops(validated.shops)
      }
    )
    return await handler(event, args)
  })

  ipcMain.handle('excel_export_sales', async (event, args) => {
    const handler = Validator.createHandler(
      {
        salesData: { type: 'array', required: true },
        period: { type: 'string', required: false }
      },
      async (validated) => {
        return await excelExportService.exportSalesData(validated.salesData, validated.period)
      }
    )
    return await handler(event, args)
  })

  ipcMain.handle('excel_export_promotion', async (event, args) => {
    const handler = Validator.createHandler(
      {
        promotionData: { type: 'array', required: true },
        period: { type: 'string', required: false }
      },
      async (validated) => {
        return await excelExportService.exportPromotionData(validated.promotionData, validated.period)
      }
    )
    return await handler(event, args)
  })

  ipcMain.handle('excel_export_task_logs', async (event, args) => {
    const handler = Validator.createHandler(
      {
        taskLogs: { type: 'array', required: true },
        period: { type: 'string', required: false }
      },
      async (validated) => {
        return await excelExportService.exportTaskLogs(validated.taskLogs, validated.period)
      }
    )
    return await handler(event, args)
  })

  ipcMain.handle('excel_export_automation_tasks', async (event, args) => {
    const handler = Validator.createHandler(
      {
        automationTasks: { type: 'array', required: true }
      },
      async (validated) => {
        return await excelExportService.exportAutomationTasks(validated.automationTasks)
      }
    )
    return await handler(event, args)
  })

  ipcMain.handle('excel_export_dashboard_report', async (event, args) => {
    const handler = Validator.createHandler(
      {
        shopData: { type: 'array', required: false },
        salesData: { type: 'array', required: false },
        promotionData: { type: 'array', required: false },
        period: { type: 'string', required: false }
      },
      async (validated) => {
        return await excelExportService.exportDashboardReport(
          validated.shopData,
          validated.salesData,
          validated.promotionData,
          validated.period
        )
      }
    )
    return await handler(event, args)
  })

  ipcMain.handle('excel_get_export_files', async (event, args) => {
    return excelExportService.getExportFiles()
  })

  ipcMain.handle('excel_delete_file', async (event, args) => {
    const handler = Validator.createHandler(
      {
        fileName: { type: 'string', required: true }
      },
      async (validated) => {
        return await excelExportService.deleteExportFile(validated.fileName)
      }
    )
    return await handler(event, args)
  })

  ipcMain.handle('excel_clean_expired_files', async (event, args) => {
    const handler = Validator.createHandler(
      {
        daysOld: { type: 'number', required: false }
      },
      async (validated) => {
        return await excelExportService.cleanExpiredFiles(validated.daysOld)
      }
    )
    return await handler(event, args)
  })

  // ===== 拼多多 API 调用处理器 =====

  // 获取订单列表（增量同步）
  ipcMain.handle('pdd_api_get_order_list_increment', async (event, args) => {
    try {
      const lastOrderId = args?.lastOrderId || 0
      const startUpdateTime = args?.startUpdateTime || ''
      const endUpdateTime = args?.endUpdateTime || ''

      const result = await pddApiWrapper.getOrderListIncrement(
        lastOrderId,
        startUpdateTime,
        endUpdateTime
      )

      return {
        success: true,
        data: result
      }
    } catch (error) {
      logger.error('获取订单列表失败', error)
      return { success: false, error: error.message }
    }
  })

  // 搜索商品
  ipcMain.handle('pdd_api_search_goods', async (event, args) => {
    try {
      const keyword = args?.keyword || ''
      const page = args?.page || 1
      const pageSize = args?.pageSize || 10

      const result = await pddApiWrapper.searchGoods(keyword, page, pageSize)

      return {
        success: true,
        data: result
      }
    } catch (error) {
      logger.error('搜索商品失败', error)
      return { success: false, error: error.message }
    }
  })

  // 获取商品详情
  ipcMain.handle('pdd_api_get_goods_detail', async (event, args) => {
    try {
      // 支持新的goods_sign参数，同时兼容旧的goodsId参数
      let goodsSign = args?.goodsSign
      let goodsId = args?.goodsId

      // 优先使用goods_sign，如果没有则使用goodsId
      if (!goodsSign && !goodsId) {
        throw new Error('商品标识不能为空')
      }

      if (!goodsSign && goodsId) {
        console.warn('建议使用goods_sign替代goodsId，当前为兼容性使用goodsId')
        goodsSign = goodsId
      }

      const options = {
        goodsImgType: args?.goodsImgType,
        needSkuInfo: args?.needSkuInfo || false,
        pid: args?.pid,
        searchId: args?.searchId,
        customParameters: args?.customParameters,
        riskParams: args?.riskParams,
        zsDuoId: args?.zsDuoId
      }

      const result = await pddApiWrapper.getGoodsDetail(goodsSign, options)

      return {
        success: true,
        data: result
      }
    } catch (error) {
      logger.error('获取商品详情失败', error)
      return { success: false, error: error.message }
    }
  })

  // 获取订单详情
  ipcMain.handle('pdd_api_get_order_detail', async (event, args) => {
    try {
      if (!args?.orderId) {
        throw new Error('订单ID不能为空')
      }

      const result = await pddApiWrapper.getOrderDetail(args.orderId)

      return {
        success: true,
        data: result
      }
    } catch (error) {
      logger.error('获取订单详情失败', error)
      return { success: false, error: error.message }
    }
  })

  // 生成推广链接（API 9 新版本）
  ipcMain.handle('pdd_api_generate_promotion_url', async (event, args) => {
    try {
      let goodsSignList = args?.goodsSignList || args?.goodsSign
      let goodsId = args?.goodsId
      let pid = args?.pid || args?.pidCode

      // 参数验证和兼容性处理
      if (!goodsSignList && !goodsId) {
        throw new Error('商品标识不能为空')
      }

      if (!pid) {
        throw new Error('推广位ID (pid) 不能为空')
      }

      // 兼容旧版本：使用goods_id时给出警告
      if (goodsId && !goodsSignList) {
        console.warn('建议使用goods_sign替代goodsId，当前为兼容性使用goodsId')
        goodsSignList = goodsId
      }

      // 构建选项参数
      const options = {
        pid: pid,
        generateShortUrl: args?.generateShortUrl || true, // 默认生成短链接
        generateSchemaUrl: args?.generateSchemaUrl || false,
        generateWeApp: args?.generateWeApp || false,
        generateAuthorityUrl: args?.generateAuthorityUrl || false,
        generateMallCollectCoupon: args?.generateMallCollectCoupon || false,
        multiGroup: args?.multiGroup || false,
        customParameters: args?.customParameters,
        searchId: args?.searchId,
        materialId: args?.materialId,
        cashGiftId: args?.cashGiftId,
        cashGiftName: args?.cashGiftName,
        forceDuoId: args?.forceDuoId,
        zsDuoId: args?.zsDuoId,
        urlType: args?.urlType || 0,
        specialParams: args?.specialParams || {}
      }

      const result = await pddApiWrapper.generatePromotionUrl(
        goodsSignList,
        options
      )

      return {
        success: true,
        data: result
      }
    } catch (error) {
      logger.error('生成推广链接失败', error)
      return { success: false, error: error.message }
    }
  })

  // 生成推广链接（兼容旧版本）
  ipcMain.handle('pdd_api_generate_promotion_url_legacy', async (event, args) => {
    try {
      if (!args?.goodsId) {
        throw new Error('商品ID不能为空')
      }

      const pidCode = args?.pidCode || ''
      const zoneId = args?.zoneId || ''

      const result = await pddApiWrapper.generatePromotionUrlLegacy(
        args.goodsId,
        pidCode,
        zoneId
      )

      return {
        success: true,
        data: result
      }
    } catch (error) {
      logger.error('生成推广链接失败（兼容模式）', error)
      return { success: false, error: error.message }
    }
  })

  // 查询推广位
  ipcMain.handle('pdd_api_query_promotion_positions', async (event, args) => {
    try {
      const result = await pddApiWrapper.queryPromotionPositions()

      return {
        success: true,
        data: result
      }
    } catch (error) {
      logger.error('查询推广位失败', error)
      return { success: false, error: error.message }
    }
  })

  // 创建推广位（API 11 新版本）
  ipcMain.handle('pdd_api_create_promotion_position', async (event, args) => {
    try {
      let pidNameList = args?.pidNameList || args?.pidName
      let pidName = args?.pidName

      // 参数验证和兼容性处理
      if (!pidNameList && !pidName) {
        throw new Error('推广位名称不能为空')
      }

      // 构建选项参数
      const options = {
        number: args?.number || 10,
        mediaId: args?.mediaId
      }

      // 处理推广位名称
      if (pidNameList) {
        // 已经是数组格式
        if (!Array.isArray(pidNameList)) {
          pidNameList = [pidNameList]
        }
      } else if (pidName) {
        // 兼容旧版本：单个推广位名称
        pidNameList = [pidName]
        options.number = 1
      }

      const result = await pddApiWrapper.createPromotionPosition(
        pidNameList,
        options
      )

      return {
        success: true,
        data: result
      }
    } catch (error) {
      logger.error('创建推广位失败', error)
      return { success: false, error: error.message }
    }
  })

  // 创建推广位（兼容旧版本）
  ipcMain.handle('pdd_api_create_promotion_position_legacy', async (event, args) => {
    try {
      if (!args?.pidName) {
        throw new Error('推广位名称不能为空')
      }

      const result = await pddApiWrapper.createPromotionPositionLegacy(args.pidName)

      return {
        success: true,
        data: result
      }
    } catch (error) {
      logger.error('创建推广位失败��兼容模式）', error)
      return { success: false, error: error.message }
    }
  })

  // 生成转链接口（API 10 新版本）
  ipcMain.handle('pdd_api_generate_transformed_url', async (event, args) => {
    try {
      if (!args?.sourceUrl) {
        throw new Error('源链接不能为空')
      }

      let pid = args?.pid || args?.pidCode

      // 参数验证和兼容性处理
      if (!pid) {
        throw new Error('渠道ID (pid) 不能为空')
      }

      // 构建选项参数
      const options = {
        pid: pid,
        generateSchemaUrl: args?.generateSchemaUrl || false,
        generateWeAppLongLink: args?.generateWeAppLongLink || false,
        generateShortLink: args?.generateShortLink || true, // 默认生成短链接
        customParameters: args?.customParameters
      }

      const result = await pddApiWrapper.generateTransformedUrl(
        args.sourceUrl,
        options
      )

      return {
        success: true,
        data: result
      }
    } catch (error) {
      logger.error('生成转链接口失败', error)
      return { success: false, error: error.message }
    }
  })

  // 生成转链接口（兼容旧版本）
  ipcMain.handle('pdd_api_generate_transformed_url_legacy', async (event, args) => {
    try {
      if (!args?.sourceUrl) {
        throw new Error('源链接不能为空')
      }

      const pidCode = args?.pidCode || ''

      const result = await pddApiWrapper.generateTransformedUrlLegacy(
        args.sourceUrl,
        pidCode
      )

      return {
        success: true,
        data: result
      }
    } catch (error) {
      logger.error('生成转链接口失败（兼容模式）', error)
      return { success: false, error: error.message }
    }
  })

  // 生成商城推广链接接口（API 12）
  ipcMain.handle('pdd_api_generate_mall_promotion_url', async (event, args) => {
    try {
      // 参数验证
      if (!args?.pIdList || !Array.isArray(args.pIdList) || args.pIdList.length === 0) {
        throw new Error('推广位列表 (pIdList) 不能为空')
      }

      // 构建选项参数
      const options = {
        channelType: args?.channelType || 0, // 默认为"1.9包邮"
        customParameters: args?.customParameters,
        generateMobile: args?.generateMobile || false,
        generateSchemaUrl: args?.generateSchemaUrl || false,
        generateShortUrl: args?.generateShortUrl || true, // 默认生成短链接
        generateWeApp: args?.generateWeApp || false,
        keyword: args?.keyword,
        multiGroup: args?.multiGroup || false // 默认单人团
      }

      const result = await pddApiWrapper.generateCmsPromotionUrl(
        args.pIdList,
        options
      )

      return {
        success: true,
        data: result
      }
    } catch (error) {
      logger.error('生成商城推广链接失败', error)
      return { success: false, error: error.message }
    }
  })

  // 查询会员目录信息
  ipcMain.handle('pdd_api_query_member_authority', async (event, args) => {
    try {
      const result = await pddApiWrapper.queryMemberAuthority()

      return {
        success: true,
        data: result
      }
    } catch (error) {
      logger.error('查询会员目录信息失败', error)
      return { success: false, error: error.message }
    }
  })

  // 查询统计数据
  ipcMain.handle('pdd_api_statistics_data_query', async (event, params = {}) => {
    try {
      logger.info('开始查询统计数据', params)
      const result = await pddApiWrapper.queryStatisticsData(params)

      return {
        success: true,
        data: result
      }
    } catch (error) {
      logger.error('查询统计数据失败', error)
      return { success: false, error: error.message }
    }
  })

  // 获取今日统计数据（快捷方法）
  ipcMain.handle('pdd_api_get_today_statistics', async () => {
    try {
      logger.info('获取今日统计数据')
      const result = await pddApiWrapper.getTodayStatistics()

      return {
        success: true,
        data: result
      }
    } catch (error) {
      logger.error('获取今日统计数据失败', error)
      return { success: false, error: error.message }
    }
  })

  // 获取本月统计数据（快捷方法）
  ipcMain.handle('pdd_api_get_month_statistics', async () => {
    try {
      logger.info('获取本月统计数据')
      const result = await pddApiWrapper.getMonthStatistics()

      return {
        success: true,
        data: result
      }
    } catch (error) {
      logger.error('获取本月统计数据失败', error)
      return { success: false, error: error.message }
    }
  })

  // 获取指定日期统计数据（快捷方法）
  ipcMain.handle('pdd_api_get_date_statistics', async (event, date) => {
    try {
      logger.info('获取指定日期统计数据', { date })
      const result = await pddApiWrapper.getDateStatistics(date)

      return {
        success: true,
        data: result
      }
    } catch (error) {
      logger.error('获取指定日期统计数据失败', error)
      return { success: false, error: error.message }
    }
  })

  // 获取店铺绑定票据
  ipcMain.handle('pdd_pop_mall_bind_ticket_get', async (event, { externalUid, mallList }) => {
    try {
      if (!externalUid) {
        return {
          success: false,
          error: '外部用户ID不能为空'
        }
      }

      logger.info('获取店铺绑定票据:', { externalUid, mallList })
      const result = await pddApiWrapper.getMallBindTicket(externalUid, mallList)

      return {
        success: true,
        data: result
      }
    } catch (error) {
      logger.error('获取店铺绑定票据失败:', error)
      return {
        success: false,
        error: error.message
      }
    }
  })

  // 生成店铺绑定链接
  ipcMain.handle('pdd_generate_shop_bind_url', async (event, { ticket }) => {
    try {
      if (!ticket) {
        return {
          success: false,
          error: '绑定票据不能为空'
        }
      }

      logger.info('生成店铺绑定链接:', { ticket })
      const result = await pddApiWrapper.generateShopBindUrl(ticket)

      return {
        success: true,
        data: result
      }
    } catch (error) {
      logger.error('生成店铺绑定链接失败:', error)
      return {
        success: false,
        error: error.message
      }
    }
  })

  // 创建店铺绑定会话
  ipcMain.handle('pdd_create_shop_bind_session', async (event, { externalUid, existingMallList }) => {
    try {
      if (!externalUid) {
        return {
          success: false,
          error: '外部用户ID不能为空'
        }
      }

      logger.info('创建店铺绑定会话:', { externalUid, existingMallList })
      const result = await pddApiWrapper.createShopBindSession(externalUid, existingMallList)

      return {
        success: true,
        data: result
      }
    } catch (error) {
      logger.error('创建店铺绑定会话失败:', error)
      return {
        success: false,
        error: error.message
      }
    }
  })

  // 获取被关联店铺Access Token
  ipcMain.handle('pdd_pop_mall_bind_token_get', async (event, { bindCode, externalUid, mallList }) => {
    try {
      if (!bindCode) {
        return {
          success: false,
          error: '绑定代码不能为空'
        }
      }
      if (!externalUid) {
        return {
          success: false,
          error: '外部用户ID不能为空'
        }
      }

      logger.info('获取被关联店铺Access Token:', { bindCode, externalUid, mallList })
      const result = await pddApiWrapper.getMallBindToken(bindCode, externalUid, mallList)

      return {
        success: true,
        data: result
      }
    } catch (error) {
      logger.error('获取被关联店铺Access Token失败:', error)
      return {
        success: false,
        error: error.message
      }
    }
  })

  // 完成店铺绑定
  ipcMain.handle('pdd_complete_shop_binding', async (event, { bindCode, externalUid, existingMallList }) => {
    try {
      if (!bindCode) {
        return {
          success: false,
          error: '绑定代码不能为空'
        }
      }
      if (!externalUid) {
        return {
          success: false,
          error: '外部用户ID不能为空'
        }
      }

      logger.info('完成店铺绑定:', { bindCode, externalUid, existingMallList })
      const result = await pddApiWrapper.completeShopBinding(bindCode, externalUid, existingMallList)

      return {
        success: true,
        data: result
      }
    } catch (error) {
      logger.error('完成店铺绑定失败:', error)
      return {
        success: false,
        error: error.message
      }
    }
  })

  // ===== 二维码登录处理器 =====

  // 创建二维码登录窗口
  ipcMain.handle('qr_login_create_window', async (event, args) => {
    const handler = Validator.createHandler(
      {
        shopId: { type: 'id', required: true },
        shopName: { type: 'string', required: false }
      },
      async (validated) => {
        return await qrLoginManager.createQRLoginWindow(
          validated.shopId,
          validated.shopName
        )
      }
    )
    return await handler(event, args)
  })

  // 关闭二维码登录窗口
  ipcMain.handle('qr_login_close_window', async (event, args) => {
    const handler = Validator.createHandler(
      {
        shopId: { type: 'id', required: true }
      },
      async (validated) => {
        return await qrLoginManager.closeQRLoginWindow(validated.shopId)
      }
    )
    return await handler(event, args)
  })

  // 刷新二维码
  ipcMain.handle('qr_login_refresh', async (event, args) => {
    const handler = Validator.createHandler(
      {
        sessionId: { type: 'string', required: true },
        shopId: { type: 'id', required: true }
      },
      async (validated) => {
        return await qrLoginManager.refreshQRCode(
          validated.sessionId,
          validated.shopId
        )
      }
    )
    return await handler(event, args)
  })

  // 在浏览器中打开绑定链接
  ipcMain.handle('qr_login_open_browser', async (event, args) => {
    const handler = Validator.createHandler(
      {
        bindUrl: { type: 'url', required: true },
        shopId: { type: 'id', required: true }
      },
      async (validated) => {
        return await qrLoginManager.openInBrowser(
          validated.bindUrl,
          validated.shopId
        )
      }
    )
    return await handler(event, args)
  })

  // 获取登录会话信息
  ipcMain.handle('qr_login_get_session', async (event, args) => {
    const handler = Validator.createHandler(
      {
        sessionId: { type: 'string', required: false }
      },
      async (validated) => {
        if (validated.sessionId) {
          const session = qrLoginManager.getLoginSession(validated.sessionId)
          return {
            success: session !== null,
            data: session,
            error: session ? null : '登录会话不存在'
          }
        } else {
          const allSessions = qrLoginManager.getAllLoginSessions()
          return {
            success: true,
            data: allSessions
          }
        }
      }
    )
    return await handler(event, args)
  })

  // 获取二维码登录统计信息
  ipcMain.handle('qr_login_get_stats', async (event, args) => {
    try {
      const stats = qrLoginManager.getStats()
      return {
        success: true,
        data: stats
      }
    } catch (error) {
      logger.error('获取二维码登录统计失败', error)
      return { success: false, error: error.message }
    }
  })

  // 注册登录结果回调
  ipcMain.handle('qr_login_on_result', async (event, args) => {
    const handler = Validator.createHandler(
      {
        sessionId: { type: 'string', required: true }
      },
      async (validated) => {
        // 在实际实现中，这里应该通过 IPC 通道发送结果给渲染进程
        // 由于 IPC 的限制，这里改为返回一个 Promise，外部可以通过轮询获取结果
        return {
          success: true,
          data: { message: '回调已注册' }
        }
      }
    )
    return await handler(event, args)
  })

  // 处理来自渲染进程的二维码登录状态检查请求
  ipcMain.on('qr-login-check-status', async (event, data) => {
    try {
      const { sessionId, shopId } = data
      logger.debug('检查二维码登录状态', { sessionId, shopId })

      // 发送状态更新到渲染进程
      event.reply('qr-login-status-update', {
        sessionId,
        shopId,
        status: 'waiting_scan',
        message: '等待扫码...'
      })
    } catch (error) {
      logger.error('检查二维码登录状态失败', { data, error })
    }
  })

  // 处理来自渲染进程的二维码刷新请求
  ipcMain.on('qr-login-refresh', async (event, data) => {
    try {
      const { sessionId, shopId } = data
      const result = await qrLoginManager.refreshQRCode(sessionId, shopId)

      // 发送更新结果到渲染进程
      event.reply('qr-login-refresh-result', {
        sessionId,
        shopId,
        result
      })
    } catch (error) {
      logger.error('刷新二维码失败', { data, error })
    }
  })

  // 处理来自渲染进程的浏览器打开请求
  ipcMain.on('qr-login-open-browser', async (event, data) => {
    try {
      const { bindUrl, shopId } = data
      await qrLoginManager.openInBrowser(bindUrl, shopId)
    } catch (error) {
      logger.error('在浏览器中打开链接失败', { data, error })
    }
  })

  // ===== 主题管理处理器 =====

  // 获取所有主题
  ipcMain.handle('theme_get_all', async (event, args) => {
    try {
      const result = await themeManager.getAllThemes()
      return { success: true, data: result }
    } catch (error) {
      logger.error('获取所有主题失败', error)
      return { success: false, error: error.message }
    }
  })

  // 获取当前主题
  ipcMain.handle('theme_get_current', async (event, args) => {
    try {
      const result = await themeManager.getCurrentTheme()
      return { success: true, data: result }
    } catch (error) {
      logger.error('获取当前主题失败', error)
      return { success: false, error: error.message }
    }
  })

  // 切换主题
  ipcMain.handle('theme_switch', async (event, args) => {
    try {
      const { themeName } = args
      const result = await themeManager.switchTheme(themeName)
      return { success: true, data: result }
    } catch (error) {
      logger.error('切换主题失败', error)
      return { success: false, error: error.message }
    }
  })

  // 创建自定义��题
  ipcMain.handle('theme_create_custom', async (event, args) => {
    try {
      const { themeData } = args
      const result = await themeManager.createCustomTheme(themeData)
      return { success: true, data: result }
    } catch (error) {
      logger.error('创建自定义主题失败', error)
      return { success: false, error: error.message }
    }
  })

  // 更新自定义主题
  ipcMain.handle('theme_update_custom', async (event, args) => {
    try {
      const { themeId, updates } = args
      const result = await themeManager.updateCustomTheme(themeId, updates)
      return { success: true, data: result }
    } catch (error) {
      logger.error('更新自定义主题失败', error)
      return { success: false, error: error.message }
    }
  })

  // 删除自定义主题
  ipcMain.handle('theme_delete_custom', async (event, args) => {
    try {
      const { themeId } = args
      const result = await themeManager.deleteCustomTheme(themeId)
      return { success: true, data: result }
    } catch (error) {
      logger.error('删除自定义主题失败', error)
      return { success: false, error: error.message }
    }
  })

  // 获取主题设置
  ipcMain.handle('theme_get_settings', async (event, args) => {
    try {
      const result = await themeManager.getThemeSettings()
      return { success: true, data: result }
    } catch (error) {
      logger.error('获取主题设置失败', error)
      return { success: false, error: error.message }
    }
  })

  // 更新主题设置
  ipcMain.handle('theme_update_settings', async (event, args) => {
    try {
      const { settings } = args
      const result = await themeManager.updateThemeSettings(settings)
      return { success: true, data: result }
    } catch (error) {
      logger.error('更新主题设置失败', error)
      return { success: false, error: error.message }
    }
  })

  // 导出主题
  ipcMain.handle('theme_export', async (event, args) => {
    try {
      const { themeId } = args
      const result = await themeManager.exportTheme(themeId)
      return { success: true, data: result }
    } catch (error) {
      logger.error('导出主题失败', error)
      return { success: false, error: error.message }
    }
  })

  // 导入主题
  ipcMain.handle('theme_import', async (event, args) => {
    try {
      const { themeData } = args
      const result = await themeManager.importTheme(themeData)
      return { success: true, data: result }
    } catch (error) {
      logger.error('导入主题失败', error)
      return { success: false, error: error.message }
    }
  })

  // 验证主题数据
  ipcMain.handle('theme_validate', async (event, args) => {
    try {
      const { themeData } = args
      const result = themeManager.validateTheme(themeData)
      return { success: true, data: result }
    } catch (error) {
      logger.error('验证主题失败', error)
      return { success: false, error: error.message }
    }
  })

  // 应用主题
  ipcMain.handle('theme_apply', async (event, args) => {
    try {
      const { themeName } = args
      const result = await themeManager.applyTheme(themeName)
      return { success: true, data: result }
    } catch (error) {
      logger.error('应用主题失败', error)
      return { success: false, error: error.message }
    }
  })

  // ===== 系统设置管理处理器 =====

  // 获取设置项
  ipcMain.handle('settings_get', async (event, args) => {
    try {
      const { category, key } = args
      const result = await settingsManager.getSetting(category, key)
      return { success: true, data: result }
    } catch (error) {
      logger.error('获取设置失败', error)
      return { success: false, error: error.message }
    }
  })

  // 获取所有设置
  ipcMain.handle('settings_get_all', async (event, args) => {
    try {
      const result = await settingsManager.getAllSettings()
      return { success: true, data: result }
    } catch (error) {
      logger.error('获取所有设置失败', error)
      return { success: false, error: error.message }
    }
  })

  // 更新设置项
  ipcMain.handle('settings_update', async (event, args) => {
    try {
      const { category, key, value } = args
      const result = await settingsManager.updateSetting(category, key, value)

      // 应用设置到相关服务
      await settingsManager.applySettings(category, { [key]: value })

      return { success: true, data: result }
    } catch (error) {
      logger.error('更新设置失败', error)
      return { success: false, error: error.message }
    }
  })

  // 批量更新设置
  ipcMain.handle('settings_update_batch', async (event, args) => {
    try {
      const { category, settings } = args
      const result = await settingsManager.updateSettings(category, settings)

      // 应用设置到相关服务
      await settingsManager.applySettings(category, settings)

      return { success: true, data: result }
    } catch (error) {
      logger.error('批量更新设置失败', error)
      return { success: false, error: error.message }
    }
  })

  // 重置设置
  ipcMain.handle('settings_reset', async (event, args) => {
    try {
      const { category } = args
      const result = await settingsManager.resetSettings(category)
      return { success: true, data: result }
    } catch (error) {
      logger.error('重置设置失败', error)
      return { success: false, error: error.message }
    }
  })

  // 导出设置
  ipcMain.handle('settings_export', async (event, args) => {
    try {
      const result = await settingsManager.exportSettings()
      return { success: true, data: result }
    } catch (error) {
      logger.error('导出设置失败', error)
      return { success: false, error: error.message }
    }
  })

  // 导入设置
  ipcMain.handle('settings_import', async (event, args) => {
    try {
      const { settingsData, merge } = args
      const result = await settingsManager.importSettings(settingsData, merge)
      return { success: true, data: result }
    } catch (error) {
      logger.error('导入设置失败', error)
      return { success: false, error: error.message }
    }
  })

  // 获取设置分类信息
  ipcMain.handle('settings_categories', async (event, args) => {
    try {
      const categories = settingsManager.getSettingsCategories()
      return { success: true, data: categories }
    } catch (error) {
      logger.error('获取设置分类失败', error)
      return { success: false, error: error.message }
    }
  })

  // 验证设置值
  ipcMain.handle('settings_validate', async (event, args) => {
    try {
      const { category, key, value } = args
      const result = settingsManager.validateSetting(category, key, value)
      return { success: true, data: result }
    } catch (error) {
      logger.error('验证设置失败', error)
      return { success: false, error: error.message }
    }
  })

  // ===== 数据备份管理处理器 =====

  // 创建备份
  ipcMain.handle('backup_create', async (event, args) => {
    try {
      const result = await backupManager.createBackup(args)
      logger.info('备份创建成功', { backupName: result.backupName })
      return { success: true, data: result }
    } catch (error) {
      logger.error('创建备份失败', error)
      return { success: false, error: error.message }
    }
  })

  // 恢复备份
  ipcMain.handle('backup_restore', async (event, args) => {
    try {
      const { backupName, options } = args
      const result = await backupManager.restoreBackup(backupName, options)
      logger.info('备份恢复成功', { backupName })
      return { success: true, data: result }
    } catch (error) {
      logger.error('恢复备份失败', error)
      return { success: false, error: error.message }
    }
  })

  // 获取备份列表
  ipcMain.handle('backup_list', async (event, args) => {
    try {
      const result = await backupManager.listBackups()
      return { success: true, data: result }
    } catch (error) {
      logger.error('获取备份列表失败', error)
      return { success: false, error: error.message }
    }
  })

  // 删除备份
  ipcMain.handle('backup_delete', async (event, args) => {
    try {
      const { backupName } = args
      const result = await backupManager.deleteBackup(backupName)
      logger.info('备份删除成功', { backupName })
      return { success: true, data: result }
    } catch (error) {
      logger.error('删除备份失败', error)
      return { success: false, error: error.message }
    }
  })

  // 设置自动备份
  ipcMain.handle('backup_schedule', async (event, args) => {
    try {
      const result = await backupManager.scheduleBackup(args)
      logger.info('自动备份设置成功', args)
      return { success: true, data: result }
    } catch (error) {
      logger.error('设置自动备份失败', error)
      return { success: false, error: error.message }
    }
  })

  // 获取备份配置
  ipcMain.handle('backup_config', async (event, args) => {
    try {
      const config = backupManager.getBackupConfig()
      return { success: true, data: config }
    } catch (error) {
      logger.error('获取备份配置失败', error)
      return { success: false, error: error.message }
    }
  })

  // 清理旧备份
  ipcMain.handle('backup_cleanup', async (event, args) => {
    try {
      await backupManager.cleanupOldBackups()
      logger.info('旧备份清理完成')
      return { success: true }
    } catch (error) {
      logger.error('清理旧备份失败', error)
      return { success: false, error: error.message }
    }
  })

  // ===== 高级分析服务处理器 =====

  // 计算单个店铺的详细退款率
  ipcMain.handle('analytics_refund_rate', async (event, args) => {
    try {
      const { shopId, period = 'yesterday' } = args
      const result = await analyticsService.calculateRefundRate(args.shopData, period)
      logger.info('店铺退款率计算完成', { shopId, period })
      return { success: true, data: result }
    } catch (error) {
      logger.error('计算店铺退款率失败', error)
      return { success: false, error: error.message }
    }
  })

  // 计算单个店铺的详细ROI
  ipcMain.handle('analytics_roi', async (event, args) => {
    try {
      const { shopId, period = 'yesterday' } = args
      const result = await analyticsService.calculateROI(args.shopData, period)
      logger.info('店铺ROI计算完成', { shopId, period })
      return { success: true, data: result }
    } catch (error) {
      logger.error('计算店铺ROI失败', error)
      return { success: false, error: error.message }
    }
  })

  // 批量计算多店铺退款率
  ipcMain.handle('analytics_batch_refund_rates', async (event, args) => {
    try {
      const { shopsData, period = 'yesterday' } = args
      const result = await analyticsService.batchCalculateRefundRates(shopsData, period)
      logger.info('批量退款率计算完成', { shopCount: shopsData?.length, period })
      return result
    } catch (error) {
      logger.error('批量计算退款率失败', error)
      return { success: false, error: error.message }
    }
  })

  // 批量计算多店铺ROI
  ipcMain.handle('analytics_batch_roi', async (event, args) => {
    try {
      const { shopsData, period = 'yesterday' } = args
      const result = await analyticsService.batchCalculateROI(shopsData, period)
      logger.info('批量ROI计算完成', { shopCount: shopsData?.length, period })
      return result
    } catch (error) {
      logger.error('批量计算ROI失败', error)
      return { success: false, error: error.message }
    }
  })

  // 获取高级仪表盘数据（包含详细分析）
  ipcMain.handle('dashboard_analytics_summary', async (event, args) => {
    try {
      const result = await dashboardService.getDashboardSummary(args)
      logger.info('高级仪表盘数据获取完成')
      return result
    } catch (error) {
      logger.error('获取高级仪表盘数据失败', error)
      return { success: false, error: error.message }
    }
  })

  // 清理分析服务缓存
  ipcMain.handle('analytics_clear_cache', async (event, args) => {
    try {
      analyticsService.clearExpiredCache()
      logger.info('分析服务缓存清理完成')
      return { success: true }
    } catch (error) {
      logger.error('清理分析服务缓存失败', error)
      return { success: false, error: error.message }
    }
  })

  // 自动化操作相关处理器
  const { getAutomationEngine } = require('./services/automation-engine')
  const automationEngine = getAutomationEngine()

  // 获取所有可用操作
  ipcMain.handle('automation_get_operations', async (event, args) => {
    try {
      const operations = automationEngine.getAllOperations()
      logger.info('获取自动化操作列表成功')
      return { success: true, data: operations }
    } catch (error) {
      logger.error('获取自动化操作列表失败', error)
      return { success: false, error: error.message }
    }
  })

  // 获取操作详情
  ipcMain.handle('automation_get_operation_details', async (event, args) => {
    try {
      const { operation } = args
      const details = automationEngine.getOperationDetails(operation)
      logger.info(`获取操作详情成功: ${operation}`)
      return { success: true, data: details }
    } catch (error) {
      logger.error('获取操作详情失败', error)
      return { success: false, error: error.message }
    }
  })

  // 执行单个自动化操作
  ipcMain.handle('automation_execute', async (event, args) => {
    try {
      const { operation, shopId, params = {} } = args

      // 参数验证
      if (!operation || !shopId) {
        return { success: false, error: '缺少必要参数: operation, shopId' }
      }

      // 记录操作开始
      logger.info(`开始执行自动化操作: ${operation}, 店铺: ${shopId}`)

      const result = await automationEngine.executeAutomation({
        operation,
        shopId,
        params
      })

      if (result.success) {
        logger.info(`自动化操作执行成功: ${operation}, 结果: ${JSON.stringify(result.data)}`)
      } else {
        logger.error(`自动化操作执行失败: ${operation}, 错误: ${result.error}`)
      }

      return result
    } catch (error) {
      logger.error('执行自动化操作失败', error)
      return { success: false, error: error.message }
    }
  })

  // 批量执行自动化操作
  ipcMain.handle('automation_execute_batch', async (event, args) => {
    try {
      const { operations } = args

      if (!Array.isArray(operations) || operations.length === 0) {
        return { success: false, error: '操作列表不能为空' }
      }

      logger.info(`开始批量执行自动化操作，共 ${operations.length} 个操作`)

      const results = await automationEngine.executeBatchOperations(operations)

      const successCount = results.filter(r => r.success).length
      const failureCount = results.length - successCount

      logger.info(`批量操作执行完成，成功: ${successCount}, 失败: ${failureCount}`)

      return {
        success: true,
        data: {
          results,
          summary: {
            total: results.length,
            success: successCount,
            failure: failureCount,
            successRate: results.length > 0 ? (successCount / results.length * 100).toFixed(2) : 0
          }
        }
      }
    } catch (error) {
      logger.error('批量执行自动化操作失败', error)
      return { success: false, error: error.message }
    }
  })

  // 停止自动化操作
  ipcMain.handle('automation_stop', async (event, args) => {
    try {
      const { operationId } = args
      const result = await automationEngine.stopOperation(operationId)
      logger.info(`停止自动化操作: ${operationId}`)
      return { success: true, data: result }
    } catch (error) {
      logger.error('停止自动化操作失败', error)
      return { success: false, error: error.message }
    }
  })

  // 获取操作历史记录
  ipcMain.handle('automation_get_history', async (event, args) => {
    try {
      const { shopId, operation, startDate, endDate, limit = 50 } = args

      const history = await automationEngine.getOperationHistory({
        shopId,
        operation,
        startDate,
        endDate,
        limit
      })

      logger.info('获取自动化操作历史成功')
      return { success: true, data: history }
    } catch (error) {
      logger.error('获取自动化操作历史失败', error)
      return { success: false, error: error.message }
    }
  })

  // 验证操作参数
  ipcMain.handle('automation_validate_params', async (event, args) => {
    try {
      const { operation, params } = args
      const validation = automationEngine.validateOperationParams(operation, params)

      logger.info(`操作参数验证完成: ${operation}, 有效: ${validation.valid}`)
      return { success: true, data: validation }
    } catch (error) {
      logger.error('验证操作参数失败', error)
      return { success: false, error: error.message }
    }
  })

  // ===== 操作日志相关处理器 =====
  const operationLogger = require('./services/operation-logger')

  // 查询操作日志
  ipcMain.handle('operation_log_query', async (event, args) => {
    try {
      const result = await operationLogger.queryLogs(args)
      logger.info('查询操���日志成功', { filters: args, resultCount: result.data?.logs?.length || 0 })
      return result
    } catch (error) {
      logger.error('查询操作日志失败', error)
      return { success: false, error: error.message }
    }
  })

  // 获取日志统计
  ipcMain.handle('operation_log_get_stats', async (event, args) => {
    try {
      const result = await operationLogger.getLogStats(args)
      logger.info('获取日志统计成功')
      return result
    } catch (error) {
      logger.error('获取日志统计失败', error)
      return { success: false, error: error.message }
    }
  })

  // 删除操作日志
  ipcMain.handle('operation_log_delete', async (event, args) => {
    try {
      const { logId } = args
      const result = await operationLogger.deleteLog(logId)
      logger.info('删除操作日志成功', { logId })
      return result
    } catch (error) {
      logger.error('删除操作日志失败', error)
      return { success: false, error: error.message }
    }
  })

  // 批量删除操作日志
  ipcMain.handle('operation_log_batch_delete', async (event, args) => {
    try {
      const { logIds } = args
      const result = await operationLogger.deleteLogs(logIds)
      logger.info('批量删除操作日志成功', { count: logIds.length })
      return result
    } catch (error) {
      logger.error('批量删除操作日志失败', error)
      return { success: false, error: error.message }
    }
  })

  // 清理过期日志
  ipcMain.handle('operation_log_cleanup', async (event, args) => {
    try {
      const { daysToKeep = 30 } = args
      const result = await operationLogger.cleanupExpiredLogs(daysToKeep)
      logger.info('清理过期日志成功', { daysToKeep })
      return result
    } catch (error) {
      logger.error('清理过期日志失败', error)
      return { success: false, error: error.message }
    }
  })

  // 导出操作日志
  ipcMain.handle('operation_log_export', async (event, args) => {
    try {
      const result = await operationLogger.exportLogs(args)
      logger.info('导出操作日志成功')
      return result
    } catch (error) {
      logger.error('导出操作日志失败', error)
      return { success: false, error: error.message }
    }
  })

  // 记录用户操作
  ipcMain.handle('operation_log_user_action', async (event, args) => {
    try {
      const { userId, action, details, shopId } = args
      const result = await operationLogger.logUserOperation(userId, action, details, shopId)
      logger.info('记录用户操作成功', { userId, action })
      return result
    } catch (error) {
      logger.error('记录用户操作失败', error)
      return { success: false, error: error.message }
    }
  })

  // 记录系统操作
  ipcMain.handle('operation_log_system_action', async (event, args) => {
    try {
      const { action, details, shopId } = args
      const result = await operationLogger.logSystemOperation(action, details, shopId)
      logger.info('记录系统操作成功', { action })
      return result
    } catch (error) {
      logger.error('记录系统操作失败', error)
      return { success: false, error: error.message }
    }
  })

  // 获取日志缓存状态
  ipcMain.handle('operation_log_get_cache_status', async (event, args) => {
    try {
      const status = operationLogger.getCacheStatus()
      logger.info('获取日志缓存状态成功')
      return { success: true, data: status }
    } catch (error) {
      logger.error('获取日志缓存状态失败', error)
      return { success: false, error: error.message }
    }
  })

  // 设置日志持久化开关
  ipcMain.handle('operation_log_set_persistence', async (event, args) => {
    try {
      const { enabled } = args
      operationLogger.setPersistenceEnabled(enabled)
      logger.info('设置日志持久化成功', { enabled })
      return { success: true }
    } catch (error) {
      logger.error('设置日志持久化失败', error)
      return { success: false, error: error.message }
    }
  })

  // ===== 双向数据同步相关处理器 =====
  const bidirectionalSyncService = require('./services/bidirectional-sync')

  // 获取同步状态
  ipcMain.handle('bidirectional_sync_get_status', async (event, args) => {
    try {
      const status = bidirectionalSyncService.getSyncStatus()
      logger.info('获取双向同步状态成功')
      return { success: true, data: status }
    } catch (error) {
      logger.error('获取双向同步状态失败', error)
      return { success: false, error: error.message }
    }
  })

  // 手动触发双向同步
  ipcMain.handle('bidirectional_sync_trigger', async (event, args) => {
    try {
      const { shopIds } = args
      const result = await bidirectionalSyncService.triggerSync(shopIds || [])
      logger.info('手动触发双向同步成功', { shopIds, result })
      return result
    } catch (error) {
      logger.error('手动触发双向同步失败', error)
      return { success: false, error: error.message }
    }
  })

  // 更新同步配置
  ipcMain.handle('bidirectional_sync_update_config', async (event, args) => {
    try {
      bidirectionalSyncService.updateSyncConfig(args)
      logger.info('更新双向同步配置成功', { config: args })
      return { success: true }
    } catch (error) {
      logger.error('更新双向同步配置失败', error)
      return { success: false, error: error.message }
    }
  })

  // 获取冲突列表
  ipcMain.handle('bidirectional_sync_get_conflicts', async (event, args) => {
    try {
      const conflicts = bidirectionalSyncService.getConflicts()
      logger.info('获取冲突列表成功', { conflictCount: conflicts.length })
      return { success: true, data: conflicts }
    } catch (error) {
      logger.error('获取冲突列表失败', error)
      return { success: false, error: error.message }
    }
  })

  // 手动解决冲突
  ipcMain.handle('bidirectional_sync_resolve_conflict', async (event, args) => {
    try {
      const { conflictId, resolution } = args
      const result = await bidirectionalSyncService.resolveConflictManually(conflictId, resolution)
      logger.info('手动解决冲突成功', { conflictId, resolution })
      return result
    } catch (error) {
      logger.error('手动解决冲突失败', error)
      return { success: false, error: error.message }
    }
  })

  // 启动自动同步
  ipcMain.handle('bidirectional_sync_start_auto', async (event, args) => {
    try {
      const { interval } = args
      bidirectionalSyncService.updateSyncConfig({ autoSync: true, syncInterval: interval })
      logger.info('启动自动双向同步成功', { interval })
      return { success: true }
    } catch (error) {
      logger.error('启动自动双向同步失败', error)
      return { success: false, error: error.message }
    }
  })

  // 停止自动同步
  ipcMain.handle('bidirectional_sync_stop_auto', async (event, args) => {
    try {
      bidirectionalSyncService.updateSyncConfig({ autoSync: false })
      logger.info('停止自动双向同步成功')
      return { success: true }
    } catch (error) {
      logger.error('停止自动双向同步失败', error)
      return { success: false, error: error.message }
    }
  })

  // 清理过期同步数据
  ipcMain.handle('bidirectional_sync_cleanup', async (event, args) => {
    try {
      const { daysToKeep } = args
      const result = await bidirectionalSyncService.cleanupExpiredData(daysToKeep || 30)
      logger.info('清理过期同步数据成功', { daysToKeep })
      return result
    } catch (error) {
      logger.error('���理过期同步数据失败', error)
      return { success: false, error: error.message }
    }
  })

  // 获取同步统计
  ipcMain.handle('bidirectional_sync_get_statistics', async (event, args) => {
    try {
      const status = bidirectionalSyncService.getSyncStatus()
      const statistics = status.statistics
      logger.info('获取同步统计成功')
      return { success: true, data: statistics }
    } catch (error) {
      logger.error('获取同步统计失败', error)
      return { success: false, error: error.message }
    }
  })

  // 重置同步统计
  ipcMain.handle('bidirectional_sync_reset_statistics', async (event, args) => {
    try {
      bidirectionalSyncService.syncStatistics = {
        total: 0,
        success: 0,
        failed: 0,
        conflicts: 0,
        resolutions: {
          localWins: 0,
          remoteWins: 0,
          merged: 0,
          manual: 0
        }
      }
      logger.info('重置同步统计成功')
      return { success: true }
    } catch (error) {
      logger.error('重置同步统计失败', error)
      return { success: false, error: error.message }
    }
  })

  // 检测数据冲突
  ipcMain.handle('bidirectional_sync_detect_conflicts', async (event, args) => {
    try {
      const { shopIds } = args
      // 这里可以添加冲突检测逻辑
      logger.info('检测数据冲突成功', { shopIds })
      return { success: true, data: [] }
    } catch (error) {
      logger.error('检测数据冲突失败', error)
      return { success: false, error: error.message }
    }
  })

  // ===== 冲突解决相关处理器 =====
  const conflictResolver = require('./services/conflict-resolver')

  // 分析冲突详情
  ipcMain.handle('conflict_analyze', async (event, args) => {
    try {
      const { conflict } = args
      const result = await conflictResolver.analyzeConflict(conflict)
      logger.info('分析冲突详情成功', { conflictId: conflict.id })
      return result
    } catch (error) {
      logger.error('分析冲突详情失败', error)
      return { success: false, error: error.message }
    }
  })

  // 智能合并数据
  ipcMain.handle('conflict_intelligent_merge', async (event, args) => {
    try {
      const { conflict } = args
      const result = await conflictResolver.intelligentMerge(conflict)
      logger.info('智能合并成功', { conflictId: conflict.id })
      return result
    } catch (error) {
      logger.error('智能合并失败', error)
      return { success: false, error: error.message }
    }
  })

  // 应用自定义解决规则
  ipcMain.handle('conflict_apply_custom_rules', async (event, args) => {
    try {
      const { conflict, customRules } = args
      const result = await conflictResolver.applyCustomRules(conflict, customRules)
      logger.info('应用自定义规则成功', { conflictId: conflict.id })
      return result
    } catch (error) {
      logger.error('应用自定义规则失败', error)
      return { success: false, error: error.message }
    }
  })

  // 验证解决结果
  ipcMain.handle('conflict_validate_resolution', async (event, args) => {
    try {
      const { conflict, resolvedData } = args
      const result = await conflictResolver.validateResolution(conflict, resolvedData)
      logger.info('验证解决结果成功', { conflictId: conflict.id })
      return result
    } catch (error) {
      logger.error('验证解决结果失败', error)
      return { success: false, error: error.message }
    }
  })

  // 生成冲突报告
  ipcMain.handle('conflict_generate_report', async (event, args) => {
    try {
      const { conflictIds } = args
      const result = await conflictResolver.generateConflictReport(conflictIds || [])
      logger.info('生成冲突报告成功', { conflictCount: conflictIds?.length || 0 })
      return result
    } catch (error) {
      logger.error('生成冲突报告失败', error)
      return { success: false, error: error.message }
    }
  })

  // 获取冲突历史
  ipcMain.handle('conflict_get_history', async (event, args) => {
    try {
      const result = await conflictResolver.getConflictHistory(args)
      logger.info('获取冲突历史成功')
      return result
    } catch (error) {
      logger.error('获取冲突历史失败', error)
      return { success: false, error: error.message }
    }
  })

  // 清理冲突历史
  ipcMain.handle('conflict_cleanup_history', async (event, args) => {
    try {
      const { daysToKeep } = args
      const result = await conflictResolver.cleanupHistory(daysToKeep || 90)
      logger.info('清理冲突历史成功', { daysToKeep })
      return result
    } catch (error) {
      logger.error('清理冲突历史失败', error)
      return { success: false, error: error.message }
    }
  })

  // 获取解决策略统计
  ipcMain.handle('conflict_get_strategy_statistics', async (event, args) => {
    try {
      const statistics = conflictResolver.getStrategyStatistics()
      logger.info('获取解决策略统计成功')
      return { success: true, data: statistics }
    } catch (error) {
      logger.error('获取解决策略统计失败', error)
      return { success: false, error: error.message }
    }
  })

  // 批量解决冲突
  ipcMain.handle('conflict_batch_resolve', async (event, args) => {
    try {
      const { conflicts, strategy } = args
      const results = []

      for (const conflict of conflicts) {
        try {
          let result
          switch (strategy) {
            case 'intelligent_merge':
              result = await conflictResolver.intelligentMerge(conflict)
              break
            case 'local':
              result = { success: true, data: conflict.localData }
              break
            case 'remote':
              result = { success: true, data: conflict.remoteData }
              break
            default:
              result = { success: false, error: `不支持的策略: ${strategy}` }
          }

          results.push({
            conflictId: conflict.id,
            result
          })

        } catch (error) {
          results.push({
            conflictId: conflict.id,
            result: { success: false, error: error.message }
          })
        }
      }

      const successCount = results.filter(r => r.result.success).length
      const failureCount = results.length - successCount

      logger.info('批量解决冲突完成', {
        total: conflicts.length,
        success: successCount,
        failure: failureCount,
        strategy
      })

      return {
        success: true,
        data: {
          results,
          summary: {
            total: conflicts.length,
            success: successCount,
            failure: failureCount,
            strategy
          }
        }
      }

    } catch (error) {
      logger.error('批量解决冲突失败', error)
      return { success: false, error: error.message }
    }
  })

  // ===== 推广订单数据处理器 =====

  // 查询推广订单列表（支持分页和筛选）
  ipcMain.handle('pdd_affiliate_orders_query', async (event, args) => {
    try {
      const {
        page = 1,
        pageSize = 20,
        status,
        statusList,
        startTime,
        endTime,
        minCommission,
        maxCommission,
        sortBy = 'updatedAt',
        sortOrder = 'desc'
      } = args || {}

      const result = await affiliateDataService.queryOrders({
        page,
        pageSize,
        status,
        statusList,
        startTime,
        endTime,
        minCommission,
        maxCommission,
        sortBy,
        sortOrder
      })

      return result
    } catch (error) {
      logger.error('查询推广订单列表失败', error)
      return {
        success: false,
        total: 0,
        page: 1,
        pageSize: 20,
        orders: [],
        errors: [error.message]
      }
    }
  })

  // 搜索推广订单
  ipcMain.handle('pdd_affiliate_orders_search', async (event, args) => {
    try {
      const {
        keyword = '',
        page = 1,
        pageSize = 20,
        searchFields = ['order_sn', 'goods_name', 'mall_name']
      } = args || {}

      const result = await affiliateDataService.searchOrders({
        keyword,
        page,
        pageSize,
        searchFields
      })

      return result
    } catch (error) {
      logger.error('搜索推广订单失败', error)
      return {
        success: false,
        total: 0,
        page: 1,
        pageSize: 20,
        orders: [],
        errors: [error.message]
      }
    }
  })

  // 获取推广订单详情
  ipcMain.handle('pdd_affiliate_order_detail', async (event, args) => {
    try {
      const orderId = args?.orderId
      if (!orderId) {
        throw new Error('订单ID不能为空')
      }

      const result = await affiliateDataService.getOrderDetail(orderId)
      return result
    } catch (error) {
      logger.error('获取推广订单详情失败', error)
      return {
        success: false,
        order: null,
        errors: [error.message]
      }
    }
  })

  // 获取推广订单统计信息
  ipcMain.handle('pdd_affiliate_orders_stats', async (event, args) => {
    try {
      const {
        startTime,
        endTime
      } = args || {}

      const result = await affiliateDataService.getOrderStats({
        startTime,
        endTime
      })

      return result
    } catch (error) {
      logger.error('获取推广订单统计失败', error)
      return {
        success: false,
        stats: null,
        errors: [error.message]
      }
    }
  })

  // 导出推广订单数据
  ipcMain.handle('pdd_affiliate_orders_export', async (event, args) => {
    try {
      const {
        status,
        statusList,
        startTime,
        endTime
      } = args || {}

      const result = await affiliateDataService.exportOrders({
        status,
        statusList,
        startTime,
        endTime
      })

      return result
    } catch (error) {
      logger.error('导出推广订单失败', error)
      return {
        success: false,
        csvData: '',
        errors: [error.message]
      }
    }
  })

  // ===== 商品数据库处理器 =====

  // 缓存商品数据
  ipcMain.handle('product_cache', async (event, args) => {
    try {
      const { productData, searchQuery } = args
      if (!productData || !productData.goods_id) {
        throw new Error('商品数据不能为空')
      }

      const result = await productDatabase.cacheProduct(productData, searchQuery)
      logger.info('商品缓存成功', { goodsId: productData.goods_id })
      return { success: true, data: result }
    } catch (error) {
      logger.error('缓存商品失败', error)
      return { success: false, error: error.message }
    }
  })

  // 批量缓存商品数据
  ipcMain.handle('product_cache_batch', async (event, args) => {
    try {
      const { products, searchQuery } = args
      if (!Array.isArray(products) || products.length === 0) {
        throw new Error('商品列表不能为空')
      }

      const result = await productDatabase.batchCacheProducts(products, searchQuery)
      logger.info('批量商品缓存成功', { count: products.length })
      return { success: true, data: result }
    } catch (error) {
      logger.error('批量缓存商品失败', error)
      return { success: false, error: error.message }
    }
  })

  // 获取缓存商品数据
  ipcMain.handle('product_cache_get', async (event, args) => {
    try {
      const { goodsId } = args
      if (!goodsId) {
        throw new Error('商品ID不能为空')
      }

      const result = await productDatabase.getCachedProduct(goodsId)
      return { success: true, data: result }
    } catch (error) {
      logger.error('获取缓存商品失败', error)
      return { success: false, error: error.message }
    }
  })

  // 获取缓存商品列表
  ipcMain.handle('product_cache_list', async (event, args) => {
    try {
      const { query = {}, limit = 50 } = args
      const result = await productDatabase.getCachedProducts(query, limit)
      return { success: true, data: result }
    } catch (error) {
      logger.error('获取缓存商品列表失败', error)
      return { success: false, error: error.message }
    }
  })

  // 清理过期缓存
  ipcMain.handle('product_cache_cleanup', async (event, args) => {
    try {
      const result = await productDatabase.cleanExpiredCache()
      logger.info('商品缓存清理完成', { count: result })
      return { success: true, data: { cleanedCount: result } }
    } catch (error) {
      logger.error('清理商品缓存失败', error)
      return { success: false, error: error.message }
    }
  })

  // 添加用户收藏
  ipcMain.handle('user_favorite_add', async (event, args) => {
    try {
      const { userId, product } = args
      if (!userId || !product) {
        throw new Error('用户ID和商品数据不能为空')
      }

      const result = await productDatabase.addUserFavorite(userId, product)
      logger.info('添加用户收藏成功', { userId, goodsId: product.goods_id })
      return { success: true, data: result }
    } catch (error) {
      logger.error('添加用户收藏失败', error)
      return { success: false, error: error.message }
    }
  })

  // 移除用户收藏
  ipcMain.handle('user_favorite_remove', async (event, args) => {
    try {
      const { userId, goodsId } = args
      if (!userId || !goodsId) {
        throw new Error('用户ID和商品ID不能为空')
      }

      const result = await productDatabase.removeUserFavorite(userId, goodsId)
      logger.info('移除用户收藏成功', { userId, goodsId })
      return { success: true, data: { removed: result } }
    } catch (error) {
      logger.error('移除用户收藏失败', error)
      return { success: false, error: error.message }
    }
  })

  // 获取用户收藏列表
  ipcMain.handle('user_favorite_list', async (event, args) => {
    try {
      const { userId, limit = 20, skip = 0 } = args
      if (!userId) {
        throw new Error('用户ID不能为空')
      }

      const result = await productDatabase.getUserFavorites(userId, limit, skip)
      return { success: true, data: result }
    } catch (error) {
      logger.error('获取用户收藏列表失败', error)
      return { success: false, error: error.message }
    }
  })

  // 添加搜索历史
  ipcMain.handle('search_history_add', async (event, args) => {
    try {
      const { userId, query, filters = {}, resultCount = 0 } = args
      if (!userId || !query) {
        throw new Error('用户ID和搜索关键词不能为空')
      }

      const result = await productDatabase.addSearchHistory(userId, query, filters, resultCount)
      logger.info('添加搜索历史成功', { userId, query })
      return { success: true, data: result }
    } catch (error) {
      logger.error('添加搜索历史失败', error)
      return { success: false, error: error.message }
    }
  })

  // 获取搜索历史
  ipcMain.handle('search_history_list', async (event, args) => {
    try {
      const { userId, limit = 20 } = args
      if (!userId) {
        throw new Error('用户ID不能为空')
      }

      const result = await productDatabase.getSearchHistory(userId, limit)
      return { success: true, data: result }
    } catch (error) {
      logger.error('获取搜索历史失败', error)
      return { success: false, error: error.message }
    }
  })

  // 清除搜索历史
  ipcMain.handle('search_history_clear', async (event, args) => {
    try {
      const { userId } = args
      if (!userId) {
        throw new Error('用户ID不能为空')
      }

      const result = await productDatabase.clearSearchHistory(userId)
      logger.info('清除搜索历史成功', { userId, count: result })
      return { success: true, data: { clearedCount: result } }
    } catch (error) {
      logger.error('清除搜索历史失败', error)
      return { success: false, error: error.message }
    }
  })

  // 获取热门搜索关键词
  ipcMain.handle('search_popular_keywords', async (event, args) => {
    try {
      const { limit = 10 } = args
      const result = await productDatabase.getPopularSearchKeywords(limit)
      return { success: true, data: result }
    } catch (error) {
      logger.error('获取热门搜索关键词失败', error)
      return { success: false, error: error.message }
    }
  })
}

module.exports = { setupIPC }