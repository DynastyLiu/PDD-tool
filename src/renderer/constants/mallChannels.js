/**
 * 商城频道类型常量定义
 * 基于 pdd.ddk.oauth.cms.prom.url.generate API文档
 */

export const MALL_CHANNEL_TYPES = {
  // 1.9包邮频道
  SHIPPING_189: {
    value: 0,
    name: '1.9包邮',
    description: '1.9元包邮专区',
    icon: '📦',
    tag: '包邮',
    color: '#67C23A'
  },

  // 今日爆款频道
  HOT_DEALS: {
    value: 1,
    name: '今日爆款',
    description: '今日爆款推荐',
    icon: '🔥',
    tag: '爆款',
    color: '#F56C6C'
  },

  // 品牌清仓频道
  BRAND_CLEARANCE: {
    value: 2,
    name: '品牌清仓',
    description: '品牌清仓专区',
    icon: '🏷️',
    tag: '清仓',
    color: '#E6A23C'
  },

  // PC端专属商城（已下线）
  PC_EXCLUSIVE: {
    value: 4,
    name: 'PC端专属商城',
    description: 'PC端专属商城（已下线）',
    icon: '💻',
    tag: 'PC',
    color: '#909399',
    deprecated: true
  }
}

/**
 * 获取频道类型选项数组（用于下拉选择器）
 */
export function getChannelTypeOptions() {
  return Object.values(MALL_CHANNEL_TYPES)
    .filter(channel => !channel.deprecated)
    .map(channel => ({
      value: channel.value,
      label: channel.name,
      description: channel.description,
      icon: channel.icon,
      tag: channel.tag,
      color: channel.color
    }))
}

/**
 * 根据频道类型值获取频道信息
 * @param {number} channelType 频道类型值
 * @returns {Object|null} 频道信息对象
 */
export function getChannelInfo(channelType) {
  return Object.values(MALL_CHANNEL_TYPES).find(
    channel => channel.value === channelType
  ) || null
}

/**
 * 获取推荐的频道类型列表
 * @returns {Array} 推荐的频道类型
 */
export function getRecommendedChannels() {
  return [
    MALL_CHANNEL_TYPES.SHIPPING_189,
    MALL_CHANNEL_TYPES.HOT_DEALS,
    MALL_CHANNEL_TYPES.BRAND_CLEARANCE
  ]
}

/**
 * 商城推广链接生成选项预设
 */
export const MALL_PROMOTION_PRESETS = {
  // 基础预设
  BASIC: {
    generateShortUrl: true,
    generateSchemaUrl: false,
    generateWeApp: false,
    generateMobile: false,
    multiGroup: false
  },

  // 移动端预设
  MOBILE: {
    generateShortUrl: true,
    generateSchemaUrl: true,
    generateWeApp: false,
    generateMobile: true,
    multiGroup: false
  },

  // 小程序预设
  MINI_PROGRAM: {
    generateShortUrl: true,
    generateSchemaUrl: false,
    generateWeApp: true,
    generateMobile: false,
    multiGroup: false
  },

  // 完���功能预设
  FULL_FEATURE: {
    generateShortUrl: true,
    generateSchemaUrl: true,
    generateWeApp: true,
    generateMobile: true,
    multiGroup: true
  }
}