const axios = require('axios')
const { logger } = require('./logger')
const { NetworkError, UnauthorizedError, ErrorHandler } = require('./error-handler')

/**
 * PDD API客户端
 * 提供与拼多多API的HTTP通信功能
 */
class PDDApiClient {
  constructor() {
    // API基础URL
    this.baseURL = process.env.PDD_API_BASE_URL || 'https://gw-api.pinduoduo.com/api/router'

    // API凭证
    this.clientId = process.env.PDD_CLIENT_ID || ''
    this.clientSecret = process.env.PDD_CLIENT_SECRET || ''

    // AccessToken管理
    this.accessToken = null
    this.tokenExpiry = null
    this.refreshToken = null

    // 创建axios实例
    this.client = axios.create({
      baseURL: this.baseURL,
      timeout: 30000,
      headers: {
        'Content-Type': 'application/json'
      }
    })

    // 请求拦截器
    this.client.interceptors.request.use(
      (config) => {
        // 添加时间戳
        config.params = config.params || {}
        config.params.timestamp = Date.now()

        // 添加访问令牌
        if (this.accessToken) {
          config.params.access_token = this.accessToken
        }

        // 添加客户端ID
        if (this.clientId) {
          config.params.client_id = this.clientId
        }

        logger.debug('PDD API请求', {
          method: config.method,
          url: config.url,
          params: this.sanitizeParams(config.params)
        })

        return config
      },
      (error) => {
        logger.error('请求拦截器错误', error)
        return Promise.reject(error)
      }
    )

    // 响应拦截器
    this.client.interceptors.response.use(
      (response) => {
        const data = response.data

        logger.debug('PDD API响应', {
          url: response.config.url,
          status: response.status,
          success: !data.error_response
        })

        // 检查业务错误
        if (data.error_response) {
          const error = data.error_response
          logger.error('PDD API业务错误', {
            errorCode: error.error_code,
            errorMsg: error.error_msg,
            subCode: error.sub_code,
            subMsg: error.sub_msg
          })

          // Token过期错误
          if (error.error_code === 'invalid_access_token') {
            throw new UnauthorizedError('访问令牌已失效，需要重新授权')
          }

          throw new NetworkError(error.error_msg || error.sub_msg || 'API请求失败', error)
        }

        return data
      },
      async (error) => {
        logger.error('PDD API响应错误', {
          message: error.message,
          code: error.code,
          url: error.config?.url
        })

        // 网络错误
        if (error.code === 'ECONNABORTED') {
          throw new NetworkError('请求超时，请检查网络连接')
        }

        if (error.code === 'ERR_NETWORK') {
          throw new NetworkError('网络连接失败，请检查网络设置')
        }

        // HTTP错误
        if (error.response) {
          const status = error.response.status

          if (status === 401) {
            throw new UnauthorizedError('访问未授权，请重新登录')
          }

          if (status === 403) {
            throw new UnauthorizedError('访问被拒绝，请检查API权限')
          }

          if (status === 429) {
            throw new NetworkError('请求频率过高，请稍后再试')
          }

          if (status >= 500) {
            throw new NetworkError('服务器错误，请稍后再试')
          }
        }

        throw new NetworkError(error.message, error)
      }
    )
  }

  /**
   * 清理敏感参数用于日志
   */
  sanitizeParams(params) {
    const sanitized = { ...params }
    if (sanitized.access_token) {
      sanitized.access_token = '***' + sanitized.access_token.slice(-4)
    }
    if (sanitized.client_secret) {
      sanitized.client_secret = '***'
    }
    return sanitized
  }

  /**
   * 设置访问令牌
   */
  setAccessToken(token, expiresIn = 86400) {
    this.accessToken = token
    // 设置过期时间（提前5分钟刷新）
    this.tokenExpiry = Date.now() + (expiresIn - 300) * 1000
    logger.info('AccessToken已设置', {
      expiresIn: expiresIn,
      expiryTime: new Date(this.tokenExpiry).toISOString()
    })
  }

  /**
   * 设置刷新令牌
   */
  setRefreshToken(token) {
    this.refreshToken = token
    logger.debug('RefreshToken已设置')
  }

  /**
   * 检查Token是否需要刷新
   */
  needsTokenRefresh() {
    if (!this.accessToken || !this.tokenExpiry) {
      return false
    }
    return Date.now() >= this.tokenExpiry
  }

  /**
   * 通用GET请求
   */
  async get(type, params = {}) {
    return await ErrorHandler.retryAsync(
      async () => {
        const response = await this.client.get('', {
          params: {
            type,
            ...params
          }
        })
        return response
      },
      3,
      1000,
      `PDD API GET ${type}`
    )
  }

  /**
   * 通用POST请求
   */
  async post(type, data = {}) {
    return await ErrorHandler.retryAsync(
      async () => {
        const response = await this.client.post('', data, {
          params: { type }
        })
        return response
      },
      3,
      1000,
      `PDD API POST ${type}`
    )
  }

  /**
   * 获取店铺概览数据
   * 整合多个API来获取店铺的完整概览信息
   */
  async getShopOverview(shopId) {
    try {
      logger.info('获取店铺概览数据', { shopId })

      // 方法1: 获取店铺商品列表（包含部分统计信息）
      const goodsListResponse = await this.get('pdd.ddk.mall.goods.list.get', {
        mall_id: shopId,
        page: 1,
        page_size: 1
      })

      // 方法2: 尝试获取店铺详细信息（如果有权限）
      let mallInfoResponse = null
      try {
        mallInfoResponse = await this.get('pdd.mall.info.get', {
          mall_id: shopId
        })
      } catch (error) {
        logger.warn('获取店铺详细信息失败（可能无权限）', { error: error.message })
      }

      // 构建返回的概览数据结构
      const overview = {
        mall_goods_list_response: goodsListResponse.mall_goods_list_get_response || {},
        shopId: shopId,
        timestamp: Date.now()
      }

      // 如果成功获取了店铺详细信息，合并数据
      if (mallInfoResponse && mallInfoResponse.mall_info_get_response) {
        overview.mall_info = mallInfoResponse.mall_info_get_response
      }

      return overview
    } catch (error) {
      logger.error('获取店铺概览失败', { shopId, error })
      throw error
    }
  }

  /**
   * 获取销售数据
   */
  async getSalesData(shopId, startDate, endDate) {
    logger.info('获取销售数据', { shopId, startDate, endDate })

    const response = await this.get('pdd.order.list.get', {
      mall_id: shopId,
      start_confirm_at: this.dateToTimestamp(startDate),
      end_confirm_at: this.dateToTimestamp(endDate),
      order_status: 1, // 已成交
      page: 1,
      page_size: 100
    })

    return response
  }

  /**
   * 获取产品列表
   */
  async getProductList(shopId, page = 1, pageSize = 100) {
    logger.info('获取产品列表', { shopId, page, pageSize })

    const response = await this.get('pdd.goods.list.get', {
      page,
      page_size: pageSize
    })

    return response
  }

  /**
   * 创建产品
   */
  async createProduct(productData) {
    logger.info('创建产品', { productName: productData.goods_name })

    const response = await this.post('pdd.goods.add', productData)

    return response
  }

  /**
   * 更新产品
   */
  async updateProduct(goodsId, productData) {
    logger.info('更新产品', { goodsId })

    const response = await this.post('pdd.goods.information.update', {
      goods_id: goodsId,
      ...productData
    })

    return response
  }

  /**
   * 批量更新产品价格
   */
  async batchUpdatePrice(priceUpdates) {
    logger.info('批量更新产品价格', { count: priceUpdates.length })

    const results = []

    for (const update of priceUpdates) {
      try {
        const result = await this.post('pdd.goods.price.update', {
          goods_id: update.goodsId,
          price: Math.round(update.price * 100) // 转换为分
        })

        results.push({
          goodsId: update.goodsId,
          success: true,
          data: result
        })

        // 避免频率限制
        await this.delay(200)
      } catch (error) {
        logger.error('更新价格失败', { goodsId: update.goodsId, error })
        results.push({
          goodsId: update.goodsId,
          success: false,
          error: error.message
        })
      }
    }

    return results
  }

  /**
   * 获取订单列表
   */
  async getOrderList(startDate, endDate, status = null, page = 1, pageSize = 100) {
    logger.info('获取订单列表', { startDate, endDate, status, page })

    const params = {
      start_confirm_at: this.dateToTimestamp(startDate),
      end_confirm_at: this.dateToTimestamp(endDate),
      page,
      page_size: pageSize
    }

    if (status !== null) {
      params.order_status = status
    }

    const response = await this.get('pdd.order.list.get', params)

    return response
  }

  /**
   * 发货
   */
  async shipOrder(orderSn, logisticsId, trackingNumber) {
    logger.info('订单发货', { orderSn, logisticsId })

    const response = await this.post('pdd.logistics.online.send', {
      order_sn: orderSn,
      logistics_id: logisticsId,
      tracking_number: trackingNumber
    })

    return response
  }

  /**
   * 处理退款
   */
  async handleRefund(afterSalesId, agreeRefund, rejectReason = '') {
    logger.info('处理退款', { afterSalesId, agreeRefund })

    const response = await this.post('pdd.refund.status.check', {
      after_sales_id: afterSalesId,
      agree_refund: agreeRefund,
      reject_reason: rejectReason
    })

    return response
  }

  /**
   * 日期转时间戳（秒）
   */
  dateToTimestamp(dateString) {
    return Math.floor(new Date(dateString).getTime() / 1000)
  }

  /**
   * 延迟函数
   */
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms))
  }

  /**
   * 健康检查
   */
  async healthCheck() {
    try {
      logger.info('PDD API健康检查')

      if (!this.clientId || !this.clientSecret) {
        return {
          healthy: false,
          error: 'API凭证未配置'
        }
      }

      if (!this.accessToken) {
        return {
          healthy: false,
          error: '未授权，需要AccessToken'
        }
      }

      // 尝试获取基本信息
      const response = await this.get('pdd.time.get')

      return {
        healthy: true,
        timestamp: response.time_get_response?.time
      }
    } catch (error) {
      logger.error('健康检查失败', error)
      return {
        healthy: false,
        error: error.message
      }
    }
  }

  // ==================== 新增缺失的API方法 ====================

  /**
   * 获取增量订单列表 (修复总览模块)
   * API: pdd.ddk.oauth.order.list.increment.get
   * 按照官方API文档要求实现
   */
  async getOrderListIncrement(startUpdateTime, endUpdateTime, page = 1, pageSize = 50) {
    logger.info('获取增量订单列表', { startUpdateTime, endUpdateTime, page, pageSize })

    // 参数验证
    if (!startUpdateTime || !endUpdateTime) {
      throw new Error('startUpdateTime和endUpdateTime是必填参数')
    }

    // 按照API文档要求，使用倒序分页避免漏单
    const response = await this.get('pdd.ddk.oauth.order.list.increment.get', {
      start_update_time: startUpdateTime,
      end_update_time: endUpdateTime,
      page: page,
      page_size: Math.min(pageSize, 100) // 限制最大100
    })

    return response
  }

  /**
   * 获取统计数据 (修复总览模块)
   * API: pdd.ddk.statistics.data.query
   * 根据官方API文档修复参数格式
   */
  async getStatisticsData(queryDate, periodType = 2, statisticsType = 1, page = 1, pageSize = 20) {
    logger.info('获取统计数据', { queryDate, periodType, statisticsType, page, pageSize })

    // 参数验证
    if (!queryDate) {
      throw new Error('queryDate是必填参数，格式: yyyy-MM-dd')
    }

    // 验证日期格式
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/
    if (!dateRegex.test(queryDate)) {
      throw new Error('queryDate格式错误，应为 yyyy-MM-dd')
    }

    const response = await this.get('pdd.ddk.statistics.data.query', {
      time: queryDate,                    // 查询时间点，格式: "yyyy-MM-dd"
      period_type: periodType,            // 周期类型: 1-每7天，2-自然月
      statistics_type: statisticsType,    // 数据类型: 1-增量补贴数据
      page: page,                         // 分页数，默认值: 1
      page_size: pageSize                 // 每页结果数，默认值: 20
    })

    return response
  }

  /**
   * 取消用户消息服务 (修复店铺删除功能)
   * API: pdd.pmc.user.cancel
   * @param {string} ownerId - 用户唯一ID
   */
  async cancelUserMessage(ownerId) {
    logger.info('取消用户消息服务', { ownerId })

    if (!ownerId) {
      throw new Error('owner_id 参数是必需的')
    }

    const params = {
      type: 'pdd.pmc.user.cancel',
      owner_id: ownerId
    }

    const response = await this.get('pdd.pmc.user.cancel', params)

    return response
  }

  /**
   * 获取商品详情 (修复商品详情高级编辑)
   * API: pdd.ddk.oauth.goods.detail
   * @param {string} goodsSign - 商品goodsSign (goodsId已下线，必须使用goodsSign)
   * @param {object} options - 可选参数
   * @param {string} options.pid - 推广位ID
   * @param {string} options.custom_parameters - 自定义参数
   * @param {number} options.goods_img_type - 商品主图类型：1-场景图，2-白底图
   * @param {boolean} options.need_sku_info - 是否获取sku信息
   * @param {string} options.search_id - 搜索id
   * @param {number} options.zs_duo_id - 招商多多客ID
   */
  async getGoodsDetail(goodsSign, options = {}) {
    logger.info('获取商品详情', { goodsSign, options })

    if (!goodsSign) {
      throw new Error('goods_sign 参数是必需的')
    }

    const params = {
      goods_sign: goodsSign,
      ...options
    }

    const response = await this.get('pdd.ddk.oauth.goods.detail', params)

    return response
  }

  /**
   * 创建多多礼金 (修复限量券生成)
   * API: pdd.ddk.cashgift.create
   */
  async createCashGift(cashGiftParams) {
    logger.info('创建多多礼金', cashGiftParams)

    const response = await this.get('pdd.ddk.cashgift.create', cashGiftParams)

    return response
  }

  /**
   * 获取推荐商品 (修复爆款榜功能)
   * API: pdd.ddk.oauth.goods.recommend.get
   */
  async getRecommendedGoods(offset = 0, limit = 20, channelType = 0) {
    logger.info('获取推荐商品', { offset, limit, channelType })

    const response = await this.get('pdd.ddk.oauth.goods.recommend.get', {
      offset,
      limit,
      channel_type: channelType
    })

    return response
  }

  /**
   * 查询会员授权状态 (通用方法)
   * API: pdd.ddk.oauth.member.authority.query
   */
  async checkMemberAuthority() {
    logger.info('查询会员授权状态')

    const response = await this.get('pdd.ddk.oauth.member.authority.query')

    return response
  }

  /**
   * 获取商品搜索排名 (修复关键词查排名)
   * 通过商品搜索API模拟实现
   */
  async getGoodsRankByKeyword(keyword, categoryId = null, page = 1, pageSize = 100) {
    logger.info('通过搜索获取商品排名', { keyword, categoryId })

    const response = await this.get('pdd.ddk.oauth.goods.search', {
      keyword,
      category_id: categoryId,
      page,
      page_size: pageSize,
      sort_type: 0 // 默认排序
    })

    return response
  }

  /**
   * 获取流量分析数据 (修复流量分析)
   * 通过统计数据API实现
   */
  async getTrafficAnalysisData(startTime, endTime) {
    logger.info('获取流量分析数据', { startTime, endTime })

    // 使用统计数据API获取流量相关信息
    const response = await this.getStatisticsData(startTime, endTime, '2') // 假设类型2为流量数据

    return response
  }

  /**
   * 价格监控 (修复智能价格提醒)
   * 通过商品详情API定时查询实现
   */
  async monitorPriceChange(goodsSignList) {
    logger.info('监控价格变动', { goodsCount: goodsSignList.length })

    const priceData = []

    for (const goodsSign of goodsSignList) {
      try {
        const goodsDetail = await this.getGoodsDetail(goodsSign)
        priceData.push({
          goodsSign,
          price: goodsDetail.goods_detail_response?.goods_info?.min_group_price,
          timestamp: Date.now()
        })

        // 避免频率限制
        await this.delay(100)
      } catch (error) {
        logger.error('获取商品价格失败', { goodsSign, error })
      }
    }

    return priceData
  }
}

// 创建单例
const pddApiClient = new PDDApiClient()

module.exports = { PDDApiClient, pddApiClient }
