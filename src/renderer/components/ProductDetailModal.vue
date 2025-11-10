<template>
  <el-dialog
    v-model="isVisible"
    :title="product?.goods_name || '商品详情'"
    width="800px"
    @close="handleClose"
  >
    <div v-if="product" class="product-detail">
      <!-- 加载状态 -->
      <div v-if="loading" class="loading-container">
        <el-loading-spinner />
        <p>正在加载商品详情...</p>
      </div>

      <!-- 商品内容 -->
      <div v-else>
        <!-- 商品头部信息 -->
        <div class="product-header">
        <div class="product-image">
          <img
            :src="currentProduct.goods_image_url || currentProduct.goods_thumbnail_url || defaultImage"
            :alt="currentProduct.goods_name"
            @error="onImageError"
          />
        </div>
        <div class="product-basic-info">
          <h3 class="product-title">{{ currentProduct.goods_name }}</h3>

          <div class="shop-info">
            <span class="shop-name">{{ currentProduct.mall_name }}</span>
            <el-tag :type="getMerchantTypeColor(currentProduct.merchant_type)" size="small">
              {{ getMerchantTypeText(currentProduct.merchant_type) }}
            </el-tag>
          </div>

          <div v-if="currentProduct.brand_name" class="brand-info">
            <span class="brand-name">品牌：{{ currentProduct.brand_name }}</span>
          </div>

          <div v-if="currentProduct.sales_tip" class="sales-info">
            <span class="sales-text">已售 {{ formatSales(currentProduct.sales_tip) }}</span>
          </div>
        </div>
      </div>

      <!-- 价格和佣金信息 -->
      <div class="price-commission-section">
        <div class="price-section">
          <h4>价格信息</h4>
          <div class="price-details">
            <div class="price-item">
              <span class="label">拼团价：</span>
              <span class="value group-price">¥{{ (currentProduct.min_group_price / 100).toFixed(2) }}</span>
            </div>
            <div v-if="currentProduct.min_normal_price > currentProduct.min_group_price" class="price-item">
              <span class="label">单买价：</span>
              <span class="value normal-price">¥{{ (currentProduct.min_normal_price / 100).toFixed(2) }}</span>
            </div>
            <div v-if="currentProduct.has_coupon && currentProduct.coupon_discount" class="price-item">
              <span class="label">优惠券：</span>
              <span class="value coupon-value">¥{{ (currentProduct.coupon_discount / 100).toFixed(2) }}</span>
              <span class="coupon-info">
                (满¥{{ (currentProduct.coupon_min_order_amount / 100).toFixed(2) }}可用，剩余{{ currentProduct.coupon_remain_quantity }}张)
              </span>
            </div>
          </div>
        </div>

        <div class="commission-section">
          <h4>佣金信息</h4>
          <div class="commission-details">
            <div class="commission-item">
              <span class="label">佣金比例：</span>
              <span class="value">{{ currentProduct.promotion_rate || 0 }}‰</span>
            </div>
            <div class="commission-item">
              <span class="label">预计佣金：</span>
              <span class="value highlight">¥{{ calculateCommission().toFixed(2) }}</span>
            </div>
            <div v-if="currentProduct.subsidy_amount > 0" class="commission-item">
              <span class="label">额外补贴：</span>
              <span class="value subsidy">¥{{ (currentProduct.subsidy_amount / 100).toFixed(2) }}</span>
            </div>
            <div class="commission-item">
              <span class="label">总计收益：</span>
              <span class="value total">¥{{ calculateTotalEarnings().toFixed(2) }}</span>
            </div>
          </div>
        </div>
      </div>

      <!-- 商品描述 -->
      <div v-if="currentProduct.goods_desc" class="product-description">
        <h4>商品描述</h4>
        <div class="description-content">{{ currentProduct.goods_desc }}</div>
      </div>

      <!-- 服务标签 -->
      <div v-if="currentProduct.service_tags && currentProduct.service_tags.length > 0" class="service-tags">
        <h4>服务保障</h4>
        <div class="tags-grid">
          <el-tag
            v-for="tag in currentProduct.service_tags"
            :key="tag"
            type="success"
            effect="plain"
            class="service-tag"
          >
            {{ getServiceTagText(tag) }}
          </el-tag>
        </div>
      </div>

      <!-- 活动信息 -->
      <div v-if="currentProduct.activity_tags && currentProduct.activity_tags.length > 0" class="activity-info">
        <h4>活动信息</h4>
        <div class="activity-tags">
          <el-tag
            v-for="tag in currentProduct.activity_tags"
            :key="tag"
            :type="getActivityTagType(tag)"
            class="activity-tag"
          >
            {{ getActivityTagText(tag) }}
          </el-tag>
        </div>
      </div>
      </div>
    </div>

    <template #footer>
      <div class="dialog-footer">
        <el-button @click="handleClose">关闭</el-button>
        <el-button type="primary" :loading="generatingLink" @click="generatePromotionUrl">
          生成推广链接
        </el-button>
        <el-button @click="copyProductInfo" :loading="copying">
          复制商品信息
        </el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { ElMessage } from 'element-plus'

const props = defineProps({
  product: {
    type: Object,
    required: true
  },
  goodsSign: {
    type: String,
    default: ''
  }
})

const emit = defineEmits(['close', 'generate-link'])

// 响应式数据
const isVisible = ref(true)
const generatingLink = ref(false)
const copying = ref(false)
const loading = ref(false)
const detailedProduct = ref(null)

// 默认图片
const defaultImage = '/images/default-currentProduct.png'

// 加载商品详情
const loadProductDetail = async () => {
  // 如果传入的是基础商品信息且有goods_sign，则获取详细商品信息
  if (props.goodsSign && !detailedProduct.value) {
    try {
      loading.value = true
      console.log('加载商品详情，goods_sign:', props.goodsSign)

      const response = await window.electronAPI.invoke('pdd_api_get_goods_detail', {
        goodsSign: props.goodsSign,
        needSkuInfo: true,  // 获取SKU信息
        goodsImgType: 1     // 获取场景图
      })

      if (response.success && response.data?.goods_detail_response?.goods_details?.length > 0) {
        const goodsDetail = response.data.goods_detail_response.goods_details[0]
        detailedProduct.value = goodsDetail
        console.log('商品详情加载成功:', goodsDetail)
      } else {
        console.warn('获取商品详情失败，使用基础信息:', response.error)
        detailedProduct.value = null
      }
    } catch (error) {
      console.error('加载商品详情异常:', error)
      detailedProduct.value = null
    } finally {
      loading.value = false
    }
  }
}

// 计算当前显示的商品（优先使用详细商品信息）
const currentProduct = computed(() => {
  return detailedProduct.value || props.product
})

// 计算属性
const calculateCommission = () => {
  const product = currentProduct.value
  const price = currentProduct.min_group_price || 0
  const rate = currentProduct.promotion_rate || 0
  return (price * rate) / 1000
}

const calculateTotalEarnings = () => {
  const commission = calculateCommission()
  const product = currentProduct.value
  const subsidy = (currentProduct.subsidy_amount || 0) / 100
  return commission + subsidy
}

// 格式化销量
const formatSales = (salesTip) => {
  if (!salesTip) return '0'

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

// 获取服务标签文本
const getServiceTagText = (tag) => {
  const tagMap = {
    1: '全场包邮',
    2: '七天退换',
    3: '退货包运费',
    4: '送货入户并安装',
    5: '送货入户',
    6: '电子发票',
    7: '诚信发货',
    8: '缺重包赔',
    9: '坏果包赔',
    10: '果重保证',
    11: '闪电退款',
    12: '24小时发货',
    13: '48小时发货',
    14: '免税费',
    15: '假一罚十',
    16: '贴心服务',
    17: '顺丰包邮',
    18: '只换不修',
    19: '全国联保',
    20: '分期付款',
    21: '纸质发票',
    22: '上门安装',
    23: '爱心助农',
    24: '极速退款',
    25: '品质保障',
    26: '缺重包退',
    27: '当日发货',
    28: '可定制化',
    29: '预约配送',
    30: '商品进口',
    31: '电器城',
    1000001: '正品发票',
    1000002: '送货入户并安装',
    2000001: '价格保护'
  }
  return tagMap[tag] || `服务${tag}`
}

// 获取活动标签文本
const getActivityTagText = (tag) => {
  const tagMap = {
    4: '秒杀',
    7: '百亿补贴',
    10851: '千万补贴',
    11879: '千万神券',
    10913: '招商礼金',
    31: '品牌黑标',
    10564: '精选爆品-官方直推',
    10584: '精选爆品-团长推荐',
    24: '品牌高佣'
  }
  return tagMap[tag] || `活动${tag}`
}

// 获取活动标签类型
const getActivityTagType = (tag) => {
  const typeMap = {
    4: 'danger',    // 秒杀
    7: 'success',   // 百亿补贴
    10851: 'success', // 千万补贴
    11879: 'warning',  // 千万神券
    31: 'info',      // 品牌黑标
    24: 'warning'    // 品牌高佣
  }
  return typeMap[tag] || 'info'
}

// 事件处理
const handleClose = () => {
  isVisible.value = false
  emit('close')
}

const onImageError = (e) => {
  e.target.src = defaultImage
}

const generatePromotionUrl = async () => {
  generatingLink.value = true

  try {
    // 使用新的API 9直接生成推广链接
    const goodsSign = currentProduct.value?.goods_sign || currentProduct.value?.goods_id
    if (!goodsSign) {
      throw new Error('商品标识不能为空')
    }

    const result = await window.electronAPI.invoke('pdd_api_generate_promotion_url', {
      goodsSign: goodsSign,
      pid: 'default_pid', // 可以从配置中获取
      generateShortUrl: true, // 生成短链接便于分享
      generateWeApp: true, // 生成小程序推广信息
      generateSchemaUrl: true, // 生成schema链接支持APP唤起
      searchId: currentProduct.value?.search_id, // 传入搜索ID提高收益
      customParameters: JSON.stringify({
        uid: 'user_' + Date.now(), // 用户唯一标识
        sid: 'product_detail_modal' // 上下文标识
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
    emit('generate-link', currentProduct.value)
  } catch (error) {
    ElMessage.error('生成推广链接失败')
    console.error('生成推广链接失败:', error)
  } finally {
    generatingLink.value = false
  }
}

const copyProductInfo = async () => {
  copying.value = true

  try {
    const info = [
      `商品名称：${props.currentProduct.goods_name}`,
      `店铺名称：${props.currentProduct.mall_name}`,
      `商品价格：¥${(props.currentProduct.min_group_price / 100).toFixed(2)}`,
      `佣金比例：${props.currentProduct.promotion_rate || 0}‰`,
      `预计佣金：¥${calculateCommission().toFixed(2)}`,
      `商品链接：https://mobile.yangkeduo.com/goods.html?goods_id=${props.currentProduct.goods_id}`
    ].join('\n')

    await navigator.clipboard.writeText(info)
    ElMessage.success('商品信息已复制到剪贴板')
  } catch (error) {
    ElMessage.error('复制失败')
    console.error('复制失败:', error)
  } finally {
    copying.value = false
  }
}

// 监听显示状态
watch(() => props.product, (newProduct) => {
  if (newProduct) {
    isVisible.value = true
    // 重置详细商品信息，准备重新加载
    detailedProduct.value = null
    // 如果有goods_sign，自动加载详细商品信息
    if (props.goodsSign) {
      loadProductDetail()
    }
  }
})

// 监听goodsSign变化
watch(() => props.goodsSign, (newGoodsSign) => {
  if (newGoodsSign && isVisible.value) {
    detailedProduct.value = null
    loadProductDetail()
  }
})

// 组件挂载时加载商品详情
onMounted(() => {
  if (props.goodsSign) {
    loadProductDetail()
  }
})
</script>

<style scoped lang="scss">
.product-detail {
  padding: 20px 0;

  .loading-container {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    padding: 60px 20px;
    min-height: 300px;

    .el-loading-spinner {
      margin-bottom: 16px;
    }

    p {
      color: #909399;
      font-size: 14px;
      margin: 0;
    }
  }

  .product-header {
    display: flex;
    gap: 20px;
    margin-bottom: 20px;

    .product-image {
      width: 200px;
      height: 200px;
      flex-shrink: 0;
      background: #f5f7fa;
      border-radius: 8px;
      overflow: hidden;

      img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
    }

    .product-basic-info {
      flex: 1;

      .product-title {
        font-size: 18px;
        font-weight: 600;
        color: #303133;
        margin: 0 0 12px 0;
        line-height: 1.4;
      }

      .shop-info {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 8px;

        .shop-name {
          font-size: 14px;
          color: #606266;
        }
      }

      .brand-info {
        margin-bottom: 8px;

        .brand-name {
          font-size: 13px;
          color: #909399;
        }
      }

      .sales-info {
        .sales-text {
          font-size: 13px;
          color: #909399;
        }
      }
    }
  }

  .price-commission-section {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 20px;
    margin-bottom: 20px;

    .price-section,
    .commission-section {
      padding: 16px;
      background: #f8f9fa;
      border-radius: 8px;
      border: 1px solid #ebeef5;

      h4 {
        margin: 0 0 12px 0;
        font-size: 16px;
        font-weight: 600;
        color: #303133;
      }

      .price-details,
      .commission-details {
        display: flex;
        flex-direction: column;
        gap: 8px;

        .price-item,
        .commission-item {
          display: flex;
          align-items: center;
          gap: 8px;

          .label {
            font-size: 13px;
            color: #606266;
            width: 80px;
          }

          .value {
            font-size: 14px;
            color: #303133;
            font-weight: 500;

            &.group-price {
              color: #f56c6c;
              font-size: 16px;
              font-weight: 600;
            }

            &.normal-price {
              color: #909399;
              text-decoration: line-through;
            }

            &.coupon-value {
              color: #e6a23c;
            }

            &.highlight {
              color: #409eff;
              font-size: 16px;
              font-weight: 600;
            }

            &.subsidy {
              color: #67c23a;
            }

            &.total {
              color: #f56c6c;
              font-size: 18px;
              font-weight: 600;
            }
          }

          .coupon-info {
            font-size: 12px;
            color: #909399;
          }
        }
      }
    }
  }

  .product-description {
    margin-bottom: 20px;

    h4 {
      margin: 0 0 12px 0;
      font-size: 16px;
      font-weight: 600;
      color: #303133;
    }

    .description-content {
      padding: 16px;
      background: #f8f9fa;
      border-radius: 8px;
      border: 1px solid #ebeef5;
      line-height: 1.6;
      color: #606266;
    }
  }

  .service-tags {
    margin-bottom: 20px;

    h4 {
      margin: 0 0 12px 0;
      font-size: 16px;
      font-weight: 600;
      color: #303133;
    }

    .tags-grid {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;

      .service-tag {
        margin: 0;
      }
    }
  }

  .activity-info {
    margin-bottom: 20px;

    h4 {
      margin: 0 0 12px 0;
      font-size: 16px;
      font-weight: 600;
      color: #303133;
    }

    .activity-tags {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;

      .activity-tag {
        margin: 0;
      }
    }
  }
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 12px;
  padding-top: 20px;
  border-top: 1px solid #ebeef5;
}

@media (max-width: 768px) {
  .product-detail {
    .product-header {
      flex-direction: column;

      .product-image {
        width: 100%;
        height: 300px;
      }
    }

    .price-commission-section {
      grid-template-columns: 1fr;
    }
  }
}
</style>