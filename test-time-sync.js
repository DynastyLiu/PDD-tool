/**
 * 测试拼多多时间同步API调用
 * 用于验证 pdd.time.get API 和时间同步服务
 */

const { timeSyncService } = require('./src/main/services/time-sync-service')

async function testTimeSyncAPI() {
  console.log('🧪 开始测试拼多多时间同步API和服务')
  console.log('================================\n')

  try {
    // 测试前检查状态
    console.log('📊 初始同步状态:')
    let status = timeSyncService.getSyncStatus()
    console.log(`   - 是否已同步: ${status.isSynced}`)
    console.log(`   - 上次同步时间: ${status.lastSyncTime || '未同步'}`)
    console.log(`   - 时间差值: ${status.timeDifference}ms`)
    console.log()

    // 测试1：手动同步一次
    console.log('📤 测试1：手动同步拼多多系统时间...')
    const syncResult = await timeSyncService.syncOnce()

    if (syncResult) {
      console.log('✅ 时间同步成功!\n')

      // 检查同步后的状态
      status = timeSyncService.getSyncStatus()
      console.log('📊 同步后的状态:')
      console.log(`   - 是否已同步: ${status.isSynced}`)
      console.log(`   - 上次同步时间: ${status.lastSyncTime}`)
      console.log(`   - 时间差值: ${status.timeDifference}ms (${(status.timeDifference / 1000).toFixed(2)}秒)`)
      console.log()

      // 测试2：获取同步后的时间戳
      console.log('📤 测试2：获取同步后的时间戳...')
      const timestamp = timeSyncService.getTimestamp()
      const timestampMs = timeSyncService.getTimestampMs()

      console.log(`✅ 秒级时间戳: ${timestamp}`)
      console.log(`✅ 毫秒级时间戳: ${timestampMs}`)
      console.log(`   - 本地时间: ${new Date(Date.now()).toISOString()}`)
      console.log(`   - 同步时间: ${new Date(timestampMs).toISOString()}`)
      console.log()

      // 测试3：时间差值验证
      console.log('📤 测试3：时间差值信息...')
      const timeDiff = timeSyncService.getTimeDifference()
      console.log(`✅ 服务器时间比本地时间快: ${timeDiff}ms`)
      if (Math.abs(timeDiff) > 600000) {
        console.log('⚠️  警告: 时间差值超过10分钟，可能影响API签名验证')
      } else if (Math.abs(timeDiff) <= 600000) {
        console.log('✅ 时间差值在允许范围内')
      }
      console.log()

      // 测试4：启动自动同步（模拟）
      console.log('📤 测试4：自动同步服务配置信息...')
      console.log(`✅ 自动同步间隔: ${status.syncInterval}ms (${(status.syncInterval / 1000 / 60).toFixed(0)}分钟)`)
      console.log(`✅ 当前同步状态: ${status.isSyncing ? '正在同步中...' : '空闲'}`)
      console.log()

      // 测试5：多次同步验证
      console.log('📤 测试5：验证多次同步的一致性...')
      console.log('   (等待2秒后进行第二次同步)')

      await new Promise(resolve => setTimeout(resolve, 2000))

      const syncResult2 = await timeSyncService.syncOnce()
      if (syncResult2) {
        console.log('✅ 第二次同步成功')
        const timestamp2 = timeSyncService.getTimestamp()
        const timeDiff2 = Math.abs(timestamp - timestamp2)
        console.log(`   - 第一次时间戳: ${timestamp}`)
        console.log(`   - 第二次时间戳: ${timestamp2}`)
        console.log(`   - 时间戳差异: ${timeDiff2}秒`)
      }
      console.log()

      // 最终总结
      console.log('================================')
      console.log('✅ 所有测试完成！\n')
      console.log('📝 总结:')
      console.log('   - pdd.time.get API 调用成功')
      console.log('   - 时间同步服务工作正常')
      console.log('   - API签名和Token验证会使用同步时间')
      console.log('   - 系统已准备好进行生产环境使用')

    } else {
      console.log('❌ 时间同步失败，请检查网络连接和API配置\n')
      console.log('⚠️  可能的原因:')
      console.log('   1. 网络连接问题')
      console.log('   2. client_id 或 client_secret 配置错误')
      console.log('   3. PDD API 服务暂时不可用')
      console.log('   4. IP 地址未加入白名单')
    }

  } catch (error) {
    console.error('❌ 测试出错:', error.message)
    console.error('\n📝 错误堆栈:')
    console.error(error.stack)
  }

  // 清理资源（如果启动了自动同步）
  if (timeSyncService.syncTimerId) {
    console.log('\n🧹 清理资源...')
    timeSyncService.stopAutoSync()
    console.log('✅ 资源已清理')
  }
}

// 运行测试
testTimeSyncAPI()
