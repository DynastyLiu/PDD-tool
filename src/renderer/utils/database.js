/**
 * 数据库操作工具类
 */

class Database {
  constructor() {
    this.collections = {}
  }

  async create(collection, data) {
    try {
      const response = await window.electronAPI.db({
        dbName: collection,
        cmd: 'insert',
        row: data
      })

      return {
        success: true,
        data: response
      }
    } catch (error) {
      return {
        success: false,
        error: {
          message: error.message || '创建数据失败'
        }
      }
    }
  }

  async find(collection, query = {}, options = {}) {
    try {
      const {
        limit = 50,
        skip = 0,
        sort = { createdAt: -1 }
      } = options

      const response = await window.electronAPI.db({
        dbName: collection,
        cmd: 'findLimit',
        query,
        limit,
        skip,
        sort
      })

      return {
        success: true,
        data: response
      }
    } catch (error) {
      return {
        success: false,
        error: {
          message: error.message || '查询数据失败'
        }
      }
    }
  }

  async findOne(collection, query) {
    try {
      const response = await window.electronAPI.db({
        dbName: collection,
        cmd: 'findById',
        id: query._id || query.id
      })

      return {
        success: true,
        data: response
      }
    } catch (error) {
      return {
        success: false,
        error: {
          message: error.message || '查询单条数据失败'
        }
      }
    }
  }

  async update(collection, query, data) {
    try {
      const updateData = {
        ...data,
        updatedAt: new Date()
      }

      const response = await window.electronAPI.db({
        dbName: collection,
        cmd: 'update',
        row: {
          ...query,
          ...updateData
        }
      })

      return {
        success: true,
        data: response
      }
    } catch (error) {
      return {
        success: false,
        error: {
          message: error.message || '更新数据失败'
        }
      }
    }
  }

  async delete(collection, query) {
    try {
      const response = await window.electronAPI.db({
        dbName: collection,
        cmd: 'delete',
        id: query._id || query.id
      })

      return {
        success: true,
        data: response
      }
    } catch (error) {
      return {
        success: false,
        error: {
          message: error.message || '删除数据失败'
        }
      }
    }
  }

  async count(collection, query = {}) {
    try {
      const response = await window.electronAPI.db({
        dbName: collection,
        cmd: 'count',
        query
      })

      return {
        success: true,
        data: response
      }
    } catch (error) {
      return {
        success: false,
        error: {
          message: error.message || '统计数据失败'
        }
      }
    }
  }

  async createMany(collection, dataList) {
    try {
      const response = await window.electronAPI.db({
        dbName: collection,
        cmd: 'insertMany',
        rows: dataList
      })

      return {
        success: true,
        data: response
      }
    } catch (error) {
      return {
        success: false,
        error: {
          message: error.message || '批量创建数据失败'
        }
      }
    }
  }

  async deleteMany(collection, query = {}) {
    try {
      const response = await window.electronAPI.db({
        dbName: collection,
        cmd: 'batchDelete',
        query
      })

      return {
        success: true,
        data: response
      }
    } catch (error) {
      return {
        success: false,
        error: {
          message: error.message || '批量删除数据失败'
        }
      }
    }
  }
}

export default new Database()