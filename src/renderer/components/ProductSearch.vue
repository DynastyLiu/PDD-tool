<template>
  <div class="product-search">
    <div class="search-header">
      <div class="search-input-wrapper">
        <el-input
          v-model="searchKeyword"
          placeholder="搜索商品名称、商品ID或拼多多链接"
          clearable
          @keyup.enter="handleSearch"
          @input="onInput"
          class="search-input"
        >
          <template #suffix>
            <el-button
              type="primary"
              :loading="loading"
              @click="handleSearch"
              class="search-button"
            >
              <el-icon><Search /></el-icon>
              搜索
            </el-button>
          </template>
        </el-input>
      </div>

      <!-- 快速筛选标签 -->
      <div class="quick-filters">
        <el-tag
          v-for="tag in quickFilterTags"
          :key="tag.value"
          :type="selectedQuickFilter === tag.value ? 'primary' : 'info'"
          :effect="selectedQuickFilter === tag.value ? 'dark' : 'plain'"
          @click="handleQuickFilter(tag.value)"
          class="filter-tag"
        >
          {{ tag.label }}
        </el-tag>
      </div>
    </div>

    <!-- 高级筛选器 -->
    <div v-if="showAdvancedFilters" class="advanced-filters">
      <el-collapse v-model="activeCollapse">
        <el-collapse-item title="高级筛选" name="filters">
          <div class="filters-grid">
            <!-- 价格范围 -->
            <div class="filter-item">
              <label>价格范围:</label>
              <div class="price-range">
                <el-input-number
                  v-model="filters.priceMin"
                  placeholder="最低价"
                  :min="0"
                  :step="0.01"
                  size="small"
                />
                <span class="separator">-</span>
                <el-input-number
                  v-model="filters.priceMax"
                  placeholder="最高价"
                  :min="0"
                  :step="0.01"
                  size="small"
                />
              </div>
            </div>

            <!-- 商品类别 -->
            <div class="filter-item">
              <label>商品类别:</label>
              <el-select
                v-model="filters.category"
                placeholder="选择类别"
                clearable
                size="small"
                class="filter-select"
              >
                <el-option
                  v-for="cat in categories"
                  :key="cat.id"
                  :label="cat.name"
                  :value="cat.id"
                />
              </el-select>
            </div>

            <!-- 店铺类型 -->
            <div class="filter-item">
              <label>店铺类型:</label>
              <el-select
                v-model="filters.merchantType"
                placeholder="选择类型"
                clearable
                size="small"
                class="filter-select"
              >
                <el-option label="个人" :value="1" />
                <el-option label="企业" :value="2" />
                <el-option label="旗舰店" :value="3" />
                <el-option label="专卖店" :value="4" />
                <el-option label="专营店" :value="5" />
                <el-option label="普通店" :value="6" />
              </el-select>
            </div>

            <!-- 品牌商品 -->
            <div class="filter-item">
              <label>品牌商品:</label>
              <el-switch
                v-model="filters.isBrandGoods"
                size="small"
              />
            </div>

            <!-- 优惠券筛选 -->
            <div class="filter-item">
              <label>优惠券:</label>
              <el-switch
                v-model="filters.withCoupon"
                size="small"
              />
            </div>
          </div>

          <div class="filter-actions">
            <el-button type="primary" @click="handleAdvancedSearch" :loading="loading">
              应用筛选
            </el-button>
            <el-button @click="resetFilters">
              重置
            </el-button>
          </div>
        </el-collapse-item>
      </el-collapse>
    </div>

    <!-- 搜索历史 -->
    <div v-if="searchHistory.length > 0 && !searchKeyword" class="search-history">
      <div class="history-header">
        <span>搜索历史</span>
        <el-link type="primary" @click="clearHistory" :underline="false">
          清空
        </el-link>
      </div>
      <div class="history-list">
        <el-tag
          v-for="item in searchHistory"
          :key="item"
          @click="selectHistory(item)"
          @close="removeHistory(item)"
          closable
          class="history-item"
        >
          {{ item }}
        </el-tag>
      </div>
    </div>

    <!-- 推荐搜索 -->
    <div v-if="recommendedSearches.length > 0 && !searchKeyword" class="recommended-searches">
      <div class="recommend-header">
        <span>推荐搜索</span>
      </div>
      <div class="recommend-list">
        <el-tag
          v-for="item in recommendedSearches"
          :key="item"
          @click="selectRecommend(item)"
          class="recommend-item"
        >
          🔥 {{ item }}
        </el-tag>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, reactive, computed, watch, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { Search } from '@element-plus/icons-vue'

const props = defineProps({
  // 是否显示高级筛选
  showAdvancedFilters: {
    type: Boolean,
    default: true
  },
  // 初始搜索关键词
  initialKeyword: {
    type: String,
    default: ''
  },
  // 搜索回调函数
  onSearch: {
    type: Function,
    default: () => {}
  }
})

const emit = defineEmits(['search', 'filter-change'])

// 响应式数据
const loading = ref(false)
const searchKeyword = ref(props.initialKeyword)
const selectedQuickFilter = ref('')
const activeCollapse = ref([''])

// 搜索历史
const searchHistory = ref([])

// 推荐搜索
const recommendedSearches = ref([
  '手机',
  '零食',
  '美妆',
  '家居',
  '服装',
  '数码',
  '母婴',
  '运动'
])

// 快速筛选标签
const quickFilterTags = ref([
  { label: '热门商品', value: 'hot' },
  { label: '高佣金', value: 'high-commission' },
  { label: '大额优惠券', value: 'big-coupon' },
  { label: '品牌好货', value: 'brand' },
  { label: '秒杀商品', value: 'flash-sale' },
  { label: '百亿补贴', value: 'subsidy' }
])

// 筛选条件
const filters = reactive({
  priceMin: null,
  priceMax: null,
  category: null,
  merchantType: null,
  isBrandGoods: false,
  withCoupon: false
})

// 商品类别（示例数据）
const categories = ref([
  { id: 1, name: '手机数码' },
  { id: 2, name: '服装鞋包' },
  { id: 3, name: '家居日用' },
  { id: 4, name: '美妆个护' },
  { id: 5, name: '食品饮料' },
  { id: 6, name: '运动户外' },
  { id: 7, name: '母婴用品' },
  { id: 8, name: '图书音像' }
])

// 监听搜索关键词变化
watch(searchKeyword, (newValue) => {
  emit('filter-change', { keyword: newValue })
})

// 输入事件处理
const onInput = (value) => {
  if (value.trim()) {
    // 可以在这里实现自动完成或搜索建议
  }
}

// 搜索处理
const handleSearch = async () => {
  if (!searchKeyword.value.trim()) {
    ElMessage.warning('请输入搜索关键词')
    return
  }

  loading.value = true
  addToHistory(searchKeyword.value.trim())

  try {
    const searchParams = {
      keyword: searchKeyword.value.trim(),
      page: 1,
      pageSize: 20,
      sortType: 6 // 按销量降序
    }

    // 应用快速筛选
    if (selectedQuickFilter.value) {
      applyQuickFilter(searchParams)
    }

    // 发送搜索事件
    emit('search', searchParams)
  } catch (error) {
    ElMessage.error('搜索失败，请重试')
    console.error('搜索失败:', error)
  } finally {
    loading.value = false
  }
}

// 高级搜索
const handleAdvancedSearch = async () => {
  if (!searchKeyword.value.trim()) {
    ElMessage.warning('请输入搜索关键词')
    return
  }

  loading.value = true
  addToHistory(searchKeyword.value.trim())

  try {
    const searchParams = {
      keyword: searchKeyword.value.trim(),
      page: 1,
      pageSize: 20
    }

    // 应用高级筛选
    if (filters.priceMin !== null) {
      searchParams.minPrice = filters.priceMin * 100 // 转换为分
    }
    if (filters.priceMax !== null) {
      searchParams.maxPrice = filters.priceMax * 100 // 转换为分
    }
    if (filters.category) {
      searchParams.catId = filters.category
    }
    if (filters.merchantType) {
      searchParams.merchantType = filters.merchantType
    }
    if (filters.isBrandGoods) {
      searchParams.isBrandGoods = true
    }
    if (filters.withCoupon) {
      searchParams.withCoupon = true
    }

    emit('search', searchParams)
  } catch (error) {
    ElMessage.error('搜索失败，请重试')
    console.error('高级搜索失败:', error)
  } finally {
    loading.value = false
  }
}

// 快速筛选处理
const handleQuickFilter = (filterType) => {
  if (selectedQuickFilter.value === filterType) {
    selectedQuickFilter.value = ''
  } else {
    selectedQuickFilter.value = filterType
  }
}

// 应用快速筛选
const applyQuickFilter = (params) => {
  switch (selectedQuickFilter.value) {
    case 'hot':
      params.sortType = 6 // 按销量降序
      break
    case 'high-commission':
      params.sortType = 14 // 按佣金金额降序
      break
    case 'big-coupon':
      params.withCoupon = true
      params.sortType = 8 // 按优惠券金额降序
      break
    case 'brand':
      params.isBrandGoods = true
      break
    case 'flash-sale':
      params.activityTags = [4] // 秒杀
      break
    case 'subsidy':
      params.activityTags = [7] // 百亿补贴
      break
  }
}

// 重置筛选条件
const resetFilters = () => {
  filters.priceMin = null
  filters.priceMax = null
  filters.category = null
  filters.merchantType = null
  filters.isBrandGoods = false
  filters.withCoupon = false
  selectedQuickFilter.value = ''
}

// 搜索历史相关方法
const addToHistory = (keyword) => {
  const history = [...searchHistory.value]
  const index = history.indexOf(keyword)

  if (index > -1) {
    history.splice(index, 1)
  }

  history.unshift(keyword)

  // 最多保存10条历史记录
  if (history.length > 10) {
    history.pop()
  }

  searchHistory.value = history
  saveHistory()
}

const removeHistory = (keyword) => {
  const index = searchHistory.value.indexOf(keyword)
  if (index > -1) {
    searchHistory.value.splice(index, 1)
    saveHistory()
  }
}

const clearHistory = () => {
  searchHistory.value = []
  localStorage.removeItem('product-search-history')
}

const selectHistory = (keyword) => {
  searchKeyword.value = keyword
  handleSearch()
}

const selectRecommend = (keyword) => {
  searchKeyword.value = keyword
  handleSearch()
}

// 保存搜索历史到本地存储
const saveHistory = () => {
  try {
    localStorage.setItem('product-search-history', JSON.stringify(searchHistory.value))
  } catch (error) {
    console.warn('保存搜索历史失败:', error)
  }
}

// 加载搜索历史
const loadHistory = () => {
  try {
    const history = localStorage.getItem('product-search-history')
    if (history) {
      searchHistory.value = JSON.parse(history)
    }
  } catch (error) {
    console.warn('加载搜索历史失败:', error)
  }
}

// 组件挂载时加载历史记录
onMounted(() => {
  loadHistory()
})
</script>

<style scoped lang="scss">
.product-search {
  background: white;
  border-radius: 8px;
  padding: 20px;
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);

  .search-header {
    margin-bottom: 16px;

    .search-input-wrapper {
      margin-bottom: 12px;

      .search-input {
        :deep(.el-input__wrapper) {
          padding-right: 120px;
          border-radius: 6px;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }

        .search-button {
          position: absolute;
          right: 2px;
          top: 2px;
          bottom: 2px;
          border-radius: 4px;
          font-weight: 500;
        }
      }
    }

    .quick-filters {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;

      .filter-tag {
        cursor: pointer;
        transition: all 0.3s;

        &:hover {
          transform: translateY(-1px);
        }
      }
    }
  }

  .advanced-filters {
    margin-bottom: 16px;

    :deep(.el-collapse) {
      border: 1px solid #ebeef5;
      border-radius: 6px;
    }

    :deep(.el-collapse-item__header) {
      padding: 0 16px;
      height: 40px;
      line-height: 40px;
      background-color: #f5f7fa;
      font-weight: 600;
    }

    .filters-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 16px;
      padding: 16px;

      .filter-item {
        display: flex;
        flex-direction: column;
        gap: 8px;

        label {
          font-weight: 600;
          color: #606266;
          font-size: 14px;
        }

        .price-range {
          display: flex;
          align-items: center;
          gap: 8px;

          .separator {
            color: #909399;
            font-weight: 600;
          }
        }

        .filter-select {
          width: 100%;
        }
      }
    }

    .filter-actions {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
      padding: 0 16px 16px;
      border-top: 1px solid #ebeef5;
      margin-top: 16px;
    }
  }

  .search-history {
    margin-bottom: 16px;

    .history-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 8px;

      span {
        font-size: 14px;
        color: #606266;
        font-weight: 600;
      }
    }

    .history-list {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;

      .history-item {
        cursor: pointer;
        transition: all 0.3s;

        &:hover {
          background-color: #f0f9ff;
          border-color: #409eff;
        }
      }
    }
  }

  .recommended-searches {
    .recommend-header {
      margin-bottom: 8px;

      span {
        font-size: 14px;
        color: #606266;
        font-weight: 600;
      }
    }

    .recommend-list {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;

      .recommend-item {
        cursor: pointer;
        transition: all 0.3s;
        background: linear-gradient(135deg, #fff5f5 0%, #fff0f0 100%);
        border-color: #f56c6c;

        &:hover {
          transform: translateY(-1px);
          box-shadow: 0 2px 8px rgba(245, 108, 108, 0.3);
        }
      }
    }
  }
}

@media (max-width: 768px) {
  .product-search {
    padding: 16px;

    .search-header {
      .search-input-wrapper {
        .search-input {
          :deep(.el-input__wrapper) {
            padding-right: 90px;
          }

          .search-button {
            padding: 0 12px;
            font-size: 12px;
          }
        }
      }

      .quick-filters {
        .filter-tag {
          font-size: 12px;
        }
      }
    }

    .advanced-filters {
      .filters-grid {
        grid-template-columns: 1fr;
      }
    }
  }
}
</style>