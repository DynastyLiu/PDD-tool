const https = require('https');
const fs = require('fs');
const path = require('path');
const { URL } = require('url');

// Try multiple mirrors
const mirrors = [
  'https://github.com/electron/electron/releases/download/v28.3.3/electron-v28.3.3-win32-x64.zip',
  'https://mirror.ghproxy.com/https://github.com/electron/electron/releases/download/v28.3.3/electron-v28.3.3-win32-x64.zip',
  'https://npmmirror.com/mirrors/electron/v28.3.3/electron-v28.3.3-win32-x64.zip'
];

const output = path.join(__dirname, 'electron-temp.zip');
const maxRetries = 2;
let retryCount = 0;
let currentMirrorIndex = 0;

console.log('正在下载 electron v28.3.3...');

function downloadElectron() {
  if (currentMirrorIndex >= mirrors.length) {
    console.error('✗ 所有镜像都已尝试失败');
    process.exit(1);
  }

  const url = mirrors[currentMirrorIndex];
  retryCount++;

  if (retryCount > maxRetries) {
    currentMirrorIndex++;
    retryCount = 0;
    if (currentMirrorIndex < mirrors.length) {
      console.log(`切换到镜像 ${currentMirrorIndex + 1}/${mirrors.length}...`);
      setTimeout(downloadElectron, 2000);
    } else {
      console.error('✗ 下载失败，已达到最大重试次数');
      process.exit(1);
    }
    return;
  }

  console.log(`镜像 ${currentMirrorIndex + 1}/${mirrors.length}, 尝试 ${retryCount}/${maxRetries} ...`);
  console.log(`下载地址: ${url}`);

  const urlObj = new URL(url);
  const agent = https;

  const options = {
    hostname: urlObj.hostname,
    path: urlObj.pathname + urlObj.search,
    method: 'GET',
    timeout: 300000,
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
    }
  };

  const request = agent.get(options, (response) => {
    // Handle redirects
    if (response.statusCode === 301 || response.statusCode === 302 || response.statusCode === 307 || response.statusCode === 308) {
      console.log(`重定向到: ${response.headers.location}`);
      const redirectUrl = response.headers.location;
      const newUrlObj = new URL(redirectUrl);

      const redirectRequest = https.get({
        hostname: newUrlObj.hostname,
        path: newUrlObj.pathname + newUrlObj.search,
        method: 'GET',
        timeout: 300000,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      }, (redirectResponse) => {
        if (redirectResponse.statusCode !== 200) {
          console.error(`✗ HTTP 错误: ${redirectResponse.statusCode}`);
          setTimeout(downloadElectron, 5000);
          return;
        }
        downloadWithResponse(redirectResponse);
      }).on('error', (err) => {
        console.error('✗ 重定向请求错误:', err.message);
        setTimeout(downloadElectron, 5000);
      }).on('timeout', function() {
        this.destroy();
        console.error('✗ 重定向请求超时');
        setTimeout(downloadElectron, 5000);
      });

      response.resume();
      return;
    }

    if (response.statusCode !== 200) {
      console.error(`✗ HTTP 错误: ${response.statusCode}`);
      setTimeout(downloadElectron, 5000);
      return;
    }

    downloadWithResponse(response);
  });

  function downloadWithResponse(response) {
    const fileStream = fs.createWriteStream(output);
    const contentLength = parseInt(response.headers['content-length'], 10);
    let downloadedSize = 0;

    console.log(`文件大小: ${(contentLength / 1024 / 1024).toFixed(2)} MB`);

    response.on('data', (chunk) => {
      downloadedSize += chunk.length;
      const percent = ((downloadedSize / contentLength) * 100).toFixed(2);
      process.stdout.write(`\r下载进度: ${percent}% (${(downloadedSize / 1024 / 1024).toFixed(2)}MB)`);
    });

    response.pipe(fileStream);

    fileStream.on('finish', () => {
      const stats = fs.statSync(output);
      console.log(`\n✓ 下载完成！`);
      console.log(`文件大小: ${(stats.size / 1024 / 1024).toFixed(2)} MB`);

      if (stats.size > 50000000) { // At least 50MB
        console.log('✓ 下载验证成功');
        process.exit(0);
      } else {
        console.error('✗ 下载的文件过小，可能损坏');
        fs.unlinkSync(output);
        setTimeout(downloadElectron, 5000);
      }
    });

    fileStream.on('error', (err) => {
      console.error('\n✗ 文件写入错误:', err.message);
      fs.unlink(output, () => {});
      setTimeout(downloadElectron, 5000);
    });
  }

  request.on('error', (err) => {
    console.error('✗ 下载错误:', err.message);
    setTimeout(downloadElectron, 5000);
  });

  request.on('timeout', function() {
    this.destroy();
    console.error('✗ 下载超时');
    setTimeout(downloadElectron, 5000);
  });
}

downloadElectron();
