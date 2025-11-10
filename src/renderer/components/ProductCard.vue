<template>
  <div class="product-card" @click="handleCardClick">
    <!-- 商品图片 -->
    <div class="product-image">
      <img
        :src="product.goods_image_url || product.goods_thumbnail_url || defaultImage"
        :alt="product.goods_name"
        @error="onImageError"
        @load="onImageLoad"
        :class="{ 'image-loading': imageLoading }"
      />

      <!-- 商品标签 -->
      <div class="product-labels">
        <el-tag
          v-if="product.has_coupon"
          type="danger"
          size="small"
          class="label-coupon"
        >
          有券
        </el-tag>
        <el-tag
          v-if="product.brand_name"
          type="warning"
          size="small"
          class="label-brand"
        >
          品牌
        </el-tag>
        <el-tag
          v-if="isSubsidyProduct"
          type="success"
          size="small"
          class="label-subsidy"
        >
          补贴
        </el-tag>
        <el-tag
          v-if="product.is_multi_group"
          type="info"
          size="small"
          class="label-group"
        >
          多人团
        </el-tag>
      </div>

      <!-- 收藏按钮 -->
      <el-button
        :icon="isFavorite ? StarFilled : Star"
        :type="isFavorite ? 'warning' : 'default'"
        circle
        size="small"
        class="favorite-btn"
        @click.stop="toggleFavorite"
      />
    </div>

    <!-- 商品信息 -->
    <div class="product-info">
      <!-- 商品标题 -->
      <div class="product-title" :title="product.goods_name">
        {{ product.goods_name }}
      </div>

      <!-- 店铺信息 -->
      <div class="shop-info">
        <span class="shop-name" :title="product.mall_name">
          {{ product.mall_name }}
        </span>
        <el-tag
          :type="getMerchantTypeColor(product.merchant_type)"
          size="small"
          class="shop-type"
        >
          {{ getMerchantTypeText(product.merchant_type) }}
        </el-tag>
      </div>

      <!-- 销量信息 -->
      <div v-if="product.sales_tip" class="sales-info">
        <span class="sales-text">已售 {{ formatSales(product.sales_tip) }}</span>
      </div>

      <!-- 价格信息 -->
      <div class="price-section">
        <div class="price-main">
          <span class="group-price">
            ¥{{ (product.min_group_price / 100).toFixed(2) }}
          </span>
          <span v-if="product.min_normal_price > product.min_group_price" class="normal-price">
            ¥{{ (product.min_normal_price / 100).toFixed(2) }}
          </span>
        </div>

        <!-- 优惠券信息 -->
        <div v-if="product.has_coupon && product.coupon_discount" class="coupon-info">
          <span class="coupon-text">
            优惠券 ¥{{ (product.coupon_discount / 100).toFixed(2) }}
          </span>
          <span class="coupon-remaining">
            剩余 {{ product.coupon_remain_quantity }}张
          </span>
        </div>
      </div>

      <!-- 佣金信息 -->
      <div class="commission-section">
        <div class="commission-main">
          <span class="commission-label">佣金</span>
          <span class="commission-value">
            ¥{{ calculateCommission().toFixed(2) }}
          </span>
          <span class="commission-rate">
            ({{ product.promotion_rate || 0 }}‰)
          </span>
        </div>

        <!-- 额外补贴 -->
        <div v-if="product.subsidy_amount > 0" class="subsidy-info">
          <span class="subsidy-text">
            额外补贴 ¥{{ (product.subsidy_amount / 100).toFixed(2) }}
          </span>
        </div>
      </div>

      <!-- 服务标签 -->
      <div v-if="product.service_tags && product.service_tags.length > 0" class="service-tags">
        <el-tag
          v-for="tag in getVisibleServiceTags(product.service_tags)"
          :key="tag"
          size="small"
          type="success"
          effect="plain"
          class="service-tag"
        >
          {{ getServiceTagText(tag) }}
        </el-tag>
      </div>
    </div>

    <!-- 操作按钮 -->
    <div class="product-actions">
      <el-button
        type="primary"
        size="small"
        :loading="generatingLink"
        @click.stop="generatePromotionUrl"
      >
        生成推广链接
      </el-button>
      <el-button
        size="small"
        @click.stop="viewDetail"
      >
        查看详情
      </el-button>
    </div>

    <!-- 商品详情弹窗 -->
    <ProductDetailModal
      v-if="showDetail"
      :product="product"
      :goods-sign="product.goods_sign || product.goodsId"
      @close="showDetail = false"
      @generate-link="generatePromotionUrl"
    />
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { ElMessage } from 'element-plus'
import { Star, StarFilled } from '@element-plus/icons-vue'
import ProductDetailModal from './ProductDetailModal.vue'

const props = defineProps({
  product: {
    type: Object,
    required: true
  },
  // 是否显示收藏按钮
  showFavorite: {
    type: Boolean,
    default: true
  },
  // 是否显示佣金信息
  showCommission: {
    type: Boolean,
    default: true
  }
})

const emit = defineEmits(['click', 'generate-link', 'favorite-change'])

// 响应式数据
const imageLoading = ref(true)
const isFavorite = ref(false)
const showDetail = ref(false)
const generatingLink = ref(false)

// 默认图片
const defaultImage = '/images/default-product.png'

// 计算属性
const isSubsidyProduct = computed(() => {
  return props.product.subsidy_amount > 0 ||
         props.product.subsidy_goods_type > 0 ||
         (props.product.activity_tags && props.product.activity_tags.includes(7))
})

// 计算佣金金额
const calculateCommission = () => {
  const price = props.product.min_group_price || 0
  const rate = props.product.promotion_rate || 0
  return (price * rate) / 1000
}

// 格式化销量
const formatSales = (salesTip) => {
  if (!salesTip) return '0'

  // 如果是数字，进行格式化
  const num = parseInt(salesTip)
  if (isNaN(num)) return salesTip

  if (num >= 10000) {
    return `${(num / 10000).toFixed(1)}万`
  } else if (num >= 1000) {
    return `${(num / 1000).toFixed(1)}k`
  }
  return num.toString()
}

// 获取店铺类型文本
const getMerchantTypeText = (type) => {
  const typeMap = {
    1: '个人',
    2: '企业',
    3: '旗舰店',
    4: '专卖店',
    5: '专营店',
    6: '普通店'
  }
  return typeMap[type] || '店铺'
}

// 获取店铺类型颜色
const getMerchantTypeColor = (type) => {
  const colorMap = {
    3: 'warning', // 旗舰店
    4: 'success', // 专卖店
    5: 'info',    // 专营店
    2: 'primary', // 企业
    default: 'info'
  }
  return colorMap[type] || colorMap.default
}

// 获取可见的服务标签
const getVisibleServiceTags = (tags) => {
  // 只显示前3个最重要的服务标签
  const importantTags = [1, 2, 3, 12, 13, 17] // 包邮、七天退换、退货包运费、24小时发货、48小时发货、正品发票
  return tags.filter(tag => importantTags.includes(tag)).slice(0, 3)
}

// 获取服务标签文本
const getServiceTagText = (tag) => {
  const tagMap = {
    1: '包邮',
    2: '七天退换',
    3: '退货包运费',
    12: '24小时发货',
    13: '48小时发货',
    17: '正品发票'
  }
  return tagMap[tag] || `服务${tag}`
}

// 事件处理
const handleCardClick = () => {
  emit('click', props.product)
}

const onImageError = (e) => {
  e.target.src = defaultImage
  imageLoading.value = false
}

const onImageLoad = () => {
  imageLoading.value = false
}

const toggleFavorite = async () => {
  isFavorite.value = !isFavorite.value
  emit('favorite-change', props.product, isFavorite.value)

  // 这里可以调用API保存收藏状态
  try {
    // await window.ipc.invoke('product_toggle_favorite', {
    //   goodsSign: props.product.goods_sign,
    //   isFavorite: isFavorite.value
    // })
  } catch (error) {
    console.error('收藏失败:', error)
    // 回滚状态
    isFavorite.value = !isFavorite.value
  }
}

const generatePromotionUrl = async () => {
  generatingLink.value = true

  try {
    // 使用新的API 9直接生成���广链接
    const goodsSign = props.product.goods_sign || props.product.goods_id
    if (!goodsSign) {
      throw new Error('商品标识不能为空')
    }

    const result = await window.electronAPI.invoke('pdd_api_generate_promotion_url', {
      goodsSign: goodsSign,
      pid: 'default_pid', // 可以从配置中获取
      generateShortUrl: true, // 生成短链接便于分享
      generateWeApp: true, // 生成小程序推广信息
      searchId: props.product.search_id, // 传入搜索ID提高收益
      customParameters: JSON.stringify({
        uid: 'user_' + Date.now(), // 用户唯一标识
        sid: 'product_card' // 上下文标识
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

    // 同时触发父组件事件（保持兼容性）
    emit('generate-link', props.product)
  } catch (error) {
    ElMessage.error('生成推广链接失败')
    console.error('生成推广链接失败:', error)
  } finally {
    generatingLink.value = false
  }
}

const viewDetail = () => {
  showDetail.value = true
}

// 初始化收藏状态
const initializeFavorite = () => {
  // 这里可以从本地存储或API获取收藏状态
  try {
    // const favorites = JSON.parse(localStorage.getItem('favorite-products') || '[]')
    // isFavorite.value = favorites.includes(props.product.goods_sign)
  } catch (error) {
    console.warn('加载收藏状态失败:', error)
  }
}

// 组件挂载时初始化
initializeFavorite()
</script>

<style scoped lang="scss">
.product-card {
  background: white;
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 2px 8px rgba(0,0,0,0.1);
  transition: all 0.3s ease;
  cursor: pointer;
  border: 1px solid #ebeef5;

  &:hover {
    transform: translateY(-2px);
    box-shadow: 0 4px 16px rgba(0,0,0,0.15);
    border-color: #409eff;
  }

  .product-image {
    position: relative;
    width: 100%;
    height: 200px;
    background: #f5f7fa;
    overflow: hidden;

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      transition: transform 0.3s ease;

      &.image-loading {
        opacity: 0.7;
      }

      &:hover {
        transform: scale(1.05);
      }
    }

    .product-labels {
      position: absolute;
      top: 8px;
      left: 8px;
      display: flex;
      flex-wrap: wrap;
      gap: 4px;
      max-width: 80%;

      .el-tag {
        font-size: 10px;
        padding: 2px 6px;
        height: auto;
        line-height: 1.2;
      }

      .label-coupon {
        background: linear-gradient(135deg, #ff6b6b, #ee5a24);
        border: none;
        color: white;
      }

      .label-brand {
        background: linear-gradient(135deg, #f4ea2a, #f39c12);
        border: none;
        color: white;
      }

      .label-subsidy {
        background: linear-gradient(135deg, #52c41a, #389e0d);
        border: none;
        color: white;
      }

      .label-group {
        background: linear-gradient(135deg, #1890ff, #096dd9);
        border: none;
        color: white;
      }
    }

    .favorite-btn {
      position: absolute;
      top: 8px;
      right: 8px;
      z-index: 10;
      background: rgba(255, 255, 255, 0.9);
      backdrop-filter: blur(4px);
      border: 1px solid rgba(0, 0, 0, 0.1);
      transition: all 0.3s;

      &:hover {
        transform: scale(1.1);
        background: white;
      }
    }
  }

  .product-info {
    padding: 12px;

    .product-title {
      font-size: 14px;
      font-weight: 500;
      color: #303133;
      line-height: 1.4;
      margin-bottom: 8px;
      height: 40px;
      overflow: hidden;
      text-overflow: ellipsis;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
    }

    .shop-info {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 6px;

      .shop-name {
        font-size: 12px;
        color: #606266;
        max-width: 120px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }

      .shop-type {
        font-size: 10px;
      }
    }

    .sales-info {
      margin-bottom: 8px;

      .sales-text {
        font-size: 12px;
        color: #909399;
      }
    }

    .price-section {
      margin-bottom: 8px;

      .price-main {
        display: flex;
        align-items: baseline;
        gap: 6px;
        margin-bottom: 4px;

        .group-price {
          font-size: 18px;
          font-weight: 600;
          color: #f56c6c;
        }

        .normal-price {
          font-size: 12px;
          color: #909399;
          text-decoration: line-through;
        }
      }

      .coupon-info {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 4px 8px;
        background: #fef0f0;
        border-radius: 4px;

        .coupon-text {
          font-size: 12px;
          color: #f56c6c;
          font-weight: 500;
        }

        .coupon-remaining {
          font-size: 11px;
          color: #909399;
        }
      }
    }

    .commission-section {
      margin-bottom: 8px;
      padding: 6px 8px;
      background: #f0f9ff;
      border-radius: 4px;
      border: 1px solid #d1e7ff;

      .commission-main {
        display: flex;
        align-items: baseline;
        gap: 4px;
        margin-bottom: 4px;

        .commission-label {
          font-size: 12px;
          color: #606266;
        }

        .commission-value {
          font-size: 16px;
          font-weight: 600;
          color: #409eff;
        }

        .commission-rate {
          font-size: 11px;
          color: #909399;
        }
      }

      .subsidy-info {
        .subsidy-text {
          font-size: 11px;
          color: #52c41a;
          font-weight: 500;
        }
      }
    }

    .service-tags {
      display: flex;
      flex-wrap: wrap;
      gap: 4px;

      .service-tag {
        font-size: 10px;
        padding: 1px 4px;
        height: auto;
        line-height: 1.2;
      }
    }
  }

  .product-actions {
    padding: 12px;
    border-top: 1px solid #ebeef5;
    display: flex;
    gap: 8px;

    .el-button {
      flex: 1;
      font-size: 12px;
    }
  }
}

@media (max-width: 768px) {
  .product-card {
    .product-image {
      height: 160px;
    }

    .product-info {
      padding: 10px;

      .product-title {
        font-size: 13px;
        height: 36px;
      }

      .price-section .price-main .group-price {
        font-size: 16px;
      }

      .commission-section .commission-main .commission-value {
        font-size: 14px;
      }
    }

    .product-actions {
      padding: 10px;
      gap: 6px;

      .el-button {
        font-size: 11px;
        padding: 6px 8px;
      }
    }
  }
}
</style>