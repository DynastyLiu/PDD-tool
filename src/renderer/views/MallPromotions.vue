<template>
  <div class="mall-promotions">
    <div class="page-header">
      <div class="header-content">
        <h1>🛍️ 商城推广</h1>
        <p class="page-subtitle">拼多多商城频道推广链接生成与管理</p>
      </div>
      <div class="header-actions">
        <el-button type="primary" @click="scrollToGenerator">
          <el-icon><Link /></el-icon>
          立即生成推广链接
        </el-button>
      </div>
    </div>

    <!-- 帮助信息卡片 -->
    <el-card class="help-card">
      <template #header>
        <div class="card-header">
          <span class="help-title">ℹ️ 商城推广指南</span>
        </div>
      </template>

      <div class="help-content">
        <el-row :gutter="24">
          <el-col :span="8">
            <div class="help-item">
              <div class="help-icon">📦</div>
              <div class="help-text">
                <h4>1.9包邮</h4>
                <p>1.9元包邮专区，适合价格敏感用户</p>
              </div>
            </div>
          </el-col>

          <el-col :span="8">
            <div class="help-item">
              <div class="help-icon">🔥</div>
              <div class="help-text">
                <h4>今日爆款</h4>
                <p>今日爆款推荐，高转化率商品</p>
              </div>
            </div>
          </el-col>

          <el-col :span="8">
            <div class="help-item">
              <div class="help-icon">🏷️</div>
              <div class="help-text">
                <h4>品牌清仓</h4>
                <p>品牌清仓专区，高品质商品优惠</p>
              </div>
            </div>
          </el-col>
        </el-row>

        <el-divider />

        <div class="tips-section">
          <h4>💡 使用技巧</h4>
          <ul class="tips-list">
            <li><strong>选择合适的频道：</strong>根据目标用户群体选择合适的商城频道</li>
            <li><strong>自定义参数：</strong>使用自定义参数追踪不同渠道的推广效果</li>
            <li><strong>多格式链接：</strong>生成多种链接格式以适应不同平台需求</li>
            <li><strong>多人团链接：</strong>多人团链接通常有更高的转化率</li>
            <li><strong>小程序推广：</strong>微信小程序链接适合在微信生态内推广</li>
          </ul>
        </div>
      </div>
    </el-card>

    <!-- 商城推广生成器 -->
    <div ref="generatorRef" class="generator-section">
      <MallPromotionGenerator />
    </div>

    <!-- 统计数据卡片 -->
    <el-card v-if="showStats" class="stats-card">
      <template #header>
        <div class="card-header">
          <span class="stats-title">📊 推广统计</span>
          <el-button @click="refreshStats" size="small" :loading="statsLoading">
            <el-icon><Refresh /></el-icon>
            刷新
          </el-button>
        </div>
      </template>

      <el-row :gutter="24">
        <el-col :span="6">
          <div class="stat-item">
            <div class="stat-value">{{ stats.todayLinks || 0 }}</div>
            <div class="stat-label">今日生成链接</div>
          </div>
        </el-col>
        <el-col :span="6">
          <div class="stat-item">
            <div class="stat-value">{{ stats.totalLinks || 0 }}</div>
            <div class="stat-label">总生成链接</div>
          </div>
        </el-col>
        <el-col :span="6">
          <div class="stat-item">
            <div class="stat-value">{{ stats.clicks || 0 }}</div>
            <div class="stat-label">总点击次数</div>
          </div>
        </el-col>
        <el-col :span="6">
          <div class="stat-item">
            <div class="stat-value">{{ stats.conversions || 0 }}</div>
            <div class="stat-label">转化次数</div>
          </div>
        </el-col>
      </el-row>
    </el-card>

    <!-- 最近生成的链接 -->
    <el-card v-if="recentLinks.length > 0" class="recent-links-card">
      <template #header>
        <div class="card-header">
          <span class="recent-title">📋 最近生成的链接</span>
          <div class="header-actions">
            <el-button @click="clearHistory" size="small" type="danger">
              <el-icon><Delete /></el-icon>
              清空历史
            </el-button>
            <el-button @click="exportHistory" size="small">
              <el-icon><Download /></el-icon>
              导出历史
            </el-button>
          </div>
        </div>
      </template>

      <el-table :data="recentLinks" style="width: 100%">
        <el-table-column prop="createTime" label="生成时间" width="180">
          <template #default="scope">
            {{ formatTime(scope.row.createTime) }}
          </template>
        </el-table-column>

        <el-table-column prop="channelName" label="商城频道" width="120">
          <template #default="scope">
            <el-tag
              :color="scope.row.channelColor"
              size="small"
              effect="light"
            >
              {{ scope.row.channelIcon }} {{ scope.row.channelName }}
            </el-tag>
          </template>
        </el-table-column>

        <el-table-column prop="pid" label="推广位" width="150" />

        <el-table-column prop="links" label="链接类型" width="200">
          <template #default="scope">
            <div class="link-types">
              <el-tag v-if="scope.row.hasShortUrl" size="small">短链接</el-tag>
              <el-tag v-if="scope.row.hasMobileUrl" size="small" type="success">移动端</el-tag>
              <el-tag v-if="scope.row.hasSchemaUrl" size="small" type="warning">Schema</el-tag>
              <el-tag v-if="scope.row.hasWeApp" size="small" type="info">小程序</el-tag>
            </div>
          </template>
        </el-table-column>

        <el-table-column label="操作" width="200">
          <template #default="scope">
            <el-button @click="viewDetails(scope.row)" size="small">
              查看详情
            </el-button>
            <el-button @click="copyLinks(scope.row)" size="small" type="primary">
              复制链接
            </el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <!-- 详情对话框 -->
    <el-dialog
      v-model="detailDialogVisible"
      title="推广链接详情"
      width="80%"
      :destroy-on-close="true"
    >
      <div v-if="selectedLink" class="link-details">
        <el-descriptions :column="2" border>
          <el-descriptions-item label="生成时间">
            {{ formatTime(selectedLink.createTime) }}
          </el-descriptions-item>
          <el-descriptions-item label="商城频道">
            <el-tag
              :color="selectedLink.channelColor"
              effect="light"
            >
              {{ selectedLink.channelIcon }} {{ selectedLink.channelName }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="推广位">
            {{ selectedLink.pid }}
          </el-descriptions-item>
          <el-descriptions-item label="搜索关键词">
            {{ selectedLink.keyword || '-' }}
          </el-descriptions-item>
          <el-descriptions-item label="自定义参数">
            {{ selectedLink.customParameters || '-' }}
          </el-descriptions-item>
          <el-descriptions-item label="链接总数">
            {{ selectedLink.totalLinks || 0 }}
          </el-descriptions-item>
        </el-descriptions>

        <div class="links-section">
          <h4>生成的链接</h4>
          <div class="links-grid">
            <div v-for="(link, index) in selectedLink.generatedLinks" :key="index" class="link-card">
              <div class="link-type">{{ link.type }}</div>
              <div class="link-content">
                <el-input
                  :value="link.url"
                  readonly
                  size="small"
                >
                  <template #append>
                    <el-button @click="copyToClipboard(link.url)" size="small">
                      复制
                    </el-button>
                  </template>
                </el-input>
              </div>
            </div>
          </div>
        </div>
      </div>
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Link, Refresh, Delete, Download } from '@element-plus/icons-vue'
import MallPromotionGenerator from '../components/MallPromotionGenerator.vue'
import { getChannelInfo } from '../constants/mallChannels.js'

// 响应式数据
const generatorRef = ref()
const detailDialogVisible = ref(false)
const selectedLink = ref(null)
const showStats = ref(false)
const statsLoading = ref(false)
const recentLinks = ref([])

// 统计数据
const stats = reactive({
  todayLinks: 0,
  totalLinks: 0,
  clicks: 0,
  conversions: 0
})

// 滚动到生成器
function scrollToGenerator() {
  if (generatorRef.value) {
    generatorRef.value.scrollIntoView({ behavior: 'smooth' })
  }
}

// 刷新统计数据
async function refreshStats() {
  statsLoading.value = true
  try {
    // 这里可以调用API获取真实的统计数据
    // const response = await window.ipc.invoke('pdd_api_get_mall_stats')

    // 模拟数据
    await new Promise(resolve => setTimeout(resolve, 1000))
    stats.todayLinks = Math.floor(Math.random() * 50) + 10
    stats.totalLinks = Math.floor(Math.random() * 500) + 100
    stats.clicks = Math.floor(Math.random() * 2000) + 500
    stats.conversions = Math.floor(Math.random() * 100) + 20

    showStats.value = true
  } catch (error) {
    console.error('获取统计数据失败:', error)
    ElMessage.error('获取统计数据失败')
  } finally {
    statsLoading.value = false
  }
}

// 清空历史记录
async function clearHistory() {
  try {
    await ElMessageBox.confirm(
      '确定要清空所有历史记录吗？此操作不可撤销。',
      '确认清空',
      {
        confirmButtonText: '确定',
        cancelButtonText: '取消',
        type: 'warning'
      }
    )

    recentLinks.value = []
    localStorage.removeItem('mall_promotion_history')
    ElMessage.success('历史记录已清空')
  } catch {
    // 用户取消操作
  }
}

// 导出历史记录
async function exportHistory() {
  try {
    if (recentLinks.value.length === 0) {
      ElMessage.warning('暂无历史记录可导出')
      return
    }

    const csvContent = generateCSV(recentLinks.value)
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const link = document.createElement('a')
    const url = URL.createObjectURL(blob)
    link.setAttribute('href', url)
    link.setAttribute('download', `mall_promotion_history_${new Date().toISOString().split('T')[0]}.csv`)
    link.style.visibility = 'hidden'
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)

    ElMessage.success('历史记录已导出')
  } catch (error) {
    console.error('导出失败:', error)
    ElMessage.error('导出失败')
  }
}

// 生成CSV内容
function generateCSV(data) {
  const headers = ['生成时间', '商城频道', '推广位', '搜索关键词', '链接总数', '链接类型']
  const rows = data.map(item => [
    formatTime(item.createTime),
    item.channelName,
    item.pid,
    item.keyword || '',
    item.totalLinks || 0,
    getLinkTypesText(item)
  ])

  return [headers, ...rows].map(row => row.join(',')).join('\n')
}

// 获取链接类型文本
function getLinkTypesText(item) {
  const types = []
  if (item.hasShortUrl) types.push('短链接')
  if (item.hasMobileUrl) types.push('移动端')
  if (item.hasSchemaUrl) types.push('Schema')
  if (item.hasWeApp) types.push('小程序')
  return types.join(';')
}

// 查看详情
function viewDetails(link) {
  selectedLink.value = link
  detailDialogVisible.value = true
}

// 复制链接
async function copyLinks(link) {
  try {
    const allUrls = link.generatedLinks?.map(item => item.url).filter(Boolean) || []
    if (allUrls.length === 0) {
      ElMessage.warning('没有可复制的链接')
      return
    }

    const text = allUrls.join('\n')
    await navigator.clipboard.writeText(text)
    ElMessage.success('所有链接已复制到剪贴板')
  } catch (error) {
    console.error('复制失败:', error)
    ElMessage.error('复制失败')
  }
}

// 复制到剪贴板
async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text)
    ElMessage.success('已复制到剪贴板')
  } catch (error) {
    console.error('复制失败:', error)
    ElMessage.error('复制失败')
  }
}

// 格式化时间
function formatTime(timestamp) {
  if (!timestamp) return '-'
  return new Date(timestamp).toLocaleString('zh-CN')
}

// 加载历史记录
function loadHistory() {
  try {
    const history = localStorage.getItem('mall_promotion_history')
    if (history) {
      recentLinks.value = JSON.parse(history)
    }
  } catch (error) {
    console.error('加载历史记录失败:', error)
  }
}

// 保存到历史记录
function saveToHistory(linkData) {
  try {
    const history = [...recentLinks.value]
    history.unshift(linkData)

    // 只保留最近50条记录
    if (history.length > 50) {
      history.splice(50)
    }

    recentLinks.value = history
    localStorage.setItem('mall_promotion_history', JSON.stringify(history))
  } catch (error) {
    console.error('保存历史记录失败:', error)
  }
}

// 监听推广链接生成事件
function setupEventListeners() {
  // 这里可以监听来自MallPromotionGenerator组件的事件
  // 例如：window.addEventListener('mall-link-generated', handleLinkGenerated)
}

// 组件挂载
onMounted(() => {
  loadHistory()
  setupEventListeners()
})
</script>

<style scoped>
.mall-promotions {
  padding: 20px;
  background-color: #f5f7fa;
  min-height: 100vh;
}

.page-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 24px;
  padding: 24px;
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 12px 0 rgba(0, 0, 0, 0.1);
}

.header-content h1 {
  font-size: 28px;
  font-weight: bold;
  color: #303133;
  margin: 0 0 8px 0;
}

.page-subtitle {
  font-size: 16px;
  color: #606266;
  margin: 0;
}

.help-card,
.stats-card,
.recent-links-card {
  margin-bottom: 24px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.help-title,
.stats-title,
.recent-title {
  font-weight: 600;
  color: #303133;
}

.help-content {
  color: #606266;
}

.help-item {
  display: flex;
  align-items: flex-start;
  padding: 16px;
  background: #fafafa;
  border-radius: 8px;
  height: 100%;
}

.help-icon {
  font-size: 32px;
  margin-right: 16px;
  margin-top: 4px;
}

.help-text h4 {
  margin: 0 0 8px 0;
  font-size: 16px;
  font-weight: 600;
  color: #303133;
}

.help-text p {
  margin: 0;
  font-size: 14px;
  line-height: 1.5;
}

.tips-section h4 {
  margin: 0 0 12px 0;
  font-size: 16px;
  font-weight: 600;
  color: #303133;
}

.tips-list {
  margin: 0;
  padding-left: 20px;
}

.tips-list li {
  margin-bottom: 8px;
  line-height: 1.5;
}

.generator-section {
  margin-bottom: 24px;
}

.stat-item {
  text-align: center;
  padding: 20px;
  background: #fafafa;
  border-radius: 8px;
}

.stat-value {
  font-size: 32px;
  font-weight: bold;
  color: #409EFF;
  margin-bottom: 8px;
}

.stat-label {
  font-size: 14px;
  color: #606266;
}

.link-types {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.link-details {
  max-height: 60vh;
  overflow-y: auto;
}

.links-section {
  margin-top: 24px;
}

.links-section h4 {
  margin: 0 0 16px 0;
  font-size: 16px;
  font-weight: 600;
  color: #303133;
}

.links-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
  gap: 16px;
}

.link-card {
  padding: 16px;
  background: #fafafa;
  border-radius: 8px;
  border: 1px solid #e4e7ed;
}

.link-type {
  font-weight: 500;
  color: #606266;
  margin-bottom: 8px;
}

.link-content {
  margin-top: 8px;
}

.header-actions {
  display: flex;
  gap: 12px;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .mall-promotions {
    padding: 16px;
  }

  .page-header {
    flex-direction: column;
    align-items: flex-start;
    gap: 16px;
    padding: 20px;
  }

  .header-content h1 {
    font-size: 24px;
  }

  .page-subtitle {
    font-size: 14px;
  }

  .help-item {
    flex-direction: column;
    text-align: center;
  }

  .help-icon {
    margin-right: 0;
    margin-bottom: 12px;
  }

  .links-grid {
    grid-template-columns: 1fr;
  }

  .header-actions {
    flex-direction: column;
    width: 100%;
  }

  .header-actions .el-button {
    width: 100%;
  }
}
</style>