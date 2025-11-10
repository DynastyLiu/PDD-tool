/**
 * 商品数据库操作服务
 * 处理商品缓存、用户收藏、搜索历史等数据库操作
 */

const database = require('./database')

class ProductDatabaseService {
  /**
   * 缓存商品数据
   * @param {Object} productData - 商品数据
   * @param {string} searchQuery - 搜索关键词（用于关联搜索历史）
   * @returns {Promise<Object>} 缓存的商品数据
   */
  async cacheProduct(productData, searchQuery = null) {
    try {
      const cacheData = {
        goods_id: productData.goods_id,
        goods_name: productData.goods_name,
        goods_thumbnail_url: productData.goods_thumbnail_url,
        goods_image_url: productData.goods_image_url,
        min_group_price: productData.min_group_price,
        min_normal_price: productData.min_normal_price,
        promotion_rate: productData.promotion_rate,
        sales_tip: productData.sales_tip,
        mall_name: productData.mall_name,
        mall_id: productData.mall_id,
        has_coupon: productData.has_coupon,
        coupon_discount: productData.coupon_discount,
        coupon_min_order_amount: productData.coupon_min_order_amount,
        coupon_remain_quantity: productData.coupon_remain_quantity,
        service_tags: productData.service_tags || [],
        activity_tags: productData.activity_tags || [],
        brand_name: productData.brand_name,
        category_id: productData.opt_id,
        search_query: searchQuery,
        cached_at: new Date(),
        expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24小时后过期
        raw_data: productData // 保存原始数据
      }

      // 检查是否已存在该商品
      const existingProduct = await database.handleRequest({
        dbName: 'product_cache',
        cmd: 'findById',
        id: productData.goods_id
      })

      if (existingProduct) {
        // 更新现有商品
        await database.handleRequest({
          dbName: 'product_cache',
          cmd: 'update',
          row: {
            _id: existingProduct._id,
            ...cacheData,
            updatedAt: new Date()
          }
        })
        return { ...existingProduct, ...cacheData }
      } else {
        // 插入新商品
        const result = await database.handleRequest({
          dbName: 'product_cache',
          cmd: 'insert',
          row: cacheData
        })
        return result
      }
    } catch (error) {
      console.error('缓存商品数据失败:', error)
      throw error
    }
  }

  /**
   * 批量缓存商品数据
   * @param {Array} products - 商品数据数组
   * @param {string} searchQuery - 搜索关键词
   * @returns {Promise<Array>} 缓存的商品数据数组
   */
  async batchCacheProducts(products, searchQuery = null) {
    try {
      const cachePromises = products.map(product =>
        this.cacheProduct(product, searchQuery)
      )
      return await Promise.all(cachePromises)
    } catch (error) {
      console.error('批量缓存商品数据失败:', error)
      throw error
    }
  }

  /**
   * 从缓存获取商品数据
   * @param {string} goodsId - 商品ID
   * @returns {Promise<Object|null>} 商品数据
   */
  async getCachedProduct(goodsId) {
    try {
      const product = await database.handleRequest({
        dbName: 'product_cache',
        cmd: 'findById',
        id: goodsId
      })

      // 检查是否过期
      if (product && new Date(product.expires_at) > new Date()) {
        return product
      }

      // 如果过期，删除缓存并返回null
      if (product) {
        await database.handleRequest({
          dbName: 'product_cache',
          cmd: 'delete',
          id: product._id
        })
      }

      return null
    } catch (error) {
      console.error('获取缓存商品数据失败:', error)
      return null
    }
  }

  /**
   * 根据搜索条件获取缓存商品
   * @param {Object} query - 查询条件
   * @param {number} limit - 限制数量
   * @returns {Promise<Array>} 商品数据数组
   */
  async getCachedProducts(query = {}, limit = 50) {
    try {
      // 添加未过期条件
      const cacheQuery = {
        ...query,
        expires_at: { $gt: new Date() }
      }

      const products = await database.handleRequest({
        dbName: 'product_cache',
        cmd: 'findLimit',
        query: cacheQuery,
        limit: limit,
        sort: { cached_at: -1 }
      })

      return products
    } catch (error) {
      console.error('获取缓存商品列表失败:', error)
      return []
    }
  }

  /**
   * 清理过期缓存
   * @returns {Promise<number>} 清理的数量
   */
  async cleanExpiredCache() {
    try {
      const expiredProducts = await database.handleRequest({
        dbName: 'product_cache',
        cmd: 'findLimit',
        query: {
          expires_at: { $lte: new Date() }
        },
        limit: 1000
      })

      let deleteCount = 0
      for (const product of expiredProducts) {
        await database.handleRequest({
          dbName: 'product_cache',
          cmd: 'delete',
          id: product._id
        })
        deleteCount++
      }

      console.log(`清理了 ${deleteCount} 个过期商品缓存`)
      return deleteCount
    } catch (error) {
      console.error('清理过期缓存失败:', error)
      return 0
    }
  }

  /**
   * 添加用户收藏
   * @param {string} userId - 用户ID
   * @param {Object} product - 商品数据
   * @returns {Promise<Object>} 收藏记录
   */
  async addUserFavorite(userId, product) {
    try {
      const favoriteData = {
        user_id: userId,
        goods_id: product.goods_id,
        goods_name: product.goods_name,
        goods_thumbnail_url: product.goods_thumbnail_url,
        min_group_price: product.min_group_price,
        promotion_rate: product.promotion_rate,
        mall_name: product.mall_name,
        added_at: new Date()
      }

      // 检查是否已收藏
      const existingFavorite = await database.handleRequest({
        dbName: 'user_favorites',
        cmd: 'findLimit',
        query: {
          user_id: userId,
          goods_id: product.goods_id
        },
        limit: 1
      })

      if (existingFavorite.length > 0) {
        throw new Error('商品已在收藏列表中')
      }

      const result = await database.handleRequest({
        dbName: 'user_favorites',
        cmd: 'insert',
        row: favoriteData
      })

      return result
    } catch (error) {
      console.error('添加用户收藏失败:', error)
      throw error
    }
  }

  /**
   * 移除用户收藏
   * @param {string} userId - 用户ID
   * @param {string} goodsId - 商品ID
   * @returns {Promise<boolean>} 是否成功移除
   */
  async removeUserFavorite(userId, goodsId) {
    try {
      const favorite = await database.handleRequest({
        dbName: 'user_favorites',
        cmd: 'findLimit',
        query: {
          user_id: userId,
          goods_id: goodsId
        },
        limit: 1
      })

      if (favorite.length > 0) {
        await database.handleRequest({
          dbName: 'user_favorites',
          cmd: 'delete',
          id: favorite[0]._id
        })
        return true
      }

      return false
    } catch (error) {
      console.error('移除用户收藏失败:', error)
      return false
    }
  }

  /**
   * 获取用户收藏列表
   * @param {string} userId - 用户ID
   * @param {number} limit - 限制数量
   * @param {number} skip - 跳过数量
   * @returns {Promise<Array>} 收藏列表
   */
  async getUserFavorites(userId, limit = 20, skip = 0) {
    try {
      const favorites = await database.handleRequest({
        dbName: 'user_favorites',
        cmd: 'findLimit',
        query: { user_id: userId },
        limit: limit,
        skip: skip,
        sort: { added_at: -1 }
      })

      return favorites
    } catch (error) {
      console.error('获取用户收藏列表失败:', error)
      return []
    }
  }

  /**
   * 添加搜索历史
   * @param {string} userId - 用户ID
   * @param {string} query - 搜索关键词
   * @param {Object} filters - 搜索条件
   * @param {number} resultCount - 结果数量
   * @returns {Promise<Object>} 搜索历史记录
   */
  async addSearchHistory(userId, query, filters = {}, resultCount = 0) {
    try {
      const historyData = {
        user_id: userId,
        query: query,
        filters: filters,
        result_count: resultCount,
        searched_at: new Date()
      }

      const result = await database.handleRequest({
        dbName: 'search_history',
        cmd: 'insert',
        row: historyData
      })

      return result
    } catch (error) {
      console.error('添加搜索历史失败:', error)
      throw error
    }
  }

  /**
   * 获取搜索历史
   * @param {string} userId - 用户ID
   * @param {number} limit - 限制数量
   * @returns {Promise<Array>} 搜索历史列表
   */
  async getSearchHistory(userId, limit = 20) {
    try {
      const history = await database.handleRequest({
        dbName: 'search_history',
        cmd: 'findLimit',
        query: { user_id: userId },
        limit: limit,
        sort: { searched_at: -1 }
      })

      return history
    } catch (error) {
      console.error('获取搜索历史失败:', error)
      return []
    }
  }

  /**
   * 清除搜索历史
   * @param {string} userId - 用户ID
   * @returns {Promise<number>} 清除的数量
   */
  async clearSearchHistory(userId) {
    try {
      const history = await database.handleRequest({
        dbName: 'search_history',
        cmd: 'findLimit',
        query: { user_id: userId },
        limit: 1000
      })

      let deleteCount = 0
      for (const record of history) {
        await database.handleRequest({
          dbName: 'search_history',
          cmd: 'delete',
          id: record._id
        })
        deleteCount++
      }

      return deleteCount
    } catch (error) {
      console.error('清除搜索历史失败:', error)
      return 0
    }
  }

  /**
   * 获取热门搜索关键词
   * @param {number} limit - 限制数量
   * @returns {Promise<Array>} 热门搜索关键词列表
   */
  async getPopularSearchKeywords(limit = 10) {
    try {
      const history = await database.handleRequest({
        dbName: 'search_history',
        cmd: 'findLimit',
        query: {},
        limit: 1000,
        sort: { searched_at: -1 }
      })

      // 统计关键词频率
      const keywordCount = {}
      history.forEach(record => {
        const query = record.query
        if (query && query.length > 0) {
          keywordCount[query] = (keywordCount[query] || 0) + 1
        }
      })

      // 按频率排序并返回前N个
      const popularKeywords = Object.entries(keywordCount)
        .sort(([,a], [,b]) => b - a)
        .slice(0, limit)
        .map(([keyword, count]) => ({
          keyword,
          count,
          last_searched: history.find(r => r.query === keyword)?.searched_at
        }))

      return popularKeywords
    } catch (error) {
      console.error('获取热门搜索关键词失败:', error)
      return []
    }
  }
}

module.exports = new ProductDatabaseService()