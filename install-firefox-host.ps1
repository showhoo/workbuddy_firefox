# WorkBuddy Firefox Native Messaging Host 注册脚本
# 用途：把 WorkBuddy 桌面端的 native host（com.workbuddy.extension）注册给 Firefox 使用。
# 前提：WorkBuddy 已至少启用过一次"浏览器控制"功能（它会下载 native host 到 ~/.workbuddy/browser-runtime/）。
# 用法：右键"使用 PowerShell 运行"，或在 PowerShell 中执行 .\install-firefox-host.ps1
param(
    [string]$FirefoxExtensionId = "workbuddy-firefox@showhoo.dev"
)

$ErrorActionPreference = "Stop"

$hostName = "com.workbuddy.extension"
$runtimeRoot = Join-Path $env:USERPROFILE ".workbuddy\browser-runtime"
$nativeHost = Join-Path $runtimeRoot "native-host\browser-extension-native-host.exe"

Write-Host "== WorkBuddy Firefox Native Host 注册 ==" -ForegroundColor Cyan

if (-not (Test-Path $nativeHost)) {
    Write-Host "[X] 未找到 native host: $nativeHost" -ForegroundColor Red
    Write-Host ""
    Write-Host "说明: WorkBuddy 首次启用浏览器控制时才会下载安装 native host。"
    Write-Host "请先在 WorkBuddy 中对任意 Chromium 内核浏览器使用一次浏览器控制,"
    Write-Host "或确认 WorkBuddy 主程序为最新版并重启它, 然后重新运行本脚本。"
    exit 1
}
Write-Host "[OK] native host: $nativeHost"

# Firefox 专用 manifest(独立文件, 避免被 WorkBuddy 自身的清单覆盖)
$manifestPath = Join-Path $runtimeRoot "com.workbuddy.extension.firefox.json"
$manifest = @{
    name              = $hostName
    description       = "Browser MCP extension relay"
    path              = $nativeHost
    type              = "stdio"
    allowed_extensions = @($FirefoxExtensionId)
}
$json = $manifest | ConvertTo-Json -Depth 4
[System.IO.File]::WriteAllText($manifestPath, $json)
Write-Host "[OK] manifest: $manifestPath"

# 注册 HKCU\Mozilla\NativeMessagingHosts 注册表键
$regKey = "HKCU:\Software\Mozilla\NativeMessagingHosts\$hostName"
if (-not (Test-Path $regKey)) {
    New-Item -Path $regKey -Force | Out-Null
}
Set-Item -Path $regKey -Value $manifestPath
$check = (Get-ItemProperty -Path $regKey)."(default)"
if ("$check" -ne $manifestPath) {
    Write-Host "[X] 注册表写入校验失败" -ForegroundColor Red
    exit 1
}
Write-Host "[OK] 注册表: $regKey -> $manifestPath"

Write-Host ""
Write-Host "完成。重启 Firefox 后, WorkBuddy 扩展即可连接 WorkBuddy 桌面端。" -ForegroundColor Green
Write-Host "(若扩展为 about:debugging 临时加载, 每次重载后需保持 Firefox 与 WorkBuddy 均在运行)"
