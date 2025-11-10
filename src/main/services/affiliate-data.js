/**
 * 推广订单数据访问服务
 * 负责查询、筛选、搜索本地 affiliate_orders 表中的订单数据
 */

const { logger } = require('./logger')
const database = require('../database')

class AffiliateDataService {
  /**
   * 查询订单列表（支持分页和筛选）
   * @param {Object} options 查询选项
   *   - page: 页码（默认 1）
   *   - pageSize: 每页数量（默认 20）
   *   - status: 订单状态（可选，单个状态值）
   *   - statusList: 订单状态列表（可选，多个状态值）
   *   - startTime: 开始时间戳（可选）
   *   - endTime: 结束时间戳（可选）
   *   - minCommission: 最小佣金（可选，单位：分）
   *   - maxCommission: 最大佣金（可选，单位：分）
   *   - sortBy: 排序字段（默认 'updatedAt'）
   *   - sortOrder: 排序顺序（'desc' 或 'asc'，默认 'desc'）
   * @returns {Promise<Object>} { success, total, page, pageSize, orders, errors }
   */
  async queryOrders(options = {}) {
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
    } = options

    return new Promise((resolve) => {
      try {
        const db = database.getDatabase('affiliate_orders')

        // 构建查询条件
        const query = {}

        // 订单状态筛选
        if (status !== undefined) {
          query.order_status = status
        } else if (statusList && Array.isArray(statusList) && statusList.length > 0) {
          query.order_status = { $in: statusList }
        }

        // 时间范围筛选
        if (startTime !== undefined || endTime !== undefined) {
          query.order_modify_at = {}
          if (startTime !== undefined) {
            query.order_modify_at.$gte = startTime
          }
          if (endTime !== undefined) {
            query.order_modify_at.$lte = endTime
          }
        }

        // 佣金范围筛选
        if (minCommission !== undefined || maxCommission !== undefined) {
          query.promotion_amount = {}
          if (minCommission !== undefined) {
            query.promotion_amount.$gte = minCommission
          }
          if (maxCommission !== undefined) {
            query.promotion_amount.$lte = maxCommission
          }
        }

        logger.info('查询订单列表', {
          query,
          page,
          pageSize,
          sortBy,
          sortOrder
        })

        // 执行计数查询
        db.count(query, (countErr, count) => {
          if (countErr) {
            logger.error('计数订单失败', countErr)
            return resolve({
              success: false,
              total: 0,
              page,
              pageSize,
              orders: [],
              errors: [countErr.message]
            })
          }

          // 执行分页查询
          const skip = (page - 1) * pageSize
          db.find(query)
            .sort({ [sortBy]: sortOrder === 'desc' ? -1 : 1 })
            .skip(skip)
            .limit(pageSize)
            .exec((findErr, orders) => {
              if (findErr) {
                logger.error('查询订单失败', findErr)
                return resolve({
                  success: false,
                  total: count,
                  page,
                  pageSize,
                  orders: [],
                  errors: [findErr.message]
                })
              }

              // 格式化订单数据
              const formattedOrders = this._formatOrders(orders)

              logger.info('订单查询成功', {
                total: count,
                returned: orders.length,
                page,
                pageSize
              })

              resolve({
                success: true,
                total: count,
                page,
                pageSize,
                orders: formattedOrders,
                errors: []
              })
            })
        })
      } catch (error) {
        logger.error('查询订单列表异常', error)
        resolve({
          success: false,
          total: 0,
          page,
          pageSize,
          orders: [],
          errors: [error.message]
        })
      }
    })
  }

  /**
   * 搜索订单（模糊搜索）
   * @param {Object} options 搜索选项
   *   - keyword: 关键词（必需）
   *   - page: 页码（默认 1）
   *   - pageSize: 每页数量（默认 20）
   *   - searchFields: 搜索字段（可选，默认搜索订单号、商品名、商户名）
   * @returns {Promise<Object>} { success, total, page, pageSize, orders, errors }
   */
  async searchOrders(options = {}) {
    const {
      keyword = '',
      page = 1,
      pageSize = 20,
      searchFields = ['order_sn', 'goods_name', 'mall_name']
    } = options

    return new Promise((resolve) => {
      try {
        if (!keyword || keyword.trim() === '') {
          return resolve({
            success: false,
            total: 0,
            page,
            pageSize,
            orders: [],
            errors: ['搜索关键词不能为空']
          })
        }

        const db = database.getDatabase('affiliate_orders')

        // 构建正则表达式查询
        const regex = new RegExp(keyword, 'i')
        const query = {
          $or: searchFields.map((field) => ({
            [field]: regex
          }))
        }

        logger.info('搜索订单', {
          keyword,
          searchFields,
          page,
          pageSize
        })

        // 执行计数查询
        db.count(query, (countErr, count) => {
          if (countErr) {
            logger.error('计数搜索结果失败', countErr)
            return resolve({
              success: false,
              total: 0,
              page,
              pageSize,
              orders: [],
              errors: [countErr.message]
            })
          }

          // 执行分页查询
          const skip = (page - 1) * pageSize
          db.find(query)
            .sort({ updatedAt: -1 })
            .skip(skip)
            .limit(pageSize)
            .exec((findErr, orders) => {
              if (findErr) {
                logger.error('搜索订单失败', findErr)
                return resolve({
                  success: false,
                  total: count,
                  page,
                  pageSize,
                  orders: [],
                  errors: [findErr.message]
                })
              }

              // 格式化订单数据
              const formattedOrders = this._formatOrders(orders)

              logger.info('订单搜索成功', {
                keyword,
                total: count,
                returned: orders.length,
                page,
                pageSize
              })

              resolve({
                success: true,
                total: count,
                page,
                pageSize,
                orders: formattedOrders,
                errors: []
              })
            })
        })
      } catch (error) {
        logger.error('搜索订单异常', error)
        resolve({
          success: false,
          total: 0,
          page,
          pageSize,
          orders: [],
          errors: [error.message]
        })
      }
    })
  }

  /**
   * 获取单个订单详情
   * @param {string} orderId 订单 ID（数据库中的 _id）或订单号（order_sn）
   * @returns {Promise<Object>} { success, order, errors }
   */
  async getOrderDetail(orderId) {
    return new Promise((resolve) => {
      try {
        const db = database.getDatabase('affiliate_orders')

        // 支持按 _id 或 order_sn 查询
        const query = {
          $or: [
            { _id: orderId },
            { order_sn: orderId }
          ]
        }

        logger.info('获取订单详情', { orderId })

        db.findOne(query, (err, order) => {
          if (err) {
            logger.error('获取订单详情失败', err)
            return resolve({
              success: false,
              order: null,
              errors: [err.message]
            })
          }

          if (!order) {
            logger.warn('订单不存在', { orderId })
            return resolve({
              success: false,
              order: null,
              errors: ['订单不存在']
            })
          }

          // 格式化订单数据
          const formattedOrder = this._formatOrder(order)

          logger.info('获取订单详情成功', { orderId })

          resolve({
            success: true,
            order: formattedOrder,
            errors: []
          })
        })
      } catch (error) {
        logger.error('获取订单详情异常', error)
        resolve({
          success: false,
          order: null,
          errors: [error.message]
        })
      }
    })
  }

  /**
   * 获取订单统计信息
   * @param {Object} options 统计选项
   *   - startTime: 开始时间戳（可选）
   *   - endTime: 结束时间戳（可选）
   * @returns {Promise<Object>} { success, stats, errors }
   */
  async getOrderStats(options = {}) {
    const { startTime, endTime } = options

    return new Promise((resolve) => {
      try {
        const db = database.getDatabase('affiliate_orders')

        // 构建查询条件
        const query = {}
        if (startTime !== undefined || endTime !== undefined) {
          query.order_modify_at = {}
          if (startTime !== undefined) {
            query.order_modify_at.$gte = startTime
          }
          if (endTime !== undefined) {
            query.order_modify_at.$lte = endTime
          }
        }

        logger.info('获取订单统计', { startTime, endTime })

        // 查询所有匹配的订单
        db.find(query, (err, orders) => {
          if (err) {
            logger.error('查询订单统计失败', err)
            return resolve({
              success: false,
              stats: null,
              errors: [err.message]
            })
          }

          // 计算统计信息
          const stats = {
            totalOrders: orders.length,
            totalCommission: 0,
            totalSubsidy: 0,
            completedOrders: 0,
            failedOrders: 0,
            pendingOrders: 0,
            settlementAmount: 0,
            averageCommissionRate: 0,
            statusDistribution: {},
            topProducts: [],
            recentOrders: []
          }

          // 初始化状态分布
          const statusCount = {}
          const productStats = {}

          orders.forEach((order) => {
            // 佣金和补贴统计
            stats.totalCommission += order.promotion_amount || 0
            stats.totalSubsidy += order.subsidy_amount || 0

            // 订单状态统计
            const status = order.order_status
            statusCount[status] = (statusCount[status] || 0) + 1

            // 订单状态分类
            if (status === 5) {
              stats.settlementAmount++
            } else if (status === 3) {
              stats.completedOrders++
            } else if (status === 4) {
              stats.failedOrders++
            } else {
              stats.pendingOrders++
            }

            // 商品统计
            if (order.goods_id) {
              if (!productStats[order.goods_id]) {
                productStats[order.goods_id] = {
                  goodsId: order.goods_id,
                  goodsName: order.goods_name,
                  goodsThumbnailUrl: order.goods_thumbnail_url,
                  totalCommission: 0,
                  orderCount: 0
                }
              }
              productStats[order.goods_id].totalCommission += order.promotion_amount || 0
              productStats[order.goods_id].orderCount++
            }
          })

          // 设置状态分布
          stats.statusDistribution = statusCount

          // 计算平均佣金率
          if (orders.length > 0) {
            const totalRate = orders.reduce((sum, order) => sum + (order.promotion_rate || 0), 0)
            stats.averageCommissionRate = Math.round(totalRate / orders.length)
          }

          // 获取前 10 个热门商品
          stats.topProducts = Object.values(productStats)
            .sort((a, b) => b.totalCommission - a.totalCommission)
            .slice(0, 10)

          // 获取最近 10 个订单
          stats.recentOrders = orders
            .sort((a, b) => (b.updatedAt?.getTime?.() || 0) - (a.updatedAt?.getTime?.() || 0))
            .slice(0, 10)
            .map((order) => ({
              orderId: order.order_sn,
              goodsName: order.goods_name,
              amount: order.order_amount,
              commission: order.promotion_amount,
              subsidy: order.subsidy_amount,
              status: order.order_status,
              statusDesc: order.order_status_desc,
              createTime: order.order_create_time,
              mallName: order.mall_name
            }))

          logger.info('订单统计完成', {
            totalOrders: stats.totalOrders,
            totalCommission: stats.totalCommission,
            totalSubsidy: stats.totalSubsidy
          })

          resolve({
            success: true,
            stats,
            errors: []
          })
        })
      } catch (error) {
        logger.error('获取订单统计异常', error)
        resolve({
          success: false,
          stats: null,
          errors: [error.message]
        })
      }
    })
  }

  /**
   * 导出订单数据（CSV 格式）
   * @param {Object} options 导出选项
   *   - status: 订单状态（可选）
   *   - statusList: 订单状态列表（可选）
   *   - startTime: 开始时间戳（可选）
   *   - endTime: 结束时间戳（可选）
   * @returns {Promise<Object>} { success, csvData, errors }
   */
  async exportOrders(options = {}) {
    const {
      status,
      statusList,
      startTime,
      endTime
    } = options

    return new Promise((resolve) => {
      try {
        const db = database.getDatabase('affiliate_orders')

        // 构建查询条件
        const query = {}

        if (status !== undefined) {
          query.order_status = status
        } else if (statusList && Array.isArray(statusList) && statusList.length > 0) {
          query.order_status = { $in: statusList }
        }

        if (startTime !== undefined || endTime !== undefined) {
          query.order_modify_at = {}
          if (startTime !== undefined) {
            query.order_modify_at.$gte = startTime
          }
          if (endTime !== undefined) {
            query.order_modify_at.$lte = endTime
          }
        }

        logger.info('导出订单数据', { query })

        // 查询所有匹配的订单
        db.find(query).exec((err, orders) => {
          if (err) {
            logger.error('导出订单失败', err)
            return resolve({
              success: false,
              csvData: '',
              errors: [err.message]
            })
          }

          if (orders.length === 0) {
            return resolve({
              success: true,
              csvData: '订单号,商品名,订单金额,佣金,补贴,订单状态,商户名,下单时间\n',
              errors: []
            })
          }

          // 生成 CSV 数据
          const csvHeader = '订单号,商品名,订单金额,佣金,补贴,订单状态,商户名,下单时间\n'
          const csvRows = orders.map((order) => {
            const createTime = order.order_create_time ? new Date(order.order_create_time * 1000).toISOString() : ''
            return [
              order.order_sn || '',
              `"${order.goods_name || ''}"`,
              (order.order_amount || 0) / 100,
              (order.promotion_amount || 0) / 100,
              (order.subsidy_amount || 0) / 100,
              order.order_status_desc || '',
              order.mall_name || '',
              createTime
            ].join(',')
          }).join('\n')

          const csvData = csvHeader + csvRows

          logger.info('导出订单成功', { count: orders.length })

          resolve({
            success: true,
            csvData,
            errors: []
          })
        })
      } catch (error) {
        logger.error('导出订单异常', error)
        resolve({
          success: false,
          csvData: '',
          errors: [error.message]
        })
      }
    })
  }

  /**
   * 格式化单个订单数据（转换单位、时间等）
   * @private
   */
  _formatOrder(order) {
    if (!order) return null

    return {
      _id: order._id,
      orderSn: order.order_sn,
      goodsId: order.goods_id,
      goodsName: order.goods_name,
      goodsPrice: (order.goods_price || 0) / 100,
      goodsQuantity: order.goods_quantity,
      goodsThumbnailUrl: order.goods_thumbnail_url,
      orderAmount: (order.order_amount || 0) / 100,
      orderStatus: order.order_status,
      orderStatusDesc: order.order_status_desc,
      orderCreateTime: order.order_create_time ? new Date(order.order_create_time * 1000).toISOString() : null,
      orderPayTime: order.order_pay_time ? new Date(order.order_pay_time * 1000).toISOString() : null,
      orderReceiveTime: order.order_receive_time ? new Date(order.order_receive_time * 1000).toISOString() : null,
      orderSettleTime: order.order_settle_time ? new Date(order.order_settle_time * 1000).toISOString() : null,
      orderModifyAt: order.order_modify_at ? new Date(order.order_modify_at * 1000).toISOString() : null,
      promotionAmount: (order.promotion_amount || 0) / 100,
      promotionRate: order.promotion_rate,
      subsidyAmount: (order.subsidy_amount || 0) / 100,
      subsidyType: order.subsidy_type,
      mallId: order.mall_id,
      mallName: order.mall_name,
      pId: order.p_id,
      customParameters: order.custom_parameters,
      authDuoId: order.auth_duo_id,
      zsDuoId: order.zs_duo_id,
      cpaNew: order.cpa_new,
      isDirect: order.is_direct,
      cpsLevel: order.cps_level,
      priceCompareStatus: order.price_compare_status,
      batchNo: order.batch_no,
      activityTags: order.activity_tags,
      catIds: order.cat_ids,
      type: order.type,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      syncedAt: order.syncedAt
    }
  }

  /**
   * 格式化多个订单数据
   * @private
   */
  _formatOrders(orders) {
    if (!Array.isArray(orders)) return []
    return orders.map((order) => this._formatOrder(order))
  }
}

// 创建单例
const affiliateDataService = new AffiliateDataService()

module.exports = {
  AffiliateDataService,
  affiliateDataService
}
