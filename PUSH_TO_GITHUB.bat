@echo off
chcp 65001 >nul
echo ========================================
echo   GitHub 推送脚本 / GitHub Push Script
echo ========================================
echo.

echo [步骤 1/4] 检查网络连接...
echo [Step 1/4] Checking network connection...
ping -n 1 github.com >nul 2>&1
if %errorlevel% neq 0 (
    echo ❌ 无法连接到 GitHub
    echo ❌ Cannot connect to GitHub
    echo.
    echo 可能的原因 / Possible reasons:
    echo 1. 需要使用代理或 VPN / Need proxy or VPN
    echo 2. GitHub 被防火墙阻止 / GitHub blocked by firewall
    echo 3. 网络连接问题 / Network connection issue
    echo.
    echo 请配置代理后重试 / Please configure proxy and retry:
    echo   git config --global http.proxy http://your-proxy:port
    echo   git config --global https.proxy https://your-proxy:port
    echo.
    pause
    exit /b 1
)

echo ✓ 网络连接正常
echo ✓ Network connection OK
echo.

echo [步骤 2/4] 检查 Git 仓库状态...
echo [Step 2/4] Checking Git repository status...
git status
echo.

echo [步骤 3/4] 准备推送到 GitHub...
echo [Step 3/4] Preparing to push to GitHub...
echo.
echo 远程仓库 / Remote repository:
git remote -v
echo.

echo [步骤 4/4] 推送代码到 GitHub...
echo [Step 4/4] Pushing code to GitHub...
echo.
echo 注意:GitHub 将要求身份验证
echo Note: GitHub will require authentication
echo.
echo 请使用以下任一方式 / Please use one of:
echo   1. Personal Access Token (推荐)
echo   2. SSH key
echo.

git push -u origin master

if %errorlevel% equ 0 (
    echo.
    echo ========================================
    echo   ✓ 推送成功! / Push successful!
    echo ========================================
    echo.
    echo 请访问 / Please visit:
    echo https://github.com/DynastyLiu/PDD-tool
    echo.
) else (
    echo.
    echo ========================================
    echo   ❌ 推送失败 / Push failed
    echo ========================================
    echo.
    echo 请检查 / Please check:
    echo 1. GitHub 身份验证 / GitHub authentication
    echo 2. 网络连接 / Network connection  
    echo 3. 代理设置 / Proxy settings
    echo.
)

pause
