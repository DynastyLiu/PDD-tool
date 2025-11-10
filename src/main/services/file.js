const axios = require('axios')
const http = require('http')
const https = require('https')

function convertBase64UrlToFile(base64, picName) {
  if (!picName) picName = 'image.jpg'
  const urlData = base64
  const type = 'image/jpeg'
  const bytes = Buffer.from(urlData, 'base64')
  return new File([bytes], picName, { type })
}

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

const axiosInstance = axios.create({
  timeout: 30000,
  decompress: true
})

async function uploadFile(args) {
  const {
    url,
    fileUrl,
    base64Img,
    fileName,
    formFileName = 'file',
    data = {},
    dataType = 'html',
    method = 'POST',
    headers = {},
    timeout = 30000
  } = args

  let base64 = base64Img
  if (!base64 && fileUrl) {
    base64 = await getImageBase64(fileUrl)
  }

  if (!base64) {
    return { error: { message: '没有提供图片数据' } }
  }

  const file = convertBase64UrlToFile(base64, fileName)
  const fd = new FormData()
  fd.append(formFileName, file)

  for (const key in data) {
    fd.append(key, data[key])
  }

  const result = { data: null, error: null }

  const axiosParams = {
    url,
    method,
    headers,
    timeout,
    data: fd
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
  uploadFile
}