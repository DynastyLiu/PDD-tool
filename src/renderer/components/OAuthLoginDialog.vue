<template>
  <el-dialog
    v-model="visible"
    title="授权拼多多账户"
    width="600px"
    @close="handleClose"
    :close-on-click-modal="false"
    :close-on-press-escape="false"
  >
    <!-- 未授权状态 -->
    <div v-if="!isAuthenticated" class="oauth-container">
      <div class="oauth-info">
        <div class="info-icon">🔐</div>
        <h3>拼多多账户授权</h3>
        <p>为了获取和管理你的店铺数据，我们需要以下权限：</p>

        <div class="permissions-list">
          <div class="permission-item">
            <el-icon class="check-icon"><Check /></el-icon>
            <span>获取店铺基本信息</span>
          </div>
          <div class="permission-item">
            <el-icon class="check-icon"><Check /></el-icon>
            <span>查看订单和销售数据</span>
          </div>
          <div class="permission-item">
            <el-icon class="check-icon"><Check /></el-icon>
            <span>修改商品价格和库存</span>
          </div>
          <div class="permission-item">
            <el-icon class="check-icon"><Check /></el-icon>
            <span>查看营销和访客数据</span>
          </div>
        </div>

        <div class="oauth-steps">
          <div class="step">
            <div class="step-number">1</div>
            <div class="step-content">
              <p class="step-title">点击下方按钮</p>
              <p class="step-desc">跳转到拼多多官方授权页面</p>
            </div>
          </div>
          <div class="step">
            <div class="step-number">2</div>
            <div class="step-content">
              <p class="step-title">完成授权</p>
              <p class="step-desc">使用拼多多账户登录并授权</p>
            </div>
          </div>
          <div class="step">
            <div class="step-number">3</div>
            <div class="step-content">
              <p class="step-title">自动回调</p>
              <p class="step-desc">授权成功后自动返回应用</p>
            </div>
          </div>
        </div>
      </div>

      <div class="dialog-footer">
        <el-button @click="handleClose">取消</el-button>
        <el-button
          type="primary"
          @click="handleStartOAuth"
          :loading="loading"
          size="large"
        >
          <el-icon><Connection /></el-icon>
          开始授权
        </el-button>
      </div>
    </div>

    <!-- 已授权状态 -->
    <div v-else class="oauth-container auth-success">
      <div class="success-info">
        <div class="success-icon">✅</div>
        <h3>授权成功</h3>
        <p>你已成功授权拼多多账户</p>

        <div class="token-info">
          <div class="info-row">
            <span class="label">授权时间：</span>
            <span class="value">{{ formatDateTime(tokenInfo.obtainedAt) }}</span>
          </div>
          <div class="info-row">
            <span class="label">过期时间：</span>
            <span class="value">{{ formatDateTime(tokenInfo.expiresAt) }}</span>
          </div>
          <div class="info-row">
            <span class="label">状态：</span>
            <span class="value" :class="{ 'is-valid': !tokenInfo.isExpired, 'is-expired': tokenInfo.isExpired }">
              {{ tokenInfo.isExpired ? '已过期' : '有效' }}
            </span>
          </div>
        </div>

        <div class="actions">
          <el-button @click="handleRefreshData">刷新数据</el-button>
          <el-button type="danger" @click="handleLogout">重新授权</el-button>
        </div>
      </div>

      <div class="dialog-footer">
        <el-button type="success" @click="handleClose">完成</el-button>
      </div>
    </div>
  </el-dialog>
</template>

<script setup>
import { ref, computed, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Check, Connection } from '@element-plus/icons-vue'

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false
  }
})

const emit = defineEmits(['update:modelValue', 'auth-success', 'refresh-data'])

const visible = computed({
  get: () => props.modelValue,
  set: (val) => emit('update:modelValue', val)
})

const loading = ref(false)
const isAuthenticated = ref(false)
const tokenInfo = ref({
  obtainedAt: null,
  expiresAt: null,
  isExpired: false
})

// 初始化时检查授权状态
watch(visible, async (newVal) => {
  if (newVal) {
    await checkAuthStatus()
  }
})

// 检查授权状态
const checkAuthStatus = async () => {
  try {
    const result = await window.electron.ipcRenderer.invoke('pdd_auth_check_auth')
    if (result.success) {
      isAuthenticated.value = result.data.isAuthenticated
      if (isAuthenticated.value) {
        await getTokenInfo()
      }
    }
  } catch (error) {
    console.error('检查授权状态失败:', error)
  }
}

// 获取Token信息
const getTokenInfo = async () => {
  try {
    const result = await window.electron.ipcRenderer.invoke('pdd_auth_get_token_info')
    if (result.success && result.data) {
      tokenInfo.value = result.data
    }
  } catch (error) {
    console.error('获取Token信息失败:', error)
  }
}

// 开始OAuth授权
const handleStartOAuth = async () => {
  loading.value = true
  try {
    // 打开授权浏览器窗口
    const result = await window.electron.ipcRenderer.invoke('pdd_auth_open_browser', {
      scope: 'all'
    })

    if (result.success) {
      ElMessage.success('授权窗口已打开，请在浏览器中完成授权')

      // 轮询检查授权状态
      let checkCount = 0
      const checkInterval = setInterval(async () => {
        checkCount++

        const authResult = await window.electron.ipcRenderer.invoke('pdd_auth_check_auth')
        if (authResult.success && authResult.data.isAuthenticated) {
          clearInterval(checkInterval)
          isAuthenticated.value = true
          await getTokenInfo()
          emit('auth-success', tokenInfo.value)
          ElMessage.success('授权成功！')
        }

        // 最多轮询60次（约10分钟）
        if (checkCount > 60) {
          clearInterval(checkInterval)
        }
      }, 10000) // 每10秒检查一次
    } else {
      ElMessage.error('打开授权窗口失败: ' + result.error)
    }
  } catch (error) {
    console.error('开始OAuth授权失败:', error)
    ElMessage.error('授权失败，请重试')
  } finally {
    loading.value = false
  }
}

// 刷新数据
const handleRefreshData = () => {
  ElMessage.info('正在刷新数据...')
  emit('refresh-data')
  handleClose()
}

// 重新授权
const handleLogout = async () => {
  try {
    await ElMessageBox.confirm(
      '重新授权将清除当前授权信息，确定继续吗？',
      '提示',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )

    loading.value = true
    const result = await window.electron.ipcRenderer.invoke('pdd_auth_logout')

    if (result.success) {
      isAuthenticated.value = false
      tokenInfo.value = {
        obtainedAt: null,
        expiresAt: null,
        isExpired: false
      }
      ElMessage.success('已清除授权，请重新授权')
    } else {
      ElMessage.error('登出失败: ' + result.error)
    }
  } catch (error) {
    if (error !== 'cancel') {
      console.error('重新授权失败:', error)
      ElMessage.error('操作失败')
    }
  } finally {
    loading.value = false
  }
}

// 关闭对话框
const handleClose = () => {
  visible.value = false
}

// 格式化日期时间
const formatDateTime = (dateTime) => {
  if (!dateTime) return '-'
  try {
    return new Date(dateTime).toLocaleString('zh-CN')
  } catch (e) {
    return dateTime
  }
}
</script>

<style scoped>
.oauth-container {
  padding: 30px 20px;
}

.oauth-info {
  text-align: center;
}

.info-icon,
.success-icon {
  font-size: 48px;
  margin-bottom: 20px;
  display: block;
}

.oauth-info h3,
.auth-success h3 {
  font-size: 20px;
  margin-bottom: 10px;
  color: #333;
}

.oauth-info p,
.auth-success p {
  color: #666;
  margin-bottom: 20px;
  font-size: 14px;
}

.permissions-list {
  background: #f5f7fa;
  border-radius: 8px;
  padding: 20px;
  margin: 20px 0;
  text-align: left;
}

.permission-item {
  display: flex;
  align-items: center;
  margin-bottom: 12px;
  font-size: 14px;
  color: #333;
}

.permission-item:last-child {
  margin-bottom: 0;
}

.check-icon {
  color: #67c23a;
  margin-right: 10px;
  font-size: 18px;
}

.oauth-steps {
  margin: 30px 0 20px;
  text-align: left;
}

.step {
  display: flex;
  margin-bottom: 16px;
}

.step-number {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  background: #409eff;
  color: white;
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: bold;
  flex-shrink: 0;
  margin-right: 12px;
}

.step-content {
  flex: 1;
}

.step-title {
  margin: 0;
  font-weight: 500;
  color: #333;
}

.step-desc {
  margin: 4px 0 0;
  color: #999;
  font-size: 13px;
}

.token-info {
  background: #f5f7fa;
  border-radius: 8px;
  padding: 20px;
  margin: 20px 0;
  text-align: left;
}

.info-row {
  display: flex;
  justify-content: space-between;
  margin-bottom: 12px;
  font-size: 14px;
}

.info-row:last-child {
  margin-bottom: 0;
}

.info-row .label {
  color: #666;
  font-weight: 500;
}

.info-row .value {
  color: #333;
}

.value.is-valid {
  color: #67c23a;
  font-weight: 500;
}

.value.is-expired {
  color: #f56c6c;
  font-weight: 500;
}

.actions {
  margin-top: 20px;
  display: flex;
  gap: 10px;
  justify-content: center;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}
</style>
