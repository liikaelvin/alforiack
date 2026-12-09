# 把「方寸心云」的桌面快捷方式建好，并挂上软件图标。
#   用法（PowerShell）：powershell -ExecutionPolicy Bypass -File product\desktop\install-shortcut.ps1
#   可加 -NoPin 跳过开始菜单固定。
#
# 〔2026-12-09〕图标改成先拷到 %LOCALAPPDATA%\FangcunXinyun\ 再引用：
#   ① 避免资源管理器把「同一个路径」的图标缓存住（实测直接指 product\ui\favicon.ico 会显示空白）；
#   ② 快捷方式不该依赖仓库路径——仓库挪走/清理后图标仍有效。
param(
  [string]$Name = '方寸心云',
  [switch]$NoPin
)

$ErrorActionPreference = 'Stop'
$here   = Split-Path -Parent $MyInvocation.MyCommand.Path
$target = Join-Path $here 'start-hidden.vbs'
if (-not (Test-Path $target)) { throw "找不到启动器：$target" }

# 图标来源：优先成品里的 favicon，其次交付件
$iconSrc = Join-Path (Split-Path -Parent $here) 'ui\favicon.ico'
if (-not (Test-Path $iconSrc)) {
  $iconSrc = Join-Path $here '..\..\deliver\方寸心云-图标\fangcun-paper3.ico'
}
if (-not (Test-Path $iconSrc)) { throw "找不到图标文件（favicon.ico / fangcun-paper3.ico）" }

# 拷到稳定位置（本机应用数据），并保留扩展名 .ico
$iconDir = Join-Path $env:LOCALAPPDATA 'FangcunXinyun'
New-Item -ItemType Directory -Force -Path $iconDir | Out-Null
$icon = Join-Path $iconDir 'fangcun.ico'
Copy-Item $iconSrc $icon -Force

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

Write-Host "桌面快捷方式：$lnkPath"
Write-Host "图标：$icon（来自 $iconSrc）"

if (-not $NoPin) {
  try {
    $startMenu = Join-Path ([Environment]::GetFolderPath('Programs')) "$Name.lnk"
    Copy-Item $lnkPath $startMenu -Force
    Write-Host "开始菜单快捷方式：$startMenu"
  } catch {
    Write-Warning "开始菜单快捷方式没建成（不影响使用）：$($_.Exception.Message)"
  }
}

# 刷图标缓存（不重启资源管理器；失败也不影响快捷方式本身）
try { ie4uinit.exe -show } catch { }