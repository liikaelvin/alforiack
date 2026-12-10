# 心云的启动宿主（由 `启动.bat` 调起）
#
# 为什么要有这一层：后端和页面服务是 node（`desktop/launch.mjs`），但**窗口不能由 node 拉起** ——
# 实测（同一台机器、同一份浏览器、同一组参数、同一份页面服务）：
#   · 由 node 起：窗口在、页面只取到 app.html 就不再取样式与 iframe（屏幕上一片空白）
#   · 由 PowerShell/cmd 起：页面完整加载（样式、`__state`、`chat.html` 全都取）
# ⇒ 分工：node 只管后端＋页面服务；**窗口由本脚本（shell 一层）开**。
#
# 顺序：Electron（成品自带内核，装到 %LOCALAPPDATA%\XinyunKernel 再跑）→ 系统 Edge/Chrome → 重建档案再试一次。
# 日志：`product/state/logs/host.log`（本脚本）＋ `product/state/logs/main.log`（node 那边）。

param(
  [int]$ElectronWaitSeconds = 10,
  [int]$BrowserWaitSeconds = 10,
  [int]$RetryWaitSeconds = 15
)

$ErrorActionPreference = 'Stop'

$Desktop = $PSScriptRoot                      # product/desktop
$Product = Split-Path -Parent $Desktop        # product
$State = Join-Path $Product 'state'
$Logs = Join-Path $State 'logs'
$UrlFile = Join-Path $State 'window-url.txt'
$Profile = Join-Path $State 'ui-profile'
$NodeExe = Join-Path $Desktop 'runtime\node.exe'
$LaunchJs = Join-Path $Desktop 'launch.mjs'
$KernelSrc = Join-Path $Desktop 'kernel'
$KernelHome = Join-Path $env:LOCALAPPDATA 'XinyunKernel'

New-Item -ItemType Directory -Force $Logs | Out-Null
New-Item -ItemType Directory -Force $Profile | Out-Null
$HostLog = Join-Path $Logs 'host.log'

function Log([string]$Message) {
  $line = '[{0}] {1}' -f (Get-Date).ToString('o'), $Message
  Add-Content -Path $HostLog -Value $line -Encoding UTF8
}

function Show-Failure([string]$Human) {
  Log "失败：$Human"
  try {
    Add-Type -AssemblyName System.Windows.Forms
    [void][System.Windows.Forms.MessageBox]::Show("$Human`n`n细节见：$HostLog", '方寸心云', 'OK', 'Warning')
  } catch { /* 弹不出来也不影响日志 */ }
}

# 第一行就记一笔：以后「双击没反应」先看 host.log 有没有这一行——
# 有 ⇒ 脚本真跑了（后面每一步都有日志）；没有 ⇒ 根本没执行到（被安全确认拦下／路径不对）。
Log "启动宿主：pid=$PID｜参数=$($PSBoundParameters.Keys -join ',')｜cwd=$((Get-Location).Path)"

function Get-WindowTitles {
  (Get-Process msedge, chrome, electron -ErrorAction SilentlyContinue |
    Where-Object { $_.MainWindowTitle -ne '' } |
    ForEach-Object { $_.MainWindowTitle }) -join "`n"
}

function Wait-WindowTitle([int]$Seconds) {
  $deadline = (Get-Date).AddSeconds($Seconds)
  while ((Get-Date) -lt $deadline) {
    if ((Get-WindowTitles) -match '心云') { return $true }
    Start-Sleep -Milliseconds 800
  }
  return $false
}

function Stop-ProfileBrowsers {
  Get-CimInstance Win32_Process -Filter "Name='msedge.exe'" -ErrorAction SilentlyContinue |
    Where-Object { $_.CommandLine -like "*$Profile*" -or $_.CommandLine -like '*ui-profile*' } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  Get-Process electron -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
  Start-Sleep -Milliseconds 800
}

function Get-EdgePath {
  @(
    'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
    'C:\Program Files\Microsoft\Edge\Application\msedge.exe',
    'C:\Program Files\Google\Chrome\Application\chrome.exe',
    'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe'
  ) | Where-Object { Test-Path $_ } | Select-Object -First 1
}

function Start-ElectronKernel([string]$Url) {
  $exe = Join-Path $KernelHome 'electron.exe'
  $main = Join-Path $KernelHome 'main.cjs'
  if (-not (Test-Path $exe) -or -not (Test-Path $main)) { return $false }
  # ⚠️ 必须清掉这两个变量：宿主环境里若带着 `ELECTRON_RUN_AS_NODE=1`（Electron 系父进程常见的设置），
  #    electron.exe 会退化成纯 node 跑 —— 表现是「bad option: --xxx」，或 main.cjs 里 `Cannot find module 'electron'`
  #    直接退出，看起来就像「Electron 起不来」。2026-11-25 在这里定位到：去掉它之后窗口立刻就出来了。
  Remove-Item Env:\ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
  Remove-Item Env:\ELECTRON_NO_ATTACH_CONSOLE -ErrorAction SilentlyContinue
  # 〔出厂〕窗口用自己的 profile（`product/state/ui-profile`），与 Edge 回退同一份：
  #   这样「还原出厂」只要删这一个目录，不会把 localStorage 落在 `%APPDATA%\Electron` 里清不掉。
  $savedUserData = $env:XINYUN_USER_DATA
  $env:XINYUN_USER_DATA = $Profile
  Log "开窗：Electron（$exe，profile=$Profile）"
  try {
    Start-Process -FilePath $exe -ArgumentList @($main, $Url) -PassThru | Out-Null
  } finally {
    if ($null -eq $savedUserData) { Remove-Item Env:\XINYUN_USER_DATA -ErrorAction SilentlyContinue }
    else { $env:XINYUN_USER_DATA = $savedUserData }
  }
  return $true
}

function Start-BrowserWindow([string]$Url) {
  $edge = Get-EdgePath
  if (-not $edge) { Log '没找到系统浏览器（Edge/Chrome）'; return $false }
  Log "开窗：系统浏览器（$edge）"
  Start-Process -FilePath $edge -ArgumentList @(
    "--app=$Url",
    "--user-data-dir=$Profile",
    '--window-size=1000,700',
    '--no-first-run',
    '--no-default-browser-check',
    '--disable-sync',
    '--no-service-autorun'
  ) | Out-Null
  return $true
}

# ── 1. 内核：成品自带 Electron 时，装到本机目录（不能直接从成品目录跑，见 README 里的记录） ──
$useElectron = $env:XINYUN_KERNEL -ne 'edge'
if ($useElectron) {
  try {
    if (-not (Test-Path (Join-Path $KernelHome 'electron.exe'))) {
      New-Item -ItemType Directory -Force $KernelHome | Out-Null
      Copy-Item (Join-Path $KernelSrc '*') $KernelHome -Recurse -Force
      Log "内核已安装到 $KernelHome"
    }
    # 内核的入口脚本随成品更新：每次覆盖一份（只有几 KB），免得装着旧版本
    $mainSrc = Join-Path $KernelSrc 'main.cjs'
    if (Test-Path $mainSrc) { Copy-Item $mainSrc $KernelHome -Force }
  } catch {
    Log "内核安装失败（$($_.Exception.Message)）⇒ 退回系统浏览器"
    $useElectron = $false
  }
  if (-not (Test-Path (Join-Path $KernelHome 'electron.exe'))) { $useElectron = $false }
}

# ── 1.5 单实例：已经开着一个「心云」⇒ 只把窗口叫到前面，绝不开第二个窗口 ──
# 为什么要有这一段：以前重复双击会再起一套后端＋再开一个窗口（我自己重启时也踩过，出现好几个窗口）。
$liveLauncher = @(Get-CimInstance Win32_Process -ErrorAction SilentlyContinue |
  Where-Object { $_.CommandLine -match 'product\\desktop\\launch\.mjs' })
$liveWindow = @(Get-Process electron, msedge, chrome -ErrorAction SilentlyContinue |
  Where-Object { $_.MainWindowTitle -match '心云' })
if ($liveLauncher.Count -gt 0 -and $liveWindow.Count -gt 0) {
  Log "已经在运行（后台 pid $($liveLauncher[0].ProcessId)／窗口 pid $($liveWindow[0].Id)）⇒ 只把窗口叫到前面"
  try { $shell = New-Object -ComObject WScript.Shell; [void]$shell.AppActivate('方寸心云') } catch { }
  exit 0
}
if ($liveLauncher.Count -gt 0 -or $liveWindow.Count -gt 0) {
  Log '发现上一轮的残留（后台或窗口只剩一半）⇒ 先收掉，再起一个干净的'
  foreach ($p in $liveWindow) { Stop-Process -Id $p.Id -Force -ErrorAction SilentlyContinue }
  foreach ($p in $liveLauncher) { Stop-Process -Id $p.ProcessId -Force -ErrorAction SilentlyContinue }
  Start-Sleep -Milliseconds 800
}

# ── 2. 起后端（node，隐藏窗口） ──
# 现实同步（每轮开头抓天气/定位）默认给 4 秒超时，网络不顺时会白等；
# 这里压到 1.5 秒：抓不到就当没抓到（读数里会写明），不拖慢对话。
if (-not $env:PRODUCT_WX_TIMEOUT_MS) { $env:PRODUCT_WX_TIMEOUT_MS = '1500' }
Remove-Item $UrlFile -ErrorAction SilentlyContinue
if (-not (Test-Path $NodeExe)) { Show-Failure '安装目录不完整（后台服务的运行时不在）。'; exit 3 }
Log '启动后端'
$nodeOut = Join-Path $Logs 'node.out.log'
$nodeErr = Join-Path $Logs 'node.err.log'
$node = Start-Process -FilePath $NodeExe -ArgumentList @($LaunchJs) -WorkingDirectory $Product -WindowStyle Hidden -PassThru -RedirectStandardOutput $nodeOut -RedirectStandardError $nodeErr

$deadline = (Get-Date).AddSeconds(30)
while (-not (Test-Path $UrlFile) -and (Get-Date) -lt $deadline -and -not $node.HasExited) {
  Start-Sleep -Milliseconds 200
}
if (-not (Test-Path $UrlFile)) {
  if (-not $node.HasExited) { Stop-Process -Id $node.Id -Force -ErrorAction SilentlyContinue }
  Show-Failure '后台服务没能起来，所以窗口没有开。请重新双击一次。'
  exit 3
}
$url = (Get-Content $UrlFile -Raw).Trim()
Log "页面地址：$url"

# ── 3. 开窗：Electron → 系统浏览器 → 重建档案再试一次 ──
$opened = $false
if ($useElectron) {
  if (Start-ElectronKernel $url) { $opened = Wait-WindowTitle $ElectronWaitSeconds }
  if (-not $opened) { Log "Electron $ElectronWaitSeconds 秒内没出窗口 ⇒ 改用系统浏览器" }
}
if (-not $opened) {
  if (Start-BrowserWindow $url) { $opened = Wait-WindowTitle $BrowserWaitSeconds }
}
if (-not $opened) {
  Log '系统浏览器也没出窗口 ⇒ 按「窗口档案脏了」处理：杀实例、重建档案、再开一次'
  Stop-ProfileBrowsers
  try { Remove-Item $Profile -Recurse -Force -ErrorAction SilentlyContinue } catch { }
  New-Item -ItemType Directory -Force $Profile | Out-Null
  if (Start-BrowserWindow $url) { $opened = Wait-WindowTitle $RetryWaitSeconds }
}
if (-not $opened) {
  Stop-ProfileBrowsers
  if (-not $node.HasExited) { Stop-Process -Id $node.Id -Force -ErrorAction SilentlyContinue }
  Show-Failure '窗口没能打开。请重新双击一次。'
  exit 3
}

Log '窗口已出现 ⇒ 等它关掉'
# 窗口关掉 = 连续 3 次查不到「心云」标题（约 3 秒）；查不到之后再把后端收掉。
$misses = 0
while ($true) {
  if ((Get-WindowTitles) -match '心云') { $misses = 0 }
  else { $misses++ ; if ($misses -ge 3) { break } }
  if ($node.HasExited) { break }
  Start-Sleep -Milliseconds 1000
}
Log '窗口没了 ⇒ 收后端'
if (-not $node.HasExited) {
  try { Stop-Process -Id $node.Id -Force -ErrorAction SilentlyContinue } catch { }
}
Log '收尾'
exit 0
