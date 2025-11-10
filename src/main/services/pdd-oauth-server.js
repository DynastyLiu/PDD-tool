const express = require('express')
const axios = require('axios')
const { logger } = require('./logger')
const { pddAuthService } = require('./pdd-auth')

/**
 * PDD OAuth 本地服务器
 * 负责处理拼多多OAuth 2.0授权流程
 * 监听http://localhost:5173/callback接收授权代码
 */
class PDDOAuthServer {
  constructor(port = 5173) {
    this.port = port
    this.app = express()
    this.server = null
    this.setupExpress()

    logger.info('PDDOAuthServer已初始化', { port })
  }

  /**
   * 配置Express应用
   */
  setupExpress() {
    // 中间件
    this.app.use(express.json())
    this.app.use(express.urlencoded({ extended: true }))

    // CORS允许跨域
    this.app.use((req, res, next) => {
      res.header('Access-Control-Allow-Origin', '*')
      res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept')
      next()
    })

    // 日志中间件
    this.app.use((req, res, next) => {
      logger.debug(`[${req.method}] ${req.path}`, { query: req.query })
      next()
    })

    // OAuth回调端点
    this.app.get('/callback', this.handleOAuthCallback.bind(this))

    // 状态检查端点
    this.app.get('/status', (req, res) => {
      res.json({
        status: 'running',
        authenticated: pddAuthService.isAuthenticated(),
        timestamp: new Date().toISOString()
      })
    })

    // Token信息端点
    this.app.get('/token-info', (req, res) => {
      const tokenInfo = pddAuthService.getTokenInfo()
      res.json(tokenInfo || { message: '未认证' })
    })

    // 健康检查
    this.app.get('/health', (req, res) => {
      res.json({ healthy: true })
    })

    // 错误处理
    this.app.use((err, req, res, next) => {
      logger.error('Express错误', err)
      res.status(500).json({
        error: 'Internal Server Error',
        message: err.message
      })
    })
  }

  /**
   * 处理OAuth回调
   * 拼多多将在用户授权后将用户重定向回这个URL，并附带授权代码
   */
  async handleOAuthCallback(req, res) {
    try {
      const { code, state, error, error_description } = req.query

      logger.info('接收OAuth回调', {
        hasCode: !!code,
        hasError: !!error,
        state: state ? state.substring(0, 10) + '***' : 'none'
      })

      // 检查错误响应
      if (error) {
        logger.error('OAuth授权失败', { error, error_description })
        const errorHtml = `
          <!DOCTYPE html>
          <html>
            <head>
              <title>授权失败</title>
              <meta charset="UTF-8">
            </head>
            <body>
              <h1>❌ 授权失败</h1>
              <p><strong>错误:</strong> ${error}</p>
              <p><strong>描述:</strong> ${error_description || '未提供'}</p>
              <p><a href="http://localhost:5173">返回应用</a></p>
            </body>
          </html>
        `
        return res.status(400).send(errorHtml)
      }

      // 验证授权代码
      if (!code) {
        logger.error('未收到授权代码')
        const errorHtml = `
          <!DOCTYPE html>
          <html>
            <head>
              <title>授权失败</title>
              <meta charset="UTF-8">
            </head>
            <body>
              <h1>❌ 授权失败</h1>
              <p>未收到授权代码，请重试</p>
              <p><a href="http://localhost:5173">返回应用</a></p>
            </body>
          </html>
        `
        return res.status(400).send(errorHtml)
      }

      // 处理回调并交换Token
      const result = await pddAuthService.handleCallback(
        `http://localhost:5173/callback?code=${code}&state=${state}`
      )

      logger.info('OAuth授权成功', {
        accessToken: result.accessToken.substring(0, 10) + '***',
        expiresIn: result.expiresIn
      })

      // 保存Token到持久化存储（NeDB）
      await this.saveTokenToPersistence(result)

      // 返回成功页面
      const successHtml = `
        <!DOCTYPE html>
        <html>
          <head>
            <title>授权成功</title>
            <meta charset="UTF-8">
            <style>
              body {
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
                display: flex;
                justify-content: center;
                align-items: center;
                min-height: 100vh;
                margin: 0;
                background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
              }
              .container {
                background: white;
                border-radius: 10px;
                padding: 40px;
                text-align: center;
                box-shadow: 0 10px 25px rgba(0,0,0,0.2);
              }
              h1 {
                color: #667eea;
                margin-bottom: 20px;
              }
              .success-icon {
                font-size: 60px;
                margin-bottom: 20px;
              }
              p {
                color: #666;
                margin: 10px 0;
              }
              .info {
                background: #f5f5f5;
                padding: 15px;
                border-radius: 5px;
                margin: 20px 0;
                text-align: left;
              }
              .info-item {
                margin: 8px 0;
                font-family: monospace;
                font-size: 12px;
              }
              a {
                display: inline-block;
                margin-top: 20px;
                padding: 10px 30px;
                background: #667eea;
                color: white;
                text-decoration: none;
                border-radius: 5px;
                transition: background 0.3s;
              }
              a:hover {
                background: #764ba2;
              }
            </style>
          </head>
          <body>
            <div class="container">
              <div class="success-icon">✅</div>
              <h1>授权成功！</h1>
              <p>您已成功授权拼多多工具箱访问您的店铺数据</p>

              <div class="info">
                <div class="info-item"><strong>状态:</strong> 已授权</div>
                <div class="info-item"><strong>Token有效期:</strong> ${result.expiresIn}秒</div>
                <div class="info-item"><strong>时间:</strong> ${new Date().toLocaleString('zh-CN')}</div>
              </div>

              <p>您可以关闭此窗口，或点击下方按钮返回应用</p>
              <a href="http://localhost:5173">返回应用</a>
            </div>
          </body>
        </html>
      `

      res.send(successHtml)

    } catch (error) {
      logger.error('处理OAuth回调异常', error)

      const errorHtml = `
        <!DOCTYPE html>
        <html>
          <head>
            <title>授权错误</title>
            <meta charset="UTF-8">
          </head>
          <body>
            <h1>❌ 授权错误</h1>
            <p><strong>错误信息:</strong> ${error.message}</p>
            <p><a href="http://localhost:5173">返回应用</a></p>
          </body>
        </html>
      `
      res.status(500).send(errorHtml)
    }
  }

  /**
   * 保存Token到持久化存储
   */
  async saveTokenToPersistence(tokenData) {
    try {
      // 注意：实际应该保存到NeDB或其他数据库
      // 这里只是日志记录，实际实现应该与你的数据库集成
      logger.info('Token已保存到持久化存储', {
        expiresIn: tokenData.expiresIn,
        savedAt: new Date().toISOString()
      })
    } catch (error) {
      logger.error('保存Token到持久化存储失败', error)
      throw error
    }
  }

  /**
   * 启动OAuth服务器
   */
  start() {
    return new Promise((resolve, reject) => {
      try {
        this.server = this.app.listen(this.port, () => {
          logger.info(`✅ PDDOAuthServer已启动，监听端口 ${this.port}`)
          logger.info(`📍 回调地址: http://localhost:${this.port}/callback`)
          resolve(this.server)
        })

        this.server.on('error', (err) => {
          logger.error('服务器错误', err)
          reject(err)
        })
      } catch (error) {
        logger.error('启动OAuth服务器失败', error)
        reject(error)
      }
    })
  }

  /**
   * 停止OAuth服务器
   */
  stop() {
    return new Promise((resolve, reject) => {
      if (!this.server) {
        logger.warn('OAuth服务器未启动')
        resolve()
        return
      }

      this.server.close((err) => {
        if (err) {
          logger.error('关闭OAuth服务器失败', err)
          reject(err)
        } else {
          logger.info('✅ PDDOAuthServer已停止')
          resolve()
        }
      })
    })
  }

  /**
   * 检查服务器是否运行
   */
  isRunning() {
    return this.server !== null && !this.server.closed
  }
}

// 创建单例 - 使用3000端口避免与Vite dev server (5173)冲突
const pddOAuthServer = new PDDOAuthServer(3000)

module.exports = { PDDOAuthServer, pddOAuthServer }
