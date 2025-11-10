const { spawn } = require('child_process')
const path = require('path')
const fs = require('fs')
const net = require('net')

// 设置控制台编码为UTF-8
if (process.platform === 'win32') {
  spawn('cmd', ['/c', 'chcp 65001'], { stdio: 'ignore', shell: true }).unref()
}

console.log('🚀 启动拼多多工具箱（最终版）...')

async function checkPort(port) {
  return new Promise((resolve) => {
    const server = net.createServer()
    server.listen(port, () => {
      server.once('close', () => resolve(true))
      server.close()
    })
    server.on('error', () => resolve(false))
  })
}

async function killProcessOnPort(port) {
  try {
    if (process.platform === 'win32') {
      const netstat = require('child_process').execSync(`netstat -ano | findstr :${port}`, { encoding: 'utf-8' })
      if (netstat) {
        const lines = netstat.split('\n')
        for (const line of lines) {
          const parts = line.trim().split(/\s+/)
          const pid = parts[parts.length - 1]
          if (pid && pid !== 'PID') {
            try {
              require('child_process').execSync(`taskkill /PID ${pid} /F`, { stdio: 'ignore' })
              console.log(`✓ 已杀死端口 ${port} 占用进程: ${pid}`)
            } catch (e) {
              // 忽略错误
            }
          }
        }
      }
    }
  } catch (e) {
    // 忽略清理错误
  }
}

async function startApp() {
  try {
    // 检查构建文件是否存在
    const mainPath = path.join(__dirname, 'out', 'main', 'index.js')
    const rendererPath = path.join(__dirname, 'out', 'renderer')

    if (!fs.existsSync(mainPath)) {
      console.error('❌ 构建文件不存在，请先运行构建命令')
      console.log('💡 运行: npm run build 或 node start-fixed.js')
      process.exit(1)
    }

    if (!fs.existsSync(rendererPath)) {
      console.error('❌ 前端构建文件不存在，请先运行构建命令')
      console.log('💡 运行: npm run build 或 node start-fixed.js')
      process.exit(1)
    }

    // 步骤1：清理端口
    console.log('🔌 清理端口资源...')
    await killProcessOnPort(5173)

    // 步骤2：启动前端服务器
    console.log('🌐 启动前端服务器...')
    const serverProcess = spawn('npx', ['http-server', 'out/renderer', '-p', '5173', '--cors', '-g'], {
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: true
    })

    // 监听服务器输出
    serverProcess.stdout.on('data', (data) => {
      const output = data.toString()
      if (output.includes('Available on:') || output.includes('Hit CTRL-C')) {
        console.log('✅ 前端服务器已启动')
      }
    })

    serverProcess.stderr.on('data', (data) => {
      console.error('服务器错误:', data.toString())
    })

    // 等待服务器启动
    console.log('⏳ 等待前端服务器启动...')
    await new Promise(resolve => setTimeout(resolve, 3000))

    // 步骤3：启动Electron应用
    console.log('🎯 启动Electron应用...')

    const electronPath = process.platform === 'win32'
      ? path.resolve(__dirname, 'node_modules', 'electron', 'dist', 'electron.exe')
      : path.resolve(__dirname, 'node_modules', 'electron', 'dist', 'electron')

    // 检查electron是否存在
    if (!fs.existsSync(electronPath)) {
      console.error('❌ Electron可执行文件不存在:', electronPath)
      console.log('💡 请确保已正确安装 electron')
      process.exit(1)
    }

    // 设置环境变量
    const env = {
      ...process.env,
      NODE_PATH: path.resolve(__dirname, 'node_modules'),
      ELECTRON_IS_DEV: '0'
    }

    // 直接启动Electron，使用当前目录作为入口（Electron会从package.json读取main字段）
    const electronProcess = spawn(electronPath, ['.'], {
      stdio: 'inherit',
      shell: process.platform === 'win32',
      cwd: __dirname,
      env: env
    })

    console.log('✅ Electron应用启动完成')
    console.log('📱 应用窗口应该已打开')

    // 监听进程退出
    electronProcess.on('close', (code) => {
      console.log(`\n应用退出，代码: ${code}`)
      serverProcess.kill()
      // 清理临时文件
      try {
        fs.unlinkSync(tempEntryPath)
      } catch (e) {
        // 忽略清理错误
      }
    })

    electronProcess.on('error', (error) => {
      console.error('Electron启动失败:', error)
      serverProcess.kill()
      // 清理临时文件
      try {
        fs.unlinkSync(tempEntryPath)
      } catch (e) {
        // 忽略清理错误
      }
    })

    serverProcess.on('close', (code) => {
      console.log(`\n前端服务器退出，代码: ${code}`)
      electronProcess.kill()
      // 清理临时文件
      try {
        fs.unlinkSync(tempEntryPath)
      } catch (e) {
        // 忽略清理错误
      }
    })

    // 监听Ctrl+C来优雅退出
    process.on('SIGINT', () => {
      console.log('\n👋 正在关闭应用...')
      electronProcess.kill('SIGINT')
      serverProcess.kill('SIGINT')
      // 清理临时文件
      try {
        fs.unlinkSync(tempEntryPath)
      } catch (e) {
        // 忽略清理错误
      }
      process.exit(0)
    })

  } catch (error) {
    console.error('启动失败:', error)
    process.exit(1)
  }
}

// 启动应用
startApp()