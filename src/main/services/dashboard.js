const { logger } = require('./logger')
const { database } = require('../database')
const { pddRealSyncService } = require('./pdd-real-sync')
const analyticsService = require('./analytics-service')

/**
 * 仪表盘数据汇总服务
 * 聚合所有已授权店铺的关键指标
 */
async function getDashboardSummary(args = {}) {
  const date =
    args.date ||
    (args.dateRange && args.dateRange.end) ||
    new Date().toISOString().split('T')[0]

  const result = {
    monthlySales: 0,
    yesterdaySales: 0,
    monthlyPromotion: 0,
    yesterdayPromotion: 0,
    yesterdayVisitors: 0,
    yesterdayRefund: 0,
    yesterdayOrders: 0,
    yesterdayPenalty: 0,
    avgRefundRate: 0,
    avgRoi: 0,
    shopCount: 0,
    errors: [],
    // 新增详细分析指标
    refundAnalysis: {
      orderRefundRate: 0,
      amountRefundRate: 0,
      fullRefundRate: 0,
      partialRefundRate: 0,
      weightedRefundRate: 0
    },
    roiAnalysis: {
      basicROI: 0,
      promotionROI: 0,
      grossMargin: 0,
      netMargin: 0,
      promotionRatio: 0
    }
  }

  try {
    const shops =
      (await database.handleRequest({
        dbName: 'shops',
        cmd: 'search'
      })) || []

    // 过滤掉没有 shopId 的记录
    const shopIds = shops
      .map((shop) => shop.shopId || shop._id)
      .filter((id) => !!id)

    if (shopIds.length === 0) {
      return {
        success: true,
        data: result,
        warning: '未找到已授权的店铺'
      }
    }

    const shopDataList = []
    let refundRateTotal = 0
    let refundRateCount = 0
    let roiTotal = 0
    let roiCount = 0

    for (const shopId of shopIds) {
      try {
        const stats = await pddRealSyncService.getCompleteShopStats(shopId, date)
        if (stats?.success && stats.data) {
          const data = stats.data
          result.monthlySales += data.monthlySales || 0
          result.yesterdaySales += data.yesterdaySales || 0
          result.monthlyPromotion += data.monthlyPromotion || 0
          result.yesterdayPromotion += data.yesterdayPromotion || 0
          result.yesterdayVisitors += data.yesterdayVisitors || 0
          result.yesterdayRefund += data.yesterdayRefund || 0
          result.yesterdayOrders += data.yesterdayOrders || 0
          result.yesterdayPenalty += data.yesterdayPenalty || 0
          result.shopCount += 1

          // 收集店铺完整数据用于高级分析
          const completeShopData = {
            shopId,
            shopName: data.shopName || `店铺${shopId}`,
            orders: data.orderDetails || [],
            sales: {
              yesterday: {
                totalSales: data.yesterdaySales || 0,
                totalCommission: data.yesterdayCommission || 0
              },
              monthly: {
                totalSales: data.monthlySales || 0,
                totalCommission: data.monthlyCommission || 0
              }
            },
            promotions: data.promotions || []
          }
          shopDataList.push(completeShopData)

          if (typeof data.yesterdayRefundRate === 'number') {
            refundRateTotal += data.yesterdayRefundRate
            refundRateCount += 1
          }

          if (typeof data.yesterdayRoi === 'number') {
            roiTotal += data.yesterdayRoi
            roiCount += 1
          }
        } else if (stats?.error) {
          result.errors.push({
            shopId,
            message: stats.error.message || '获取统计数据失败'
          })
        }

        // 避免频繁请求
        await delay(500)
      } catch (shopError) {
        logger.error('汇总店铺数据失败', { shopId, error: shopError })
        result.errors.push({
          shopId,
          message: shopError.message || '未知错误'
        })
      }
    }

    // 使用新的分析服务计算精确指标
    if (shopDataList.length > 0) {
      try {
        // 批量计算高级退款率指标
        const refundAnalysis = await analyticsService.batchCalculateRefundRates(shopDataList, 'yesterday')
        if (refundAnalysis.success) {
          const avgRefundMetrics = refundAnalysis.data.crossShopAverage
          result.refundAnalysis = {
            orderRefundRate: avgRefundMetrics.orderRefundRate || 0,
            amountRefundRate: avgRefundMetrics.amountRefundRate || 0,
            fullRefundRate: avgRefundMetrics.fullRefundRate || 0,
            partialRefundRate: avgRefundMetrics.partialRefundRate || 0,
            weightedRefundRate: avgRefundMetrics.weightedRefundRate || 0
          }
          // 使用加权退款率作为主要退款率指标
          result.avgRefundRate = avgRefundMetrics.weightedRefundRate || 0
        }

        // 批量计算高级ROI指标
        const roiAnalysis = await analyticsService.batchCalculateROI(shopDataList, 'yesterday')
        if (roiAnalysis.success) {
          const avgRoiMetrics = roiAnalysis.data.crossShopAverage
          result.roiAnalysis = {
            basicROI: avgRoiMetrics.basicROI || 0,
            promotionROI: avgRoiMetrics.promotionROI || 0,
            grossMargin: avgRoiMetrics.grossMargin || 0,
            netMargin: avgRoiMetrics.netMargin || 0,
            promotionRatio: avgRoiMetrics.promotionRatio || 0
          }
          //使用推广ROI作为主要ROI指标
          result.avgRoi = avgRoiMetrics.promotionROI || 0
        }
      } catch (analysisError) {
        logger.error('高级分析计算失败，使用传统算法', { error: analysisError })

        // 回退到传统算法
        if (refundRateCount > 0) {
          result.avgRefundRate = refundRateTotal / refundRateCount
        }
        if (roiCount > 0) {
          result.avgRoi = roiTotal / roiCount
        }
      }
    } else {
      // 如果没有店铺数据，使用传统算法
      if (refundRateCount > 0) {
        result.avgRefundRate = refundRateTotal / refundRateCount
      }
      if (roiCount > 0) {
        result.avgRoi = roiTotal / roiCount
      }
    }

    return {
      success: true,
      data: result
    }
  } catch (error) {
    logger.error('获取仪表盘汇总失败', error)
    return {
      success: false,
      error: error.message
    }
  }
}

/**
 * 获取推广订单统计数据
 * 包括推广订单列表、佣金统计、订单状态分布等
 */
async function getAffiliateOrdersStats(args = {}) {
  const result = {
    success: false,
    data: {
      totalOrders: 0,
      totalCommission: 0, // 总佣金
      totalSubsidy: 0, // 总补贴
      completedOrders: 0,
      failedOrders: 0,
      pendingOrders: 0,
      settlementAmount: 0, // 结算金额
      averageCommissionRate: 0, // 平均佣金率
      topProducts: [], // 推广热门商品
      orderStatusDistribution: {}, // 订单状态分布
      recentOrders: [] // 最近订单列表
    },
    errors: []
  }

  try {
    // 查询所有推广订单
    const affiliateOrders = await database.handleRequest({
      dbName: 'affiliate_orders',
      cmd: 'search'
    }) || []

    if (affiliateOrders.length === 0) {
      result.success = true
      return result
    }

    const data = result.data

    // 基础统计
    data.totalOrders = affiliateOrders.length
    let totalCommissionAmount = 0
    let totalSubsidyAmount = 0
    let completedCount = 0
    let failedCount = 0
    let pendingCount = 0
    let settlementCount = 0
    let totalCommissionRate = 0

    // 订单状态计数
    const statusCounts = {}
    const productCommissions = {} // 商品佣金统计

    // 遍历订单计算统计数据
    for (const order of affiliateOrders) {
      // 佣金计算
      if (order.promotion_amount) {
        totalCommissionAmount += order.promotion_amount
      }
      if (order.subsidy_amount) {
        totalSubsidyAmount += order.subsidy_amount
      }

      // 订单状态统计
      const status = order.order_status || 'unknown'
      statusCounts[status] = (statusCounts[status] || 0) + 1

      if (status === 3) completedCount++
      if (status === 4) failedCount++
      if (status === 0 || status === 1 || status === 2) pendingCount++
      if (status === 5) settlementCount++

      // 佣金率累计
      if (order.promotion_rate) {
        totalCommissionRate += order.promotion_rate
      }

      // 商品热度统计
      if (order.goods_name && order.goods_id) {
        const productKey = `${order.goods_id}_${order.goods_name}`
        if (!productCommissions[productKey]) {
          productCommissions[productKey] = {
            goodsId: order.goods_id,
            goodsName: order.goods_name,
            goodsThumbnailUrl: order.goods_thumbnail_url,
            totalCommission: 0,
            orderCount: 0
          }
        }
        productCommissions[productKey].totalCommission += order.promotion_amount || 0
        productCommissions[productKey].orderCount += 1
      }
    }

    // 填充统计数据
    data.totalCommission = totalCommissionAmount
    data.totalSubsidy = totalSubsidyAmount
    data.completedOrders = completedCount
    data.failedOrders = failedCount
    data.pendingOrders = pendingCount
    data.settlementAmount = settlementCount
    data.averageCommissionRate = affiliateOrders.length > 0 ?
      Math.round(totalCommissionRate / affiliateOrders.length) : 0

    // 订单状态分布
    data.orderStatusDistribution = statusCounts

    // 获取前10个热门商品
    data.topProducts = Object.values(productCommissions)
      .sort((a, b) => b.totalCommission - a.totalCommission)
      .slice(0, 10)

    // 获取最近10条订单（按修改时间倒序）
    data.recentOrders = affiliateOrders
      .sort((a, b) => (b.order_modify_at || 0) - (a.order_modify_at || 0))
      .slice(0, 10)
      .map(order => ({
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

    result.success = true
    return result

  } catch (error) {
    logger.error('获取推广订单统计失败', error)
    result.errors.push(error.message)
    return result
  }
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

module.exports = {
  dashboardService: {
    getDashboardSummary,
    getAffiliateOrdersStats
  }
}

