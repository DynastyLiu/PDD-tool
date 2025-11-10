<template>
  <div class="link-transformer">
    <el-card class="transformer-card">
      <template #header>
        <div class="card-header">
          <h3>推广链接转换器</h3>
          <el-tag type="info">API 10</el-tag>
        </div>
      </template>

      <el-form :model="form" label-width="120px" @submit.prevent="handleTransform">
        <!-- 源链接输入 -->
        <el-form-item label="源链接" required>
          <el-input
            v-model="form.sourceUrl"
            type="textarea"
            :rows="3"
            placeholder="请输入需要转换的拼多多商品链接或推广链接"
            clearable
          />
          <div class="input-help">
            支持拼多多商品链接、进宝长链/短链
          </div>
        </el-form-item>

        <!-- 推广位选择 -->
        <el-form-item label="推广位" required>
          <PromotionPositionSelector
            v-model="form.pid"
            :clearable="true"
            size="default"
          />
        </el-form-item>

        <!-- 高级选项 -->
        <el-form-item>
          <el-collapse v-model="activeCollapse">
            <el-collapse-item title="高级选项" name="advanced">
              <div class="advanced-options">
                <!-- 生成选项 -->
                <el-form-item label="链接类型">
                  <el-checkbox-group v-model="form.linkTypes">
                    <el-checkbox label="generateSchemaUrl">生成Schema链接（APP唤起）</el-checkbox>
                    <el-checkbox label="generateWeAppLongLink">生成小程序长链接</el-checkbox>
                    <el-checkbox label="generateShortLink">生成短链接</el-checkbox>
                  </el-checkbox-group>
                </el-form-item>

                <!-- 自定义参数 -->
                <el-form-item label="自定义参数">
                  <el-input
                    v-model="form.customParameters"
                    type="textarea"
                    :rows="2"
                    placeholder='格式：{"uid":"user123","sid":"context456"}'
                    clearable
                  />
                  <div class="input-help">
                    JSON格式，用于为链接打上自定义标签
                  </div>
                </el-form-item>
              </div>
            </el-collapse-item>
          </el-collapse>
        </el-form-item>

        <!-- 操作按钮 -->
        <el-form-item>
          <el-button
            type="primary"
            :loading="transforming"
            @click="handleTransform"
          >
            转换链接
          </el-button>
          <el-button @click="clearForm">清空</el-button>
          <el-button @click="loadExample">加载示例</el-button>
        </el-form-item>
      </el-form>
    </el-card>

    <!-- 结果展示 -->
    <el-card v-if="transformResult" class="result-card">
      <template #header>
        <div class="card-header">
          <h3>转换结果</h3>
          <el-tag type="success">转换成功</el-tag>
        </div>
      </template>

      <div class="result-content">
        <!-- 各种类型的链接 -->
        <div class="link-group" v-if="transformResult.url">
          <h4>单人团推广链接</h4>
          <el-input
            :value="transformResult.url"
            readonly
            class="link-input"
          >
            <template #append>
              <el-button @click="copyToClipboard(transformResult.url)">复制</el-button>
            </template>
          </el-input>
        </div>

        <div class="link-group" v-if="transformResult.short_url">
          <h4>单人团短链接</h4>
          <el-input
            :value="transformResult.short_url"
            readonly
            class="link-input"
          >
            <template #append>
              <el-button @click="copyToClipboard(transformResult.short_url)">复制</el-button>
            </template>
          </el-input>
        </div>

        <div class="link-group" v-if="transformResult.multi_group_url">
          <h4>多人团推广链接</h4>
          <el-input
            :value="transformResult.multi_group_url"
            readonly
            class="link-input"
          >
            <template #append>
              <el-button @click="copyToClipboard(transformResult.multi_group_url)">复制</el-button>
            </template>
          </el-input>
        </div>

        <div class="link-group" v-if="transformResult.multi_group_short_url">
          <h4>多人团短链接</h4>
          <el-input
            :value="transformResult.multi_group_short_url"
            readonly
            class="link-input"
          >
            <template #append>
              <el-button @click="copyToClipboard(transformResult.multi_group_short_url)">复制</el-button>
            </template>
          </el-input>
        </div>

        <div class="link-group" v-if="transformResult.mobile_url">
          <h4>移动端推广链接</h4>
          <el-input
            :value="transformResult.mobile_url"
            readonly
            class="link-input"
          >
            <template #append>
              <el-button @click="copyToClipboard(transformResult.mobile_url)">复制</el-button>
            </template>
          </el-input>
        </div>

        <div class="link-group" v-if="transformResult.mobile_short_url">
          <h4>移动端短链接</h4>
          <el-input
            :value="transformResult.mobile_short_url"
            readonly
            class="link-input"
          >
            <template #append>
              <el-button @click="copyToClipboard(transformResult.mobile_short_url)">复制</el-button>
            </template>
          </el-input>
        </div>

        <div class="link-group" v-if="transformResult.schema_url">
          <h4>Schema链接（APP唤起）</h4>
          <el-input
            :value="transformResult.schema_url"
            readonly
            class="link-input"
          >
            <template #append>
              <el-button @click="copyToClipboard(transformResult.schema_url)">复制</el-button>
            </template>
          </el-input>
        </div>

        <div class="link-group" v-if="transformResult.weixin_long_link">
          <h4>微信小程序长链接</h4>
          <el-input
            :value="transformResult.weixin_long_link"
            readonly
            class="link-input"
          >
            <template #append>
              <el-button @click="copyToClipboard(transformResult.weixin_long_link)">复制</el-button>
            </template>
          </el-input>
        </div>

        <div class="link-group" v-if="transformResult.weixin_short_link">
          <h4>微信小程序短链接</h4>
          <el-input
            :value="transformResult.weixin_short_link"
            readonly
            class="link-input"
          >
            <template #append>
              <el-button @click="copyToClipboard(transformResult.weixin_short_link)">复制</el-button>
            </template>
          </el-input>
        </div>
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { ref, reactive } from 'vue'
import { ElMessage } from 'element-plus'
import PromotionPositionSelector from './PromotionPositionSelector.vue'

// 响应式数据
const transforming = ref(false)
const activeCollapse = ref([])
const transformResult = ref(null)

// 表单数据
const form = reactive({
  sourceUrl: '',
  pid: 'default_pid',
  linkTypes: ['generateShortLink'],
  customParameters: ''
})

// 转换链接
const handleTransform = async () => {
  if (!form.sourceUrl.trim()) {
    ElMessage.error('请输入源链接')
    return
  }

  if (!form.pid.trim()) {
    ElMessage.error('请输入推广位ID')
    return
  }

  transforming.value = true
  transformResult.value = null

  try {
    // 构建请求参数
    const options = {
      pid: form.pid,
      generateSchemaUrl: form.linkTypes.includes('generateSchemaUrl'),
      generateWeAppLongLink: form.linkTypes.includes('generateWeAppLongLink'),
      generateShortLink: form.linkTypes.includes('generateShortLink')
    }

    if (form.customParameters.trim()) {
      // 验证JSON格式
      try {
        JSON.parse(form.customParameters)
        options.customParameters = form.customParameters
      } catch (e) {
        ElMessage.error('自定义参数格式错误，请输入有效的JSON格式')
        return
      }
    }

    // 调用API 10转链接口
    const result = await window.electronAPI.invoke('pdd_api_generate_transformed_url', {
      sourceUrl: form.sourceUrl,
      ...options
    })

    if (result.success && result.data) {
      // 处理API 10返回的数据
      const responseData = result.data.goods_zs_unit_generate_response || result.data

      transformResult.value = {
        url: responseData.url,
        short_url: responseData.short_url,
        multi_group_url: responseData.multi_group_url,
        multi_group_short_url: responseData.multi_group_short_url,
        mobile_url: responseData.mobile_url,
        mobile_short_url: responseData.mobile_short_url,
        schema_url: responseData.schema_url,
        weixin_long_link: responseData.weixin_long_link,
        weixin_short_link: responseData.weixin_short_link
      }

      ElMessage.success('链接转换成功！')
    } else {
      ElMessage.error(result.error || '链接转换失败')
    }
  } catch (error) {
    console.error('链接转换失败:', error)
    ElMessage.error('链接转换失败，请重试')
  } finally {
    transforming.value = false
  }
}

// 复制到剪贴板
const copyToClipboard = async (text) => {
  try {
    await navigator.clipboard.writeText(text)
    ElMessage.success('链接已复制到剪贴板')
  } catch (error) {
    console.error('复制失败:', error)
    ElMessage.error('复制失败')
  }
}

// 清空表单
const clearForm = () => {
  form.sourceUrl = ''
  form.pid = 'default_pid'
  form.linkTypes = ['generateShortLink']
  form.customParameters = ''
  transformResult.value = null
  activeCollapse.value = []
}

// 加载示例
const loadExample = () => {
  form.sourceUrl = 'https://mobile.yangkeduo.com/goods.html?goods_id=123456789'
  form.pid = 'default_pid'
  form.customParameters = JSON.stringify({
    uid: 'user_' + Date.now(),
    sid: 'link_transformer_demo'
  }, null, 2)
  activeCollapse.value = ['advanced']
  ElMessage.info('已加载示例数据')
}
</script>

<style scoped lang="scss">
.link-transformer {
  max-width: 800px;
  margin: 0 auto;
  padding: 20px;

  .transformer-card {
    margin-bottom: 20px;
  }

  .card-header {
    display: flex;
    justify-content: space-between;
    align-items: center;

    h3 {
      margin: 0;
      color: #303133;
    }
  }

  .input-help {
    font-size: 12px;
    color: #909399;
    margin-top: 4px;
  }

  .advanced-options {
    padding: 16px 0;
  }

  .result-card {
    .result-content {
      .link-group {
        margin-bottom: 20px;

        h4 {
          margin: 0 0 8px 0;
          font-size: 14px;
          color: #606266;
          font-weight: 500;
        }

        .link-input {
          font-family: 'Monaco', 'Menlo', 'Ubuntu Mono', monospace;
        }
      }
    }
  }
}

@media (max-width: 768px) {
  .link-transformer {
    padding: 16px;

    .card-header {
      flex-direction: column;
      gap: 8px;
      align-items: flex-start;
    }
  }
}
</style>