const { spawn } = require('child_process')
const path = require('path')

// 设置控制台编码为UTF-8
if (process.platform === 'win32') {
  const { spawn } = require('child_process')
  // 在Windows上设置控制台代码页为UTF-8
  spawn('cmd', ['/c', 'chcp 65001'], { stdio: 'ignore', shell: true }).unref()
}

console.log('启动开发服务器...')

// 设置环境变量确保UTF-8编码
const env = {
  ...process.env,
  NODE_OPTIONS: '--experimental-modules',
  LANG: 'zh_CN.UTF-8',
  LC_ALL: 'zh_CN.UTF-8',
  CHCP: '65001'
}

// 启动 electron-vite dev
const electronVite = spawn('npx', ['electron-vite', 'dev'], {
  stdio: 'inherit',
  shell: true,
  cwd: __dirname,
  env
})

electronVite.on('close', (code) => {
  console.log(`开发服务器退出，代码: ${code}`)
})

electronVite.on('error', (err) => {
  console.error('启动开发服务器失败:', err)
  process.exit(1)
})