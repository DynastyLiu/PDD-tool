import { defineStore } from 'pinia'

export const useAppStore = defineStore('app', {
  state: () => ({
    title: '拼多多工具箱',
    version: '1.0.0',
    isMaximized: false,
    currentPage: 'dashboard',
    shops: [],
    statistics: {}
  }),

  getters: {
    getTitle: (state) => state.title,
    getVersion: (state) => state.version,
    getIsMaximized: (state) => state.isMaximized,
    getCurrentPage: (state) => state.currentPage,
    getShops: (state) => state.shops,
    getStatistics: (state) => state.statistics
  },

  actions: {
    setTitle(title) {
      this.title = title
    },

    setVersion(version) {
      this.version = version
    },

    setIsMaximized(isMaximized) {
      this.isMaximized = isMaximized
    },

    setCurrentPage(page) {
      this.currentPage = page
    },

    setShops(shops) {
      this.shops = shops
    },

    addShop(shop) {
      this.shops.push(shop)
    },

    updateShop(shopId, shopData) {
      const index = this.shops.findIndex(shop => shop._id === shopId)
      if (index !== -1) {
        this.shops[index] = { ...this.shops[index], ...shopData }
      }
    },

    removeShop(shopId) {
      const index = this.shops.findIndex(shop => shop._id === shopId)
      if (index !== -1) {
        this.shops.splice(index, 1)
      }
    },

    setStatistics(statistics) {
      this.statistics = statistics
    }
  },

  persist: {
    key: 'pdd-tool-app',
    storage: localStorage,
    paths: ['shops', 'statistics']
  }
})