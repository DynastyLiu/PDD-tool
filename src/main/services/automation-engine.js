const { BrowserWindow } = require('electron')
const { v4: uuidv4 } = require('uuid')
const pddOperations = require('./pdd-operations')
const logger = require('./logger')
const operationLogger = require('./operation-logger')

/**
 * 自动化操作引擎
 * 参考zzb-tool-app的技术架构，实现真正的DOM操作和人工模拟
 */
class AutomationEngine {
  constructor() {
    this.automationTasks = new Map()
    this.runningTasks = new Set()
    this.availableOperations = pddOperations.getAllOperations()

    // 结果记录相关
    this.operationHistory = new Map() // 存储操作历史
    this.activeOperations = new Map() // 存储正在执行的操作
    this.operationStats = {
      total: 0,
      success: 0,
      failed: 0,
      byCategory: {},
      byOperation: {}
    }
  }

  /**
   * 获取所有可用的操作类型
   */
  getAvailableOperations() {
    return this.availableOperations
  }

  /**
   * 根据类别获取操作
   */
  getOperationsByCategory(category) {
    return this.availableOperations.filter(op => op.category === category)
  }

  /**
   * 获取单个操作详情
   */
  getOperation(operationId) {
    return pddOperations.getOperation(operationId)
  }

  /**
   * 执行自动化操作（增强版，包含结果记录）
   */
  async executeAutomation(args) {
    const { shopId, operation, params, windowId } = args
    const operationId = uuidv4()
    const startTime = Date.now()

    try {
      logger.info(`开始执行自动化操作`, { shopId, operation, operationId })

      const window = BrowserWindow.fromId(windowId)
      if (!window) {
        throw new Error('找不到操作窗口')
      }

      // 获取操作定义
      const operationDef = this.getOperation(operation)
      if (!operationDef) {
        throw new Error(`不支持的操作类型: ${operation}`)
      }

      // 创建操作记录
      const operationRecord = {
        id: operationId,
        shopId,
        operation,
        operationName: operationDef.name,
        category: operationDef.category,
        params: params || {},
        status: 'running',
        startTime: new Date().toISOString(),
        endTime: null,
        duration: null,
        result: null,
        error: null,
        steps: [],
        screenshots: [],
        metadata: {
          windowId,
          userAgent: window.webContents.getUserAgent(),
          url: window.webContents.getURL()
        }
      }

      // 保存操作记录
      this.activeOperations.set(operationId, operationRecord)
      this.operationStats.total++

      // 更新分类统计
      if (!this.operationStats.byCategory[operationDef.category]) {
        this.operationStats.byCategory[operationDef.category] = { total: 0, success: 0, failed: 0 }
      }
      if (!this.operationStats.byOperation[operation]) {
        this.operationStats.byOperation[operation] = { total: 0, success: 0, failed: 0 }
      }
      this.operationStats.byCategory[operationDef.category].total++
      this.operationStats.byOperation[operation].total++

      // 验证必需参数
      const missingParams = operationDef.requiredParams?.filter(param =>
        !params || !params.hasOwnProperty(param)
      ) || []

      if (missingParams.length > 0) {
        throw new Error(`缺少必需参数: ${missingParams.join(', ')}`)
      }

      logger.info(`执行操作: ${operationDef.name}`, { params, operationId })

      // 添加执行步骤记录
      operationRecord.steps.push({
        step: 1,
        action: '开始执行',
        timestamp: new Date().toISOString(),
        status: 'success',
        details: `开始执行操作: ${operationDef.name}`
      })

      // 执行操作脚本
      let result
      try {
        operationRecord.steps.push({
          step: 2,
          action: '执行脚本',
          timestamp: new Date().toISOString(),
          status: 'running',
          details: '正在执行自动化脚本'
        })

        result = await window.webContents.executeJavaScript(operationDef.script(params))

        operationRecord.steps.push({
          step: 2,
          action: '执行脚本',
          timestamp: new Date().toISOString(),
          status: 'success',
          details: `脚本执行成功，返回数据: ${JSON.stringify(result).substring(0, 200)}...`
        })

      } catch (scriptError) {
        logger.error('脚本执行失败', { error: scriptError.message, operationId })

        operationRecord.steps.push({
          step: 2,
          action: '执行脚本',
          timestamp: new Date().toISOString(),
          status: 'failed',
          details: `脚本执行失败: ${scriptError.message}`,
          error: scriptError.message
        })

        throw new Error(`脚本执行失败: ${scriptError.message}`)
      }

      // 操作成功完成
      const endTime = Date.now()
      const duration = endTime - startTime

      operationRecord.status = 'success'
      operationRecord.endTime = new Date().toISOString()
      operationRecord.duration = duration
      operationRecord.result = result

      operationRecord.steps.push({
        step: 3,
        action: '操作完成',
        timestamp: new Date().toISOString(),
        status: 'success',
        details: `操作成功完成，耗时: ${duration}ms`
      })

      // 更新统计信息
      this.operationStats.success++
      this.operationStats.byCategory[operationDef.category].success++
      this.operationStats.byOperation[operation].success++

      // 移动到历史记录
      this.activeOperations.delete(operationId)
      this.operationHistory.set(operationId, operationRecord)

      // 记录操作日志
      try {
        await operationLogger.logAutomationResult(operationRecord)
      } catch (logError) {
        logger.warn('记录操作日志失败', { error: logError.message, operationId })
      }

      logger.info(`自动化操作执行成功`, { operationId, duration })

      return {
        success: true,
        operationId,
        operation: operationDef.name,
        category: operationDef.category,
        result,
        message: `${operationDef.name}执行完成`,
        executedAt: new Date().toISOString(),
        duration,
        stats: {
          totalSteps: operationRecord.steps.length,
          successSteps: operationRecord.steps.filter(s => s.status === 'success').length
        }
      }

    } catch (error) {
      logger.error('自动化操作执行失败', { error: error.message, operationId, shopId, operation })

      // 记录失败的操作
      if (this.activeOperations.has(operationId)) {
        const operationRecord = this.activeOperations.get(operationId)
        const endTime = Date.now()
        const duration = endTime - startTime

        operationRecord.status = 'failed'
        operationRecord.endTime = new Date().toISOString()
        operationRecord.duration = duration
        operationRecord.error = {
          message: error.message,
          stack: error.stack
        }

        operationRecord.steps.push({
          step: operationRecord.steps.length + 1,
          action: '操作失败',
          timestamp: new Date().toISOString(),
          status: 'failed',
          details: `操作失败: ${error.message}`,
          error: error.message
        })

        // 更新统计信息
        this.operationStats.failed++
        const operationDef = this.getOperation(operation)
        if (operationDef) {
          this.operationStats.byCategory[operationDef.category].failed++
          this.operationStats.byOperation[operation].failed++
        }

        // 移动到历史记录
        this.activeOperations.delete(operationId)
        this.operationHistory.set(operationId, operationRecord)

        // 记录操作日志
        try {
          await operationLogger.logAutomationResult(operationRecord)
        } catch (logError) {
          logger.warn('记录操作日志失败', { error: logError.message, operationId })
        }
      }

      return {
        success: false,
        operationId,
        error: { message: error.message, stack: error.stack },
        executedAt: new Date().toISOString()
      }
    }
  }

  /**
   * 批量执行自动化操作
   */
  async executeBatchOperations(args) {
    const { shopId, operations, windowId } = args

    try {
      console.log('开始批量执行自动化操作:', shopId, operations)

      const results = []
      for (const op of operations) {
        const result = await this.executeAutomation({
          shopId,
          operation: op.operation,
          params: op.params,
          windowId
        })
        results.push({
          operation: op.operation,
          result
        })

        // 操作间隔，避免过快
        await new Promise(resolve => setTimeout(resolve, 1000))
      }

      return {
        success: true,
        results,
        message: '批量操作执行完成'
      }

    } catch (error) {
      console.error('批量自动化操作执行失败:', error)
      return {
        success: false,
        error: { message: error.message }
      }
    }
  }

  /**
   * 执行商品上架操作
   */
  async executeUploadProduct(window, params) {
    const { products = [], category = '', priceRange = {} } = params

    try {
      // 注入自动化操作脚本
      const result = await window.webContents.executeJavaScript(`
        (function() {
          return new Promise(async (resolve) => {
            const results = [];

            try {
              // 1. 导航到商品管理页面
              console.log('导航到商品管理页面...');
              const goodsManageLink = document.querySelector('a[href*="goods"], .nav-item:contains("商品")');
              if (goodsManageLink) {
                goodsManageLink.click();
                await new Promise(r => setTimeout(r, 2000));
              }

              // 2. 点击添加商品按钮
              console.log('寻找添加商品按钮...');
              const addButtons = [
                'button:contains("添加商品")',
                'button:contains("发布商品")',
                'a.btn:contains("新增")',
                '.add-goods-btn'
              ];

              let addButton = null;
              for (const selector of addButtons) {
                addButton = document.querySelector(selector);
                if (addButton) break;
              }

              if (!addButton) {
                throw new Error('找不到添加商品按钮');
              }

              console.log('点击添加商品按钮...');
              addButton.click();
              await new Promise(r => setTimeout(r, 3000));

              // 3. 模拟商品信息填写
              console.log('开始填写商品信息...');

              // 填写商品标题
              const titleInput = document.querySelector('input[name="title"], input[placeholder*="商品名称"]');
              if (titleInput) {
                const productTitle = \`新品\${new Date().getTime()}\`;
                titleInput.value = productTitle;
                titleInput.dispatchEvent(new Event('input', { bubbles: true }));
                console.log('填写商品标题:', productTitle);
              }

              // 填写商品价格
              const priceInput = document.querySelector('input[name="price"], input[placeholder*="价格"]');
              if (priceInput) {
                const price = \${Math.floor(Math.random() * (${params.maxPrice || 999} - (${params.minPrice || 10}))) + (${params.minPrice || 10})};
                priceInput.value = price;
                priceInput.dispatchEvent(new Event('input', { bubbles: true }));
                console.log('填写商品价格:', price);
              }

              // 填写商品库存
              const stockInput = document.querySelector('input[name="stock"], input[placeholder*="库存"]');
              if (stockInput) {
                const stock = Math.floor(Math.random() * 100) + 10;
                stockInput.value = stock;
                stockInput.dispatchEvent(new Event('input', { bubbles: true }));
                console.log('填写商品库存:', stock);
              }

              // 选择商品分类
              if ('${params.category}') {
                const categorySelect = document.querySelector('select[name="category"], .category-select');
                if (categorySelect) {
                  // 模拟选择分类
                  categorySelect.value = '${params.category}';
                  categorySelect.dispatchEvent(new Event('change', { bubbles: true }));
                  console.log('选择商品分类: ${params.category}');
                }
              }

              // 上传商品图片（模拟）
              console.log('上传商品图片...');
              const imageUpload = document.querySelector('input[type="file"][accept*="image"]');
              if (imageUpload) {
                // 这里模拟图片上传，实际需要处理文件选择
                console.log('模拟图片上传过程...');
                await new Promise(r => setTimeout(r, 1000));
              }

              // 4. 提交商品信息
              console.log('提交商品信息...');
              const submitButtons = [
                'button[type="submit"]',
                'button:contains("提交")',
                'button:contains("发布")',
                'button:contains("确认")'
              ];

              let submitButton = null;
              for (const selector of submitButtons) {
                const buttons = document.querySelectorAll(selector);
                for (const btn of buttons) {
                  if (btn.offsetParent !== null) { // 检查按钮是否可见
                    submitButton = btn;
                    break;
                  }
                }
                if (submitButton) break;
              }

              if (submitButton) {
                submitButton.click();
                console.log('商品信息已提交');
                await new Promise(r => setTimeout(r, 2000));
              }

              results.push({
                success: true,
                action: '商品上架',
                message: '商品信息填写完成'
              });

            } catch (error) {
              results.push({
                success: false,
                action: '商品上架',
                error: error.message
              });
            }

            resolve(results);
          });
        })();
      `)

      return result
    } catch (error) {
      console.error('执行商品上架失败:', error)
      throw error
    }
  }

  /**
   * 执行价格更新操作
   */
  async executeUpdatePrice(window, params) {
    const { adjustType = 'percentage', adjustValue = 10, productIds = [] } = params

    try {
      const result = await window.webContents.executeJavaScript(`
        (function() {
          return new Promise(async (resolve) => {
            const results = [];

            try {
              // 1. 导航到价格管理页面
              console.log('导航到价格管理页面...');

              // 2. 获取所有商品的价格输入框
              const priceInputs = document.querySelectorAll('input[name*="price"], .price-input');
              console.log('找到价格输入框数量:', priceInputs.length);

              let updatedCount = 0;

              for (let i = 0; i < priceInputs.length; i++) {
                const input = priceInputs[i];

                // 获取当前价格
                const currentPrice = parseFloat(input.value) || 0;
                if (currentPrice <= 0) continue;

                // 计算新价格
                let newPrice;
                if ('${adjustType}' === 'percentage') {
                  newPrice = currentPrice * (1 + ${adjustValue} / 100);
                } else {
                  newPrice = currentPrice + ${adjustValue};
                }

                // 确保价格不为负数
                newPrice = Math.max(0.01, newPrice);
                newPrice = Math.round(newPrice * 100) / 100; // 保留两位小数

                // 更新价格
                input.value = newPrice;
                input.dispatchEvent(new Event('input', { bubbles: true }));
                input.dispatchEvent(new Event('change', { bubbles: true }));

                console.log(\`更新价格: \${currentPrice} -> \${newPrice}\`);
                updatedCount++;

                // 添加延迟，避免操作过快
                await new Promise(r => setTimeout(r, 100));
              }

              // 3. 保存价格更改
              const saveButtons = document.querySelectorAll('button:contains("保存"), button:contains("提交")');
              for (const btn of saveButtons) {
                if (btn.offsetParent !== null) {
                  btn.click();
                  console.log('点击保存按钮');
                  await new Promise(r => setTimeout(r, 1000));
                  break;
                }
              }

              results.push({
                success: true,
                action: '价格更新',
                updatedCount,
                message: \`成功更新 \${updatedCount} 个商品价格\`
              });

            } catch (error) {
              results.push({
                success: false,
                action: '价格更新',
                error: error.message
              });
            }

            resolve(results);
          });
        })();
      `)

      return result
    } catch (error) {
      console.error('执行价格更新失败:', error)
      throw error
    }
  }

  /**
   * 执行库存管理操作
   */
  async executeManageInventory(window, params) {
    const { action = 'replenish', inventoryCount = 100, productIds = [] } = params

    try {
      const result = await window.webContents.executeJavaScript(`
        (function() {
          return new Promise(async (resolve) => {
            const results = [];

            try {
              // 1. 导航到库存管理页面
              console.log('导航到库存管理页面...');

              // 2. 获取所有库存输入框
              const stockInputs = document.querySelectorAll('input[name*="stock"], input[name*="inventory"], .stock-input');
              console.log('找到库存输入框数量:', stockInputs.length);

              let updatedCount = 0;

              for (let i = 0; i < stockInputs.length; i++) {
                const input = stockInputs[i];

                // 根据操作类型设置库存
                let newStock;
                const currentStock = parseInt(input.value) || 0;

                switch ('${action}') {
                  case 'replenish':
                    newStock = currentStock + ${inventoryCount};
                    break;
                  case 'reduce':
                    newStock = Math.max(0, currentStock - ${inventoryCount});
                    break;
                  case 'set':
                    newStock = ${inventoryCount};
                    break;
                  default:
                    newStock = currentStock;
                }

                // 更新库存
                input.value = newStock;
                input.dispatchEvent(new Event('input', { bubbles: true }));
                input.dispatchEvent(new Event('change', { bubbles: true }));

                console.log(\`更新库存: \${currentStock} -> \${newStock}\`);
                updatedCount++;

                // 添加延迟
                await new Promise(r => setTimeout(r, 50));
              }

              // 3. 保存库存更改
              const saveButtons = document.querySelectorAll('button:contains("保存"), button:contains("更新")');
              for (const btn of saveButtons) {
                if (btn.offsetParent !== null) {
                  btn.click();
                  console.log('点击保存库存按钮');
                  await new Promise(r => setTimeout(r, 1000));
                  break;
                }
              }

              results.push({
                success: true,
                action: '库存管理',
                updatedCount,
                message: \`成功更新 \${updatedCount} 个商品库存\`
              });

            } catch (error) {
              results.push({
                success: false,
                action: '库存管理',
                error: error.message
              });
            }

            resolve(results);
          });
        })();
      `)

      return result
    } catch (error) {
      console.error('执行库存管理失败:', error)
      throw error
    }
  }

  /**
   * 执行订单处理操作
   */
  async executeProcessOrders(window, params) {
    const { actions = ['confirm'], autoShip = false, shipTemplate = 'default' } = params

    try {
      const result = await window.webContents.executeJavaScript(`
        (function() {
          return new Promise(async (resolve) => {
            const results = [];

            try {
              console.log('开始处理订单...');

              // 1. 获取所有订单行
              const orderRows = document.querySelectorAll('.order-row, .order-item, tr[data-order-id]');
              console.log('找到订单数量:', orderRows.length);

              let processedCount = 0;

              for (let i = 0; i < Math.min(orderRows.length, 10); i++) { // 限制处理数量
                const row = orderRows[i];

                try {
                  // 2. 确认订单
                  if (${JSON.stringify(actions)}.includes('confirm')) {
                    const confirmBtn = row.querySelector('button:contains("确认"), button:contains("接单")');
                    if (confirmBtn && confirmBtn.offsetParent !== null) {
                      confirmBtn.click();
                      console.log('确认订单');
                      await new Promise(r => setTimeout(r, 500));
                    }
                  }

                  // 3. 自动发货
                  if (${autoShip} && ${JSON.stringify(actions)}.includes('ship')) {
                    const shipBtn = row.querySelector('button:contains("发货"), button:contains("配货")');
                    if (shipBtn && shipBtn.offsetParent !== null) {
                      shipBtn.click();
                      console.log('点击发货按钮');
                      await new Promise(r => setTimeout(r, 1000));

                      // 选择发货模板
                      const templateSelect = document.querySelector('select[name*="template"], .ship-template');
                      if (templateSelect) {
                        templateSelect.value = '${shipTemplate}';
                        templateSelect.dispatchEvent(new Event('change', { bubbles: true }));
                      }

                      // 确认发货
                      const confirmShipBtn = document.querySelector('button:contains("确认发货")');
                      if (confirmShipBtn) {
                        confirmShipBtn.click();
                        await new Promise(r => setTimeout(r, 500));
                      }
                    }
                  }

                  processedCount++;

                } catch (orderError) {
                  console.error('处理订单失败:', orderError.message);
                }

                // 添加延迟
                await new Promise(r => setTimeout(r, 1000));
              }

              results.push({
                success: true,
                action: '订单处理',
                processedCount,
                message: \`成功处理 \${processedCount} 个订单\`
              });

            } catch (error) {
              results.push({
                success: false,
                action: '订单处理',
                error: error.message
              });
            }

            resolve(results);
          });
        })();
      `)

      return result
    } catch (error) {
      console.error('执行订单处理失败:', error)
      throw error
    }
  }

  /**
   * 执行批量操作
   */
  async executeBatchOperations(window, params) {
    const { operations = [], delay = 1000 } = params

    try {
      const results = []

      for (const operation of operations) {
        console.log('执行批量操作:', operation.type)

        let result
        switch (operation.type) {
          case 'upload_product':
            result = await this.executeUploadProduct(window, operation.params)
            break
          case 'update_price':
            result = await this.executeUpdatePrice(window, operation.params)
            break
          case 'manage_inventory':
            result = await this.executeManageInventory(window, operation.params)
            break
          case 'process_orders':
            result = await this.executeProcessOrders(window, operation.params)
            break
          default:
            result = { success: false, error: `未知操作类型: ${operation.type}` }
        }

        results.push({
          operation: operation.type,
          ...result
        })

        // 操作间延迟
        if (delay > 0) {
          await new Promise(resolve => setTimeout(resolve, delay))
        }
      }

      return {
        success: true,
        results,
        message: '批量操作执行完成'
      }

    } catch (error) {
      console.error('执行批量操作失败:', error)
      throw error
    }
  }

  /**
   * 执行数据爬取
   */
  async executeDataCrawling(window, params) {
    const { dataType = 'products', maxCount = 100 } = params

    try {
      const result = await window.webContents.executeJavaScript(`
        (function() {
          return new Promise(async (resolve) => {
            const crawledData = [];

            try {
              console.log('开始爬取数据...');

              switch ('${dataType}') {
                case 'products':
                  // 爬取商品数据
                  const productElements = document.querySelectorAll('.product-item, .goods-item');
                  console.log('找到商品数量:', productElements.length);

                  for (let i = 0; i < Math.min(productElements.length, ${maxCount}); i++) {
                    const element = productElements[i];
                    const product = {
                      id: element.querySelector('[data-id], .product-id')?.textContent?.trim() || '',
                      name: element.querySelector('.product-name, .goods-name')?.textContent?.trim() || '',
                      price: element.querySelector('.price, .product-price')?.textContent?.trim() || '',
                      stock: element.querySelector('.stock, .product-stock')?.textContent?.trim() || '',
                      sales: element.querySelector('.sales, .product-sales')?.textContent?.trim() || '',
                      status: element.querySelector('.status, .product-status')?.textContent?.trim() || ''
                    };

                    if (product.name) {
                      crawledData.push(product);
                    }
                  }
                  break;

                case 'orders':
                  // 爬取订单数据
                  const orderElements = document.querySelectorAll('.order-item, .order-row');
                  console.log('找到订单数量:', orderElements.length);

                  for (let i = 0; i < Math.min(orderElements.length, ${maxCount}); i++) {
                    const element = orderElements[i];
                    const order = {
                      id: element.querySelector('[data-id], .order-id')?.textContent?.trim() || '',
                      orderNo: element.querySelector('.order-no, .order-number')?.textContent?.trim() || '',
                      amount: element.querySelector('.amount, .order-amount')?.textContent?.trim() || '',
                      status: element.querySelector('.status, .order-status')?.textContent?.trim() || '',
                      createTime: element.querySelector('.create-time, .order-time')?.textContent?.trim() || ''
                    };

                    if (order.orderNo) {
                      crawledData.push(order);
                    }
                  }
                  break;

                case 'analytics':
                  // 爬取分析数据
                  crawledData.push({
                    totalSales: document.querySelector('.total-sales')?.textContent?.trim() || '',
                    totalOrders: document.querySelector('.total-orders')?.textContent?.trim() || '',
                    conversionRate: document.querySelector('.conversion-rate')?.textContent?.trim() || '',
                    roi: document.querySelector('.roi')?.textContent?.trim() || ''
                  });
                  break;
              }

              console.log('数据爬取完成，数量:', crawledData.length);

              resolve({
                success: true,
                dataType: '${dataType}',
                count: crawledData.length,
                data: crawledData
              });

            } catch (error) {
              resolve({
                success: false,
                error: error.message,
                dataType: '${dataType}'
              });
            }
          });
        })();
      `)

      return result
    } catch (error) {
      console.error('执行数据爬取失败:', error)
      throw error
    }
  }

  /**
   * 停止自动化任务
   */
  stopTask(taskId) {
    this.runningTasks.delete(taskId)
    console.log('自动化任务已停止:', taskId)
  }

  /**
   * 停止所有任务
   */
  stopAllTasks() {
    this.runningTasks.clear()
    console.log('所有自动化任务已停止')
  }

  /**
   * 获取运行中的任务
   */
  getRunningTasks() {
    return Array.from(this.runningTasks)
  }

  // ===== 新增的结果记录相关方法 =====

  /**
   * 获取所有操作（用于IPC调用）
   */
  getAllOperations() {
    return pddOperations.getAllOperations()
  }

  /**
   * 获取操作详情（用于IPC调用）
   */
  getOperationDetails(operationId) {
    const operation = pddOperations.getOperation(operationId)
    if (!operation) return null

    return {
      ...operation,
      stats: this.operationStats.byOperation[operationId] || { total: 0, success: 0, failed: 0 }
    }
  }

  /**
   * 批量执行操作（增强版）
   */
  async executeBatchOperations(operations) {
    const results = []
    const batchId = uuidv4()
    const batchStartTime = Date.now()

    logger.info(`开始批量执行自动化操作`, {
      batchId,
      operationCount: operations.length
    })

    for (let i = 0; i < operations.length; i++) {
      const op = operations[i]

      try {
        logger.info(`执行批量操作 ${i + 1}/${operations.length}`, {
          operation: op.operation,
          shopId: op.shopId,
          batchId
        })

        const result = await this.executeAutomation(op)

        results.push({
          index: i,
          operation: op.operation,
          shopId: op.shopId,
          result,
          batchId
        })

        // 操作间隔，避免过快执行
        if (i < operations.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 1000))
        }

      } catch (error) {
        logger.error(`批量操作执行失败`, {
          error: error.message,
          operation: op.operation,
          shopId: op.shopId,
          batchId,
          index: i
        })

        results.push({
          index: i,
          operation: op.operation,
          shopId: op.shopId,
          result: {
            success: false,
            error: { message: error.message }
          },
          batchId
        })
      }
    }

    const batchDuration = Date.now() - batchStartTime
    const successCount = results.filter(r => r.result.success).length
    const failureCount = results.length - successCount

    logger.info(`批量操作执行完成`, {
      batchId,
      batchDuration,
      successCount,
      failureCount,
      successRate: ((successCount / results.length) * 100).toFixed(2) + '%'
    })

    return results
  }

  /**
   * 停止操作（用于IPC调用）
   */
  async stopOperation(operationId) {
    if (this.activeOperations.has(operationId)) {
      const operationRecord = this.activeOperations.get(operationId)
      operationRecord.status = 'stopped'
      operationRecord.endTime = new Date().toISOString()

      // 移动到历史记录
      this.activeOperations.delete(operationId)
      this.operationHistory.set(operationId, operationRecord)

      logger.info(`操作已停止`, { operationId })
      return { success: true, operationId }
    } else {
      logger.warn(`尝试停止不存在的操作`, { operationId })
      return { success: false, error: '操作不存在或已完成' }
    }
  }

  /**
   * 获取操作历史（用于IPC调用）
   */
  async getOperationHistory(filters = {}) {
    const { shopId, operation, startDate, endDate, limit = 50 } = filters

    let history = Array.from(this.operationHistory.values())

    // 应用过滤器
    if (shopId) {
      history = history.filter(record => record.shopId === shopId)
    }

    if (operation) {
      history = history.filter(record => record.operation === operation)
    }

    if (startDate) {
      const start = new Date(startDate)
      history = history.filter(record => new Date(record.startTime) >= start)
    }

    if (endDate) {
      const end = new Date(endDate)
      history = history.filter(record => new Date(record.startTime) <= end)
    }

    // 按时间倒序排列
    history.sort((a, b) => new Date(b.startTime) - new Date(a.startTime))

    // 限制结果数量
    return history.slice(0, limit)
  }

  /**
   * 验证操作参数（用于IPC调用）
   */
  validateOperationParams(operation, params) {
    try {
      const operationDef = this.getOperation(operation)
      if (!operationDef) {
        return {
          valid: false,
          errors: [`不支持的操作类型: ${operation}`]
        }
      }

      const errors = []
      const warnings = []

      // 检查必需参数
      if (operationDef.requiredParams && operationDef.requiredParams.length > 0) {
        const missingParams = operationDef.requiredParams.filter(param =>
          !params || !params.hasOwnProperty(param)
        )

        if (missingParams.length > 0) {
          errors.push(`缺少必需参数: ${missingParams.join(', ')}`)
        }
      }

      // 检查可选参数
      if (operationDef.optionalParams && params) {
        const invalidParams = Object.keys(params).filter(param =>
          !operationDef.requiredParams.includes(param) &&
          !operationDef.optionalParams.includes(param)
        )

        if (invalidParams.length > 0) {
          warnings.push(`未知参数: ${invalidParams.join(', ')}`)
        }
      }

      return {
        valid: errors.length === 0,
        errors,
        warnings,
        operationInfo: {
          name: operationDef.name,
          category: operationDef.category,
          description: operationDef.description,
          requiredParams: operationDef.requiredParams || [],
          optionalParams: operationDef.optionalParams || []
        }
      }

    } catch (error) {
      return {
        valid: false,
        errors: [`参数验证失败: ${error.message}`]
      }
    }
  }

  /**
   * 获取操作统计信息
   */
  getOperationStats() {
    return {
      ...this.operationStats,
      activeOperationsCount: this.activeOperations.size,
      historyCount: this.operationHistory.size,
      runningTasksCount: this.runningTasks.size,
      successRate: this.operationStats.total > 0
        ? ((this.operationStats.success / this.operationStats.total) * 100).toFixed(2) + '%'
        : '0%'
    }
  }

  /**
   * 获取活跃操作
   */
  getActiveOperations() {
    return Array.from(this.activeOperations.values())
  }

  /**
   * 清理过期的历史记录
   */
  cleanupExpiredHistory(daysToKeep = 30) {
    const cutoffDate = new Date()
    cutoffDate.setDate(cutoffDate.getDate() - daysToKeep)

    let cleanedCount = 0
    for (const [operationId, record] of this.operationHistory.entries()) {
      if (new Date(record.startTime) < cutoffDate) {
        this.operationHistory.delete(operationId)
        cleanedCount++
      }
    }

    if (cleanedCount > 0) {
      logger.info(`清理过期历史记录`, {
        cleanedCount,
        remainingCount: this.operationHistory.size,
        daysToKeep
      })
    }

    return cleanedCount
  }

  /**
   * 导出操作历史
   */
  exportHistory(filters = {}) {
    const history = this.getOperationHistory(filters)

    return {
      exportTime: new Date().toISOString(),
      filters,
      totalRecords: history.length,
      stats: this.getOperationStats(),
      records: history
    }
  }
}

module.exports = {
  AutomationEngine,
  getAutomationEngine: () => new AutomationEngine()
}

// 保持向后兼容
module.exports.default = new AutomationEngine()