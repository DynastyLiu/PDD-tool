const { spawn } = require('child_process')
const path = require('path')
const fs = require('fs')

// 设置控制台编码为UTF-8
if (process.platform === 'win32') {
  spawn('cmd', ['/c', 'chcp 65001'], { stdio: 'ignore', shell: true }).unref()
}

console.log('🚀 启动拼多多工具箱（修复版）...')

async function startApp() {
  try {
    // 步骤1：构建应用
    console.log('📦 构建应用...')
    try {
      await runCommand('npx', ['electron-vite', 'build'])
    } catch (buildError) {
      console.warn('⚠️  构建失败，尝试使用已有的构建输出:', buildError.message)
      // 如果构建失败，继续使用现有的out目录
    }

    // 步骤2：修复构建输出
    console.log('🔧 修复构建输出...')
    fixBuildOutput()

    // 步骤2.5：清理5173端口（防止被占用）
    console.log('🔌 清理可能被占用的端口...')
    try {
      if (process.platform === 'win32') {
        const netstat = require('child_process').execSync('netstat -ano | findstr :5173', { encoding: 'utf-8' })
        if (netstat) {
          const lines = netstat.split('\n')
          for (const line of lines) {
            const parts = line.trim().split(/\s+/)
            const pid = parts[parts.length - 1]
            if (pid && pid !== 'PID') {
              try {
                require('child_process').execSync(`taskkill /PID ${pid} /F`, { stdio: 'ignore' })
                console.log(`✓ 已杀死端口占用进程: ${pid}`)
              } catch (e) {
                // 忽略错误
              }
            }
          }
        }
      }
    } catch (e) {
      // 忽略清理错误，继续启动
    }

    // 步骤3：启动前端服务器
    console.log('🌐 启动前端服务器...')
    const serverProcess = spawn('npx', ['http-server', 'out/renderer', '-p', '5173', '--cors', '-g'], {
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: true
    })

    // 等待服务器启动
    console.log('⏳ 等待前端服务器启动...')
    await new Promise(resolve => setTimeout(resolve, 3000))

    // 步骤4：启动Electron应用
    console.log('🎯 启动桌面应用...')
    const electronPath = process.platform === 'win32'
      ? path.resolve(process.cwd(), 'node_modules/electron/dist/electron.exe')
      : path.resolve(process.cwd(), 'node_modules/electron/dist/electron')

    // 检查electron是否存在
    if (!fs.existsSync(electronPath)) {
      console.warn('⚠️  electron可执行文件不存在: ' + electronPath)
      console.warn('💡 请运行: npm install --save-dev electron@28.3.3')
      console.error('✗ 无法启动应用，electron模块不完整')
      process.exit(1)
    }

    // 使用. (当前目录) 让electron自动从package.json中读取main入口
    const electronProcess = spawn(electronPath, ['.'], {
      stdio: 'inherit',
      shell: process.platform === 'win32',
      cwd: process.cwd(),
      env: {
        ...process.env,
        NODE_PATH: path.resolve(process.cwd(), 'node_modules')
      }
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

    // 监听进程
    electronProcess.on('close', (code) => {
      console.log(`\n应用退出，代码: ${code}`)
      serverProcess.kill()
    })

    electronProcess.on('error', (error) => {
      console.error('Electron启动失败:', error)
      serverProcess.kill()
    })

    serverProcess.on('close', (code) => {
      console.log(`\n前端服务器退出，代码: ${code}`)
      electronProcess.kill()
    })

    // 监听Ctrl+C来优雅退出
    process.on('SIGINT', () => {
      console.log('\n👋 正在关闭应用...')
      electronProcess.kill('SIGINT')
      serverProcess.kill('SIGINT')
      process.exit(0)
    })

  } catch (error) {
    console.error('启动��败:', error)
  }
}

function runCommand(command, args) {
  return new Promise((resolve, reject) => {
    const env = {
      ...process.env,
      NODE_OPTIONS: '--experimental-modules',
      LANG: 'zh_CN.UTF-8',
      LC_ALL: 'zh_CN.UTF-8',
      CHCP: '65001'
    }
    const child = spawn(command, args, {
      stdio: 'inherit',
      shell: true,
      env
    })

    child.on('close', (code) => {
      if (code === 0) {
        resolve()
      } else {
        reject(new Error(`命令执行失败，退出码: ${code}`))
      }
    })

    child.on('error', (error) => {
      reject(error)
    })
  })
}

// 修复构建输出函数
function fixBuildOutput() {
  const srcDir = path.join(__dirname, 'src/main')
  const outDir = path.join(__dirname, 'out/main')

  // 确保输出目录存在
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true })
  }

  // 需要复制的文件列表
  const filesToCopy = [
    'config.js',
    'database.js',
    'tray.js',
    'window.js',
    'ipc.js'
  ]

  // 复制单个文件
  filesToCopy.forEach(file => {
    const srcFile = path.join(srcDir, file)
    const outFile = path.join(outDir, file)

    if (fs.existsSync(srcFile)) {
      fs.copyFileSync(srcFile, outFile)
      console.log(`✅ 已复制: ${file}`)
    } else {
      console.log(`❌ 源文件不存在: ${file}`)
    }
  })

  // 复制整个services目录
  const srcServices = path.join(srcDir, 'services')
  const outServices = path.join(outDir, 'services')

  if (fs.existsSync(srcServices)) {
    // 删除旧的services目录
    if (fs.existsSync(outServices)) {
      fs.rmSync(outServices, { recursive: true, force: true })
    }

    // 复制services目录
    copyDirectory(srcServices, outServices)
    console.log('✅ 已复制: services目录')
  } else {
    console.log('❌ services目录不存在')
  }

  console.log('🎉 构建修复完成!')
}

// 递归复制目录的函数
function copyDirectory(src, dest) {
  fs.mkdirSync(dest, { recursive: true })

  const entries = fs.readdirSync(src, { withFileTypes: true })

  for (const entry of entries) {
    const srcPath = path.join(src, entry.name)
    const destPath = path.join(dest, entry.name)

    if (entry.isDirectory()) {
      copyDirectory(srcPath, destPath)
    } else {
      fs.copyFileSync(srcPath, destPath)
    }
  }
}

// 启动应用
startApp()