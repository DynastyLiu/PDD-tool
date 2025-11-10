const axios = require('axios')
const http = require('http')
const https = require('https')

function getImageBase64(url) {
  return new Promise((resolve, reject) => {
    const protocol = url.startsWith('https') ? https : http
    protocol.get(url, (res) => {
      const chunks = []
      res.on('data', (chunk) => {
        chunks.push(chunk)
      })
      res.on('end', () => {
        const buffer = Buffer.concat(chunks)
        const base64 = buffer.toString('base64')
        resolve(base64)
      })
      res.on('error', reject)
    }).on('error', reject)
  })
}

const httpAgent = new http.Agent({
  keepAlive: true,
  maxSockets: 20,
  timeout: 15000
})

const httpsAgent = new https.Agent({
  keepAlive: true,
  maxSockets: 20,
  rejectUnauthorized: true,
  timeout: 15000
})

const axiosInstance = axios.create({
  httpAgent,
  httpsAgent,
  timeout: 30000,
  decompress: true
})

async function request(args) {
  const result = { data: null, error: null }

  if (args.getBase64) {
    try {
      const base64 = await getImageBase64(args.url)
      return { data: base64 }
    } catch (error) {
      return { error: { message: error.message } }
    }
  }

  const axiosParams = {
    ...args.axiosParams,
    httpAgent,
    httpsAgent,
    timeout: args.timeout || 30000
  }

  try {
    const response = await axiosInstance(axiosParams)
    result.data = response.data
  } catch (error) {
    let errorInfo = { message: error.message }
    if (error.response) {
      errorInfo.status = error.response.status || null
      result.data = error.response.data || null
    }
    result.error = errorInfo
  }

  return result
}

module.exports = {
  request
}