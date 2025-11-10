<template>
  <div class="product-discovery">
    <!-- 页面头部 -->
    <div class="page-header">
      <div class="header-content">
        <h2 class="page-title">商品发现</h2>
        <p class="page-subtitle">发现优质商品，获取推广佣金</p>
      </div>
      <div class="header-actions">
        <el-button @click="refreshRecommendations" :loading="loadingRecommendations">
          <el-icon><Refresh /></el-icon>
          刷新推荐
        </el-button>
        <el-button type="success" @click="showLinkTransformer">
          <el-icon><Link /></el-icon>
          链接转换器
        </el-button>
      </div>
    </div>

    <!-- 搜索区域 -->
    <div class="search-section">
      <ProductSearch
        :show-advanced-filters="true"
        :on-search="handleProductSearch"
        @filter-change="handleFilterChange"
      />
    </div>

    <!-- 推荐商品 -->
    <div v-if="recommendedProducts.length > 0" class="recommended-section">
      <div class="section-header">
        <h3>推荐商品</h3>
        <el-link type="primary" @click="viewAllRecommendations">查看全部</el-link>
      </div>
      <div class="recommended-grid">
        <ProductCard
          v-for="product in recommendedProducts"
          :key="product.goods_sign"
          :product="product"
          @click="handleProductClick"
          @generate-link="handleGenerateLink"
          @favorite-change="handleFavoriteChange"
        />
      </div>
    </div>

    <!-- 搜索结果 -->
    <div v-if="hasSearchResults" class="search-results">
      <div class="results-header">
        <div class="results-info">
          <h3>搜索结果</h3>
          <span class="results-count">共找到 {{ totalResults }} 件商品</span>
        </div>
        <div class="results-actions">
          <el-select v-model="sortType" @change="handleSortChange" size="small">
            <el-option label="综合排序" :value="0" />
            <el-option label="价格升序" :value="3" />
            <el-option label="价格降序" :value="4" />
            <el-option label="销量升序" :value="5" />
            <el-option label="销量降序" :value="6" />
            <el-option label="佣金升序" :value="13" />
            <el-option label="佣金降序" :value="14" />
            <el-option label="券后价升序" :value="9" />
            <el-option label="券后价降序" :value="10" />
          </el-select>
          <el-radio-group v-model="viewMode" size="small">
            <el-radio-button label="grid">
              <el-icon><Grid /></el-icon>
            </el-radio-button>
            <el-radio-button label="list">
              <el-icon><List /></el-icon>
            </el-radio-button>
          </el-radio-group>
        </div>
      </div>

      <!-- 商品网格视图 -->
      <div v-if="viewMode === 'grid'" class="products-grid">
        <ProductCard
          v-for="product in searchResults"
          :key="product.goods_sign"
          :product="product"
          @click="handleProductClick"
          @generate-link="handleGenerateLink"
          @favorite-change="handleFavoriteChange"
        />
      </div>

      <!-- 商品列表视图 -->
      <div v-else class="products-list">
        <div
          v-for="product in searchResults"
          :key="product.goods_sign"
          class="product-list-item"
          @click="handleProductClick(product)"
        >
          <div class="product-image">
            <img
              :src="product.goods_image_url || product.goods_thumbnail_url"
              :alt="product.goods_name"
              @error="onImageError"
            />
          </div>
          <div class="product-info">
            <h4 class="product-name">{{ product.goods_name }}</h4>
            <div class="product-meta">
              <span class="shop-name">{{ product.mall_name }}</span>
              <span class="sales">已售 {{ formatSales(product.sales_tip) }}</span>
            </div>
            <div class="price-info">
              <span class="group-price">¥{{ (product.min_group_price / 100).toFixed(2) }}</span>
              <span v-if="product.has_coupon" class="coupon-info">
                券¥{{ (product.coupon_discount / 100).toFixed(2) }}
              </span>
            </div>
            <div class="commission-info">
              <span class="commission">佣金 ¥{{ calculateCommission(product).toFixed(2) }}</span>
              <span class="rate">({{ product.promotion_rate || 0 }}‰)</span>
            </div>
          </div>
          <div class="product-actions">
            <el-button
              type="primary"
              size="small"
              @click.stop="handleGenerateLink(product)"
            >
              生成链接
            </el-button>
            <el-button
              size="small"
              @click.stop="viewProductDetail(product)"
            >
              详情
            </el-button>
          </div>
        </div>
      </div>

      <!-- 分页 -->
      <div class="pagination-section">
        <el-pagination
          v-model:current-page="currentPage"
          v-model:page-size="pageSize"
          :page-sizes="[20, 40, 60, 80]"
          :total="totalResults"
          layout="total, sizes, prev, pager, next, jumper"
          @change="handlePageChange"
        />
      </div>
    </div>

    <!-- 空状态 -->
    <div v-else-if="searchPerformed && !loading" class="empty-state">
      <el-empty description="没有找到相关商品">
        <template #image>
          <div class="empty-image">
            <span style="font-size: 64px;">🔍</span>
          </div>
        </template>
        <el-button type="primary" @click="clearSearch">清空搜索</el-button>
      </el-empty>
    </div>

    <!-- 加载状态 -->
    <div v-if="loading" class="loading-state">
      <div class="loading-content">
        <el-icon class="is-loading" :size="32"><Loading /></el-icon>
        <p>正在搜索商品...</p>
      </div>
    </div>

    <!-- 商品详情弹窗 -->
    <ProductDetailModal
      v-if="selectedProduct"
      :product="selectedProduct"
      :goods-sign="selectedProduct.goods_sign || selectedProduct.goods_id"
      @close="selectedProduct = null"
      @generate-link="handleGenerateLink"
    />

    <!-- 链接转换器弹窗 -->
    <el-dialog
      v-model="showLinkTransformerDialog"
      title="推广链接转换器"
      width="80%"
      :close-on-click-modal="false"
      destroy-on-close
    >
      <LinkTransformer />
    </el-dialog>
  </div>
</template>

<script setup>
import { ref, reactive, onMounted, computed } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { Refresh, Grid, List, Loading, Link } from '@element-plus/icons-vue'
import ProductSearch from '../components/ProductSearch.vue'
import ProductCard from '../components/ProductCard.vue'
import ProductDetailModal from '../components/ProductDetailModal.vue'
import LinkTransformer from '../components/LinkTransformer.vue'

const router = useRouter()

// 响应式数据
const loading = ref(false)
const loadingRecommendations = ref(false)
const searchResults = ref([])
const recommendedProducts = ref([])
const selectedProduct = ref(null)
const currentPage = ref(1)
const pageSize = ref(20)
const totalResults = ref(0)
const sortType = ref(0)
const viewMode = ref('grid')
const searchPerformed = ref(false)
const currentSearchParams = ref({})
const showLinkTransformerDialog = ref(false)

// 计算属性
const hasSearchResults = computed(() => {
  return searchResults.value.length > 0 || searchPerformed.value
})

// 搜索参数
const searchFilters = reactive({
  keyword: '',
  category: null,
  priceMin: null,
  priceMax: null,
  merchantType: null,
  isBrandGoods: false,
  withCoupon: false
})

// 处理搜索
const handleProductSearch = async (params) => {
  loading.value = true
  searchPerformed.value = true
  currentPage.value = 1
  currentSearchParams.value = { ...params }

  try {
    // 添加排序参数
    params.sortType = sortType.value
    params.page = currentPage.value
    params.pageSize = pageSize.value

    // 调用现有的商品搜索 IPC 处理器
    const result = await window.ipc.invoke('pdd_api_search_goods', {
      keyword: params.keyword,
      page: params.page,
      pageSize: params.pageSize,
      sortType: params.sortType,
      catId: params.category,
      merchantType: params.merchantType,
      isBrandGoods: params.isBrandGoods,
      withCoupon: params.withCoupon
    })

    if (result.success && result.data) {
      searchResults.value = result.data.goods_list || []
      totalResults.value = result.data.total_count || 0

      ElMessage.success(`找到 ${totalResults.value} 件商品`)
    } else {
      ElMessage.error(result.error || '搜索失败')
      searchResults.value = []
      totalResults.value = 0
    }
  } catch (error) {
    console.error('搜索商品失败:', error)
    ElMessage.error('搜索商品失败，请重试')
    searchResults.value = []
    totalResults.value = 0
  } finally {
    loading.value = false
  }
}

// 处理筛选变化
const handleFilterChange = (filters) => {
  Object.assign(searchFilters, filters)
}

// 处理排序变化
const handleSortChange = () => {
  if (searchPerformed.value) {
    handleProductSearch(currentSearchParams.value)
  }
}

// 处理分页变化
const handlePageChange = () => {
  if (searchPerformed.value) {
    handleProductSearch(currentSearchParams.value)
  }
}

// 处理商品点击
const handleProductClick = (product) => {
  selectedProduct.value = product
}

// 生成推广链接
const handleGenerateLink = async (product) => {
  try {
    // 使用新的API 9生成推广链接
    const goodsSign = product.goods_sign || product.goods_id
    const result = await window.ipc.invoke('pdd_api_generate_promotion_url', {
      goodsSign: goodsSign,
      pid: 'default_pid', // 可以从配置中获取
      generateShortUrl: true, // 生成短链接便于分享
      generateWeApp: true, // 生成小程序推广信息
      searchId: product.search_id, // 传入搜索ID提高收益
      customParameters: JSON.stringify({
        uid: 'user_' + Date.now(), // 用户唯一标识
        sid: 'product_discovery' // 上下文标识
      })
    })

    if (result.success && result.data) {
      // 处理API 9返回的推广链接数据
      const promotionData = result.data.goods_promotion_url_generate_response?.goods_promotion_url_list?.[0]

      if (promotionData) {
        // 优先使用短链接，如果没有则使用长链接
        const linkUrl = promotionData.short_url || promotionData.url || promotionData.mobile_url

        if (linkUrl) {
          // 复制到剪贴板
          await navigator.clipboard.writeText(linkUrl)

          // 检查是否包含小程序信息
          if (promotionData.we_app_info && promotionData.we_app_info.app_id) {
            ElMessage.success('推广链接已生成，支持小程序访问，已复制到剪贴板')
          } else {
            ElMessage.success('推广链接已生成并复制到剪贴板')
          }

          // 如果有schema链接，也记录到控制台供调试使用
          if (promotionData.schema_url) {
            console.log('APP Schema链接:', promotionData.schema_url)
          }
        } else {
          ElMessage.error('获取推广链接失败')
        }
      } else {
        // 兼容旧版本返回格式
        const legacyUrl = result.data.promotion_url
        if (legacyUrl) {
          await navigator.clipboard.writeText(legacyUrl)
          ElMessage.success('推广链接已生成并复制到剪贴板')
        } else {
          ElMessage.error('推广链接格式异常')
        }
      }
    } else {
      ElMessage.error(result.error || '生成推广链接失败')
    }
  } catch (error) {
    console.error('生成推广链接失败:', error)
    ElMessage.error('生成推广链接失败，请重试')
  }
}

// 查看商品详情
const viewProductDetail = (product) => {
  selectedProduct.value = product
}

// 处理收藏变化
const handleFavoriteChange = async (product, isFavorite) => {
  try {
    // 这里可以调用API保存收藏状态
    console.log('收藏状态变化:', product.goods_sign, isFavorite)

    // 更新推荐商品列表中的收藏状态
    if (isFavorite) {
      ElMessage.success('已添加到收藏')
    } else {
      ElMessage.info('已取消收藏')
    }
  } catch (error) {
    console.error('更新收藏状态失败:', error)
  }
}

// 刷新推荐商品
const refreshRecommendations = async () => {
  loadingRecommendations.value = true

  try {
    // 调用推荐商品 API
    const result = await window.ipc.invoke('pdd_api_recommend_goods', {
      limit: 10,
      channelType: 0
    })

    if (result.success && result.data) {
      recommendedProducts.value = result.data.goods_list || []
    }
  } catch (error) {
    console.error('获取推荐商品失败:', error)
  } finally {
    loadingRecommendations.value = false
  }
}

// 查看全部推荐
const viewAllRecommendations = () => {
  // 可以滚动到推荐区域或打开专门的推荐页面
  const recommendSection = document.querySelector('.recommended-section')
  if (recommendSection) {
    recommendSection.scrollIntoView({ behavior: 'smooth' })
  }
}

// 清空搜索
const clearSearch = () => {
  searchResults.value = []
  totalResults.value = 0
  searchPerformed.value = false
  currentPage.value = 1
  currentSearchParams.value = {}
}

// 格式化销量
const formatSales = (salesTip) => {
  if (!salesTip) return '0'
  const num = parseInt(salesTip)
  if (isNaN(num)) return salesTip
  if (num >= 10000) return `${(num / 10000).toFixed(1)}万`
  if (num >= 1000) return `${(num / 1000).toFixed(1)}k`
  return num.toString()
}

// 计算佣金
const calculateCommission = (product) => {
  const price = product.min_group_price || 0
  const rate = product.promotion_rate || 0
  return (price * rate) / 1000
}

// 图片错误处理
const onImageError = (e) => {
  e.target.src = '/images/default-product.png'
}

// 显示链接转换器
const showLinkTransformer = () => {
  showLinkTransformerDialog.value = true
}

// 组件挂载时获取推荐商品
onMounted(() => {
  refreshRecommendations()
})
</script>

<style scoped lang="scss">
.product-discovery {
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

  .search-section {
    margin-bottom: 20px;
  }

  .recommended-section {
    margin-bottom: 20px;

    .section-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;

      h3 {
        margin: 0;
        font-size: 18px;
        font-weight: 600;
        color: #303133;
      }
    }

    .recommended-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 20px;
    }
  }

  .search-results {
    background: white;
    border-radius: 8px;
    padding: 20px;
    box-shadow: 0 2px 8px rgba(0,0,0,0.1);

    .results-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 20px;
      padding-bottom: 16px;
      border-bottom: 1px solid #ebeef5;

      .results-info {
        h3 {
          margin: 0 0 4px 0;
          font-size: 18px;
          font-weight: 600;
          color: #303133;
        }

        .results-count {
          font-size: 14px;
          color: #606266;
        }
      }

      .results-actions {
        display: flex;
        align-items: center;
        gap: 12px;
      }
    }

    .products-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 20px;
      margin-bottom: 20px;
    }

    .products-list {
      .product-list-item {
        display: flex;
        gap: 16px;
        padding: 16px;
        border: 1px solid #ebeef5;
        border-radius: 8px;
        margin-bottom: 12px;
        cursor: pointer;
        transition: all 0.3s;

        &:hover {
          box-shadow: 0 4px 12px rgba(0,0,0,0.1);
          border-color: #409eff;
        }

        .product-image {
          width: 120px;
          height: 120px;
          flex-shrink: 0;
          background: #f5f7fa;
          border-radius: 6px;
          overflow: hidden;

          img {
            width: 100%;
            height: 100%;
            object-fit: cover;
          }
        }

        .product-info {
          flex: 1;
          display: flex;
          flex-direction: column;
          justify-content: space-between;

          .product-name {
            font-size: 14px;
            font-weight: 500;
            color: #303133;
            margin: 0 0 8px 0;
            line-height: 1.4;
            overflow: hidden;
            text-overflow: ellipsis;
            display: -webkit-box;
            -webkit-line-clamp: 2;
            -webkit-box-orient: vertical;
          }

          .product-meta {
            display: flex;
            gap: 12px;
            font-size: 12px;
            color: #909399;
            margin-bottom: 8px;

            .shop-name {
              max-width: 100px;
              overflow: hidden;
              text-overflow: ellipsis;
              white-space: nowrap;
            }
          }

          .price-info {
            display: flex;
            align-items: baseline;
            gap: 8px;
            margin-bottom: 8px;

            .group-price {
              font-size: 16px;
              font-weight: 600;
              color: #f56c6c;
            }

            .coupon-info {
              font-size: 12px;
              color: #e6a23c;
            }
          }

          .commission-info {
            display: flex;
            align-items: baseline;
            gap: 4px;
            margin-bottom: 8px;

            .commission {
              font-size: 14px;
              font-weight: 500;
              color: #409eff;
            }

            .rate {
              font-size: 12px;
              color: #909399;
            }
          }

          .product-actions {
            display: flex;
            gap: 8px;
          }
        }
      }
    }

    .pagination-section {
      display: flex;
      justify-content: center;
      padding-top: 20px;
      border-top: 1px solid #ebeef5;
    }
  }

  .empty-state {
    padding: 60px 20px;
    text-align: center;

    .empty-image {
      margin-bottom: 16px;
    }
  }

  .loading-state {
    padding: 60px 20px;
    text-align: center;

    .loading-content {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 16px;

      p {
        color: #606266;
        font-size: 14px;
        margin: 0;
      }
    }
  }
}

@media (max-width: 768px) {
  .product-discovery {
    padding: 16px;

    .page-header {
      flex-direction: column;
      gap: 16px;
      align-items: stretch;
    }

    .recommended-grid {
      grid-template-columns: 1fr;
    }

    .search-results {
      padding: 16px;

      .results-header {
        flex-direction: column;
        gap: 12px;
        align-items: stretch;

        .results-actions {
          justify-content: center;
        }
      }

      .products-grid {
        grid-template-columns: 1fr;
      }

      .products-list .product-list-item {
        flex-direction: column;

        .product-image {
          width: 100%;
          height: 200px;
        }
      }
    }
  }
}
</style>