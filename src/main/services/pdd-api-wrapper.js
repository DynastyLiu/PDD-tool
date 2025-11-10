const axios = require('axios')
const crypto = require('crypto')
const { logger } = require('./logger')
const { pddAuthService } = require('./pdd-auth')
const { PDDConfig } = require('../config')
const { timeSyncService } = require('./time-sync-service')

/**
 * 拼多多 API 调用包装器
 * 处理所有拼多多 API 的请求和响应
 */
class PDDAPIWrapper {
  constructor() {
    // 使用配置文件中的设置
    this.apiBaseUrl = PDDConfig.apiBaseUrl
    this.clientId = PDDConfig.clientId
    this.clientSecret = PDDConfig.clientSecret
    this.timeout = PDDConfig.timeout
    this.retryCount = PDDConfig.retryCount
    this.retryDelay = PDDConfig.retryDelay

    logger.info('PDDAPIWrapper 已初始化', {
      apiBaseUrl: this.apiBaseUrl,
      clientId: this.clientId,
      timeout: this.timeout
    })
  }

  /**
   * 生成签名
   * 拼多多 API 需要签名验证
   * 签名方法: MD5(查询参数字符串 + clientSecret)
   */
  generateSign(params) {
    // 按照字母顺序排序参数
    const sortedParams = {}
    Object.keys(params).sort().forEach(key => {
      if (params[key] !== undefined && params[key] !== null) {
        sortedParams[key] = params[key]
      }
    })

    // 生成查询参数字符串
    const queryString = new URLSearchParams(sortedParams).toString()
    const str = queryString + this.clientSecret
    const hash = crypto.createHash('md5').update(str).digest('hex')
    return hash
  }

  /**
   * 发送 API 请求
   * 符合拼多多官方API文档规范
   * @param {string} apiName - API名称
   * @param {Object} businessParams - 业务参数
   * @param {boolean} requireAuth - 是否需要授权，默认true
   */
  async request(apiName, businessParams = {}, requireAuth = true) {
    try {
      // 构建完整的请求参数 - 包含公共参数和业务参数
      // 使用同步的时间戳确保与拼多多服务器时间一致
      const requestParams = {
        // 公共参数 (Public Parameters)
        client_id: this.clientId,
        timestamp: timeSyncService.getTimestamp(), // 使用同步的时间戳（秒）
        type: apiName, // type 应该是 API 接口名称
        data_type: 'JSON',
        version: 'v1',
        // 业务参数 (Business Parameters)
        ...businessParams
      }

      // 如果需要授权，添加 access_token
      if (requireAuth) {
        // 检查 Token 是否过期
        if (pddAuthService.isTokenExpired()) {
          logger.warn('Token 已过期，正在刷新...')
          await pddAuthService.refreshAccessToken()
        }

        // 获取当前 Access Token
        const accessToken = pddAuthService.getAccessToken()
        if (!accessToken) {
          throw new Error('未获得有效的 Access Token，请先授权')
        }

        requestParams.access_token = accessToken
      }

      // 生成签名
      const sign = this.generateSign(requestParams)

      logger.debug(`API 请求: ${apiName}`, {
        clientId: this.clientId,
        timestamp: requestParams.timestamp,
        hasToken: !!requestParams.access_token,
        requireAuth: requireAuth
      })

      // 发送请求到拼多多API网关
      // 按照API文档，使用form-data方式发送
      const formData = new URLSearchParams()

      // 添加所有参数到form-data
      Object.keys(requestParams).forEach(key => {
        if (requestParams[key] !== undefined && requestParams[key] !== null) {
          // 特殊处理数组类型的参数
          if (key.endsWith('_list') && Array.isArray(requestParams[key])) {
            formData.append(key, JSON.stringify(requestParams[key]))
          } else {
            formData.append(key, requestParams[key])
          }
        }
      })

      // 添加签名
      formData.append('sign', sign)

      const response = await axios.post(
        `${this.apiBaseUrl}/router`,
        formData,
        {
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded;charset=utf-8'
          },
          timeout: this.timeout
        }
      )

      logger.debug(`API 请求成功: ${apiName}`)

      // 检查响应中的错误字段
      if (response.data.error_response) {
        const errorResp = response.data.error_response
        logger.error(`API 错误响应: ${apiName}`, {
          errorCode: errorResp.error_code,
          errorMsg: errorResp.error_msg,
          subCode: errorResp.sub_code,
          subMsg: errorResp.sub_msg
        })
        const errorMsg = `${errorResp.error_msg}${errorResp.sub_msg ? ` (${errorResp.sub_msg})` : ''} [${errorResp.error_code}]`
        throw new Error(errorMsg)
      }

      // 检查HTTP级别错误
      if (!response.data) {
        throw new Error('API返回空响应')
      }

      return response.data
    } catch (error) {
      logger.error(`API 调用失败: ${apiName}`, {
        message: error.message,
        code: error.code,
        status: error.response?.status
      })
      throw error
    }
  }

  /**
   * 获取订单列表（增量同步）
   * API: pdd.ddk.oauth.order.list.increment.get
   *
   * @param {number} lastOrderId - 上次同步的最后一个订单ID
   * @param {string} startUpdateTime - 开始时间（格式: 2024-01-01 10:00:00）
   * @param {string} endUpdateTime - 结束时间（格式: 2024-01-01 23:59:59）
   * @returns {Promise} 订单列表
   */
  async getOrderListIncrement(lastOrderId = 0, startUpdateTime = '', endUpdateTime = '') {
    const params = {
      last_order_id: lastOrderId
    }

    if (startUpdateTime) params.start_update_time = startUpdateTime
    if (endUpdateTime) params.end_update_time = endUpdateTime

    return await this.request('pdd.ddk.oauth.order.list.increment.get', params)
  }

  /**
   * 获取所有授权的订单
   * API: pdd.ddk.all.order.list.increment.get
   *
   * @param {number} lastOrderId - 上次同步的最后一个订单ID
   * @returns {Promise} 所有订单列表
   */
  async getAllOrderListIncrement(lastOrderId = 0) {
    const params = {
      last_order_id: lastOrderId
    }

    return await this.request('pdd.ddk.all.order.list.increment.get', params)
  }

  /**
   * 获取订单详情
   * API: pdd.ddk.oauth.order.detail.get
   *
   * @param {string} orderId - 订单ID
   * @returns {Promise} 订单详情
   */
  async getOrderDetail(orderId) {
    const params = {
      order_id: orderId
    }

    return await this.request('pdd.ddk.oauth.order.detail.get', params)
  }

  /**
   * 搜索商品
   * API: pdd.ddk.oauth.goods.search
   *
   * @param {string} keyword - 搜索关键词（可选）
   * @param {number} page - 页码（默认1）
   * @param {number} pageSize - 每页数量（默认10，最大100）
   * @returns {Promise} 商品列表
   */
  async searchGoods(keyword = '', page = 1, pageSize = 10) {
    const params = {
      page: page,
      page_size: pageSize
    }

    if (keyword) params.keyword = keyword

    return await this.request('pdd.ddk.oauth.goods.search', params)
  }

  /**
   * 获取商品详情
   * API: pdd.ddk.oauth.goods.detail
   *
   * @param {string} goodsSign - 商品标识（推荐使用，替代goods_id）
   * @param {Object} options - 可选参数
   * @param {number} options.goodsImgType - 商品主图类型：1-场景图，2-白底图，默认为0
   * @param {boolean} options.needSkuInfo - 是否获取sku信息，默认false不返回
   * @param {string} options.pid - 推广位id
   * @param {string} options.searchId - 搜索id，建议填写，提高收益
   * @param {string} options.customParameters - 自定义参数，为链接打上自定义标签
   * @param {Object} options.riskParams - 风控参数
   * @param {number} options.zsDuoId - 招商多多客ID
   * @returns {Promise} 商品详情
   */
  async getGoodsDetail(goodsSign, options = {}) {
    const {
      goodsImgType = 0,
      needSkuInfo = false,
      pid,
      searchId,
      customParameters,
      riskParams,
      zsDuoId
    } = options

    const params = {
      goods_sign: goodsSign,
      goods_img_type: goodsImgType,
      need_sku_info: needSkuInfo
    }

    // 添加可选参数
    if (pid) params.pid = pid
    if (searchId) params.search_id = searchId
    if (customParameters) params.custom_parameters = customParameters
    if (riskParams) params.risk_params = riskParams
    if (zsDuoId) params.zs_duo_id = zsDuoId

    return await this.request('pdd.ddk.oauth.goods.detail', params)
  }

  /**
   * 获取商品详情（兼容旧版本，使用goods_id）
   * @param {string} goodsId - 商品ID（已下线，仅为兼容性保留）
   * @param {Object} options - 可选参数
   * @returns {Promise} 商品详情
   * @deprecated 请使用 getGoodsDetail(goodsSign, options) 方法
   */
  async getGoodsDetailById(goodsId, options = {}) {
    console.warn('getGoodsDetailById is deprecated, please use getGoodsDetail with goods_sign')
    // 尝试将goods_id转换为goods_sign（这里可能需要额外的转换逻辑）
    // 临时解决方案：直接使用goods_id作为goods_sign
    return await this.getGoodsDetail(goodsId, options)
  }

  /**
   * 生成推广链接（API 9 新版本）
   * API: pdd.ddk.oauth.goods.prom.url.generate
   *
   * @param {string|Array} goodsSignList - 商品goodsSign列表，支持单个或批量
   * @param {Object} options - 可选参数
   * @param {string} options.pid - 推广位ID（必需）
   * @param {boolean} options.generateShortUrl - 是否生成短链接，默认false
   * @param {boolean} options.generateSchemaUrl - 是否生成schema URL，默认false
   * @param {boolean} options.generateWeApp - 是否生成小程序推广信息，默认false
   * @param {boolean} options.generateAuthorityUrl - 是否生成带授权的单品链接，默认false
   * @param {boolean} options.generateMallCollectCoupon - 是否生成店铺收藏券推广链接，默认false
   * @param {boolean} options.multiGroup - 是否生成多人团推广链接，默认false
   * @param {string} options.customParameters - 自定义参数，格式为JSON字符串
   * @param {string} options.searchId - 搜索ID，建议填写以提高收益
   * @param {string} options.materialId - 素材ID
   * @param {number} options.cashGiftId - 多多礼金ID
   * @param {string} options.cashGiftName - 自定义礼金标题
   * @param {boolean} options.forceDuoId - 是否使用多多客专属推广计划
   * @param {number} options.zsDuoId - 招商多多客ID
   * @param {number} options.urlType - 生成商品链接类型 0-默认 1-百补相似品列表
   * @param {Object} options.specialParams - 特殊参数
   * @returns {Promise} 推广链接信息
   */
  async generatePromotionUrl(goodsSignList, options = {}) {
    const {
      pid, // 必需参数
      generateShortUrl = false,
      generateSchemaUrl = false,
      generateWeApp = false,
      generateAuthorityUrl = false,
      generateMallCollectCoupon = false,
      multiGroup = false,
      customParameters,
      searchId,
      materialId,
      cashGiftId,
      cashGiftName,
      forceDuoId,
      zsDuoId,
      urlType = 0,
      specialParams = {}
    } = options

    // 构建基础参数
    const params = {}

    // 处理goodsSignList参数
    if (Array.isArray(goodsSignList)) {
      params.goods_sign_list = goodsSignList
    } else {
      params.goods_sign_list = [goodsSignList]
    }

    // 必需参数检查
    if (!pid) {
      throw new Error('推广位ID (pid) 不能为空')
    }
    params.p_id = pid

    // 可选参数
    if (generateShortUrl) params.generate_short_url = true
    if (generateSchemaUrl) params.generate_schema_url = true
    if (generateWeApp) params.generate_we_app = true
    if (generateAuthorityUrl) params.generate_authority_url = true
    if (generateMallCollectCoupon) params.generate_mall_collect_coupon = true
    if (multiGroup) params.multi_group = true
    if (customParameters) params.custom_parameters = customParameters
    if (searchId) params.search_id = searchId
    if (materialId) params.material_id = materialId
    if (cashGiftId) params.cash_gift_id = cashGiftId
    if (cashGiftName) params.cash_gift_name = cashGiftName
    if (forceDuoId) params.force_duo_id = forceDuoId
    if (zsDuoId) params.zs_duo_id = zsDuoId
    if (urlType) params.url_type = urlType

    // 特殊参数
    if (Object.keys(specialParams).length > 0) {
      params.special_params = specialParams
    }

    return await this.request('pdd.ddk.oauth.goods.prom.url.generate', params)
  }

  /**
   * 生成推广链接（兼容旧版本）
   * @deprecated 请使用新的 generatePromotionUrl 方法
   */
  async generatePromotionUrlLegacy(goodsId, pidCode = '', zoneId = '') {
    console.warn('generatePromotionUrlLegacy is deprecated, please use generatePromotionUrl with goods_sign')

    // 尝试兼容性处理：将goods_id作为goods_sign使用
    if (!pidCode) {
      throw new Error('推广位ID (pid) 不能为空')
    }

    return await this.generatePromotionUrl(goodsId, {
      pid: pidCode,
      generateShortUrl: true
    })
  }

  /**
   * 查询已生成的推广位
   * API: pdd.ddk.oauth.goods.pid.query
   *
   * @returns {Promise} 推广位列表
   */
  async queryPromotionPositions() {
    return await this.request('pdd.ddk.oauth.goods.pid.query', {})
  }

  /**
   * 创建推广位（API 11 新版本）
   * API: pdd.ddk.oauth.goods.pid.generate
   *
   * @param {string|Array} pidNameList - 推广位名称，支持单个或批量
   * @param {Object} options - 可选参数
   * @param {number} options.number - 要生成的推广位数量，默认为10，范围为：1~100
   * @param {number} options.mediaId - 媒体ID
   * @returns {Promise} 创建结果
   */
  async createPromotionPosition(pidNameList, options = {}) {
    const {
      number = 10,
      mediaId
    } = options

    // 构建基础参数
    const params = {
      number: number
    }

    // 处理推广位名称列表
    if (Array.isArray(pidNameList)) {
      params.p_id_name_list = pidNameList
    } else {
      params.p_id_name_list = [pidNameList]
    }

    // 可选参数
    if (mediaId) params.media_id = mediaId

    return await this.request('pdd.ddk.oauth.goods.pid.generate', params)
  }

  /**
   * 创建推广位（兼容旧版本）
   * @deprecated 请使用新的 createPromotionPosition 方法
   */
  async createPromotionPositionLegacy(pidName) {
    console.warn('createPromotionPositionLegacy is deprecated, please use createPromotionPosition with array parameter')

    return await this.createPromotionPosition([pidName], {
      number: 1
    })
  }

  /**
   * 生成转链接口（API 10 新版本）
   * API: pdd.ddk.oauth.goods.zs.unit.url.gen
   *
   * @param {string} sourceUrl - 需转链的链接，支持拼多多商品链接、进宝长链/短链
   * @param {Object} options - 可选参数
   * @param {string} options.pid - 渠道ID（必需）
   * @param {boolean} options.generateSchemaUrl - 是否返回schema URL，默认false
   * @param {boolean} options.generateWeAppLongLink - 是否生成微信小程序LongLink，默认false
   * @param {boolean} options.generateShortLink - 是否生成微信小程序shortLink链接，默认false
   * @param {string} options.customParameters - 自定义参数，格式为JSON字符串
   * @returns {Promise} 转链后的推广链接信息
   */
  async generateTransformedUrl(sourceUrl, options = {}) {
    const {
      pid, // 必需参数
      generateSchemaUrl = false,
      generateWeAppLongLink = false,
      generateShortLink = false,
      customParameters
    } = options

    // 构建基础参数
    const params = {
      source_url: sourceUrl
    }

    // 必需参数检查
    if (!pid) {
      throw new Error('渠道ID (pid) 不能为空')
    }
    params.pid = pid

    // 可选参数
    if (generateSchemaUrl) params.generate_schema_url = true
    if (generateWeAppLongLink) params.generate_we_app_long_link = true
    if (generateShortLink) params.generate_short_link = true
    if (customParameters) params.custom_parameters = customParameters

    return await this.request('pdd.ddk.oauth.goods.zs.unit.url.gen', params)
  }

  /**
   * 生成转链接口（兼容旧版本）
   * @deprecated 请使用新的 generateTransformedUrl 方法
   */
  async generateTransformedUrlLegacy(sourceUrl, pidCode = '') {
    console.warn('generateTransformedUrlLegacy is deprecated, please use generateTransformedUrl with pid parameter')

    if (!pidCode) {
      throw new Error('推广位ID (pid) 不能为空')
    }

    return await this.generateTransformedUrl(sourceUrl, {
      pid: pidCode,
      generateShortLink: true
    })
  }

  /**
   * 创建多多礼金
   * API: pdd.ddk.oauth.cashgift.create
   *
   * @param {object} cashgiftData - 礼金数据
   * @returns {Promise} 创建结果
   */
  async createCashgift(cashgiftData) {
    return await this.request('pdd.ddk.oauth.cashgift.create', cashgiftData)
  }

  /**
   * 更新礼金状态
   * API: pdd.ddk.oauth.cashgift.status.update
   *
   * @param {string} cashgiftId - 礼金ID
   * @param {number} status - 状态（1=上线, 2=下线）
   * @returns {Promise} 更新结果
   */
  async updateCashgiftStatus(cashgiftId, status) {
    const params = {
      cashgift_id: cashgiftId,
      cashgift_status: status
    }

    return await this.request('pdd.ddk.oauth.cashgift.status.update', params)
  }

  /**
   * 查询账户备案信息
   * API: pdd.ddk.oauth.member.authority.query
   *
   * @returns {Promise} 备案信息
   */
  async queryMemberAuthority() {
    return await this.request('pdd.ddk.oauth.member.authority.query', {})
  }

  /**
   * 查询推荐商品
   * API: pdd.ddk.oauth.goods.recommend.get
   * 根据指定频道获取运营推荐的商品列表
   *
   * @param {Object} params - 请求参数
   * @param {Array<string>} params.activity_tags - 活动标签（可选）
   * @param {number} params.cat_id - 商品分类ID（可选）
   * @param {number} params.channel_type - 渠道类型（可选）
   * @param {Object} params.custom_parameters - 自定义参数（可选）
   * @param {number} params.limit - 单次请求限制数量（默认10，最大100）
   * @param {string} params.list_id - 列表ID（可选）
   * @param {number} params.offset - 分页偏移量（默认0）
   * @param {string} params.pid - 推广位ID（可选）
   * @param {number} params.goods_count - 返回商品数量
   * @returns {Promise} 推荐商品列表
   */
  async recommendGoods(params = {}) {
    const defaultParams = {
      limit: 10,
      offset: 0,
      goods_count: 10,
      ...params
    }
    return await this.request('pdd.ddk.oauth.goods.recommend.get', defaultParams)
  }

  /**
   * 生成商城推广链接
   * API: pdd.ddk.oauth.cms.prom.url.generate
   *
   * @param {Array<string>} pIdList - 推广位列表，例如：["60005_612"]
   * @param {Object} options - 可选参数
   * @param {number} options.channelType - 频道类型：0-1.9包邮，1-今日爆款，2-品牌清仓，4-PC端专属商城
   * @param {string} options.customParameters - 自定义参数，JSON格式字符串
   * @param {boolean} options.generateMobile - 是否生成手机跳转链接
   * @param {boolean} options.generateSchemaUrl - 是否返回schema URL
   * @param {boolean} options.generateShortUrl - 是否生成短链接
   * @param {boolean} options.generateWeApp - 是否生成拼多多福利券微信小程序推广信息
   * @param {string} options.keyword - 搜索关键词
   * @param {boolean} options.multiGroup - 单人团多人团标志，true-多人团，false-单人团
   * @returns {Promise} 商城推广链接生成结果
   */
  async generateCmsPromotionUrl(pIdList, options = {}) {
    const params = {
      p_id_list: Array.isArray(pIdList) ? pIdList : [pIdList],
      ...options
    }

    return await this.request('pdd.ddk.oauth.cms.prom.url.generate', params)
  }

  /**
   * 微信小程序二维码生成
   * API: pdd.ddk.oauth.weapp.qrcode.url.gen
   *
   * @param {Object} params - 请求参数
   * @param {string} params.source_url - 推广链接
   * @param {string} params.pid - 推广位ID（可选）
   * @returns {Promise} 小程序二维码URL
   */
  async generateWeappQrcode(params = {}) {
    return await this.request('pdd.ddk.oauth.weapp.qrcode.url.gen', params)
  }

  /**
   * 资源位推广URL生成
   * API: pdd.ddk.oauth.rp.prom.url.generate
   *
   * @param {Object} params - 请求参数
   * @param {string} params.rp_id - 资源位ID
   * @param {string} params.goods_id - 商品ID
   * @param {string} params.pid - 推广位ID（可选）
   * @returns {Promise} 推广URL
   */
  async generateResourcePromotionUrl(params = {}) {
    return await this.request('pdd.ddk.oauth.rp.prom.url.generate', params)
  }

  /**
   * 资源链接生成
   * API: pdd.ddk.oauth.resource.url.gen
   *
   * @param {Object} params - 请求参数
   * @returns {Promise} 资源URL
   */
  async generateResourceUrl(params = {}) {
    return await this.request('pdd.ddk.oauth.resource.url.gen', params)
  }

  /**
   * 媒体ID绑定
   * API: pdd.ddk.oauth.pid.mediaid.bind
   *
   * @param {string} pidCode - 推广位代码
   * @param {string} mediaId - 媒体ID
   * @returns {Promise} 绑定结果
   */
  async bindMediaId(pidCode, mediaId) {
    const params = {
      pid_code: pidCode,
      media_id: mediaId
    }
    return await this.request('pdd.ddk.oauth.pid.mediaid.bind', params)
  }

  /**
   * 多多网页二维码生成
   * API: pdd.ddk.weapp.qrcode.url.gen
   *
   * @param {Object} params - 请求参数
   * @param {string} params.source_url - 推广链接
   * @returns {Promise} 网页二维码URL
   */
  async generateWebQrcode(params = {}) {
    return await this.request('pdd.ddk.weapp.qrcode.url.gen', params)
  }

  /**
   * 链接转化（普通链接转推广链接）
   * API: pdd.ddk.goods.zs.unit.url.gen
   * 此API有两个版本，这是第二个版本
   *
   * @param {string} sourceUrl - 原始链接
   * @param {string} pidCode - 推广位代码（可选）
   * @returns {Promise} 转化结果
   */
  async transformUrlV2(sourceUrl, pidCode = '') {
    const params = {
      source_url: sourceUrl
    }
    if (pidCode) params.pid_code = pidCode
    return await this.request('pdd.ddk.goods.zs.unit.url.gen', params)
  }

  /**
   * 多多进宝数据统计查询接口
   * API: pdd.ddk.statistics.data.query
   * 免费API，不需要用户授权
   *
   * @param {Object} params - 请求参数
   * @param {number} params.page - 分页数，默认值: 1
   * @param {number} params.pageSize - 每页结果数，默认值: 20
   * @param {number} params.periodType - 周期类型: 1-每7天，2-自然月（必填）
   * @param {number} params.statisticsType - 数据类型: 1-增量补贴数据（必填）
   * @param {string} params.time - 查询时间点，格式: "yyyy-MM-dd"（必填）
   * @returns {Promise} 统计数据
   */
  async queryStatisticsData(params) {
    // 验证必填参数
    if (!params.periodType) {
      throw new Error('periodType 参数必填: 1-每7天，2-自然月')
    }
    if (!params.statisticsType) {
      throw new Error('statisticsType 参数必填: 1-增量补贴数据')
    }
    if (!params.time) {
      throw new Error('time 参数必填，格式: "yyyy-MM-dd"')
    }

    // 设置默认值
    const queryParams = {
      page: 1,
      pageSize: 20,
      ...params
    }

    return await this.request('pdd.ddk.statistics.data.query', queryParams, false) // 不需要授权
  }

  /**
   * 获取今日统计数据（快捷方法）
   * @returns {Promise} 今日统计数据
   */
  async getTodayStatistics() {
    const today = new Date().toISOString().split('T')[0] // 格式: yyyy-MM-dd
    return await this.queryStatisticsData({
      time: today,
      periodType: 1, // 每7天
      statisticsType: 1, // 增量补贴数据
      pageSize: 1
    })
  }

  /**
   * 获取本月统计数据（快捷方法）
   * @returns {Promise} 本月统计数据
   */
  async getMonthStatistics() {
    const today = new Date().toISOString().split('T')[0] // 格式: yyyy-MM-dd
    return await this.queryStatisticsData({
      time: today,
      periodType: 2, // 自然月
      statisticsType: 1, // 增量补贴数据
      pageSize: 1
    })
  }

  /**
   * 获取指定日期的统计数据（快捷方法）
   * @param {string} date - 日期，格式: "yyyy-MM-dd"
   * @returns {Promise} 指定日期统计数据
   */
  async getDateStatistics(date) {
    return await this.queryStatisticsData({
      time: date,
      periodType: 1, // 每7天
      statisticsType: 1, // 增量补贴数据
      pageSize: 1
    })
  }

  /**
   * 获取店铺关联ticket
   * API: pdd.pop.mall.bind.ticket.get
   * ISV多店铺关联时，获取发起方店铺身份ticket，用于生成店铺关联链接
   * 注意：这个API需要系统工具权限包
   *
   * @param {string} externalUid - 三方应用的用户id（必填）
   * @param {number[]} mallList - 当前店群包含的拼多多店铺id列表（可选）
   * @returns {Promise} 店铺关联ticket
   */
  async getMallBindTicket(externalUid, mallList = []) {
    // 验证必填参数
    if (!externalUid) {
      throw new Error('external_uid 参数必填：三方应用的用户id')
    }

    logger.info('获取店铺关联票据', { externalUid, mallList })

    const params = {
      external_uid: externalUid
    }

    // 如果提供了店铺列表，添加到参数中
    // 注意：根据API文档，mall_list是LONG[]类型，需要JSON序列化
    if (mallList && mallList.length > 0) {
      params.mall_list = JSON.stringify(mallList)
    }

    try {
      const response = await this.request('pdd.pop.mall.bind.ticket.get', params, false)

      // 根据API文档，返回格式为 { response: { ticket: "xxx" } }
      if (response && response.response && response.response.ticket) {
        logger.info('成功获取店铺关联票据', { ticket: response.response.ticket })
        return response.response.ticket
      } else {
        throw new Error('API响应格式错误：未找到ticket字段')
      }
    } catch (error) {
      logger.error('获取店铺关联票据失败', { externalUid, error: error.message })
      throw error
    }
  }

  /**
   * 生成店铺关联链接
   * 基于获取的ticket生成店铺关联链接
   *
   * @param {string} ticket - 店铺关联ticket
   * @returns {string} 店铺关联链接
   */
  generateShopBindUrl(ticket) {
    // 拼多多商家后台的授权页面URL
    // 这里可能需要根据实际情况调整
    const baseAuthUrl = 'https://login.pinduoduo.com/account/oauth2/authorize'
    const params = new URLSearchParams({
      client_id: this.clientId,
      response_type: 'code',
      redirect_uri: this.redirectUri,
      scope: 'all',
      state: ticket // 使用ticket作为state参数
    })

    return `${baseAuthUrl}?${params.toString()}`
  }

  /**
   * 创建店铺绑定会话（完整流程）
   * 1. 获取ticket
   * 2. 生成关联链接
   * 3. 返回绑定信息
   *
   * @param {string} externalUid - 三方应用用户id
   * @param {number[]} existingMallList - 已有店铺列表（可选）
   * @returns {Promise} 店铺绑定会话信息
   */
  async createShopBindSession(externalUid, existingMallList = []) {
    try {
      // 1. 获取店铺关联ticket
      const ticketResult = await this.getMallBindTicket(externalUid, existingMallList)

      if (!ticketResult.success) {
        throw new Error('获取店铺关联ticket失败: ' + ticketResult.error)
      }

      const ticket = ticketResult.data.response.ticket

      // 2. 生成店铺关联链接
      const bindUrl = this.generateShopBindUrl(ticket)

      // 3. 返回绑定会话信息
      return {
        success: true,
        data: {
          ticket: ticket,
          bindUrl: bindUrl,
          externalUid: externalUid,
          existingMallList: existingMallList,
          createdAt: new Date().toISOString()
        }
      }
    } catch (error) {
      logger.error('创建店铺绑定会话失败', error)
      return {
        success: false,
        error: error.message
      }
    }
  }

  /**
   * 获取被关联店铺Access Token
   * API: pdd.pop.mall.bind.token.get
   * ISV多店铺关联时，被关联店铺同意关联后产生关联code，ISV应用使用此code换取被关联店铺Access Token
   * 注意：这个API需要系统工具权限包
   *
   * @param {string} bindCode - 被关联店铺的关联code（必填）
   * @param {string} externalUid - 三方应用的用户id（必填）
   * @param {number[]} mallList - 当前店群包含的拼多多店铺id列表（可选）
   * @returns {Promise} 店铺Access Token信息
   */
  async getMallBindToken(bindCode, externalUid, mallList = []) {
    // 验证必填参数
    if (!bindCode) {
      throw new Error('bind_code 参数必填：被关联店铺的关联code')
    }
    if (!externalUid) {
      throw new Error('external_uid 参数必填：三方应用的用户id')
    }

    logger.info('获取店铺Access Token', { bindCode, externalUid, mallList })

    const params = {
      bind_code: bindCode,
      external_uid: externalUid
    }

    // 如果提供了店铺列表，添加到参数中
    // 注意：根据API文档，mall_list是LONG[]类型，需要JSON序列化
    if (mallList && mallList.length > 0) {
      params.mall_list = JSON.stringify(mallList)
    }

    try {
      const response = await this.request('pdd.pop.mall.bind.token.get', params, false)

      // 根据API文档，返回格式为 { pop_auth_token_create_response: {...} }
      if (response && response.pop_auth_token_create_response) {
        const tokenResponse = response.pop_auth_token_create_response

        logger.info('成功获取店铺Access Token', {
          ownerId: tokenResponse.owner_id,
          ownerName: tokenResponse.owner_name,
          expiresIn: tokenResponse.expires_in
        })

        return tokenResponse
      } else {
        throw new Error('API响应格式错误：未找到pop_auth_token_create_response字段')
      }
    } catch (error) {
      logger.error('获取店铺Access Token失败', { bindCode, externalUid, error: error.message })
      throw error
    }
  }

  /**
   * 完成店铺绑定（完整流程）
   * 1. 使用bind_code换取店铺access_token
   * 2. 存储店铺token信息
   * 3. 返回绑定结果
   *
   * @param {string} bindCode - 店铺同意绑定后获得的code
   * @param {string} externalUid - 三方应用用户id
   * @param {number[]} existingMallList - 已有店铺列表
   * @returns {Promise} 店铺绑定结果
   */
  async completeShopBinding(bindCode, externalUid, existingMallList = []) {
    try {
      // 1. 使用bind_code换取店铺access_token
      const tokenResult = await this.getMallBindToken(bindCode, externalUid, existingMallList)

      if (!tokenResult.pop_auth_token_create_response) {
        throw new Error('获取店铺Access Token失败: ' + JSON.stringify(tokenResult))
      }

      const tokenInfo = tokenResult.pop_auth_token_create_response

      // 2. 构建店铺信息
      const shopInfo = {
        ownerId: tokenInfo.owner_id,
        ownerName: tokenInfo.owner_name,
        accessToken: tokenInfo.access_token,
        refreshToken: tokenInfo.refresh_token,
        expiresAt: new Date(tokenInfo.expires_at * 1000).toISOString(),
        refreshTokenExpiresAt: new Date(tokenInfo.refresh_token_expires_at * 1000).toISOString(),
        scope: tokenInfo.scope,
        externalUid: externalUid,
        bindTime: new Date().toISOString(),
        isActive: true
      }

      // 3. 返回绑定结果
      return {
        success: true,
        data: {
          shopInfo: shopInfo,
          bindCompleted: true,
          message: '店铺绑定成功'
        }
      }
    } catch (error) {
      logger.error('完成店铺绑定失败', error)
      return {
        success: false,
        error: error.message
      }
    }
  }
}

// 创建单例
const pddApiWrapper = new PDDAPIWrapper()

module.exports = { PDDAPIWrapper, pddApiWrapper }
