# 把「方寸心云」的桌面快捷方式建好，并挂上软件图标。
#   用法（PowerShell）：powershell -ExecutionPolicy Bypass -File product\desktop\install-shortcut.ps1
#   可加 -NoPin 跳过开始菜单固定。
param(
  [string]$Name = '方寸心云',
  [switch]$NoPin
)

$ErrorActionPreference = 'Stop'
$here   = Split-Path -Parent $MyInvocation.MyCommand.Path
$target = Join-Path $here 'start-hidden.vbs'
$icon   = Join-Path (Split-Path -Parent $here) 'ui\favicon.ico'
if (-not (Test-Path $icon)) {
  $icon = Join-Path $here '..\..\deliver\方寸心云-图标\fangcun-paper3.ico'
}
if (-not (Test-Path $target)) { throw "找不到启动器：$target" }
if (-not (Test-Path $icon))   { throw "找不到图标文件：$icon" }

$desktop = [Environment]::GetFolderPath('Desktop')
$lnkPath = Join-Path $desktop "$Name.lnk"

$shell = New-Object -ComObject WScript.Shell
$lnk = $shell.CreateShortcut($lnkPath)
$lnk.TargetPath       = 'wscript.exe'
$lnk.Arguments        = '"{0}"' -f $target
$lnk.WorkingDirectory = Split-Path -Parent $here
$lnk.IconLocation     = "$icon,0"
$lnk.Description      = '方寸心云 · 虚构角色引擎（本地）'
$lnk.WindowStyle      = 7
$lnk.Save()

Write-Host "桌面快捷方式已建：$lnkPath"
Write-Host "图标：$icon"

if (-not $NoPin) {
  try {
    $startMenu = Join-Path ([Environment]::GetFolderPath('Programs')) "$Name.lnk"
    Copy-Item $lnkPath $startMenu -Force
    Write-Host "开始菜单快捷方式已建：$startMenu"
  } catch {
    Write-Warning "开始菜单快捷方式没建成（不影响使用）：$($_.Exception.Message)"
  }
}

# 顺手刷新资源管理器图标缓存（Windows 有时会继续显示旧图标）
try { ie4uinit.exe -show } catch { }