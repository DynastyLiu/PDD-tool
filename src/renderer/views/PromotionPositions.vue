<template>
  <div class="promotion-positions">
    <div class="page-header">
      <div class="header-content">
        <h2 class="page-title">推广位管理</h2>
        <p class="page-subtitle">创建和管理多多进宝推广位</p>
      </div>
      <div class="header-actions">
        <el-button @click="refreshData" :loading="loading">
          <el-icon><Refresh /></el-icon>
          刷新数据
        </el-button>
      </div>
    </div>

    <!-- 推广位管理器 -->
    <PromotionPositionManager />

    <!-- 使用说明 -->
    <el-card class="help-card" style="margin-top: 20px;">
      <template #header>
        <h3>使用说明</h3>
      </template>

      <div class="help-content">
        <el-row :gutter="20">
          <el-col :span="12">
            <div class="help-section">
              <h4>什么是推广位？</h4>
              <p>
                推广位是多多进宝推广的唯一标识，用于统计不同渠道的推广效果。
                每个推广位对应一个唯一的PID，可以在创建推广链接时使用。
              </p>
            </div>
          </el-col>

          <el-col :span="12">
            <div class="help-section">
              <h4>创建推广位说明</h4>
              <ul>
                <li>支持单个创建和批量创建</li>
                <li>每个推广位需要一个唯一的名称</li>
                <li>批量创建时，每个名称可生成多个推广位</li>
                <li>可以设置媒体ID进行细分管理</li>
              </ul>
            </div>
          </el-col>
        </el-row>

        <el-row :gutter="20" style="margin-top: 20px;">
          <el-col :span="12">
            <div class="help-section">
              <h4>推广位使用</h4>
              <ul>
                <li>复制推广位ID用于创建推广链接</li>
                <li>设置默认推广位简化操作</li>
                <li>在不同推广渠道使用不同推广位</li>
                <li>通过推广位名称识别不同渠道来源</li>
              </ul>
            </div>
          </el-col>

          <el-col :span="12">
            <div class="help-section">
              <h4>注意事项</h4>
              <ul>
                <li>推广位创建后无法修改</li>
                <li>建议按渠道类型命名推广位</li>
                <li>定期查看推广位使用情况</li>
                <li>合理分配推广位避免浪费</li>
              </ul>
            </div>
          </el-col>
        </el-row>
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { Refresh } from '@element-plus/icons-vue'
import PromotionPositionManager from '../components/PromotionPositionManager.vue'

const loading = ref(false)

const refreshData = () => {
  // 触发推广位管理器刷新数据
  window.dispatchEvent(new CustomEvent('refresh-promotion-positions'))
}
</script>

<style scoped lang="scss">
.promotion-positions {
  padding: 20px;
  background-color: #f5f7fa;
  min-height: 100vh;

  .page-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 20px;

    .header-content {
      .page-title {
        font-size: 24px;
        font-weight: bold;
        color: #303133;
        margin: 0 0 8px 0;
      }

      .page-subtitle {
        font-size: 14px;
        color: #606266;
        margin: 0;
      }
    }

    .header-actions {
      display: flex;
      gap: 12px;
    }
  }

  .help-card {
    h3 {
      margin: 0;
      color: #303133;
    }

    .help-content {
      .help-section {
        h4 {
          font-size: 16px;
          color: #606266;
          margin: 0 0 8px 0;
        }

        p {
          font-size: 14px;
          color: #909399;
          line-height: 1.6;
          margin: 0 0 12px 0;
        }

        ul {
          margin: 0;
          padding-left: 20px;

          li {
            font-size: 14px;
            color: #909399;
            line-height: 1.6;
            margin-bottom: 4px;
          }
        }
      }
    }
  }
}

@media (max-width: 768px) {
  .promotion-positions {
    padding: 16px;

    .page-header {
      flex-direction: column;
      gap: 16px;
      align-items: stretch;
    }
  }
}
</style>