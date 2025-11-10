/**
 * Electron API Wrapper
 * 解决electron模块加载问题，提供正确的Electron APIs
 */

const path = require('path');
const fs = require('fs');

// 检查是否在Electron运行时中
const isElectronRuntime = process.versions && process.versions.electron;

if (isElectronRuntime) {
  // 在Electron运行时中，使用全局的electron APIs
  const electronApis = {
    app: require('electron').app,
    BrowserWindow: require('electron').BrowserWindow,
    ipcMain: require('electron').ipcMain,
    Menu: require('electron').Menu,
    MenuItem: require('electron').MenuItem,
    Tray: require('electron').Tray,
    nativeImage: require('electron').nativeImage,
    shell: require('electron').shell,
    dialog: require('electron').dialog,
    protocol: require('electron').protocol,
    session: require('electron').session,
    webContents: require('electron').webContents,
    // 添加其他可能需要的API
    crashReporter: require('electron').crashReporter,
    autoUpdater: require('electron').autoUpdater,
    net: require('electron').net,
    // 添加其他常用API
    screen: require('electron').screen,
    clipboard: require('electron').clipboard,
    globalShortcut: require('electron').globalShortcut,
    powerMonitor: require('electron').powerMonitor,
    powerSaveBlocker: require('electron').powerSaveBlocker
  };

  module.exports = electronApis;
} else {
  // 不在Electron运行时中，返回可执行文件路径
  const pathFile = path.join(__dirname, 'node_modules', 'electron', 'path.txt');

  function getElectronPath() {
    let executablePath;
    if (fs.existsSync(pathFile)) {
      executablePath = fs.readFileSync(pathFile, 'utf-8').trim();
    }
    if (process.env.ELECTRON_OVERRIDE_DIST_PATH) {
      return path.join(process.env.ELECTRON_OVERRIDE_DIST_PATH, executablePath || 'electron');
    }
    if (executablePath) {
      return path.join(__dirname, 'node_modules', 'electron', 'dist', executablePath);
    } else {
      throw new Error('Electron failed to install correctly, please delete node_modules/electron and try installing again');
    }
  }

  module.exports = getElectronPath();
}