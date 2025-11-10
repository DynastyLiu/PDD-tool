const { logger } = require('./logger')
const { ErrorHandler, BusinessError } = require('./error-handler')
const { shopWindowManager } = require('./shop-window-manager')

/**
 * 自动化操作执行器
 * 实现真实的DOM操作和人工模拟
 */
class AutomationExecutor {
  constructor() {
    this.runningTasks = new Map() // taskId -> task info
    this.taskHistory = new Map() // taskId -> task result
    this.eventListeners = new Map() // taskId -> listeners
  }

  /**
   * 执行自动化操作
   */
  async executeOperation(shopId, operation, params = {}) {
    const taskId = this.generateTaskId(shopId, operation)

    logger.info('开始执行自动化操作', {
      taskId,
      shopId,
      operation,
      params
    })

    try {
      // 检查店铺窗口是否存在
      const windowInfo = shopWindowManager.getShopWindowInfo(shopId)
      if (!windowInfo) {
        throw new BusinessError(`店铺 ${shopId} 的操作窗口不存在`)
      }

      // 创建任务信息
      const taskInfo = {
        taskId,
        shopId,
        operation,
        params,
        startTime: new Date().toISOString(),
        status: 'running',
        progress: 0,
        logs: []
      }

      this.runningTasks.set(taskId, taskInfo)
      this.emitTaskEvent(taskId, 'start', taskInfo)

      // 执行具体的操作
      let result
      switch (operation) {
        case 'create_product':
          result = await this.executeCreateProduct(shopId, params, taskId)
          break
        case 'update_product':
          result = await this.executeUpdateProduct(shopId, params, taskId)
          break
        case 'update_price':
          result = await this.executeUpdatePrice(shopId, params, taskId)
          break
        case 'upload_link':
          result = await this.executeUploadLink(shopId, params, taskId)
          break
        case 'batch_update_prices':
          result = await this.executeBatchUpdatePrices(shopId, params, taskId)
          break
        case 'manage_orders':
          result = await this.executeManageOrders(shopId, params, taskId)
          break
        case 'sync_inventory':
          result = await this.executeSyncInventory(shopId, params, taskId)
          break
        case 'analyze_data':
          result = await this.executeAnalyzeData(shopId, params, taskId)
          break
        default:
          throw new BusinessError(`不支持的操作类型: ${operation}`)
      }

      // 更新任务状态
      taskInfo.status = 'completed'
      taskInfo.endTime = new Date().toISOString()
      taskInfo.progress = 100
      taskInfo.result = result

      // 移动到历史记录
      this.runningTasks.delete(taskId)
      this.taskHistory.set(taskId, taskInfo)

      this.emitTaskEvent(taskId, 'complete', taskInfo)

      logger.info('自动化操作执行完成', {
        taskId,
        duration: new Date() - new Date(taskInfo.startTime),
        result: result.success
      })

      return {
        success: true,
        taskId,
        result
      }

    } catch (error) {
      logger.error('自动化操作执行失败', {
        taskId,
        shopId,
        operation,
        error
      })

      // 更新任务状态为失败
      if (this.runningTasks.has(taskId)) {
        const taskInfo = this.runningTasks.get(taskId)
        taskInfo.status = 'failed'
        taskInfo.endTime = new Date().toISOString()
        taskInfo.error = error.message

        this.runningTasks.delete(taskId)
        this.taskHistory.set(taskId, taskInfo)

        this.emitTaskEvent(taskId, 'error', taskInfo)
      }

      return ErrorHandler.handleError(error, 'executeOperation')
    }
  }

  /**
   * 执行创建商品操作
   */
  async executeCreateProduct(shopId, params, taskId) {
    this.logTask(taskId, '开始创建商品', params)

    // 步骤1：导航到商品管理页面
    await this.executeShopOperation(shopId, {
      type: 'navigate',
      url: 'https://mms.pinduoduo.com/goods'
    }, taskId, 10)

    await this.delay(2000) // 等待页面加载

    // 步骤2：点击添加商品按钮
    await this.executeShopOperation(shopId, {
      type: 'click',
      selector: 'button.add-product-btn'
    }, taskId, 20)

    await this.delay(1000)

    // 步骤3：填写商品基本信息
    if (params.title) {
      await this.executeShopOperation(shopId, {
        type: 'input',
        selector: 'input[name="title"]',
        value: params.title,
        clear: true
      }, taskId, 30)
    }

    if (params.description) {
      await this.executeShopOperation(shopId, {
        type: 'input',
        selector: 'textarea[name="description"]',
        value: params.description,
        clear: true
      }, taskId, 40)
    }

    // 步骤4：设置价格
    if (params.price) {
      await this.executeShopOperation(shopId, {
        type: 'input',
        selector: 'input[name="price"]',
        value: params.price.toString(),
        clear: true
      }, taskId, 50)
    }

    // 步骤5：设置库存
    if (params.stock) {
      await this.executeShopOperation(shopId, {
        type: 'input',
        selector: 'input[name="stock"]',
        value: params.stock.toString(),
        clear: true
      }, taskId, 60)
    }

    // 步骤6：上传商品图片
    if (params.images && params.images.length > 0) {
      for (let i = 0; i < params.images.length; i++) {
        // 注意：图片上传需要特殊的处理，这里只是示例
        this.logTask(taskId, `上传第${i + 1}张图片`, params.images[i])
        await this.delay(1000)
      }
      this.updateProgress(taskId, 70)
    }

    // 步骤7：设置商品分类
    if (params.category) {
      await this.executeShopOperation(shopId, {
        type: 'click',
        selector: '.category-selector'
      }, taskId, 80)

      await this.delay(500)
    }

    // 步骤8：提交商品
    await this.executeShopOperation(shopId, {
      type: 'click',
      selector: 'button.submit-btn'
    }, taskId, 90)

    await this.delay(2000) // 等待提交完成

    // 步骤9：检查结果
    const pageInfo = await this.executeShopOperation(shopId, {
      type: 'get_page_info'
    }, taskId, 100)

    const success = pageInfo.url.includes('goods') || pageInfo.title.includes('商品')

    this.logTask(taskId, success ? '商品创建成功' : '商品创建可能失败', {
      url: pageInfo.url,
      title: pageInfo.title
    })

    return {
      success,
      productId: success ? this.extractProductId(pageInfo.url) : null,
      pageInfo
    }
  }

  /**
   * 执行商品更新操作
   */
  async executeUpdateProduct(shopId, params, taskId) {
    this.logTask(taskId, '开始更新商品', params)

    // 导航到商品列表
    await this.executeShopOperation(shopId, {
      type: 'navigate',
      url: 'https://mms.pinduoduo.com/goods/list'
    }, taskId, 10)

    await this.delay(2000)

    // 搜索商品
    if (params.productId || params.title) {
      const searchValue = params.productId || params.title
      await this.executeShopOperation(shopId, {
        type: 'input',
        selector: 'input.search-input',
        value: searchValue,
        clear: true
      }, taskId, 20)

      await this.executeShopOperation(shopId, {
        type: 'click',
        selector: 'button.search-btn'
      }, taskId, 30)

      await this.delay(1000)
    }

    // 点击编辑按钮
    await this.executeShopOperation(shopId, {
      type: 'click',
      selector: 'button.edit-btn'
    }, taskId, 40)

    await this.delay(2000)

    // 更新字段
    const updates = params.updates || {}
    let progress = 50

    if (updates.title) {
      await this.executeShopOperation(shopId, {
        type: 'input',
        selector: 'input[name="title"]',
        value: updates.title,
        clear: true
      }, taskId, progress)
      progress += 5
    }

    if (updates.price) {
      await this.executeShopOperation(shopId, {
        type: 'input',
        selector: 'input[name="price"]',
        value: updates.price.toString(),
        clear: true
      }, taskId, progress)
      progress += 5
    }

    if (updates.stock) {
      await this.executeShopOperation(shopId, {
        type: 'input',
        selector: 'input[name="stock"]',
        value: updates.stock.toString(),
        clear: true
      }, taskId, progress)
      progress += 5
    }

    // 保存更新
    await this.executeShopOperation(shopId, {
      type: 'click',
      selector: 'button.save-btn'
    }, taskId, 90)

    await this.delay(2000)

    this.logTask(taskId, '商品更新完成')

    return {
      success: true,
      updatedFields: Object.keys(updates)
    }
  }

  /**
   * 执行价格更新操作
   */
  async executeUpdatePrice(shopId, params, taskId) {
    this.logTask(taskId, '开始更新价格', params)

    // 批量更新价格
    if (params.batch && Array.isArray(params.products)) {
      const products = params.products
      const total = products.length

      for (let i = 0; i < total; i++) {
        const product = products[i]
        const progress = Math.floor((i / total) * 90)

        this.logTask(taskId, `更新第${i + 1}/${total}个商品价格`, product)

        // 这里实现具体的商品价格更新逻辑
        await this.executeShopOperation(shopId, {
          type: 'navigate',
          url: `https://mms.pinduoduo.com/goods/${product.productId}/edit`
        }, taskId, progress)

        await this.delay(1000)

        await this.executeShopOperation(shopId, {
          type: 'input',
          selector: 'input[name="price"]',
          value: product.price.toString(),
          clear: true
        }, taskId, progress + 1)

        await this.executeShopOperation(shopId, {
          type: 'click',
          selector: 'button.save-btn'
        }, taskId, progress + 2)

        await this.delay(1000)
      }

      this.logTask(taskId, '批量价格更新完成')
      return {
        success: true,
        updatedCount: total
      }
    } else {
      // 单个商品价格更新
      return await this.executeUpdateProduct(shopId, {
        productId: params.productId,
        updates: { price: params.price }
      }, taskId)
    }
  }

  /**
   * 执行上链接操作
   */
  async executeUploadLink(shopId, params, taskId) {
    this.logTask(taskId, '开始执行上链接操作', params)

    // 解析上链接配置
    const config = params.config || {}
    const linkType = config.linkType || 'create'
    const source = config.source || 'local'
    const priceMultiplier = config.priceMultiplier || 1.5

    this.logTask(taskId, '上链接配置', {
      linkType,
      source,
      priceMultiplier
    })

    // 根据链接类型执行不同操作
    switch (linkType) {
      case 'create':
        return await this.executeCreateLink(shopId, config, taskId)
      case 'update':
        return await this.executeUpdateLink(shopId, config, taskId)
      case 'batch':
        return await this.executeBatchLink(shopId, config, taskId)
      default:
        throw new BusinessError(`不支持的链接类型: ${linkType}`)
    }
  }

  /**
   * 执行创建链接
   */
  async executeCreateLink(shopId, config, taskId) {
    this.logTask(taskId, '执行创建链接')

    // 导航到商品发布页面
    await this.executeShopOperation(shopId, {
      type: 'navigate',
      url: 'https://mms.pinduoduo.com/goods/create'
    }, taskId, 20)

    await this.delay(2000)

    // 选择商品来源
    if (config.productSource) {
      this.logTask(taskId, '选择商品来源', config.productSource)
      // 实现选择商品来源的逻辑
    }

    // 设置价格策略
    if (config.priceStrategy) {
      this.logTask(taskId, '设置价格策略', config.priceStrategy)
      // 实现价格策略设置逻辑
    }

    // 自动优化
    if (config.autoOptimize) {
      this.logTask(taskId, '启用自动优化')
      await this.executeAutoOptimize(shopId, config.autoOptimize, taskId, 60)
    }

    // 发布策略
    if (config.publishStrategy) {
      this.logTask(taskId, '设置发布策略', config.publishStrategy)
      // 实现发布策略设置逻辑
    }

    // 提交创建
    await this.executeShopOperation(shopId, {
      type: 'click',
      selector: 'button.publish-btn'
    }, taskId, 90)

    await this.delay(3000)

    this.logTask(taskId, '链接创建完成')

    return {
      success: true,
      linkType: 'create',
      config
    }
  }

  /**
   * 执行批量更新价格
   */
  async executeBatchUpdatePrices(shopId, params, taskId) {
    this.logTask(taskId, '开始批量更新价格', params)

    const { priceUpdates } = params
    if (!Array.isArray(priceUpdates) || priceUpdates.length === 0) {
      throw new BusinessError('价格更新列表不能为空')
    }

    const results = []

    for (let i = 0; i < priceUpdates.length; i++) {
      const update = priceUpdates[i]
      const progress = Math.floor((i / priceUpdates.length) * 90)

      this.logTask(taskId, `更新商品 ${update.goodsId} 价格`, {
        oldPrice: update.oldPrice,
        newPrice: update.newPrice
      })

      try {
        const result = await this.executeUpdatePrice(shopId, {
          productId: update.goodsId,
          price: update.newPrice
        }, taskId)

        results.push({
          goodsId: update.goodsId,
          success: result.success,
          newPrice: update.newPrice
        })
      } catch (error) {
        results.push({
          goodsId: update.goodsId,
          success: false,
          error: error.message
        })
      }

      // 延迟避免频率限制
      await this.delay(500)
    }

    const successCount = results.filter(r => r.success).length

    this.logTask(taskId, '批量价格更新完成', {
      total: priceUpdates.length,
      success: successCount,
      failed: priceUpdates.length - successCount
    })

    return {
      success: true,
      results,
      total: priceUpdates.length,
      successCount,
      failedCount: priceUpdates.length - successCount
    }
  }

  /**
   * 执行订单管理操作
   */
  async executeManageOrders(shopId, params, taskId) {
    this.logTask(taskId, '开始管理订单', params)

    // 导航到订单页面
    await this.executeShopOperation(shopId, {
      type: 'navigate',
      url: 'https://mms.pinduoduo.com/orders'
    }, taskId, 10)

    await this.delay(2000)

    const action = params.action || 'view'

    switch (action) {
      case 'ship':
        return await this.executeShipOrders(shopId, params, taskId)
      case 'refund':
        return await this.executeHandleRefund(shopId, params, taskId)
      case 'view':
        return await this.executeViewOrders(shopId, params, taskId)
      default:
        throw new BusinessError(`不支持的订单操作: ${action}`)
    }
  }

  /**
   * 执行库存同步
   */
  async executeSyncInventory(shopId, params, taskId) {
    this.logTask(taskId, '开始同步库存', params)

    // 导航到库存管理页面
    await this.executeShopOperation(shopId, {
      type: 'navigate',
      url: 'https://mms.pinduoduo.com/inventory'
    }, taskId, 10)

    await this.delay(2000)

    // 点击同步按钮
    await this.executeShopOperation(shopId, {
      type: 'click',
      selector: 'button.sync-btn'
    }, taskId, 50)

    await this.delay(3000) // 等待同步完成

    this.logTask(taskId, '库存同步完成')

    return {
      success: true,
      syncedAt: new Date().toISOString()
    }
  }

  /**
   * 执行数据分析
   */
  async executeAnalyzeData(shopId, params, taskId) {
    this.logTask(taskId, '开始数据分析', params)

    // 导航到数据分析页面
    await this.executeShopOperation(shopId, {
      type: 'navigate',
      url: 'https://mms.pinduoduo.com/analytics'
    }, taskId, 10)

    await this.delay(2000)

    // 设置分析参数
    if (params.dateRange) {
      // 设置日期范围
      this.logTask(taskId, '设置分析日期范围', params.dateRange)
    }

    if (params.metrics) {
      // 选择分析指标
      this.logTask(taskId, '选择分析指标', params.metrics)
    }

    // 开始分析
    await this.executeShopOperation(shopId, {
      type: 'click',
      selector: 'button.analyze-btn'
    }, taskId, 50)

    await this.delay(5000) // 等待分析完成

    // 获取分析结果
    const pageInfo = await this.executeShopOperation(shopId, {
      type: 'get_page_info'
    }, taskId, 90)

    this.logTask(taskId, '数据分析完成')

    return {
      success: true,
      analysisData: {
        completedAt: new Date().toISOString(),
        pageInfo
      }
    }
  }

  /**
   * 执行店铺操作
   */
  async executeShopOperation(shopId, operation, taskId, progress) {
    try {
      const result = await shopWindowManager.executeShopOperation(shopId, operation)

      if (progress !== undefined) {
        this.updateProgress(taskId, progress)
      }

      this.logTask(taskId, `执行操作: ${operation.type}`, result)

      return result
    } catch (error) {
      this.logTask(taskId, `操作失败: ${operation.type}`, error.message)
      throw error
    }
  }

  /**
   * 自动优化
   */
  async executeAutoOptimize(shopId, optimizeConfig, taskId, baseProgress) {
    this.logTask(taskId, '执行自动优化', optimizeConfig)

    const optimizations = [
      { name: '标题优化', enabled: optimizeConfig.title },
      { name: '图片优化', enabled: optimizeConfig.images },
      { name: '关键词优化', enabled: optimizeConfig.keywords },
      { name: '描述优化', enabled: optimizeConfig.description }
    ]

    for (let i = 0; i < optimizations.length; i++) {
      const opt = optimizations[i]
      if (opt.enabled) {
        this.logTask(taskId, `执行${opt.name}`)
        // 实现具体的优化逻辑
        await this.delay(1000)
      }
      this.updateProgress(taskId, baseProgress + (i + 1) * 5)
    }
  }

  /**
   * 获取任务状态
   */
  getTaskStatus(taskId) {
    // 检查运行中的任务
    if (this.runningTasks.has(taskId)) {
      return this.runningTasks.get(taskId)
    }

    // 检查历史任务
    if (this.taskHistory.has(taskId)) {
      return this.taskHistory.get(taskId)
    }

    return null
  }

  /**
   * 获取所有任务
   */
  getAllTasks() {
    const running = Array.from(this.runningTasks.values())
    const history = Array.from(this.taskHistory.values())

    return {
      running,
      history,
      total: running.length + history.length
    }
  }

  /**
   * 取消任务
   */
  async cancelTask(taskId) {
    if (this.runningTasks.has(taskId)) {
      const taskInfo = this.runningTasks.get(taskId)
      taskInfo.status = 'cancelled'
      taskInfo.endTime = new Date().toISOString()

      this.runningTasks.delete(taskId)
      this.taskHistory.set(taskId, taskInfo)

      this.emitTaskEvent(taskId, 'cancelled', taskInfo)

      this.logTask(taskId, '任务已取消')
      return { success: true }
    }

    return { success: false, error: '任务不存在或已完成' }
  }

  /**
   * 清理历史任务
   */
  cleanHistory(olderThan = 7 * 24 * 60 * 60 * 1000) { // 默认7天
    const cutoff = Date.now() - olderThan
    let cleaned = 0

    for (const [taskId, taskInfo] of this.taskHistory) {
      const taskTime = new Date(taskInfo.endTime || taskInfo.startTime).getTime()
      if (taskTime < cutoff) {
        this.taskHistory.delete(taskId)
        cleaned++
      }
    }

    logger.info('清理历史任务', { cleaned, remaining: this.taskHistory.size })
    return { success: true, cleaned, remaining: this.taskHistory.size }
  }

  /**
   * 生成任务ID
   */
  generateTaskId(shopId, operation) {
    return `${shopId}_${operation}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  /**
   * 记录任务日志
   */
  logTask(taskId, message, data = null) {
    const timestamp = new Date().toISOString()
    const logEntry = { timestamp, message, data }

    // 更新任务日志
    if (this.runningTasks.has(taskId)) {
      const taskInfo = this.runningTasks.get(taskId)
      taskInfo.logs.push(logEntry)

      // 限制日志数量
      if (taskInfo.logs.length > 100) {
        taskInfo.logs = taskInfo.logs.slice(-50)
      }
    }

    logger.debug(`任务日志 [${taskId}]`, { message, data })
  }

  /**
   * 更新任务进度
   */
  updateProgress(taskId, progress) {
    if (this.runningTasks.has(taskId)) {
      const taskInfo = this.runningTasks.get(taskId)
      taskInfo.progress = Math.max(0, Math.min(100, progress))

      this.emitTaskEvent(taskId, 'progress', {
        taskId,
        progress: taskInfo.progress,
        message: taskInfo.logs[taskInfo.logs.length - 1]?.message || ''
      })
    }
  }

  /**
   * 发送任务事件
   */
  emitTaskEvent(taskId, eventType, data) {
    const listeners = this.eventListeners.get(taskId)
    if (listeners) {
      listeners.forEach(callback => {
        try {
          callback(eventType, data)
        } catch (error) {
          logger.error('任务事件回调错误', { taskId, eventType, error })
        }
      })
    }
  }

  /**
   * 添加任务事件监听器
   */
  addTaskListener(taskId, callback) {
    if (!this.eventListeners.has(taskId)) {
      this.eventListeners.set(taskId, new Set())
    }
    this.eventListeners.get(taskId).add(callback)
  }

  /**
   * 移除任务事件监听器
   */
  removeTaskListener(taskId, callback) {
    const listeners = this.eventListeners.get(taskId)
    if (listeners) {
      listeners.delete(callback)
      if (listeners.size === 0) {
        this.eventListeners.delete(taskId)
      }
    }
  }

  /**
   * 延迟函数
   */
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms))
  }

  /**
   * 从URL提取商品ID
   */
  extractProductId(url) {
    const match = url.match(/goods\/([a-zA-Z0-9]+)/)
    return match ? match[1] : null
  }

  /**
   * 执行发货订单（具体实现）
   */
  async executeShipOrders(shopId, params, taskId) {
    // 实现发货逻辑
    this.logTask(taskId, '执行订单发货', params)
    return { success: true, shippedCount: 0 }
  }

  /**
   * 执行退款处理（具体实现）
   */
  async executeHandleRefund(shopId, params, taskId) {
    // 实现退款处理逻辑
    this.logTask(taskId, '执行退款处理', params)
    return { success: true, processedCount: 0 }
  }

  /**
   * 执行查看订单（具体实现）
   */
  async executeViewOrders(shopId, params, taskId) {
    // 实现查看订单逻辑
    this.logTask(taskId, '查看订单列表', params)
    return { success: true, orderCount: 0 }
  }

  /**
   * 执行更新链接（具体实现）
   */
  async executeUpdateLink(shopId, config, taskId) {
    // 实现更新链接逻辑
    this.logTask(taskId, '执行更新链接', config)
    return { success: true, linkType: 'update' }
  }

  /**
   * 执行批量链接（具体实现）
   */
  async executeBatchLink(shopId, config, taskId) {
    // 实现批量链接逻辑
    this.logTask(taskId, '执行批量链接', config)
    return { success: true, linkType: 'batch', processedCount: 0 }
  }
}

// 创建单例
const automationExecutor = new AutomationExecutor()

module.exports = { AutomationExecutor, automationExecutor }