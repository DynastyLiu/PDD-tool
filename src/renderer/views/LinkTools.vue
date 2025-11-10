<template>
  <div class="link-tools">
    <div class="tools-header">
      <h2>链接工具</h2>
      <p class="tools-subtitle">推广链接转换和管理工具</p>
    </div>

    <!-- 工具选项卡 -->
    <el-tabs v-model="activeTab" class="tools-tabs">
      <el-tab-pane label="链接转换器" name="transformer">
        <LinkTransformer />
      </el-tab-pane>

      <el-tab-pane label="商城推广" name="mall-promotion">
        <MallPromotionGenerator />
      </el-tab-pane>

      <el-tab-pane label="批量转换" name="batch">
        <div class="batch-transformer">
          <el-card>
            <template #header>
              <h3>批量链接转换</h3>
            </template>
            <p>批量转换多个链接功能开发中...</p>
          </el-card>
        </div>
      </el-tab-pane>

      <el-tab-pane label="链接管理" name="management">
        <div class="link-management">
          <el-card>
            <template #header>
              <h3>链接管理</h3>
            </template>
            <p>链接管理功能开发中...</p>
          </el-card>
        </div>
      </el-tab-pane>
    </el-tabs>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import LinkTransformer from '../components/LinkTransformer.vue'
import MallPromotionGenerator from '../components/MallPromotionGenerator.vue'

const activeTab = ref('transformer')
</script>

<style scoped lang="scss">
.link-tools {
  padding: 20px;
  background-color: #f5f7fa;
  min-height: 100vh;

  .tools-header {
    margin-bottom: 24px;

    h2 {
      font-size: 24px;
      font-weight: bold;
      color: #303133;
      margin: 0 0 8px 0;
    }

    .tools-subtitle {
      font-size: 14px;
      color: #606266;
      margin: 0;
    }
  }

  .tools-tabs {
    .batch-transformer,
    .link-management {
      padding: 20px;
      text-align: center;
      color: #909399;
    }
  }
}

@media (max-width: 768px) {
  .link-tools {
    padding: 16px;
  }
}
</style>