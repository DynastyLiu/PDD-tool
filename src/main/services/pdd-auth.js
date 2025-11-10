const crypto = require('crypto')
const { logger } = require('./logger')
const { NetworkError, UnauthorizedError, BusinessError } = require('./error-handler')
const { timeSyncService } = require('./time-sync-service')

/**
 * PDD OAuth认证服务
 * 处理OAuth 2.0认证流程、Token管理和刷新
 */
class PDDAuthService {
  constructor() {
    // OAuth配置
    this.authEndpoint = 'https://login.pinduoduo.com/account/oauth2/authorize'
    this.tokenEndpoint = 'https://gw-api.pinduoduo.com/api/oauth/token'

    // 应用凭证 - 从拼多多开放平台获取
    this.clientId = process.env.PDD_CLIENT_ID || '346c17a71a2a41bf9565b18554a8429d'
    this.clientSecret = process.env.PDD_CLIENT_SECRET || '679711fc9ac16d073d99b5ce6ac1851421d4982e'
    // OAuth服务器运行在3000端口,Vite dev server运行在5173端口
    this.redirectUri = process.env.PDD_REDIRECT_URI || 'http://localhost:3000/callback'

    // Token存储
    this.accessToken = null
    this.refreshToken = null
    this.expiresIn = null
    this.tokenObtainedAt = null

    // 授权状态
    this.authCode = null
    this.state = null

    logger.info('PDDAuthService初始化', {
      clientId: this.clientId ? this.clientId.substring(0, 10) + '***' : '未配置',
      redirectUri: this.redirectUri
    })
  }

  /**
   * 生成授权URL
   */
  generateAuthUrl(scope = 'all') {
    // 生成随机state用于CSRF防护
    this.state = crypto.randomBytes(16).toString('hex')

    logger.info('生成授权URL', { scope, state: this.state })

    const params = {
      client_id: this.clientId,
      response_type: 'code',
      scope: scope,
      redirect_uri: this.redirectUri,
      state: this.state
    }

    const queryString = Object.entries(params)
      .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
      .join('&')

    const authUrl = `${this.authEndpoint}?${queryString}`

    logger.debug('授权URL已生成', { url: authUrl.substring(0, 100) + '...' })

    return authUrl
  }

  /**
   * 处理OAuth回调
   */
  async handleCallback(callbackUrl) {
    logger.info('处理OAuth回调', { url: callbackUrl.substring(0, 50) + '...' })

    try {
      // 解析回调URL
      const url = new URL(callbackUrl)
      const code = url.searchParams.get('code')
      const state = url.searchParams.get('state')
      const error = url.searchParams.get('error')

      // 检查错误
      if (error) {
        const errorDescription = url.searchParams.get('error_description')
        logger.error('OAuth回调错误', { error, errorDescription })
        throw new UnauthorizedError(`授权失败: ${errorDescription || error}`)
      }

      // 验证state防止CSRF攻击
      if (state !== this.state) {
        logger.error('State验证失败', { expected: this.state, received: state })
        throw new BusinessError('安全验证失败，可能遭受CSRF攻击')
      }

      if (!code) {
        throw new BusinessError('未收到授权代码')
      }

      this.authCode = code
      logger.info('授权代码已获取', { code: code.substring(0, 10) + '***' })

      // 使用授权代码获取Token
      const tokenResponse = await this.exchangeCodeForToken(code)

      logger.info('Token交换成功', {
        accessToken: this.accessToken.substring(0, 10) + '***',
        expiresIn: this.expiresIn
      })

      return {
        success: true,
        accessToken: this.accessToken,
        expiresIn: this.expiresIn
      }
    } catch (error) {
      logger.error('处理回调失败', error)
      throw error
    }
  }

  /**
   * 用授权代码交换Token
   */
  async exchangeCodeForToken(code) {
    logger.info('交换授权代码获取Token')

    try {
      // 使用PDD API包装器调用 pdd.pop.auth.token.create API
      const { PDDAPIWrapper } = require('./pdd-api-wrapper')
      const apiWrapper = new PDDAPIWrapper()

      // 准备API参数
      const params = {
        client_id: this.clientId,
        client_secret: this.clientSecret,
        code: code,
        grant_type: 'authorization_code',
        redirect_uri: this.redirectUri
      }

      logger.info('调用 pdd.pop.auth.token.create API', {
        clientId: this.clientId.substring(0, 10) + '***',
        grantType: 'authorization_code'
      })

      // 调用API
      const response = await apiWrapper.request('pdd.pop.auth.token.create', params, false)

      // 检查API响应
      if (response && response.error_response) {
        const error = response.error_response
        logger.error('Token交换失败', {
          errorCode: error.error_code,
          errorMsg: error.error_msg
        })
        throw new UnauthorizedError(error.error_msg || 'Token交换失败')
      }

      // 提取token数据
      const tokenData = response.token_response || response

      if (!tokenData || !tokenData.access_token) {
        logger.error('API响应格式错误', { response })
        throw new BusinessError('API响应格式错误，未获取到有效token')
      }

      // 保存Token信息
      this.accessToken = tokenData.access_token
      this.refreshToken = tokenData.refresh_token
      this.expiresIn = tokenData.expires_in
      this.tokenObtainedAt = Date.now()

      logger.info('Token已保存', {
        expiresIn: this.expiresIn,
        hasRefreshToken: !!this.refreshToken
      })

      return {
        accessToken: this.accessToken,
        refreshToken: this.refreshToken,
        expiresIn: this.expiresIn
      }
    } catch (error) {
      if (error instanceof UnauthorizedError || error instanceof BusinessError) {
        throw error
      }
      logger.error('Token交换请求失败', error)
      throw new NetworkError('无法连接到授权服务器，请检查网络设置', error)
    }
  }

  /**
   * 刷新Token
   */
  async refreshAccessToken() {
    logger.info('刷新AccessToken')

    if (!this.refreshToken) {
      throw new UnauthorizedError('没有有效的RefreshToken，需要重新授权')
    }

    try {
      // 使用PDD API包装器调用 pdd.pop.auth.token.create API (refresh_token模式)
      const { PDDAPIWrapper } = require('./pdd-api-wrapper')
      const apiWrapper = new PDDAPIWrapper()

      // 准备API参数
      const params = {
        client_id: this.clientId,
        client_secret: this.clientSecret,
        refresh_token: this.refreshToken,
        grant_type: 'refresh_token'
      }

      logger.info('调用 pdd.pop.auth.token.create API (refresh_token模式)', {
        clientId: this.clientId.substring(0, 10) + '***',
        grantType: 'refresh_token'
      })

      // 调用API
      const response = await apiWrapper.request('pdd.pop.auth.token.create', params, false)

      // 检查API响应
      if (response && response.error_response) {
        const error = response.error_response
        logger.error('Token刷新失败', {
          errorCode: error.error_code,
          errorMsg: error.error_msg
        })
        throw new UnauthorizedError('Token刷新失败，需要重新授权')
      }

      // 提取token数据
      const tokenData = response.token_response || response

      if (!tokenData || !tokenData.access_token) {
        logger.error('API响应格式错误', { response })
        throw new BusinessError('API响应格式错误，未获取到有效token')
      }

      // 更新Token
      this.accessToken = tokenData.access_token
      this.refreshToken = tokenData.refresh_token
      this.expiresIn = tokenData.expires_in
      this.tokenObtainedAt = Date.now()

      logger.info('Token已刷新', {
        expiresIn: this.expiresIn
      })

      return {
        accessToken: this.accessToken,
        expiresIn: this.expiresIn
      }
    } catch (error) {
      if (error instanceof UnauthorizedError) {
        throw error
      }
      logger.error('Token刷新请求失败', error)
      throw new NetworkError('无法连接到授权服务器，请检查网络设置', error)
    }
  }

  /**
   * 检查Token是否过期
   * 使用同步的系统时间进行判断，确保准确性
   */
  isTokenExpired(bufferSeconds = 300) {
    if (!this.accessToken || !this.tokenObtainedAt || !this.expiresIn) {
      return true
    }

    // 提前5分钟（300秒）考虑为过期
    const expiryTime = this.tokenObtainedAt + (this.expiresIn - bufferSeconds) * 1000
    // 使用同步的系统时间而不是本地时间
    const currentTime = timeSyncService.getTimestampMs()
    const isExpired = currentTime >= expiryTime

    if (isExpired) {
      logger.warn('AccessToken即将过期或已过期', {
        expiryTime: new Date(expiryTime).toISOString(),
        currentTime: new Date(currentTime).toISOString(),
        timeDifference: `${timeSyncService.getTimeDifference()}ms`
      })
    }

    return isExpired
  }

  /**
   * 获取当前AccessToken
   */
  getAccessToken() {
    return this.accessToken
  }

  /**
   * 获取Token信息
   */
  getTokenInfo() {
    if (!this.accessToken) {
      return null
    }

    const obtainedTime = this.tokenObtainedAt ? new Date(this.tokenObtainedAt).toISOString() : null
    const expiryTime = this.tokenObtainedAt && this.expiresIn
      ? new Date(this.tokenObtainedAt + this.expiresIn * 1000).toISOString()
      : null

    return {
      accessToken: this.accessToken.substring(0, 10) + '***' + this.accessToken.slice(-4),
      expiresIn: this.expiresIn,
      obtainedAt: obtainedTime,
      expiresAt: expiryTime,
      hasRefreshToken: !!this.refreshToken,
      isExpired: this.isTokenExpired()
    }
  }

  /**
   * 撤销授权（登出）
   */
  async revokeAuthorization() {
    logger.info('撤销授权')

    this.accessToken = null
    this.refreshToken = null
    this.expiresIn = null
    this.tokenObtainedAt = null
    this.authCode = null

    logger.info('授权已撤销，用户已登出')

    return { success: true }
  }

  /**
   * 检查认证状态
   */
  isAuthenticated() {
    return this.accessToken !== null && !this.isTokenExpired()
  }

  /**
   * 设置Token（用于从持久化存储恢复）
   */
  setToken(accessToken, refreshToken = null, expiresIn = null) {
    logger.info('设置Token')

    this.accessToken = accessToken
    this.refreshToken = refreshToken
    this.expiresIn = expiresIn
    this.tokenObtainedAt = Date.now()

    logger.debug('Token已从持久化存储恢复')
  }

  /**
   * 设置店铺Token信息
   * 用于多店铺管理，每个店铺有独立的Token
   */
  setShopToken(shopId, tokenData) {
    logger.info('设置店铺Token', { shopId })

    // 存储店铺Token信息
    this.shopTokens = this.shopTokens || new Map()
    this.shopTokens.set(shopId, {
      accessToken: tokenData.access_token,
      refreshToken: tokenData.refresh_token,
      expiresIn: tokenData.expires_in,
      expiresAt: tokenData.expires_at,
      refreshTokenExpiresAt: tokenData.refresh_token_expires_at,
      ownerId: tokenData.owner_id,
      ownerName: tokenData.owner_name,
      scope: tokenData.scope,
      obtainedAt: Date.now()
    })

    logger.info('店铺Token设置成功', {
      shopId,
      ownerId: tokenData.owner_id,
      ownerName: tokenData.owner_name,
      expiresIn: tokenData.expires_in
    })
  }

  /**
   * 获取店铺Token
   */
  getShopToken(shopId) {
    if (!this.shopTokens || !this.shopTokens.has(shopId)) {
      return null
    }

    const tokenData = this.shopTokens.get(shopId)

    // 检查Token是否过期
    if (tokenData.expiresAt && Date.now() >= tokenData.expiresAt * 1000) {
      logger.warn('店铺Token已过期', { shopId })
      return null
    }

    return tokenData
  }

  /**
   * 检查店铺Token是否过期
   */
  isShopTokenExpired(shopId) {
    const tokenData = this.getShopToken(shopId)
    return !tokenData
  }
}

// 创建单例
const pddAuthService = new PDDAuthService()

module.exports = { PDDAuthService, pddAuthService }
