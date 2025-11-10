<template>
  <div class="mall-promotion-generator">
    <el-card class="generator-card">
      <template #header>
        <div class="card-header">
          <span class="title">🛍️ 商城推广链接生成器</span>
          <el-button
            type="primary"
            :icon="Link"
            @click="generateLinks"
            :loading="generating"
            size="default"
          >
            {{ generating ? '生成中...' : '生成推广链接' }}
          </el-button>
        </div>
      </template>

      <el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-width="120px"
        @submit.prevent="generateLinks"
      >
        <!-- 频道类型选择 -->
        <el-form-item label="商城频道" prop="channelType">
          <el-select
            v-model="form.channelType"
            placeholder="请选择商城频道"
            size="default"
            style="width: 100%"
          >
            <el-option
              v-for="channel in channelOptions"
              :key="channel.value"
              :label="channel.label"
              :value="channel.value"
            >
              <div class="channel-option">
                <span class="channel-icon">{{ channel.icon }}</span>
                <div class="channel-info">
                  <span class="channel-name">{{ channel.label }}</span>
                  <span class="channel-desc">{{ channel.description }}</span>
                </div>
                <el-tag
                  :color="channel.color"
                  size="small"
                  effect="light"
                >
                  {{ channel.tag }}
                </el-tag>
              </div>
            </el-option>
          </el-select>
        </el-form-item>

        <!-- 推广位选择 -->
        <el-form-item label="推广位" prop="pid">
          <PromotionPositionSelector
            v-model="form.pid"
            :clearable="false"
            size="default"
            @change="handlePidChange"
          />
        </el-form-item>

        <!-- 搜索关键词 -->
        <el-form-item label="搜索关键词">
          <el-input
            v-model="form.keyword"
            placeholder="可选，用于搜索特定商品"
            clearable
            size="default"
          >
            <template #prefix>
              <el-icon><Search /></el-icon>
            </template>
          </el-input>
        </el-form-item>

        <!-- 链接选项 -->
        <el-form-item label="链接选项">
          <div class="link-options">
            <el-checkbox v-model="form.generateShortUrl">
              生成短链接
            </el-checkbox>
            <el-checkbox v-model="form.generateSchemaUrl">
              生成Schema链接（APP唤醒）
            </el-checkbox>
            <el-checkbox v-model="form.generateWeApp">
              生成小程序链接
            </el-checkbox>
            <el-checkbox v-model="form.generateMobile">
              生成移动端链接
            </el-checkbox>
            <el-checkbox v-model="form.multiGroup">
              多人团链接
            </el-checkbox>
          </div>
        </el-form-item>

        <!-- 自定义参数 -->
        <el-form-item label="自定义参数">
          <el-input
            v-model="form.customParametersText"
            type="textarea"
            :rows="3"
            placeholder='可选，JSON格式：{"uid":"用户标识","sid":"会话ID"}'
          />
          <div class="form-help">
            支持JSON格式自定义参数，用于追踪推广来源
          </div>
        </el-form-item>

        <!-- 快速预设 -->
        <el-form-item label="快速预设">
          <div class="preset-buttons">
            <el-button
              v-for="(preset, key) in presets"
              :key="key"
              size="small"
              @click="applyPreset(preset)"
              :type="isPresetActive(preset) ? 'primary' : 'default'"
            >
              {{ getPresetName(key) }}
            </el-button>
          </div>
        </el-form-item>
      </el-form>
    </el-card>

    <!-- 生成结果 -->
    <el-card v-if="result" class="result-card">
      <template #header>
        <div class="card-header">
          <span class="title">📊 生成结果</span>
          <div class="result-stats">
            <el-tag type="success" size="small">
              总数: {{ result.total || 0 }}
            </el-tag>
            <el-button
              size="small"
              @click="copyAllLinks"
              :icon="CopyDocument"
            >
              复制所有链接
            </el-button>
          </div>
        </div>
      </template>

      <div v-if="result.url_list && result.url_list.length > 0">
        <div
          v-for="(urlData, index) in result.url_list"
          :key="index"
          class="url-item"
        >
          <el-divider v-if="index > 0" />
          <div class="url-header">
            <span class="url-index">链接 {{ index + 1 }}</span>
            <el-tag v-if="urlData.sign" type="info" size="small">
              CPS: {{ urlData.sign }}
            </el-tag>
          </div>

          <!-- 基础链接 -->
          <div class="link-group">
            <div class="link-title">基础链接</div>
            <div class="link-list">
              <div v-if="urlData.url" class="link-item">
                <span class="link-label">H5链接:</span>
                <el-input
                  :value="urlData.url"
                  readonly
                  size="small"
                >
                  <template #append>
                    <el-button @click="copyToClipboard(urlData.url)" size="small">
                      复制
                    </el-button>
                  </template>
                </el-input>
              </div>
              <div v-if="urlData.short_url" class="link-item">
                <span class="link-label">短链接:</span>
                <el-input
                  :value="urlData.short_url"
                  readonly
                  size="small"
                >
                  <template #append>
                    <el-button @click="copyToClipboard(urlData.short_url)" size="small">
                      复制
                    </el-button>
                  </template>
                </el-input>
              </div>
            </div>
          </div>

          <!-- 移动端链接 -->
          <div v-if="form.generateMobile && urlData.mobile_url" class="link-group">
            <div class="link-title">移动端链接</div>
            <div class="link-list">
              <div v-if="urlData.mobile_url" class="link-item">
                <span class="link-label">APP链接:</span>
                <el-input
                  :value="urlData.mobile_url"
                  readonly
                  size="small"
                >
                  <template #append>
                    <el-button @click="copyToClipboard(urlData.mobile_url)" size="small">
                      复制
                    </el-button>
                  </template>
                </el-input>
              </div>
              <div v-if="urlData.mobile_short_url" class="link-item">
                <span class="link-label">APP短链:</span>
                <el-input
                  :value="urlData.mobile_short_url"
                  readonly
                  size="small"
                >
                  <template #append>
                    <el-button @click="copyToClipboard(urlData.mobile_short_url)" size="small">
                      复制
                    </el-button>
                  </template>
                </el-input>
              </div>
            </div>
          </div>

          <!-- Schema链接 -->
          <div v-if="form.generateSchemaUrl && urlData.schema_url" class="link-group">
            <div class="link-title">Schema链接</div>
            <div class="link-list">
              <div class="link-item">
                <span class="link-label">唤醒链接:</span>
                <el-input
                  :value="urlData.schema_url"
                  readonly
                  size="small"
                >
                  <template #append>
                    <el-button @click="copyToClipboard(urlData.schema_url)" size="small">
                      复制
                    </el-button>
                  </template>
                </el-input>
              </div>
            </div>
          </div>

          <!-- 多人团链接 -->
          <div v-if="form.multiGroup && urlData.multi_group_url" class="link-group">
            <div class="link-title">多人团链接</div>
            <div class="link-list">
              <div v-if="urlData.multi_group_url" class="link-item">
                <span class="link-label">团长链接:</span>
                <el-input
                  :value="urlData.multi_group_url"
                  readonly
                  size="small"
                >
                  <template #append>
                    <el-button @click="copyToClipboard(urlData.multi_group_url)" size="small">
                      复制
                    </el-button>
                  </template>
                </el-input>
              </div>
              <div v-if="urlData.multi_group_short_url" class="link-item">
                <span class="link-label">团长短链:</span>
                <el-input
                  :value="urlData.multi_group_short_url"
                  readonly
                  size="small"
                >
                  <template #append>
                    <el-button @click="copyToClipboard(urlData.multi_group_short_url)" size="small">
                      复制
                    </el-button>
                  </template>
                </el-input>
              </div>
            </div>
          </div>

          <!-- 小程序信息 -->
          <div v-if="form.generateWeApp && urlData.we_app_info" class="link-group">
            <div class="link-title">小程序信息</div>
            <div class="weapp-info">
              <div class="weapp-detail">
                <span class="detail-label">小程序名称:</span>
                <span class="detail-value">{{ urlData.we_app_info.title || '-' }}</span>
              </div>
              <div class="weapp-detail">
                <span class="detail-label">描述:</span>
                <span class="detail-value">{{ urlData.we_app_info.desc || '-' }}</span>
              </div>
              <div class="weapp-detail">
                <span class="detail-label">用户名:</span>
                <span class="detail-value">{{ urlData.we_app_info.user_name || '-' }}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <el-empty v-else description="未生成推广链接" />
    </el-card>
  </div>
</template>

<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { Link, Search, CopyDocument } from '@element-plus/icons-vue'
import PromotionPositionSelector from './PromotionPositionSelector.vue'
import {
  getChannelTypeOptions,
  getChannelInfo,
  MALL_PROMOTION_PRESETS
} from '../constants/mallChannels.js'

// 响应式数据
const formRef = ref()
const generating = ref(false)
const result = ref(null)

// 表单数据
const form = reactive({
  channelType: 0, // 默认1.9包邮
  pid: '',
  keyword: '',
  generateShortUrl: true,
  generateSchemaUrl: false,
  generateWeApp: false,
  generateMobile: false,
  multiGroup: false,
  customParametersText: ''
})

// 频道选项
const channelOptions = computed(() => getChannelTypeOptions())

// 预设选项
const presets = computed(() => MALL_PROMOTION_PRESETS)

// 表单验证规则
const rules = {
  channelType: [
    { required: true, message: '请选择商城频道', trigger: 'change' }
  ],
  pid: [
    { required: true, message: '请选择推广位', trigger: 'change' }
  ]
}

// 预设名称映射
const presetNames = {
  BASIC: '基础',
  MOBILE: '移动端',
  MINI_PROGRAM: '小程序',
  FULL_FEATURE: '全功能'
}

// 获取预设名称
function getPresetName(key) {
  return presetNames[key] || key
}

// 应用预设
function applyPreset(preset) {
  Object.keys(preset).forEach(key => {
    if (form.hasOwnProperty(key)) {
      form[key] = preset[key]
    }
  })
}

// 检查预设是否激活
function isPresetActive(preset) {
  return Object.keys(preset).every(key => {
    return !form.hasOwnProperty(key) || form[key] === preset[key]
  })
}

// 处理推广位变更
function handlePidChange(value) {
  console.log('推广位已变更:', value)
}

// 生成推广链接
async function generateLinks() {
  try {
    // 表单验证
    const valid = await formRef.value.validate()
    if (!valid) return

    generating.value = true
    result.value = null

    // 构建推广位列表
    const pIdList = [form.pid]

    // 构建自定义参数
    let customParameters = null
    if (form.customParametersText.trim()) {
      try {
        customParameters = JSON.parse(form.customParametersText)
        if (typeof customParameters !== 'object') {
          throw new Error('自定义参数必须是JSON对象格式')
        }
      } catch (error) {
        ElMessage.error('自定义参数格式错误: ' + error.message)
        return
      }
    }

    // 构建请求参数
    const params = {
      pIdList: pIdList,
      channelType: form.channelType,
      keyword: form.keyword || undefined,
      generateShortUrl: form.generateShortUrl,
      generateSchemaUrl: form.generateSchemaUrl,
      generateWeApp: form.generateWeApp,
      generateMobile: form.generateMobile,
      multiGroup: form.multiGroup,
      customParameters: customParameters ? JSON.stringify(customParameters) : undefined
    }

    console.log('生成商城推广链接参数:', params)

    // 调用API
    const response = await window.ipc.invoke('pdd_api_generate_mall_promotion_url', params)

    if (response.success) {
      result.value = response.data
      ElMessage.success('推广链接生成成功！')

      // 滚动到结果区域
      setTimeout(() => {
        const resultCard = document.querySelector('.result-card')
        if (resultCard) {
          resultCard.scrollIntoView({ behavior: 'smooth' })
        }
      }, 100)
    } else {
      ElMessage.error('生成失败: ' + response.error)
    }
  } catch (error) {
    console.error('生成推广链接失败:', error)
    ElMessage.error('生成失败: ' + error.message)
  } finally {
    generating.value = false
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

// 复制所有链接
async function copyAllLinks() {
  try {
    const allLinks = []

    result.value.url_list.forEach((urlData, index) => {
      allLinks.push(`=== 链接 ${index + 1} ===`)

      if (urlData.url) allLinks.push(`H5链接: ${urlData.url}`)
      if (urlData.short_url) allLinks.push(`短链接: ${urlData.short_url}`)
      if (urlData.mobile_url) allLinks.push(`APP链接: ${urlData.mobile_url}`)
      if (urlData.mobile_short_url) allLinks.push(`APP短链: ${urlData.mobile_short_url}`)
      if (urlData.schema_url) allLinks.push(`Schema链接: ${urlData.schema_url}`)
      if (urlData.multi_group_url) allLinks.push(`多人团链接: ${urlData.multi_group_url}`)
      if (urlData.multi_group_short_url) allLinks.push(`多人团短链: ${urlData.multi_group_short_url}`)

      allLinks.push('')
    })

    const text = allLinks.join('\n')
    await navigator.clipboard.writeText(text)
    ElMessage.success('所有链接已复制到剪贴板')
  } catch (error) {
    console.error('复制失败:', error)
    ElMessage.error('复制失败')
  }
}

// 组件挂载
onMounted(() => {
  console.log('商城推广链接生成器已加载')
})
</script>

<style scoped>
.mall-promotion-generator {
  max-width: 1200px;
  margin: 0 auto;
  padding: 20px;
}

.generator-card,
.result-card {
  margin-bottom: 20px;
}

.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.title {
  font-size: 18px;
  font-weight: 600;
  color: #303133;
}

.channel-option {
  display: flex;
  align-items: center;
  width: 100%;
}

.channel-icon {
  font-size: 20px;
  margin-right: 12px;
}

.channel-info {
  flex: 1;
  display: flex;
  flex-direction: column;
}

.channel-name {
  font-weight: 500;
  color: #303133;
}

.channel-desc {
  font-size: 12px;
  color: #909399;
  margin-top: 2px;
}

.link-options {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
}

.form-help {
  font-size: 12px;
  color: #909399;
  margin-top: 4px;
}

.preset-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.url-item {
  margin-bottom: 20px;
}

.url-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 12px;
}

.url-index {
  font-weight: 500;
  color: #303133;
}

.link-group {
  margin-bottom: 16px;
}

.link-title {
  font-weight: 500;
  color: #606266;
  margin-bottom: 8px;
  font-size: 14px;
}

.link-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.link-item {
  display: flex;
  align-items: center;
  gap: 12px;
}

.link-label {
  min-width: 80px;
  font-size: 13px;
  color: #606266;
}

.weapp-info {
  background: #f8f9fa;
  padding: 12px;
  border-radius: 4px;
  border: 1px solid #e9ecef;
}

.weapp-detail {
  display: flex;
  margin-bottom: 8px;
}

.weapp-detail:last-child {
  margin-bottom: 0;
}

.detail-label {
  min-width: 100px;
  font-weight: 500;
  color: #606266;
}

.detail-value {
  color: #303133;
  flex: 1;
}

.result-stats {
  display: flex;
  align-items: center;
  gap: 12px;
}

/* 响应式设计 */
@media (max-width: 768px) {
  .mall-promotion-generator {
    padding: 16px;
  }

  .link-options {
    flex-direction: column;
    gap: 12px;
  }

  .preset-buttons {
    flex-direction: column;
  }

  .link-item {
    flex-direction: column;
    align-items: flex-start;
    gap: 8px;
  }

  .link-label {
    min-width: auto;
  }
}
</style>