<template>
  <el-dialog
    v-model="visible"
    title="扫码添加店铺"
    width="450px"
    :close-on-click-modal="false"
    :close-on-press-escape="false"
    @close="handleClose"
  >
    <div class="qr-login-container">
      <!-- 店铺信息 -->
      <div class="shop-info-section">
        <div class="shop-name">{{ shopName || '新店铺' }}</div>
        <div class="shop-tips">请使用拼多多商家版APP扫描下方二维码</div>
      </div>

      <!-- 二维码显示区域 -->
      <div class="qr-section" v-loading="qrLoading">
        <div class="qr-code-container" v-if="qrCode">
          <img :src="qrCode" alt="登录二维码" class="qr-code" />
        </div>
        <div class="qr-placeholder" v-else>
          <el-icon size="80" color="#ddd">
            <Picture />
          </el-icon>
          <div class="placeholder-text">正在生成二维码...</div>
        </div>
      </div>

      <!-- 状���显示 -->
      <div class="status-section">
        <div class="status-item" :class="statusClass">
          <el-icon v-if="status === 'loading'" class="status-icon">
            <Loading />
          </el-icon>
          <span>{{ statusText }}</span>
        </div>
        <div class="countdown" v-if="countdown > 0">
          剩余时间: {{ formatCountdown(countdown) }}
        </div>
      </div>

      <!-- 操作按钮 -->
      <div class="actions-section">
        <el-button
          type="primary"
          @click="refreshQR"
          :disabled="qrLoading"
          :loading="qrLoading"
        >
          <el-icon><Refresh /></el-icon>
          刷新二维码
        </el-button>
        <el-button @click="openInBrowser">
          <el-icon><Link /></el-icon>
          在浏览器中打开
        </el-button>
      </div>

      <!-- 登录说明 -->
      <div class="instructions-section">
        <el-alert
          title="登录说明"
          type="info"
          :closable="false"
          show-icon
        >
          <ol>
            <li>打开拼多多商家版APP</li>
            <li>点击"扫一扫"功能</li>
            <li>扫描上方二维码</li>
            <li>在手机端确认登录</li>
          </ol>
        </el-alert>
      </div>
    </div>

    <template #footer>
      <div class="dialog-footer">
        <el-button @click="handleClose">取消</el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Picture, Loading, Refresh, Link } from '@element-plus/icons-vue'

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false
  },
  shopId: {
    type: [String, Number],
    default: ''
  },
  shopName: {
    type: String,
    default: ''
  }
})

const emit = defineEmits(['update:modelValue', 'login-success', 'login-error', 'login-cancel'])

// 响应式数据
const visible = ref(false)
const qrLoading = ref(false)
const qrCode = ref('')
const bindUrl = ref('')
const sessionId = ref('')
const status = ref('loading') // loading, waiting, success, error, expired
const statusText = ref('正在生成二维码...')
const countdown = ref(300) // 5分钟倒计时
let countdownTimer = null
let statusCheckTimer = null

// 计算属性
const statusClass = computed(() => {
  return {
    'status-loading': status.value === 'loading',
    'status-waiting': status.value === 'waiting',
    'status-success': status.value === 'success',
    'status-error': status.value === 'error',
    'status-expired': status.value === 'expired'
  }
})

// 监听 props 变化
watch(() => props.modelValue, (newVal) => {
  visible.value = newVal
  if (newVal) {
    initQRLogin()
  } else {
    cleanup()
  }
})

watch(visible, (newVal) => {
  emit('update:modelValue', newVal)
})

// 初始化二维码登录
async function initQRLogin() {
  if (!props.shopId) {
    ElMessage.error('店铺ID不能为空')
    handleClose()
    return
  }

  try {
    qrLoading.value = true
    status.value = 'loading'
    statusText.value = '正在生成登录二维码...'

    const result = await window.electronAPI.qrLoginCreateWindow({
      shopId: props.shopId,
      shopName: props.shopName
    })

    if (result.success) {
      sessionId.value = result.sessionId
      qrCode.value = result.qrCode
      bindUrl.value = result.bindUrl

      status.value = 'waiting'
      statusText.value = '请使用拼多多商家版APP扫码'
      countdown.value = 300

      startCountdown()
      startStatusCheck()
    } else {
      throw new Error(result.error || '创建二维码登录窗口失败')
    }
  } catch (error) {
    console.error('初始化二维码登录失败:', error)
    status.value = 'error'
    statusText.value = `登录失败: ${error.message}`
    ElMessage.error(`初始化登录失败: ${error.message}`)
  } finally {
    qrLoading.value = false
  }
}

// 开始倒计时
function startCountdown() {
  clearInterval(countdownTimer)

  countdownTimer = setInterval(() => {
    countdown.value--

    if (countdown.value <= 0) {
      clearInterval(countdownTimer)
      clearInterval(statusCheckTimer)
      status.value = 'expired'
      statusText.value = '二维码已过期，请刷新'
    }
  }, 1000)
}

// 开始状态检查
function startStatusCheck() {
  clearInterval(statusCheckTimer)

  statusCheckTimer = setInterval(async () => {
    try {
      const session = await window.electronAPI.qrLoginGetSession({
        sessionId: sessionId.value
      })

      if (session.success && session.data) {
        const sessionData = session.data

        if (sessionData.status === 'success') {
          // 登录成功
          clearInterval(countdownTimer)
          clearInterval(statusCheckTimer)

          status.value = 'success'
          statusText.value = '登录成功！'

          ElMessage.success('店铺登录成功！')
          emit('login-success', {
            shopId: props.shopId,
            shopName: props.shopName,
            sessionId: sessionId.value,
            bindStatus: sessionData.bindStatus
          })

          // 延迟关闭对话框
          setTimeout(() => {
            handleClose()
          }, 2000)

        } else if (sessionData.status === 'expired') {
          // 二维码过期
          clearInterval(countdownTimer)
          clearInterval(statusCheckTimer)

          status.value = 'expired'
          statusText.value = '二维码已过期，请刷新'
        }
      }
    } catch (error) {
      console.error('检查登录状态失败:', error)
    }
  }, 3000)
}

// 刷新二维码
async function refreshQR() {
  if (!sessionId.value) {
    await initQRLogin()
    return
  }

  try {
    qrLoading.value = true
    status.value = 'loading'
    statusText.value = '正在刷新二维码...'

    const result = await window.electronAPI.qrLoginRefresh({
      sessionId: sessionId.value,
      shopId: props.shopId
    })

    if (result.success) {
      qrCode.value = result.qrCode
      bindUrl.value = result.bindUrl

      status.value = 'waiting'
      statusText.value = '请使用拼多多商家版APP扫码'
      countdown.value = 300

      startCountdown()
      startStatusCheck()

      ElMessage.success('二维码已刷新')
    } else {
      throw new Error(result.error || '刷新二维码失败')
    }
  } catch (error) {
    console.error('刷新二维码失败:', error)
    status.value = 'error'
    statusText.value = `刷新失败: ${error.message}`
    ElMessage.error(`刷新二维码失败: ${error.message}`)
  } finally {
    qrLoading.value = false
  }
}

// 在浏览器中打开
async function openInBrowser() {
  if (!bindUrl.value) {
    ElMessage.warning('请先生成二维码')
    return
  }

  try {
    await window.electronAPI.qrLoginOpenBrowser({
      bindUrl: bindUrl.value,
      shopId: props.shopId
    })
  } catch (error) {
    console.error('在浏览器中打开失败:', error)
    ElMessage.error('在浏览器中打开链接失败')
  }
}

// 格式化倒计时
function formatCountdown(seconds) {
  const minutes = Math.floor(seconds / 60)
  const remainingSeconds = seconds % 60
  return `${minutes}分${remainingSeconds}秒`
}

// 关闭对话框
async function handleClose() {
  if (status.value === 'success') {
    visible.value = false
    return
  }

  // 如果正在登录中，询问用户是否确认取消
  if (status.value === 'waiting' || status.value === 'loading') {
    try {
      await ElMessageBox.confirm(
        '正在登录过程中，确定要取消吗？',
        '确认取消',
        {
          confirmButtonText: '确定',
          cancelButtonText: '继续登录',
          type: 'warning'
        }
      )
    } catch {
      // 用户选择继续登录
      return
    }
  }

  visible.value = false
  emit('login-cancel')
}

// 清理定时器和资源
function cleanup() {
  clearInterval(countdownTimer)
  clearInterval(statusCheckTimer)

  // 关闭二维码登录窗口
  if (props.shopId && sessionId.value) {
    window.electronAPI.qrLoginCloseWindow({
      shopId: props.shopId
    }).catch(error => {
      console.error('关闭二维码登录窗口失败:', error)
    })
  }

  // 重置状态
  qrCode.value = ''
  bindUrl.value = ''
  sessionId.value = ''
  status.value = 'loading'
  statusText.value = '正在生成二维码...'
  countdown.value = 300
}

// 组件卸载时清理
onUnmounted(() => {
  cleanup()
})

// 设置 IPC 监听器
onMounted(() => {
  // 监听来自主进程的状态更新
  window.electronAPI.on('qr-login-status-update', (event, data) => {
    if (data.sessionId === sessionId.value) {
      // 可以在这里处理状态更新
      console.log('收到登录状态更新:', data)
    }
  })

  // 监听来自主进程的刷新结果
  window.electronAPI.on('qr-login-refresh-result', (event, data) => {
    if (data.sessionId === sessionId.value) {
      console.log('收到刷新结果:', data)
    }
  })
})
</script>

<style scoped>
.qr-login-container {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 20px;
}

.shop-info-section {
  text-align: center;
}

.shop-name {
  font-size: 20px;
  font-weight: 600;
  color: #2c3e50;
  margin-bottom: 8px;
}

.shop-tips {
  font-size: 14px;
  color: #7f8c8d;
}

.qr-section {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 200px;
}

.qr-code-container {
  background: white;
  border-radius: 12px;
  padding: 16px;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
}

.qr-code {
  width: 180px;
  height: 180px;
  display: block;
  border-radius: 8px;
}

.qr-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  color: #999;
}

.placeholder-text {
  font-size: 14px;
}

.status-section {
  text-align: center;
  min-height: 40px;
}

.status-item {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 14px;
  font-weight: 500;
  padding: 8px 16px;
  border-radius: 20px;
  transition: all 0.3s ease;
}

.status-icon {
  animation: spin 1s linear infinite;
}

.status-loading {
  background-color: #e3f2fd;
  color: #1976d2;
}

.status-waiting {
  background-color: #fff3e0;
  color: #f57c00;
}

.status-success {
  background-color: #e8f5e8;
  color: #2e7d32;
}

.status-error {
  background-color: #ffebee;
  color: #c62828;
}

.status-expired {
  background-color: #fafafa;
  color: #757575;
}

.countdown {
  font-size: 12px;
  color: #e74c3c;
  margin-top: 8px;
}

.actions-section {
  display: flex;
  gap: 12px;
  justify-content: center;
}

.instructions-section {
  width: 100%;
}

.instructions-section :deep(.el-alert__content) {
  font-size: 13px;
}

.instructions-section :deep(.el-alert__content) ol {
  margin: 8px 0 0 0;
  padding-left: 20px;
}

.instructions-section :deep(.el-alert__content) li {
  margin-bottom: 4px;
}

.dialog-footer {
  text-align: center;
}

@keyframes spin {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}
</style>