# WorkBuddy Firefox Native Messaging Host 注册脚本
# 用途：自动检测并注册 WorkBuddy 国内版（com.workbuddy.extension）与海外版（com.workbuddy_ai.extension）
#       的 native host 给 Firefox 使用，同时授权 AMO 官方商店版与 GitHub 自托管版两个扩展 ID。
# 前提：WorkBuddy 已至少启用过一次"浏览器控制"功能（它会下载 native host 到 ~/.workbuddy/browser-runtime/ 或 ~/.workbuddy-ai/browser-runtime/）。
# 用法：右键"使用 PowerShell 运行"，或在 PowerShell 中执行 .\install-firefox-host.ps1
param(
    [string]$FirefoxExtensionId = "",
    [string[]]$FirefoxExtensionIds = @(
        "workbuddy-firefox@showhoo.dev",
        "workbuddy-firefox-github@showhoo.dev"
    ),
    [string]$OriginArg = "chrome-extension://kkjblpnnljnmbhaaakgcmfioipgamgii/",
    [string]$HomeDir = $env:USERPROFILE,
    [string]$RegistryBase = "HKCU:\Software\Mozilla\NativeMessagingHosts"
)

$ErrorActionPreference = "Stop"

$targets = @(
    @{
        Name  = "com.workbuddy.extension"
        Label = "WorkBuddy 国内版"
        Paths = @(
            (Join-Path $HomeDir ".workbuddy\browser-runtime\native-host\browser-extension-native-host.exe")
        )
    },
    @{
        Name  = "com.workbuddy_ai.extension"
        Label = "WorkBuddy 海外版"
        Paths = @(
            (Join-Path $HomeDir ".workbuddy-ai\browser-runtime\native-host\ai\browser-extension-native-host.exe"),
            (Join-Path $HomeDir ".workbuddy\browser-runtime\native-host\ai\browser-extension-native-host.exe"),
            (Join-Path $HomeDir ".workbuddy-ai\browser-runtime\native-host\browser-extension-native-host.exe")
        )
    }
)

Write-Host "== WorkBuddy Firefox Native Host 注册 ==" -ForegroundColor Cyan

$allowedExtensions = New-Object System.Collections.Generic.List[string]
foreach ($id in $FirefoxExtensionIds) {
    if ($id -and -not $allowedExtensions.Contains($id)) {
        $allowedExtensions.Add($id)
    }
}
if ($FirefoxExtensionId -and -not $allowedExtensions.Contains($FirefoxExtensionId)) {
    $allowedExtensions.Add($FirefoxExtensionId)
}

$registeredCount = 0

foreach ($target in $targets) {
    $hostName = $target.Name
    $nativeHost = $target.Paths | Where-Object { Test-Path $_ -PathType Leaf } | Select-Object -First 1
    if (-not $nativeHost) {
        continue
    }

    Write-Host "[OK] 检测到 $($target.Label) native host: $nativeHost"

    $parentDir = Split-Path $nativeHost -Parent
    $runtimeRoot = Split-Path $parentDir -Parent
    if ((Split-Path $parentDir -Leaf) -eq "ai") {
        $runtimeRoot = Split-Path $runtimeRoot -Parent
    }

    # Firefox 专用包装脚本：Firefox 启动 native host 时传 [manifestPath, extensionId]，
    # 而 WorkBuddy 1.3.0 的 browser-extension-native-host.exe 强制校验首个参数必须为 chrome-extension://...
    $utf8NoBom = [System.Text.UTF8Encoding]::new($false)
    $wrapperPath = Join-Path $runtimeRoot "$hostName.firefox.cmd"
    $wrapperContent = "@echo off`r`n`"$nativeHost`" `"$OriginArg`"`r`n"
    [System.IO.File]::WriteAllText($wrapperPath, $wrapperContent, $utf8NoBom)
    Write-Host "[OK] wrapper: $wrapperPath"

    # Firefox 专用 manifest(独立文件, 避免被 WorkBuddy 自身的清单覆盖)
    $manifestPath = Join-Path $runtimeRoot "$hostName.firefox.json"
    $manifest = @{
        name               = $hostName
        description        = "Browser MCP extension relay"
        path               = $wrapperPath
        type               = "stdio"
        allowed_extensions = @($allowedExtensions)
    }
    $json = $manifest | ConvertTo-Json -Depth 4
    [System.IO.File]::WriteAllText($manifestPath, $json, $utf8NoBom)
    Write-Host "[OK] manifest: $manifestPath (allowed_extensions: $($allowedExtensions -join ', '))"

    $regKey = Join-Path $RegistryBase $hostName
    if (-not (Test-Path $regKey)) {
        New-Item -Path $regKey -Force | Out-Null
    }
    Set-Item -Path $regKey -Value $manifestPath
    $check = (Get-ItemProperty -Path $regKey)."(default)"
    if ("$check" -ne $manifestPath) {
        Write-Host "[X] 注册表写入校验失败: $regKey" -ForegroundColor Red
        exit 1
    }
    Write-Host "[OK] 注册表: $regKey -> $manifestPath"
    $registeredCount++
}

if ($registeredCount -eq 0) {
    Write-Host "[X] 未找到任何 WorkBuddy native host。" -ForegroundColor Red
    Write-Host "    已检查国内版路径: $(Join-Path $HomeDir '.workbuddy\browser-runtime\native-host\browser-extension-native-host.exe')"
    Write-Host "    已检查海外版路径: $(Join-Path $HomeDir '.workbuddy-ai\browser-runtime\native-host\ai\browser-extension-native-host.exe')"
    Write-Host ""
    Write-Host "说明: WorkBuddy 首次启用浏览器控制时才会下载安装 native host。"
    Write-Host "请先在 WorkBuddy 中对任意 Chromium 内核浏览器使用一次浏览器控制,"
    Write-Host "或确认 WorkBuddy 主程序为最新版并重启它, 然后重新运行本脚本。"
    exit 1
}

Write-Host ""
Write-Host "完成（共注册 $registeredCount 个主机）。重启 Firefox 后, WorkBuddy 扩展即可连接 WorkBuddy 桌面端。" -ForegroundColor Green
Write-Host "(支持国内版/海外版自动切换，以及 AMO 官方商店版与 GitHub 自托管版自动连接)"
