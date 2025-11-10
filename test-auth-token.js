/**
 * 测试拼多多OAuth Token API调用
 * 用于验证 pdd.pop.auth.token.create API (authorization_code 和 refresh_token 模式)
 */

const { PDDAuthService } = require('./src/main/services/pdd-auth')

async function testTokenCreateAPI() {
  console.log('🧪 开始测试 pdd.pop.auth.token.create API')

  try {
    // 创建OAuth服务实例
    const authService = new PDDAuthService()

    console.log('📤 测试���式1: 使用 authorization_code 交换Token')

    // 模拟测试参数（在实际使用中，这些参数来自OAuth回调）
    const testCode = 'mock_authorization_code_here' // 替换为实际的授权码
    const testClientId = authService.clientId
    const testRedirectUri = authService.redirectUri

    console.log(`参数: client_id=${testClientId?.substring(0, 10)}***`)
    console.log(`参数: redirect_uri=${testRedirectUri}`)
    console.log(`参数: grant_type=authorization_code`)

    if (testCode === 'mock_authorization_code_here') {
      console.log('⚠️  需要真实的授权码进行测试')
      console.log('💡 在实际应用中，用户完成OAuth授权后会获得真实的授权码')
      console.log('💡 请使用以下URL进行授权测试以获取授权码：')
      console.log(authService.generateAuthUrl())
    } else {
      // 调用Token交换API
      const tokenResponse = await authService.exchangeCodeForToken(testCode)

      console.log('✅ API调用成功!')
      console.log('🔑 Token信息详情:')
      console.log(`   - Access Token: ${tokenResponse.accessToken?.substring(0, 20)}...`)
      console.log(`   - Refresh Token: ${tokenResponse.refreshToken?.substring(0, 20)}...`)
      console.log(`   - 过期时间: ${tokenResponse.expiresIn}秒`)
    }

  } catch (error) {
    console.error('❌ API调用失败:', error.message)

    // 分析错误类型
    if (error.message.includes('40002')) {
      console.log('💡 建议: 请检查grant_type参数是否正确')
    } else if (error.message.includes('40003')) {
      console.log('💡 建议: 请检查client_id是否正确')
    } else if (error.message.includes('40004')) {
      console.log('💡 建议: 请检查client_secret是否正确')
    } else if (error.message.includes('40005')) {
      console.log('💡 建议: 请检查code是否正确或已过期')
    } else if (error.message.includes('40006')) {
      console.log('💡 建议: 请检查redirect_uri是否与注册时一致')
    } else if (error.message.includes('40007')) {
      console.log('💡 建议: 请检查refresh_token是否正确或已过期')
    } else if (error.message.includes('40008')) {
      console.log('💡 建议: 请检查scope参数是否正确')
    } else if (error.message.includes('40009')) {
      console.log('💡 建议: 该应用没有此接口权限')
    }

    throw error
  }
}

async function testRefreshTokenAPI() {
  console.log('\n🧪 开始测试 Refresh Token 模式')

  try {
    // 创建OAuth服务实例
    const authService = new PDDAuthService()

    // 首先需要有一个有效的refresh_token
    if (!authService.refreshToken) {
      console.log('⚠️  需要先通过authorization_code模式获取refresh_token')
      console.log('💡 请先运行上面的authorization_code测试，或手动设置refresh_token')
      return
    }

    console.log('📤 调用刷新Token API...')
    console.log(`参数: grant_type=refresh_token`)
    console.log(`参数: refresh_token=${authService.refreshToken?.substring(0, 20)}...`)

    // 调用刷新Token API
    const tokenResponse = await authService.refreshAccessToken()

    console.log('✅ API调用成功!')
    console.log('🔄 新Token信息详情:')
    console.log(`   - Access Token: ${tokenResponse.accessToken?.substring(0, 20)}...`)
    console.log(`   - 过期时间: ${tokenResponse.expiresIn}秒`)

  } catch (error) {
    console.error('❌ 刷新Token失败:', error.message)

    // 分析错误类型
    if (error.message.includes('40007')) {
      console.log('💡 建议: 请检查refresh_token是否正确或已过期')
    } else if (error.message.includes('40009')) {
      console.log('💡 建议: 该应用没有此接口权限')
    }
  }
}

async function testAuthFlow() {
  try {
    console.log('🚀 开始完整的OAuth流程测试...\n')

    // 生成授权URL
    const authService = new PDDAuthService()
    const authUrl = authService.generateAuthUrl()

    console.log('🔗 第一步：获取授权URL')
    console.log(`   授权链接: ${authUrl}`)
    console.log('   请用户在浏览器中打开此链接进行授权\n')

    // 等待用户授权
    console.log('⏳ 等待用户完成授权...')
    console.log('💡 用户授权后，会跳转到回调URL并携带授权码')
    console.log('💡 在实际应用中，系统会自动捕获回调URL并提取授权码\n')

    // 模拟第二步测试（需要真实的授权码）
    console.log('🔄 第二步：使用授权码交换Token')
    await testTokenCreateAPI()

    // 模拟第三步测试（如果有有效的refresh_token）
    console.log('\n🔄 第三步：刷新Token（可选）')
    await testRefreshTokenAPI()

  } catch (error) {
    console.error('\n❌ OAuth流程测试失败:', error.message)
  }
}

// 运行测试
testAuthFlow()