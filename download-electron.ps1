$ProgressPreference = 'SilentlyContinue'
$url = 'https://npmmirror.com/mirrors/electron/v28.3.3/electron-v28.3.3-win32-x64.zip'
$output = 'c:\Users\86199\Desktop\tool2\pdd-tool-app\electron-temp.zip'
$maxRetries = 3
$retryCount = 0

Write-Host "正在从淘宝镜像下载 electron v28.3.3..."
Write-Host "下载地址: $url"

while ($retryCount -lt $maxRetries) {
    $retryCount++
    Write-Host "尝试 $retryCount/$maxRetries ..."

    try {
        Invoke-WebRequest -Uri $url -OutFile $output -TimeoutSec 300 -UseBasicParsing

        Write-Host "✓ 下载完成！"
        $fileSize = (Get-Item $output).Length / 1MB
        Write-Host "文件大小: $($fileSize.ToString('0.00')) MB"

        if ((Test-Path $output) -and ((Get-Item $output).Length -gt 1000000)) {
            Write-Host "✓ 下载验证成功"
            exit 0
        }
    } catch {
        Write-Host "✗ 下载失败: $($_.Exception.Message)"
        if ($retryCount -lt $maxRetries) {
            Write-Host "等待5秒后重试..."
            Start-Sleep -Seconds 5
        }
    }
}

Write-Host "✗ 下载失败，已达到最大重试次数"
exit 1
