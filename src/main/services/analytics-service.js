const { logger } = require('./logger')
const { ErrorHandler, BusinessError } = require('./error-handler')

/**
 * 数据分析服务
 * 提供精确的业务指标计算算法
 */
class AnalyticsService {
  constructor() {
    this.cache = new Map()
    this.cacheTimeout = 5 * 60 * 1000 // 5分钟缓存
  }

  /**
   * 计算精确的退款率
   * 基于订单状态和退款金额的复合算法
   */
  calculateRefundRate(shopData, period = 'yesterday') {
    try {
      const cacheKey = `refund_rate_${shopData.shopId}_${period}`
      const cached = this.getFromCache(cacheKey)
      if (cached) return cached

      let totalOrders = 0
      let totalAmount = 0
      let refundOrders = 0
      let refundAmount = 0
      let partialRefundOrders = 0
      let fullRefundOrders = 0

      // 获取时间段内的订单数据
      const orders = this.getOrdersInPeriod(shopData.orders, period)

      orders.forEach(order => {
        totalOrders++
        totalAmount += order.amount || 0

        if (order.refundStatus > 0) {
          refundOrders++
          refundAmount += order.refundAmount || 0

          if (order.refundStatus === 1) {
            fullRefundOrders++
          } else {
            partialRefundOrders++
          }
        }
      })

      // 多维度退款率计算
      const metrics = {
        // 基础退款率（按订单数）
        orderRefundRate: totalOrders > 0 ? (refundOrders / totalOrders) * 100 : 0,

        // 金额退款率（按退款金额）
        amountRefundRate: totalAmount > 0 ? (refundAmount / totalAmount) * 100 : 0,

        // 完全退款率
        fullRefundRate: totalOrders > 0 ? (fullRefundOrders / totalOrders) * 100 : 0,

        // 部分退款率
        partialRefundRate: totalOrders > 0 ? (partialRefundOrders / totalOrders) * 100 : 0,

        // 加权退款率（考虑金额和订单数）
        weightedRefundRate: this.calculateWeightedRefundRate(orders),

        // 统计数据
        totalOrders,
        refundOrders,
        totalAmount,
        refundAmount,
        fullRefundOrders,
        partialRefundOrders
      }

      // 数据质量检查
      this.validateRefundMetrics(metrics)

      this.setCache(cacheKey, metrics)
      logger.info('退款率计算完成', { shopId: shopData.shopId, period, metrics })

      return metrics
    } catch (error) {
      logger.error('退款率计算失败', { shopId: shopData.shopId, period, error })
      throw ErrorHandler.handleError(error, 'calculateRefundRate')
    }
  }

  /**
   * 计算精确的ROI
   * 考虑推广费用、销售成本、退货成本等因素
   */
  calculateROI(shopData, period = 'yesterday') {
    try {
      const cacheKey = `roi_${shopData.shopId}_${period}`
      const cached = this.getFromCache(cacheKey)
      if (cached) return cached

      // 获取基础数据
      const salesData = this.getSalesDataInPeriod(shopData.sales, period)
      const promotionData = this.getPromotionDataInPeriod(shopData.promotions, period)
      const orders = this.getOrdersInPeriod(shopData.orders, period)

      // 计算各项收入和成本
      const totalRevenue = salesData.totalSales || 0
      const totalPromotionCost = promotionData.totalPromotionFee || 0
      const totalRefundCost = this.calculateRefundCost(orders)
      const totalPlatformFee = this.calculatePlatformFee(totalRevenue)
      const estimatedProductCost = this.estimateProductCost(orders)

      // ROI计算公式：(净利润 - 推广费用) / 推广费用
      const grossProfit = totalRevenue - estimatedProductCost - totalPlatformFee
      const netProfit = grossProfit - totalRefundCost
      const roiBeforePromotion = totalPromotionCost > 0 ? (netProfit / totalPromotionCost) * 100 : 0

      // 推广投资回报率
      const promotionROI = totalPromotionCost > 0
        ? ((totalRevenue - totalPromotionCost) / totalPromotionCost) * 100
        : 0

      // 综合ROI指标
      const metrics = {
        // 基础ROI
        basicROI: roiBeforePromotion,

        // 推广ROI
        promotionROI,

        // 毛利率
        grossMargin: totalRevenue > 0 ? (grossProfit / totalRevenue) * 100 : 0,

        // 净利率
        netMargin: totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0,

        // 推广费用占比
        promotionRatio: totalRevenue > 0 ? (totalPromotionCost / totalRevenue) * 100 : 0,

        // 退款率影响
        refundImpact: totalRevenue > 0 ? (totalRefundCost / totalRevenue) * 100 : 0,

        // 详细数据
        financials: {
          totalRevenue,
          grossProfit,
          netProfit,
          totalPromotionCost,
          totalRefundCost,
          totalPlatformFee,
          estimatedProductCost
        }
      }

      // 数据合理性检查
      this.validateROIMetrics(metrics)

      this.setCache(cacheKey, metrics)
      logger.info('ROI计算完成', { shopId: shopData.shopId, period, metrics })

      return metrics
    } catch (error) {
      logger.error('ROI计算失败', { shopId: shopData.shopId, period, error })
      throw ErrorHandler.handleError(error, 'calculateROI')
    }
  }

  /**
   * 计算加权退款率
   * 考虑订单金额权重的退款率算法
   */
  calculateWeightedRefundRate(orders) {
    if (orders.length === 0) return 0

    let totalWeightedRefund = 0
    let totalWeight = 0

    orders.forEach(order => {
      const weight = Math.log(order.amount + 1) + 1 // 使用对数权重
      const refundWeight = order.refundStatus > 0 ? weight : 0

      totalWeightedRefund += refundWeight
      totalWeight += weight
    })

    return totalWeight > 0 ? (totalWeightedRefund / totalWeight) * 100 : 0
  }

  /**
   * 计算退款成本
   */
  calculateRefundCost(orders) {
    return orders
      .filter(order => order.refundStatus > 0)
      .reduce((total, order) => total + (order.refundAmount || 0), 0)
  }

  /**
   * 计算平台费用
   */
  calculatePlatformFee(revenue, rate = 0.03) {
    return revenue * rate // 假设平台费率为3%
  }

  /**
   * 估算产品成本
   */
  estimateProductCost(orders, costRate = 0.6) {
    const totalSales = orders.reduce((total, order) => total + (order.amount || 0), 0)
    return totalSales * costRate // 假设成本率为60%
  }

  /**
   * 获取时间段内的订单
   */
  getOrdersInPeriod(orders, period) {
    if (!orders || !Array.isArray(orders)) return []

    const now = new Date()
    let startDate

    switch (period) {
      case 'yesterday':
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
        startDate.setHours(0, 0, 0, 0)
        const endDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1)
        endDate.setHours(23, 59, 59, 999)
        return orders.filter(order => {
          const orderDate = new Date(order.confirmTime || order.createTime)
          return orderDate >= startDate && orderDate <= endDate
        })

      case 'last7days':
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 7)
        startDate.setHours(0, 0, 0, 0)
        return orders.filter(order => {
          const orderDate = new Date(order.confirmTime || order.createTime)
          return orderDate >= startDate
        })

      case 'month':
        startDate = new Date(now.getFullYear(), now.getMonth(), 1)
        startDate.setHours(0, 0, 0, 0)
        return orders.filter(order => {
          const orderDate = new Date(order.confirmTime || order.createTime)
          return orderDate >= startDate
        })

      default:
        return orders
    }
  }

  /**
   * 获取时间段内的销售数据
   */
  getSalesDataInPeriod(salesData, period) {
    if (!salesData) return { totalSales: 0 }

    if (period === 'yesterday' && salesData.yesterday) {
      return salesData.yesterday
    }

    if (period === 'month' && salesData.monthly) {
      return salesData.monthly
    }

    return { totalSales: salesData.totalSales || 0 }
  }

  /**
   * 获取时间段内的推广数据
   */
  getPromotionDataInPeriod(promotionData, period) {
    if (!promotionData) return { totalPromotionFee: 0 }

    if (period === 'yesterday' && promotionData.yesterday) {
      return promotionData.yesterday
    }

    if (period === 'month' && promotionData.monthly) {
      return promotionData.monthly
    }

    return { totalPromotionFee: promotionData.totalPromotionFee || 0 }
  }

  /**
   * 验证退款率指标
   */
  validateRefundMetrics(metrics) {
    if (metrics.orderRefundRate < 0 || metrics.orderRefundRate > 100) {
      logger.warn('退款率数据异常', { metrics })
    }

    if (metrics.amountRefundRate < 0 || metrics.amountRefundRate > 100) {
      logger.warn('退款金额率数据异常', { metrics })
    }
  }

  /**
   * 验证ROI指标
   */
  validateROIMetrics(metrics) {
    if (Math.abs(metrics.basicROI) > 10000) {
      logger.warn('ROI数据异常', { metrics })
    }

    if (metrics.grossMargin < -100 || metrics.grossMargin > 100) {
      logger.warn('毛利率数据异常', { metrics })
    }
  }

  /**
   * 缓存操作
   */
  getFromCache(key) {
    const cached = this.cache.get(key)
    if (cached && Date.now() - cached.timestamp < this.cacheTimeout) {
      return cached.data
    }
    this.cache.delete(key)
    return null
  }

  setCache(key, data) {
    this.cache.set(key, {
      data,
      timestamp: Date.now()
    })
  }

  /**
   * 清理过期缓存
   */
  clearExpiredCache() {
    const now = Date.now()
    for (const [key, value] of this.cache.entries()) {
      if (now - value.timestamp > this.cacheTimeout) {
        this.cache.delete(key)
      }
    }
  }

  /**
   * 批量计算多店铺指标
   */
  async batchCalculateRefundRates(shopsData, period = 'yesterday') {
    try {
      const results = []

      for (const shopData of shopsData) {
        const refundMetrics = this.calculateRefundRate(shopData, period)
        results.push({
          shopId: shopData.shopId,
          shopName: shopData.shopName,
          ...refundMetrics
        })
      }

      // 计算跨店铺平均指标
      const avgMetrics = this.calculateCrossShopAverage(results)

      return {
        success: true,
        data: {
          shopResults: results,
          crossShopAverage: avgMetrics,
          totalShops: results.length
        }
      }
    } catch (error) {
      logger.error('批量计算退款率失败', error)
      return ErrorHandler.handleError(error, 'batchCalculateRefundRates')
    }
  }

  /**
   * 批量计算多店铺ROI
   */
  async batchCalculateROI(shopsData, period = 'yesterday') {
    try {
      const results = []

      for (const shopData of shopsData) {
        const roiMetrics = this.calculateROI(shopData, period)
        results.push({
          shopId: shopData.shopId,
          shopName: shopData.shopName,
          ...roiMetrics
        })
      }

      // 计算跨店铺平均指标
      const avgMetrics = this.calculateCrossShopAverage(results)

      return {
        success: true,
        data: {
          shopResults: results,
          crossShopAverage: avgMetrics,
          totalShops: results.length
        }
      }
    } catch (error) {
      logger.error('批量计算ROI失败', error)
      return ErrorHandler.handleError(error, 'batchCalculateROI')
    }
  }

  /**
   * 计算跨店铺平均指标
   */
  calculateCrossShopAverage(results) {
    if (results.length === 0) return {}

    const averages = {}
    const numericFields = ['orderRefundRate', 'amountRefundRate', 'fullRefundRate', 'partialRefundRate', 'basicROI', 'promotionROI', 'grossMargin', 'netMargin']

    numericFields.forEach(field => {
      const sum = results.reduce((total, result) => total + (result[field] || 0), 0)
      averages[field] = sum / results.length
    })

    return averages
  }
}

// 创建单例实例
const analyticsService = new AnalyticsService()

// 定期清理缓存
setInterval(() => {
  analyticsService.clearExpiredCache()
}, 60000) // 每分钟清理一次

module.exports = analyticsService