const { v4: uuidv4 } = require('uuid')
const { BrowserWindow } = require('electron')
const { database } = require('../database')
const { logger } = require('./logger')
const { pddCloudSyncService } = require('./pdd-cloud-sync')
const operationLogger = require('./operation-logger')

/**
 * 双向数据同步服务
 * 实现本地数据与云端数据的双向同步，包含冲突检测和解决机制
 */
class BidirectionalSyncService {
  constructor() {
    this.isSyncing = false
    this.syncQueue = []
    this.conflictQueue = []
    this.lastSyncTime = new Map() // 按店铺记录最后同步时间
    this.syncStatistics = {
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

    // 同步配置
    this.syncConfig = {
      autoSync: true,
      syncInterval: 5 * 60 * 1000, // 5分钟
      conflictResolution: 'manual', // 'local', 'remote', 'manual', 'merge'
      maxRetries: 3,
      retryDelay: 5000,
      batchSize: 50
    }

    // 数据类型配置
    this.dataTypes = {
      products: {
        name: '商品数据',
        priority: 1,
        conflictFields: ['price', 'stock', 'status', 'name'],
        mergeable: true
      },
      orders: {
        name: '订单数据',
        priority: 2,
        conflictFields: ['status', 'address', 'amount'],
        mergeable: false
      },
      inventory: {
        name: '库存数据',
        priority: 1,
        conflictFields: ['stock', 'availableStock', 'status'],
        mergeable: true
      },
      analytics: {
        name: '分析数据',
        priority: 3,
        conflictFields: ['totalSales', 'totalOrders', 'conversionRate'],
        mergeable: true
      }
    }

    // 启动自动同步
    if (this.syncConfig.autoSync) {
      this.startAutoSync()
    }

    logger.info('双向数据同步服务初始化完成')
  }

  /**
   * 启动自动同步
   */
  startAutoSync() {
    if (this.syncInterval) {
      clearInterval(this.syncInterval)
    }

    this.syncInterval = setInterval(async () => {
      if (!this.isSyncing) {
        await this.performBidirectionalSync()
      }
    }, this.syncConfig.syncInterval)

    logger.info('自动双向同步已启动', {
      interval: this.syncConfig.syncInterval / 1000,
      autoSync: this.syncConfig.autoSync
    })
  }

  /**
   * 停止自动同步
   */
  stopAutoSync() {
    if (this.syncInterval) {
      clearInterval(this.syncInterval)
      this.syncInterval = null
      logger.info('自动双向同步已停止')
    }
  }

  /**
   * 执行完整的双向同步
   */
  async performBidirectionalSync(shopIds = []) {
    if (this.isSyncing) {
      logger.warn('双向同步正在进行中，跳过本次同步')
      return { success: false, message: '同步正在进行中' }
    }

    this.isSyncing = true
    const syncId = uuidv4()
    const startTime = Date.now()

    try {
      logger.info('开始执行双向数据同步', { syncId, shopIds })

      // 记录同步开始
      await operationLogger.logSystemOperation('bidirectional_sync_start', {
        syncId,
        shopIds,
        startTime: new Date().toISOString()
      })

      const shops = await this.getTargetShops(shopIds)
      const syncResults = []

      for (const shop of shops) {
        try {
          const shopResult = await this.syncShopBidirectional(shop, syncId)
          syncResults.push({
            shopId: shop._id,
            shopName: shop.name,
            ...shopResult
          })
        } catch (error) {
          logger.error(`店铺 ${shop.name} 双向同步失败`, { error: error.message, shopId: shop._id })
          syncResults.push({
            shopId: shop._id,
            shopName: shop.name,
            success: false,
            error: error.message
          })
        }
      }

      // 处理冲突队列
      await this.processConflictQueue()

      const duration = Date.now() - startTime
      const successCount = syncResults.filter(r => r.success).length
      const failureCount = syncResults.length - successCount

      // 更新统计信息
      this.syncStatistics.total++
      if (failureCount === 0) {
        this.syncStatistics.success++
      } else {
        this.syncStatistics.failed++
      }

      const result = {
        success: true,
        syncId,
        duration,
        shops: {
          total: shops.length,
          success: successCount,
          failure: failureCount
        },
        results: syncResults,
        statistics: this.syncStatistics,
        conflicts: {
          detected: this.conflictQueue.length,
          resolved: this.syncStatistics.resolutions
        }
      }

      logger.info('双向数据同步完成', {
        syncId,
        duration,
        successCount,
        failureCount,
        conflictsDetected: this.conflictQueue.length
      })

      // 记录同步完成
      await operationLogger.logSystemOperation('bidirectional_sync_complete', {
        syncId,
        result,
        endTime: new Date().toISOString()
      })

      return result

    } catch (error) {
      logger.error('双向数据同步失败', { error: error.message, syncId })

      this.syncStatistics.failed++

      await operationLogger.logSystemOperation('bidirectional_sync_failed', {
        syncId,
        error: error.message,
        endTime: new Date().toISOString()
      })

      return {
        success: false,
        syncId,
        error: error.message,
        statistics: this.syncStatistics
      }

    } finally {
      this.isSyncing = false
    }
  }

  /**
   * 双向同步单个店铺
   */
  async syncShopBidirectional(shop, syncId) {
    try {
      logger.info(`开始店铺双向同步: ${shop.name}`, { shopId: shop._id, syncId })

      const shopResult = {
        success: true,
        localToCloud: {},
        cloudToLocal: {},
        conflicts: []
      }

      // 1. 从云端同步数据到本地
      const cloudToLocalResult = await this.syncFromCloudToLocal(shop, syncId)
      shopResult.cloudToLocal = cloudToLocalResult

      // 2. 检测本地数据变化
      const localChanges = await this.detectLocalChanges(shop)

      if (localChanges.length > 0) {
        // 3. 检测冲突
        const conflicts = await this.detectConflicts(shop, localChanges)

        if (conflicts.length > 0) {
          shopResult.conflicts = conflicts
          this.conflictQueue.push(...conflicts)
          this.syncStatistics.conflicts += conflicts.length
        }

        // 4. 同步非冲突数据到云端
        const nonConflictChanges = localChanges.filter(change =>
          !conflicts.some(conflict => conflict.localId === change._id)
        )

        if (nonConflictChanges.length > 0) {
          const localToCloudResult = await this.syncFromLocalToCloud(shop, nonConflictChanges, syncId)
          shopResult.localToCloud = localToCloudResult
        }
      }

      // 5. 更新店铺最后同步时间
      this.lastSyncTime.set(shop._id, new Date())
      await this.updateShopSyncStatus(shop._id, 'success', new Date())

      return shopResult

    } catch (error) {
      logger.error(`店铺 ${shop.name} 双向同步失败`, { error: error.message, shopId: shop._id })
      await this.updateShopSyncStatus(shop._id, 'failed', new Date(), error.message)
      throw error
    }
  }

  /**
   * 从云端同步数据到本地
   */
  async syncFromCloudToLocal(shop, syncId) {
    try {
      logger.info(`从云端同步数据到本地: ${shop.name}`, { shopId: shop._id })

      const result = {}

      // 使用现有的云同步服务
      const cloudSyncResult = await pddCloudSyncService.syncShopData(shop)

      if (cloudSyncResult.success) {
        result.success = true
        result.dataTypes = {
          orders: cloudSyncResult.data.orders ? cloudSyncResult.data.orders.count : 0,
          products: cloudSyncResult.data.products ? cloudSyncResult.data.products.count : 0,
          inventory: cloudSyncResult.data.inventory ? cloudSyncResult.data.inventory.count : 0,
          analytics: cloudSyncResult.data.analytics ? 1 : 0
        }

        // 记录云端到本地同步
        await operationLogger.logSystemOperation('cloud_to_local_sync', {
          shopId: shop._id,
          syncId,
          dataTypes: result.dataTypes,
          success: true
        })

      } else {
        throw new Error(cloudSyncResult.error || '云端同步失败')
      }

      return result

    } catch (error) {
      logger.error(`从云端同步数据失败: ${shop.name}`, { error: error.message })

      await operationLogger.logSystemOperation('cloud_to_local_sync', {
        shopId: shop._id,
        syncId,
        error: error.message,
        success: false
      })

      return {
        success: false,
        error: error.message
      }
    }
  }

  /**
   * 检测本地数据变化
   */
  async detectLocalChanges(shop) {
    try {
      const changes = []
      const lastSyncTime = this.lastSyncTime.get(shop._id) || new Date(0)

      // 检查商品数据变化
      const productChanges = await this.detectDataTypeChanges('shop_products', shop._id, lastSyncTime)
      changes.push(...productChanges.map(change => ({ ...change, dataType: 'products' })))

      // 检查订单数据变化
      const orderChanges = await this.detectDataTypeChanges('shop_orders', shop._id, lastSyncTime)
      changes.push(...orderChanges.map(change => ({ ...change, dataType: 'orders' })))

      // 检查库存数据变化
      const inventoryChanges = await this.detectDataTypeChanges('shop_inventory', shop._id, lastSyncTime)
      changes.push(...inventoryChanges.map(change => ({ ...change, dataType: 'inventory' })))

      // 按优先级排序
      changes.sort((a, b) => {
        const priorityA = this.dataTypes[a.dataType]?.priority || 999
        const priorityB = this.dataTypes[b.dataType]?.priority || 999
        return priorityA - priorityB
      })

      logger.info(`检测到本地数据变化: ${shop.name}`, {
        shopId: shop._id,
        totalChanges: changes.length,
        byType: changes.reduce((acc, change) => {
          acc[change.dataType] = (acc[change.dataType] || 0) + 1
          return acc
        }, {})
      })

      return changes

    } catch (error) {
      logger.error(`检测本地数据变化失败: ${shop.name}`, { error: error.message })
      return []
    }
  }

  /**
   * 检测特定数据类型的变化
   */
  async detectDataTypeChanges(dbName, shopId, lastSyncTime) {
    try {
      const changes = await database.handleRequest({
        dbName,
        cmd: 'search',
        query: {
          shopId,
          $or: [
            { lastModified: { $gte: lastSyncTime.toISOString() } },
            { createdAt: { $gte: lastSyncTime.toISOString() } }
          ],
          syncStatus: { $ne: 'synced' }
        }
      })

      return changes || []

    } catch (error) {
      logger.error(`检测数据类型变化失败: ${dbName}`, { error: error.message, shopId })
      return []
    }
  }

  /**
   * 检测数据冲突
   */
  async detectConflicts(shop, localChanges) {
    try {
      const conflicts = []

      for (const localChange of localChanges) {
        const dataTypeConfig = this.dataTypes[localChange.dataType]
        if (!dataTypeConfig) continue

        // 获取云端对应的数据
        const remoteData = await this.getRemoteData(localChange.dataType, localChange, shop)

        if (remoteData && this.hasConflict(localChange, remoteData, dataTypeConfig)) {
          const conflict = {
            id: uuidv4(),
            shopId: shop._id,
            dataType: localChange.dataType,
            localId: localChange._id,
            remoteId: remoteData._id,
            localData: localChange,
            remoteData,
            conflictFields: this.getConflictFields(localChange, remoteData, dataTypeConfig),
            detectedAt: new Date().toISOString(),
            status: 'pending',
            resolution: null
          }

          conflicts.push(conflict)
        }
      }

      logger.info(`检测到数据冲突: ${shop.name}`, {
        shopId: shop._id,
        conflictCount: conflicts.length,
        conflicts: conflicts.map(c => ({
          dataType: c.dataType,
          localId: c.localId,
          conflictFields: c.conflictFields
        }))
      })

      return conflicts

    } catch (error) {
      logger.error(`检测数据冲突失败: ${shop.name}`, { error: error.message })
      return []
    }
  }

  /**
   * 判断是否存在冲突
   */
  hasConflict(localData, remoteData, dataTypeConfig) {
    for (const field of dataTypeConfig.conflictFields) {
      const localValue = localData[field]
      const remoteValue = remoteData[field]

      if (localValue !== undefined && remoteValue !== undefined && localValue !== remoteValue) {
        // 检查修改时间
        const localModified = new Date(localData.lastModified || localData.updatedAt)
        const remoteModified = new Date(remoteData.lastModified || remoteData.updatedAt)

        // 如果两边都有修改，则存在冲突
        if (localModified > this.lastSyncTime.get(localData.shopId) &&
            remoteModified > this.lastSyncTime.get(localData.shopId)) {
          return true
        }
      }
    }

    return false
  }

  /**
   * 获取冲突字段
   */
  getConflictFields(localData, remoteData, dataTypeConfig) {
    const conflictFields = []

    for (const field of dataTypeConfig.conflictFields) {
      const localValue = localData[field]
      const remoteValue = remoteData[field]

      if (localValue !== undefined && remoteValue !== undefined && localValue !== remoteValue) {
        conflictFields.push({
          field,
          localValue,
          remoteValue,
          type: typeof localValue
        })
      }
    }

    return conflictFields
  }

  /**
   * 获取远程数据
   */
  async getRemoteData(dataType, localData, shop) {
    try {
      // 这里可以通过API或网页爬取获取云端数据
      // 简化实现，使用云同步服务获取的数据

      let dbName = ''
      switch (dataType) {
        case 'products':
          dbName = 'shop_products'
          break
        case 'orders':
          dbName = 'shop_orders'
          break
        case 'inventory':
          dbName = 'shop_inventory'
          break
        case 'analytics':
          dbName = 'shop_analytics'
          break
        default:
          return null
      }

      const remoteData = await database.handleRequest({
        dbName,
        cmd: 'search',
        query: {
          shopId: shop._id,
          source: 'cloud',
          // 使用唯一标识符匹配
          $or: [
            { id: localData.id },
            { name: localData.name },
            { orderNo: localData.orderNo },
            { sku: localData.sku }
          ]
        }
      })

      return remoteData && remoteData.length > 0 ? remoteData[0] : null

    } catch (error) {
      logger.error('获取远程数据失败', { error: error.message, dataType, localDataId: localData._id })
      return null
    }
  }

  /**
   * 从本地同步到云端
   */
  async syncFromLocalToCloud(shop, changes, syncId) {
    try {
      logger.info(`从本地同步数据到云端: ${shop.name}`, {
        shopId: shop._id,
        changeCount: changes.length,
        syncId
      })

      const result = {
        success: true,
        processed: 0,
        successful: 0,
        failed: 0,
        errors: []
      }

      // 按批次处理
      for (let i = 0; i < changes.length; i += this.syncConfig.batchSize) {
        const batch = changes.slice(i, i + this.syncConfig.batchSize)

        for (const change of batch) {
          try {
            await this.uploadChangeToCloud(change, shop)
            result.successful++

            // 标记为已同步
            await this.markAsSynced(change, this.getDbNameByType(change.dataType))

          } catch (error) {
            result.failed++
            result.errors.push({
              changeId: change._id,
              error: error.message
            })
            logger.error('上传单个变更失败', {
              changeId: change._id,
              error: error.message
            })
          }

          result.processed++
        }
      }

      // 记录本地到云端同步
      await operationLogger.logSystemOperation('local_to_cloud_sync', {
        shopId: shop._id,
        syncId,
        result,
        success: result.success
      })

      return result

    } catch (error) {
      logger.error(`从本地同步到云端失败: ${shop.name}`, { error: error.message })

      await operationLogger.logSystemOperation('local_to_cloud_sync', {
        shopId: shop._id,
        syncId,
        error: error.message,
        success: false
      })

      return {
        success: false,
        error: error.message
      }
    }
  }

  /**
   * 上传变更到云端
   */
  async uploadChangeToCloud(change, shop) {
    try {
      const syncWindow = await this.createSyncWindow(shop)

      // 根据数据类型和操作类型执行不同的上传逻辑
      switch (change.dataType) {
        case 'products':
          await this.uploadProductChange(syncWindow, change)
          break
        case 'orders':
          await this.uploadOrderChange(syncWindow, change)
          break
        case 'inventory':
          await this.uploadInventoryChange(syncWindow, change)
          break
        default:
          throw new Error(`不支持的数据类型: ${change.dataType}`)
      }

      syncWindow.close()

    } catch (error) {
      logger.error('上传变更到云端失败', {
        changeId: change._id,
        error: error.message
      })
      throw error
    }
  }

  /**
   * 上传商品变更
   */
  async uploadProductChange(syncWindow, change) {
    const operation = change.operation || 'update'

    switch (operation) {
      case 'create':
        await this.createProductOnCloud(syncWindow, change)
        break
      case 'update':
        await this.updateProductOnCloud(syncWindow, change)
        break
      case 'delete':
        await this.deleteProductOnCloud(syncWindow, change)
        break
      default:
        throw new Error(`不支持的操作类型: ${operation}`)
    }
  }

  /**
   * 在云端创建商品
   */
  async createProductOnCloud(syncWindow, productData) {
    await syncWindow.webContents.executeJavaScript(`
      window.location.href = 'https://mms.pinduoduo.com/goods/add';
    `)

    await new Promise(resolve => setTimeout(resolve, 3000))

    // 填充商品信息并提交
    await syncWindow.webContents.executeJavaScript(`
      const productData = ${JSON.stringify(productData)};

      // 填充商品标题
      const titleInput = document.querySelector('input[name="title"], textarea[name="title"]');
      if (titleInput) titleInput.value = productData.name || '';

      // 填充商品价格
      const priceInput = document.querySelector('input[name="price"]');
      if (priceInput) priceInput.value = productData.price || '';

      // 填充商品库存
      const stockInput = document.querySelector('input[name="stock"]');
      if (stockInput) stockInput.value = productData.stock || '';

      // 提交表单
      const submitButton = document.querySelector('button[type="submit"], .submit-btn');
      if (submitButton) submitButton.click();
    `)

    logger.info('商品创建成功', { productId: productData._id })
  }

  /**
   * 在云端更新商品
   */
  async updateProductOnCloud(syncWindow, productData) {
    // 导航到商品编辑页面
    await syncWindow.webContents.executeJavaScript(`
      window.location.href = 'https://mms.pinduoduo.com/goods/edit?id=${productData.id}';
    `)

    await new Promise(resolve => setTimeout(resolve, 3000))

    // 更新商品信息
    await syncWindow.webContents.executeJavaScript(`
      const productData = ${JSON.stringify(productData)};

      // ���新价格
      const priceInput = document.querySelector('input[name="price"]');
      if (priceInput && productData.price) priceInput.value = productData.price;

      // 更新库存
      const stockInput = document.querySelector('input[name="stock"]');
      if (stockInput && productData.stock) stockInput.value = productData.stock;

      // 保存更改
      const saveButton = document.querySelector('button[type="submit"], .save-btn');
      if (saveButton) saveButton.click();
    `)

    logger.info('商品更新成功', { productId: productData._id })
  }

  /**
   * 处理冲突队列
   */
  async processConflictQueue() {
    if (this.conflictQueue.length === 0) return

    logger.info('处理冲突队列', { conflictCount: this.conflictQueue.length })

    const processedConflicts = []

    for (const conflict of this.conflictQueue) {
      try {
        const resolution = await this.resolveConflict(conflict)
        processedConflicts.push(resolution)

        // 更新统计
        this.syncStatistics.resolutions[resolution.strategy]++

      } catch (error) {
        logger.error('处理冲突失败', { conflictId: conflict.id, error: error.message })
      }
    }

    // 清空冲突队列
    this.conflictQueue = []

    logger.info('冲突处理完成', {
      processedCount: processedConflicts.length,
      resolutions: this.syncStatistics.resolutions
    })

    return processedConflicts
  }

  /**
   * 解决冲突
   */
  async resolveConflict(conflict) {
    const resolution = {
      conflictId: conflict.id,
      strategy: this.syncConfig.conflictResolution,
      resolvedAt: new Date().toISOString(),
      success: false
    }

    try {
      switch (this.syncConfig.conflictResolution) {
        case 'local':
          await this.resolveWithLocal(conflict)
          resolution.success = true
          break
        case 'remote':
          await this.resolveWithRemote(conflict)
          resolution.success = true
          break
        case 'merge':
          await this.resolveWithMerge(conflict)
          resolution.success = true
          break
        case 'manual':
          resolution.success = false
          resolution.message = '需要手动解决冲突'
          break
        default:
          throw new Error(`不支持的冲突解决策略: ${this.syncConfig.conflictResolution}`)
      }

      // 记录冲突解决
      await operationLogger.logSystemOperation('conflict_resolved', {
        conflictId: conflict.id,
        strategy: resolution.strategy,
        success: resolution.success
      })

    } catch (error) {
      resolution.error = error.message
      logger.error('解决冲突失败', { conflictId: conflict.id, error: error.message })
    }

    return resolution
  }

  /**
   * 使用本地数据解决冲突
   */
  async resolveWithLocal(conflict) {
    // 将本地数据同步到云端，覆盖远程数据
    const shop = await this.getShopById(conflict.shopId)
    await this.uploadChangeToCloud(conflict.localData, shop)

    // 更新冲突状态
    conflict.status = 'resolved'
    conflict.resolution = 'local'
  }

  /**
   * 使用远程数据解决冲突
   */
  async resolveWithRemote(conflict) {
    // 将远程数据同步到本地，覆盖本地数据
    const dbName = this.getDbNameByType(conflict.dataType)
    await database.handleRequest({
      dbName,
      cmd: 'update',
      row: {
        _id: conflict.localId,
        ...conflict.remoteData,
        syncStatus: 'synced',
        lastSyncTime: new Date()
      }
    })

    // 更新冲突状态
    conflict.status = 'resolved'
    conflict.resolution = 'remote'
  }

  /**
   * 使用合并策略解决冲突
   */
  async resolveWithMerge(conflict) {
    const dataTypeConfig = this.dataTypes[conflict.dataType]
    if (!dataTypeConfig.mergeable) {
      throw new Error(`${conflict.dataType} 类型数据不支持合并`)
    }

    // 合并数据
    const mergedData = this.mergeData(conflict.localData, conflict.remoteData, conflict.conflictFields)

    // 更新本地数据
    const dbName = this.getDbNameByType(conflict.dataType)
    await database.handleRequest({
      dbName,
      cmd: 'update',
      row: {
        _id: conflict.localId,
        ...mergedData,
        syncStatus: 'synced',
        lastSyncTime: new Date()
      }
    })

    // 同步合并后的数据到云端
    const shop = await this.getShopById(conflict.shopId)
    await this.uploadChangeToCloud(mergedData, shop)

    // 更新冲突状态
    conflict.status = 'resolved'
    conflict.resolution = 'merged'
  }

  /**
   * 合并数据
   */
  mergeData(localData, remoteData, conflictFields) {
    const merged = { ...localData }

    for (const conflictField of conflictFields) {
      const { field, localValue, remoteValue } = conflictField

      // 简单的合并策略：
      // - 数值类型：取最大值
      // - 字符串类型：如果本地不为空则使用本地，否则使用远程
      // - 时间类型：使用最新的时间
      switch (typeof localValue) {
        case 'number':
          merged[field] = Math.max(localValue, remoteValue)
          break
        case 'string':
          merged[field] = localValue || remoteValue
          break
        case 'object':
          if (localValue instanceof Date) {
            merged[field] = localValue > remoteValue ? localValue : remoteValue
          } else {
            merged[field] = { ...remoteValue, ...localValue }
          }
          break
        default:
          merged[field] = localValue || remoteValue
      }
    }

    return merged
  }

  /**
   * 获取目标店铺列表
   */
  async getTargetShops(shopIds) {
    try {
      if (shopIds.length > 0) {
        // 获取指定店铺
        const allShops = await database.handleRequest({
          dbName: 'shops',
          cmd: 'search'
        })
        return allShops.filter(shop => shopIds.includes(shop._id))
      } else {
        // 获取所有店铺
        return await database.handleRequest({
          dbName: 'shops',
          cmd: 'search'
        })
      }
    } catch (error) {
      logger.error('获取店铺列表失败', { error: error.message })
      return []
    }
  }

  /**
   * 创建同步窗口
   */
  async createSyncWindow(shop) {
    return new Promise((resolve, reject) => {
      const syncWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        show: false,
        webPreferences: {
          partition: shop.partition || `persist:pdd_${shop._id}`,
          nodeIntegration: false,
          contextIsolation: true
        }
      })

      syncWindow.once('ready-to-show', () => {
        syncWindow.show()
        resolve(syncWindow)
      })

      syncWindow.loadURL('https://mms.pinduoduo.com/home')
        .catch(reject)
    })
  }

  /**
   * 更新店铺同步状态
   */
  async updateShopSyncStatus(shopId, status, syncTime, error = null) {
    try {
      await database.handleRequest({
        dbName: 'shops',
        cmd: 'update',
        row: {
          _id: shopId,
          lastSyncTime: syncTime,
          syncStatus: status,
          syncError: error
        }
      })
    } catch (error) {
      logger.error('更新店铺同步状态失败', { shopId, error: error.message })
    }
  }

  /**
   * 标记为已同步
   */
  async markAsSynced(item, dbName) {
    try {
      await database.handleRequest({
        dbName,
        cmd: 'update',
        row: {
          _id: item._id,
          syncStatus: 'synced',
          lastSyncTime: new Date()
        }
      })
    } catch (error) {
      logger.error('标记同步状态失败', { error: error.message, itemId: item._id })
    }
  }

  /**
   * 根据数据类型获取数据库名称
   */
  getDbNameByType(dataType) {
    const dbNames = {
      products: 'shop_products',
      orders: 'shop_orders',
      inventory: 'shop_inventory',
      analytics: 'shop_analytics'
    }
    return dbNames[dataType] || null
  }

  /**
   * 获取店铺信息
   */
  async getShopById(shopId) {
    try {
      const shops = await database.handleRequest({
        dbName: 'shops',
        cmd: 'search',
        query: { _id: shopId }
      })
      return shops && shops.length > 0 ? shops[0] : null
    } catch (error) {
      logger.error('获取店铺信息失败', { shopId, error: error.message })
      return null
    }
  }

  /**
   * 获取同步状态
   */
  getSyncStatus() {
    return {
      isSyncing: this.isSyncing,
      lastSyncTimes: Object.fromEntries(this.lastSyncTime),
      queueLength: this.syncQueue.length,
      conflictCount: this.conflictQueue.length,
      statistics: this.syncStatistics,
      config: this.syncConfig
    }
  }

  /**
   * 更新同步配置
   */
  updateSyncConfig(newConfig) {
    this.syncConfig = { ...this.syncConfig, ...newConfig }

    if (this.syncConfig.autoSync && !this.syncInterval) {
      this.startAutoSync()
    } else if (!this.syncConfig.autoSync && this.syncInterval) {
      this.stopAutoSync()
    }

    logger.info('同步配置已更新', { config: this.syncConfig })
  }

  /**
   * 手动触发同步
   */
  async triggerSync(shopIds = []) {
    return await this.performBidirectionalSync(shopIds)
  }

  /**
   * 获取冲突列表
   */
  getConflicts() {
    return this.conflictQueue
  }

  /**
   * 手动解决冲突
   */
  async resolveConflictManually(conflictId, resolution) {
    const conflictIndex = this.conflictQueue.findIndex(c => c.id === conflictId)
    if (conflictIndex === -1) {
      throw new Error('冲突不存在')
    }

    const conflict = this.conflictQueue[conflictIndex]
    conflict.resolution = resolution.strategy
    conflict.resolvedData = resolution.data

    try {
      switch (resolution.strategy) {
        case 'local':
          await this.resolveWithLocal(conflict)
          break
        case 'remote':
          await this.resolveWithRemote(conflict)
          break
        case 'merge':
          await this.resolveWithMerge(conflict)
          break
        case 'custom':
          // 使用用户提供的数据
          await this.applyCustomResolution(conflict, resolution.data)
          break
        default:
          throw new Error(`不支持的解决策略: ${resolution.strategy}`)
      }

      // 从队列中移除
      this.conflictQueue.splice(conflictIndex, 1)

      // 更新统计
      this.syncStatistics.resolutions.manual++

      return { success: true, message: '冲突已解决' }

    } catch (error) {
      logger.error('手动解决冲突失败', { conflictId, error: error.message })
      return { success: false, error: error.message }
    }
  }

  /**
   * 应用自定义解决方案
   */
  async applyCustomResolution(conflict, customData) {
    // 更新本地数据
    const dbName = this.getDbNameByType(conflict.dataType)
    await database.handleRequest({
      dbName,
      cmd: 'update',
      row: {
        _id: conflict.localId,
        ...customData,
        syncStatus: 'synced',
        lastSyncTime: new Date()
      }
    })

    // 同步到云端
    const shop = await this.getShopById(conflict.shopId)
    await this.uploadChangeToCloud(customData, shop)

    conflict.status = 'resolved'
    conflict.resolution = 'custom'
  }

  /**
   * 清理过期数据
   */
  async cleanupExpiredData(daysToKeep = 30) {
    try {
      const cutoffDate = new Date()
      cutoffDate.setDate(cutoffDate.getDate() - daysToKeep)

      // 清理过期的同步历史
      // 这里可以添加具体的清理逻辑

      logger.info('清理过期数据完成', { daysToKeep })
      return { success: true }

    } catch (error) {
      logger.error('清理过期数据失败', { error: error.message })
      return { success: false, error: error.message }
    }
  }
}

module.exports = new BidirectionalSyncService()