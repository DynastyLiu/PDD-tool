/**
 * 拼多多推广订单同步服务
 * 负责增量同步授权多多客的推广订单信息
 * 使用 pdd.ddk.all.order.list.increment.get API
 */

const { logger } = require('./logger')
const { PDDAPIWrapper } = require('./pdd-api-wrapper')
const database = require('../database')
const { timeSyncService } = require('./time-sync-service')
const { pddAuthService } = require('./pdd-auth')

class PDDAffiliateSync {
  constructor() {
    // 同步配置
    this.maxRetries = 3
    this.retryDelay = 5000 // 5秒重试一次
    this.pageSize = 40 // 每页大小，建议40-50
    this.queryOrderType = 1 // 1-推广订单；2-直播间订单

    // 同步状态
    this.isSyncing = false
    this.lastSyncTime = null
    this.syncCheckpointId = null

    // 定时器
    this.syncTimerId = null
    this.syncInterval = 30 * 60 * 1000 // 30分钟同步一次

    logger.info('PDDAffiliateSync 初始化完成')
  }

  /**
   * 获取同步检查点
   * 返回上次同步的时间戳
   */
  async getCheckpoint() {
    return new Promise((resolve, reject) => {
      const db = database.getDatabase('affiliate_sync_checkpoint')
      db.findOne({}, (err, doc) => {
        if (err) {
          logger.error('获取同步检查点失败', err)
          reject(err)
        } else {
          resolve(doc ? doc.lastSyncTime : null)
        }
      })
    })
  }

  /**
   * 更新同步检查点
   */
  async updateCheckpoint(timestamp) {
    return new Promise((resolve, reject) => {
      const db = database.getDatabase('affiliate_sync_checkpoint')

      db.findOne({}, (err, doc) => {
        if (err) {
          logger.error('查询同步检查点失败', err)
          reject(err)
          return
        }

        const checkpointData = {
          lastSyncTime: timestamp,
          lastSyncAt: new Date(),
          updatedAt: new Date()
        }

        if (doc) {
          // 更新现有检查点
          db.update({ _id: doc._id }, { $set: checkpointData }, {}, (err, numReplaced) => {
            if (err) {
              logger.error('更新同步检查点失败', err)
              reject(err)
            } else {
              logger.info('同步检查点已更新', { timestamp })
              resolve(numReplaced)
            }
          })
        } else {
          // 创建新检查点
          db.insert(checkpointData, (err, newDoc) => {
            if (err) {
              logger.error('创建同步检查点失败', err)
              reject(err)
            } else {
              logger.info('同步检查点已创建', { timestamp })
              resolve(newDoc)
            }
          })
        }
      })
    })
  }

  /**
   * 保存推广订单到数据库
   */
  async saveAffiliateOrders(orders) {
    if (!orders || orders.length === 0) {
      return 0
    }

    return new Promise((resolve, reject) => {
      const db = database.getDatabase('affiliate_orders')
      let savedCount = 0

      const saveOrder = (index) => {
        if (index >= orders.length) {
          resolve(savedCount)
          return
        }

        const order = orders[index]
        const orderData = {
          order_sn: order.order_sn,
          goods_id: order.goods_id,
          goods_name: order.goods_name,
          goods_price: order.goods_price,
          goods_quantity: order.goods_quantity,
          goods_thumbnail_url: order.goods_thumbnail_url,
          order_amount: order.order_amount,
          order_status: order.order_status,
          order_status_desc: order.order_status_desc,
          order_create_time: order.order_create_time,
          order_pay_time: order.order_pay_time,
          order_receive_time: order.order_receive_time,
          order_settle_time: order.order_settle_time,
          order_modify_at: order.order_modify_at,
          promotion_amount: order.promotion_amount,
          promotion_rate: order.promotion_rate,
          subsidy_amount: order.subsidy_amount,
          subsidy_type: order.subsidy_type,
          mall_id: order.mall_id,
          mall_name: order.mall_name,
          p_id: order.p_id,
          custom_parameters: order.custom_parameters,
          auth_duo_id: order.auth_duo_id,
          zs_duo_id: order.zs_duo_id,
          cpa_new: order.cpa_new,
          is_direct: order.is_direct,
          cps_level: order.cps_level,
          price_compare_status: order.price_compare_status,
          batch_no: order.batch_no,
          activity_tags: order.activity_tags,
          cat_ids: order.cat_ids,
          type: order.type,
          // 系统字段
          createdAt: new Date(),
          updatedAt: new Date(),
          syncedAt: new Date()
        }

        // 检查是否已存在
        db.findOne({ order_sn: order.order_sn }, (err, existingDoc) => {
          if (err) {
            logger.error(`检查订单失败: ${order.order_sn}`, err)
            saveOrder(index + 1)
            return
          }

          if (existingDoc) {
            // 更新现有订单
            db.update({ _id: existingDoc._id }, { $set: orderData }, {}, (err) => {
              if (err) {
                logger.error(`更新订单失败: ${order.order_sn}`, err)
              } else {
                savedCount++
              }
              saveOrder(index + 1)
            })
          } else {
            // 插入新订单
            db.insert(orderData, (err) => {
              if (err) {
                logger.error(`插入订单失败: ${order.order_sn}`, err)
              } else {
                savedCount++
              }
              saveOrder(index + 1)
            })
          }
        })
      }

      saveOrder(0)
    })
  }

  /**
   * 同步推广订单（增量同步）
   */
  async syncAffiliateOrders() {
    if (this.isSyncing) {
      logger.warn('推广订单同步已在进行中，跳过本次请求')
      return false
    }

    this.isSyncing = true
    let retryCount = 0

    try {
      logger.info('开始同步推广订单...')

      // 检查认证状态
      if (!pddAuthService.isAuthenticated()) {
        logger.warn('未获得有效的授权，跳过推广订单同步')
        return false
      }

      // 获取最后的同步检查点
      let lastSyncTime = await this.getCheckpoint()

      // 如果首次同步，设置起始时间为90天前
      if (!lastSyncTime) {
        const ninetyDaysAgo = new Date()
        ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90)
        lastSyncTime = Math.floor(ninetyDaysAgo.getTime() / 1000)
        logger.info('首次同步，起始时间设为90天前', { lastSyncTime })
      }

      // 获取当前时间（使用同步的时间）
      const now = timeSyncService.getTimestamp()

      // 检查时间范围是否超过24小时
      const timeDiff = now - lastSyncTime
      if (timeDiff > 86400) {
        // 超过24小时，只查询24小时内的数据
        logger.info('检测到时间跨度超过24小时，将分页查询', {
          timeDiff: `${timeDiff}秒`,
          hoursDiff: `${(timeDiff / 3600).toFixed(2)}小时`
        })
      }

      // 使用分页方式查询所有订单（倒序）
      let page = 1
      let hasMore = true
      let totalSaved = 0

      while (hasMore) {
        try {
          logger.info(`正在查询第 ${page} 页推广订单...`, {
            startTime: new Date(lastSyncTime * 1000).toISOString(),
            endTime: new Date(now * 1000).toISOString()
          })

          const apiWrapper = new PDDAPIWrapper()
          const response = await apiWrapper.request('pdd.ddk.all.order.list.increment.get', {
            start_update_time: lastSyncTime,
            end_update_time: now,
            page: page,
            page_size: this.pageSize,
            query_order_type: this.queryOrderType
          }, true)

          if (!response || !response.order_list_get_response) {
            logger.error('API响应格式错误', { response })
            break
          }

          const { order_list, total_count } = response.order_list_get_response

          if (!order_list || order_list.length === 0) {
            logger.info(`第 ${page} 页没有新订单，同步完成`)
            hasMore = false
            break
          }

          // 保存订单
          const savedCount = await this.saveAffiliateOrders(order_list)
          totalSaved += savedCount
          logger.info(`第 ${page} 页订单已保存`, {
            orderCount: order_list.length,
            savedCount: savedCount,
            totalSaved: totalSaved,
            totalCount: total_count
          })

          // 检查是否还有更多页
          if (order_list.length < this.pageSize || !total_count || page * this.pageSize >= total_count) {
            hasMore = false
          } else {
            page++
          }

          // 重置重试计数
          retryCount = 0

        } catch (error) {
          logger.error(`第 ${page} 页查询失败`, {
            message: error.message,
            retryCount: retryCount,
            maxRetries: this.maxRetries
          })

          if (retryCount < this.maxRetries) {
            retryCount++
            logger.info(`将在${this.retryDelay}ms后进行第${retryCount}次重试...`)
            await new Promise(resolve => setTimeout(resolve, this.retryDelay))
          } else {
            logger.error(`第 ${page} 页达到最大重试次数，停止同步`)
            hasMore = false
          }
        }
      }

      // 更新同步检查点为当前时间
      await this.updateCheckpoint(now)
      this.lastSyncTime = now

      logger.info('推广订单同步完成', {
        totalSaved: totalSaved,
        lastSyncTime: new Date(now * 1000).toISOString()
      })

      return true

    } catch (error) {
      logger.error('推广订单同步失败', {
        message: error.message,
        stack: error.stack
      })
      return false

    } finally {
      this.isSyncing = false
    }
  }

  /**
   * 启动自动同步
   */
  async startAutoSync() {
    logger.info('启动自动推广订单同步服务')

    // 立即进行一次同步
    await this.syncAffiliateOrders()

    // 设置定期同步
    this.syncTimerId = setInterval(async () => {
      try {
        await this.syncAffiliateOrders()
      } catch (error) {
        logger.error('定期推广订单同步失败', error)
      }
    }, this.syncInterval)

    logger.info(`已启动自动推广订单同步，同步间隔: ${this.syncInterval}ms`)
  }

  /**
   * 停止自动同步
   */
  stopAutoSync() {
    if (this.syncTimerId) {
      clearInterval(this.syncTimerId)
      this.syncTimerId = null
      logger.info('已停止自动推广订单同步服务')
    }
  }

  /**
   * 手动触发一次同步
   */
  async forceSync() {
    logger.info('手动触发推广订单同步')
    return await this.syncAffiliateOrders()
  }

  /**
   * 获取同步状态
   */
  getSyncStatus() {
    return {
      isSyncing: this.isSyncing,
      lastSyncTime: this.lastSyncTime ? new Date(this.lastSyncTime * 1000).toISOString() : null,
      syncInterval: this.syncInterval
    }
  }

  /**
   * 销毁服务（应用关闭时调用）
   */
  destroy() {
    logger.info('销毁 PDDAffiliateSync')
    this.stopAutoSync()
  }
}

// 创建单例
const pddAffiliateSync = new PDDAffiliateSync()

module.exports = { PDDAffiliateSync, pddAffiliateSync }
