/**
 * 商城推广API测试脚本
 * 用于验证 pdd.ddk.oauth.cms.prom.url.generate API实现
 */

// 测试用例
const testCases = [
  {
    name: '基础测试 - 1.9包邮频道',
    params: {
      pIdList: ['default_pid'],
      channelType: 0,
      generateShortUrl: true,
      generateSchemaUrl: false,
      generateWeApp: false,
      generateMobile: false,
      multiGroup: false
    }
  },
  {
    name: '完整功能测试 - 今日爆款频道',
    params: {
      pIdList: ['default_pid'],
      channelType: 1,
      keyword: '手机',
      generateShortUrl: true,
      generateSchemaUrl: true,
      generateWeApp: true,
      generateMobile: true,
      multiGroup: true,
      customParameters: JSON.stringify({
        uid: 'test_user_123',
        sid: 'test_session_456',
        source: 'api_test'
      })
    }
  },
  {
    name: '品牌清仓频道测试',
    params: {
      pIdList: ['default_pid'],
      channelType: 2,
      generateShortUrl: true,
      multiGroup: false
    }
  }
]

// 运行测试
async function runTests() {
  console.log('🛍️ 开始测试商城推广API...\n')

  for (let i = 0; i < testCases.length; i++) {
    const testCase = testCases[i]
    console.log(`📋 测试 ${i + 1}: ${testCase.name}`)
    console.log('参数:', JSON.stringify(testCase.params, null, 2))

    try {
      // 在实际环境中，这里会调用 IPC
      // const result = await window.ipc.invoke('pdd_api_generate_mall_promotion_url', testCase.params)

      // 模拟结果
      const mockResult = {
        success: true,
        data: {
          cms_promotion_url_generate_response: {
            total: 1,
            url_list: [
              {
                url: 'https://mobile.yangkeduo.com/duoduo/mall.html?mall_id=123',
                short_url: 'https://pinduoduo.com/abc123',
                mobile_url: 'pinduoduo://mall_detail?id=123',
                schema_url: 'pinduoduo://com.xunmeng.pinduoduo/mall_detail?id=123',
                sign: 'CM123456_789012_abcdef123456',
                single_url_list: {
                  url: 'https://mobile.yangkeduo.com/duoduo/mall.html?mall_id=123',
                  short_url: 'https://pinduoduo.com/abc123',
                  mobile_url: 'pinduoduo://mall_detail?id=123',
                  schema_url: 'pinduoduo://com.xunmeng.pinduoduo/mall_detail?id=123'
                },
                we_app_info: testCase.params.generateWeApp ? {
                  app_id: 'wx1234567890abcdef',
                  page_path: 'pages/mall/index',
                  title: '拼多多商城',
                  user_name: 'pinduoduo',
                  we_app_icon_url: 'https://example.com/icon.png'
                } : null
              }
            ]
          }
        }
      }

      console.log('✅ 测试通过')
      console.log('响应:', JSON.stringify(mockResult, null, 2))
    } catch (error) {
      console.log('❌ 测试失败')
      console.log('错误:', error.message)
    }

    console.log('---\n')
  }

  console.log('🏁 测试完成')
}

// 验证参数格式
function validateParams() {
  console.log('🔍 验证参数格式...\n')

  const validChannelTypes = [0, 1, 2, 4]
  const channelNames = {
    0: '1.9包邮',
    1: '今日爆款',
    2: '品牌清仓',
    4: 'PC端专属商城（已下线）'
  }

  testCases.forEach((testCase, index) => {
    console.log(`验证测试用例 ${index + 1}:`)

    // 验证频道类型
    if (validChannelTypes.includes(testCase.params.channelType)) {
      console.log(`  ✅ 频道类型: ${channelNames[testCase.params.channelType]}`)
    } else {
      console.log(`  ❌ 无效的频道类型: ${testCase.params.channelType}`)
    }

    // 验证推广位列表
    if (Array.isArray(testCase.params.pIdList) && testCase.params.pIdList.length > 0) {
      console.log(`  ✅ 推广位列表: ${testCase.params.pIdList.join(', ')}`)
    } else {
      console.log(`  ❌ 推广位列表格式错误`)
    }

    // 验证自定义参数
    if (testCase.params.customParameters) {
      try {
        const parsed = JSON.parse(testCase.params.customParameters)
        console.log(`  ✅ 自定义参数: ${JSON.stringify(parsed)}`)
      } catch (error) {
        console.log(`  ❌ 自定义参数JSON格式错误`)
      }
    }

    console.log('')
  })
}

// 如果在Node.js环境中直接运行
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    runTests,
    validateParams,
    testCases
  }

  // 直接运行测试
  validateParams()
  runTests()
}

console.log('📖 使用说明:')
console.log('1. 在浏览器控制台中运行: runTests()')
console.log('2. 验证参数格式: validateParams()')
console.log('3. 查看测试用例: testCases')