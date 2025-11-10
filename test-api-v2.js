/**
 * 测试拼多多API调用 - 第二版
 * 用于验证 pdd.pop.mall.bind.ticket.get 和 pdd.pop.mall.bind.token.get API
 */

const { PDDAPIWrapper } = require('./src/main/services/pdd-api-wrapper')

async function testBindTicketAPI() {
  console.log('🧪 开始测试 pdd.pop.mall.bind.ticket.get API')

  try {
    // 创建API包装器实例
    const apiWrapper = new PDDAPIWrapper()

    // 测试参数
    const externalUid = `test_${Date.now()}`
    const mallList = [] // 空数组，因为我们是新用户

    console.log('📤 发送API请求...')
    console.log(`参数: external_uid=${externalUid}, mall_list=${JSON.stringify(mallList)}`)

    // 调用API
    const ticket = await apiWrapper.getMallBindTicket(externalUid, mallList)

    console.log('✅ API调用成功!')
    console.log(`🎫 获取到的ticket: ${ticket}`)
    console.log(`🔗 生成的绑定链接: https://mms.pinduoduo.com/?bind_ticket=${ticket}`)
    console.log('\n📝 请使用拼多多商���版APP扫描上述二维码进行绑定测试')
    console.log('📝 绑定成功后，可以继续测试第二个API...')

    return ticket

  } catch (error) {
    console.error('❌ API调用失败:', error.message)

    // 分析错误类型
    if (error.message.includes('10016')) {
      console.log('💡 建议: 请检查client_id是否正确')
    } else if (error.message.includes('10019')) {
      console.log('💡 建议: 请检查access_token是否过期')
    } else if (error.message.includes('20004')) {
      console.log('💡 建议: 请检查签名算法是否正确')
    } else if (error.message.includes('20005')) {
      console.log('💡 建议: 请将IP加入白名单')
    } else if (error.message.includes('20031')) {
      console.log('💡 建议: 请确保应用包含此接口权限')
    }

    throw error
  }
}

async function testBindTokenAPI(bindCode) {
  console.log('\n🧪 开始测试 pdd.pop.mall.bind.token.get API')

  try {
    // 创建API包装器实例
    const apiWrapper = new PDDAPIWrapper()

    // 测试参数
    const externalUid = `test_${Date.now()}`

    console.log('📤 发送API请求...')
    console.log(`参数: bind_code=${bindCode}, external_uid=${externalUid}`)

    // 调用API
    const tokenInfo = await apiWrapper.getMallBindToken(bindCode, externalUid)

    console.log('✅ API调用成功!')
    console.log('🔑 Token信息详情:')
    console.log(`   - Access Token: ${tokenInfo.access_token?.substring(0, 20)}...`)
    console.log(`   - Refresh Token: ${tokenInfo.refresh_token?.substring(0, 20)}...`)
    console.log(`   - 店铺ID: ${tokenInfo.owner_id}`)
    console.log(`   - 店铺名称: ${tokenInfo.owner_name}`)
    console.log(`   - 过期时间: ${tokenInfo.expires_in}秒`)
    console.log(`   - 权限范围: ${tokenInfo.scope?.join(', ')}`)

    return tokenInfo

  } catch (error) {
    console.error('❌ API调用失败:', error.message)

    // 分析错误类型
    if (error.message.includes('21001')) {
      console.log('💡 建议: 请检查bind_code是否正确或已过期')
    } else if (error.message.includes('21002')) {
      console.log('💡 建议: 请确保bind_code和external_uid参数不为空')
    }

    throw error
  }
}

async function runAllTests() {
  try {
    console.log('🚀 开始完整的API测试流程...\n')

    // 第一步：获取绑定票据
    const ticket = await testBindTicketAPI()

    // 第二步：等待用户绑定（在实际使用中，需要用户扫码绑定）
    console.log('\n⏳ 等待用户完成绑定...')
    console.log('💡 在实际应用中，用户扫码后会自动进行第二步')
    console.log('💡 如需测试第二步，请手动提供bind_code')

    // 模拟第二步测试（需要真实的bind_code）
    // const mockBindCode = 'your_bind_code_here' // 替换为实际的bind_code
    // await testBindTokenAPI(mockBindCode)

  } catch (error) {
    console.error('\n❌ 测试流程失败:', error.message)
  }
}

// 运行测试
runAllTests()