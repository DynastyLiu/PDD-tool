/**
 * HTTP请求工具类
 */

class Request {
  constructor() {
    this.baseURL = ''
    this.timeout = 10000
  }

  async request(options) {
    const {
      url,
      method = 'GET',
      data = null,
      headers = {},
      params = null,
      timeout = this.timeout
    } = options

    try {
      const response = await window.electronAPI.http({
        url: this.buildURL(url, params),
        method,
        data,
        headers,
        timeout,
        axiosParams: {
          method: method.toLowerCase(),
          url: this.buildURL(url, params),
          data,
          headers
        }
      })

      if (response.error) {
        throw new Error(response.error.message || '请求失败')
      }

      return {
        success: true,
        data: response.data,
        status: 200
      }
    } catch (error) {
      return {
        success: false,
        error: {
          message: error.message || '网络请求失败',
          code: error.code || 'NETWORK_ERROR'
        },
        status: error.status || 500
      }
    }
  }

  buildURL(url, params) {
    if (!params) return url

    const queryString = Object.keys(params)
      .map(key => `${encodeURIComponent(key)}=${encodeURIComponent(params[key])}`)
      .join('&')

    return queryString ? `${url}?${queryString}` : url
  }

  get(url, params = {}, options = {}) {
    return this.request({
      url,
      method: 'GET',
      params,
      ...options
    })
  }

  post(url, data = {}, options = {}) {
    return this.request({
      url,
      method: 'POST',
      data,
      ...options
    })
  }

  put(url, data = {}, options = {}) {
    return this.request({
      url,
      method: 'PUT',
      data,
      ...options
    })
  }

  delete(url, options = {}) {
    return this.request({
      url,
      method: 'DELETE',
      ...options
    })
  }
}

export default new Request()