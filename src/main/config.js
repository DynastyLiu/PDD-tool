const path = require('path')
const fs = require('fs')

process.env.ROOT = path.join(__dirname, '../..')
// electron-vite 编译输出到 'out' 目录，生产环境使用 'dist-electron'
process.env.DIST = process.env.VITE_DEV_SERVER_URL
  ? path.join(process.env.ROOT, 'out')  // 开发环境：electron-vite 的输出目录
  : path.join(process.env.ROOT, 'dist-electron')  // 生产环境：打包后的输出目录
process.env.VITE_PUBLIC = process.env.VITE_DEV_SERVER_URL ?
  path.join(process.env.ROOT, 'public') :
  path.join(process.env.ROOT, 'dist')

// AppTitle 将在运行时动态获取，不在编译时获取
const AppTitle = '拼多多工具箱'

// 图标路径配置 - 尝试多个可能的位置
const possibleIconPaths = [
  path.join(__dirname, 'icon.png'),                    // 1. 编译后的out/main/icon.png
  path.join(__dirname, '../../assets/icon.png'),       // 2. 源码assets/icon.png
  path.join(process.env.ROOT, 'assets/icon.png'),      // 3. 项目根目录assets/icon.png
  path.join(process.env.ROOT, 'public/icon.png'),      // 4. public/icon.png
  path.join(process.resourcesPath || process.env.ROOT, 'assets/icon.png') // 5. 打包后资源路径
]

let IconPath = null
for (const iconPath of possibleIconPaths) {
  if (fs.existsSync(iconPath)) {
    IconPath = iconPath
    break
  }
}

// 如果找不到图标,使用null而不是报错
if (!IconPath) {
  IconPath = possibleIconPaths[0] // 使用默认路径,即使不存在
}

process.env['ELECTRON_DISABLE_SECURITY_WARNINGS'] = 'true'

const HomePreload = path.join(process.env.DIST, 'preload/index.js')
const HomeIndexUrl = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5173'

fs.access(IconPath, fs.constants.F_OK, (err) => {
  if (err) {
    console.error(`图标文件不存在或无法访问：${IconPath}`, err)
  } else {
    console.log(`图标文件存在：${IconPath}`)
  }
})

// 拼多多API配置
const PDDConfig = {
  // API网关地址
  apiBaseUrl: 'https://gw-api.pinduoduo.com/api/router',

  // 应用凭证 (从环境变量或使用默认值)
  clientId: process.env.PDD_CLIENT_ID || '346c17a71a2a41bf9565b18554a8429d',
  clientSecret: process.env.PDD_CLIENT_SECRET || '679711fc9ac16d073d99b5ce6ac1851421d4982e',

  // OAuth配置 - OAuth服务器运行在3000端口，Vite dev server运行在5173端口
  oauth: {
    redirectUri: process.env.PDD_REDIRECT_URI || 'http://localhost:3000/callback',
    scope: 'mall.write mall.read'
  },

  // 请求配置
  timeout: 30000,
  retryCount: 3,
  retryDelay: 1000
}

module.exports = {
  AppTitle,
  IconPath,
  HomePreload,
  HomeIndexUrl,
  PDDConfig
}