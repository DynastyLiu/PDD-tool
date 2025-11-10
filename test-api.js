/**
 * 测试拼多多API调用
 * 用于验证pdd.pop.mall.bind.ticket.get API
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
  }
}

// 运行测试
testBindTicketAPI()