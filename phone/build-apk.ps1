<#
phone/build-apk.ps1 —— **无 Gradle 手工构建 APK**（`task-148`；把 Lead 的临时脚本收编成工作区内可重复构建）

## 它做什么（顺序固定，**任一步失败即停并给可读原因**）
1. `aapt2 compile` 资源 → `res.zip`
2. `aapt2 link`（manifest ＋ `res.zip` ＋ `-I android.jar` ＋ **`-A assets`** ⇒ **assets 由 aapt2 以正斜杠装入**）→ `base.apk`，同时生成 `gen/…/R.java`
3. `javac -encoding UTF-8`（源码 ＋ `R.java`，`-classpath android.jar`）→ `classes/`
4. `d8` → `classes.dex`
5. **手工装 `classes.dex`** 进 `base.apk`（`System.IO.Compression` 的条目名**天然是正斜杠**：`classes.dex`）
6. `zipalign -f 4` → `aligned.apk`
7. `apksigner sign`（**调试签名**；`debug.keystore` 不存在则 `keytool` 生成）→ **最终产物**

## 产物与红线
- **产物一律写 `phone/out/`**（`rolesim-v0-debug.apk` ＋ 中间件同目录下）。
- **`.toolchain-phone/apk-build/**` 是别人正在复核的冻结产物区** ⇒ **只读、不写、不覆盖**（本脚本**不碰它**）。
- **工具链只按路径调用**（`.toolchain-phone/` 下 JDK17.0.20_12 ＋ build-tools 34.0.0 ＋ platforms/android-34）⇒ **不改系统、不装东西**。

## 用法
```powershell
pwsh -NoProfile -File phone/build-apk.ps1
# 可选：-OutDir <dir>（默认 phone/out）
```
#>
[CmdletBinding()]
param(
  # ⚠️ 默认值**不写在 param 里**：Windows PowerShell 5.1 在 param 默认值里 `$PSScriptRoot` 可能为空（实测踩过）
  [string]$OutDir = ''
)

if ([string]::IsNullOrEmpty($OutDir)) { $OutDir = Join-Path $PSScriptRoot 'out' }

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

function Step([string]$Name, [scriptblock]$Body) {
  Write-Host "==> $Name"
  try { & $Body } catch {
    Write-Error "构建失败于「$Name」：$($_.Exception.Message)"
    exit 1
  }
}

$root       = Split-Path -Parent $PSScriptRoot
$src        = Join-Path $PSScriptRoot 'apk-src'
$tc         = Join-Path $root '.toolchain-phone'
$jdk        = Join-Path $tc 'jdk17.0.20_12'
$bt         = Join-Path $tc 'android-sdk/build-tools/34.0.0'
$androidJar = Join-Path $tc 'android-sdk/platforms/android-34/android.jar'
$out        = $OutDir

foreach ($p in @($src, $jdk, $bt, $androidJar)) {
  if (-not (Test-Path $p)) { Write-Error "缺前置：$p"; exit 1 }
}

$manifest = Join-Path $src 'AndroidManifest.xml'
# `d8.bat`／`apksigner.bat` 自己要找一个 `java` ⇒ **只在本次进程内**设 `JAVA_HOME` 与 `PATH`（**不改系统环境**）
$env:JAVA_HOME = $jdk
$env:PATH = "$(Join-Path $jdk 'bin');$env:PATH"
$aapt2    = Join-Path $bt 'aapt2.exe'
$d8       = Join-Path $bt 'd8.bat'
$zipalign = Join-Path $bt 'zipalign.exe'
$apksigner= Join-Path $bt 'apksigner.bat'
$javac    = Join-Path $jdk 'bin/javac.exe'
$keytool  = Join-Path $jdk 'bin/keytool.exe'

New-Item -ItemType Directory -Force -Path $out | Out-Null
$work = Join-Path $out 'work'
Remove-Item -Recurse -Force $work -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force -Path $work, (Join-Path $work 'classes'), (Join-Path $work 'gen') | Out-Null

$resZip   = Join-Path $work 'res.zip'
$baseApk  = Join-Path $work 'base.apk'
$dex      = Join-Path $work 'classes.dex'
$aligned  = Join-Path $work 'aligned.apk'
$keystore = Join-Path $work 'debug.keystore'
$final    = Join-Path $out 'rolesim-v0-debug.apk'

Step '同步客户端 assets（**方向固定 dist → apk-src**；幂等；覆盖前备份；源缺即停）' {
  # 为什么要这一步：`app/dist/clients/mobile/**` 是**源码产物**，`apk-src/assets/www/**` 是**内嵌副本**；
  # 两者一旦漂移，就会出现"壳里跑的是旧客户端"而没人发现（正是我们要消灭的那类漂移）。
  # 规则（`task-151` 第 2 条）：**只能 dist → apk-src**；**覆盖前先备份**；**源文件缺失 ⇒ 停并报错**（不得静默跳过）。
  # `task-154` 修（真缺陷）：备份**原来落在 `assets/www/` 内** ⇒ **会被打进 APK**（复核实测载荷含 `*.bak`）。
  #   现在两条都做：**(a) 备份改落 `phone/.bak/`（assets 之外）**；**(b) 装包时排除 `*.bak`**。
  $distMobile = Join-Path $root 'app/dist/clients/mobile'
  $assetDir   = Join-Path (Join-Path $src 'assets') 'www'
  $bakDir     = Join-Path $PSScriptRoot '.bak'
  New-Item -ItemType Directory -Force -Path $assetDir, $bakDir | Out-Null
  foreach ($name in @('client.js', 'transport-fetch.js')) {
    $from = Join-Path $distMobile $name
    $to   = Join-Path $assetDir $name
    if (-not (Test-Path $from)) { throw "源缺失：$from（先跑 tsc 生成 app/dist）" }
    if (Test-Path $to) { Copy-Item $to (Join-Path $bakDir "$name.bak") -Force }   # (a) 备份**不进 assets**
    Copy-Item $from $to -Force
    $fromHash = (Get-FileHash $from -Algorithm SHA256).Hash
    $toHash   = (Get-FileHash $to -Algorithm SHA256).Hash
    if ($fromHash -ne $toHash) { throw "同步后仍不一致：$name" }
    Write-Host ("    {0}: {1}" -f $name, $toHash.Substring(0, 16))
  }
  # 收尾自检：assets 里**不得残留任何 `*.bak`**（历史遗留也要清）
  $strayBak = @(Get-ChildItem -Recurse -File -Filter '*.bak' -Path (Join-Path $src 'assets') -ErrorAction SilentlyContinue)
  if ($strayBak.Count -gt 0) { throw "assets 内有 .bak 残留（会被打进包）：$($strayBak.FullName -join ', ')" }
}

Step 'aapt2 compile（资源 → res.zip）' {
  & $aapt2 compile --dir (Join-Path $src 'res') -o $resZip
  if ($LASTEXITCODE -ne 0) { throw "aapt2 compile 退出码 $LASTEXITCODE" }
}

Step 'aapt2 link（manifest ＋ res.zip；**assets 不在这里装**）' {
  # ⚠️ 实测：本机 `aapt2 link -A assets` 会产出**反斜杠条目名**（`assets/www\client.js`）⇒
  #    所以 **assets 改到下一步手工装**（条目名由我们写成**正斜杠**，天然合规）。
  & $aapt2 link -o $baseApk -I $androidJar --manifest $manifest --java (Join-Path $work 'gen') $resZip
  if ($LASTEXITCODE -ne 0) { throw "aapt2 link 退出码 $LASTEXITCODE" }
}

Step 'javac -encoding UTF-8（源码 ＋ R.java）' {
  $javaFiles = @(Get-ChildItem -Recurse -Filter *.java -Path (Join-Path $src 'java') | ForEach-Object { $_.FullName })
  $javaFiles += @(Get-ChildItem -Recurse -Filter *.java -Path (Join-Path $work 'gen') | ForEach-Object { $_.FullName })
  if ($javaFiles.Count -eq 0) { throw '没有可编译的 .java' }
  # javac 17 不允许 `--boot-class-path` 与 `-target 17` 同用 ⇒ 定到 `-source 8 -target 8`（d8 能吃的字节码级别）
  & $javac -encoding UTF-8 -nowarn -source 8 -target 8 -bootclasspath $androidJar -classpath $androidJar -d (Join-Path $work 'classes') @javaFiles
  if ($LASTEXITCODE -ne 0) { throw "javac 退出码 $LASTEXITCODE（若见乱码 ⇒ 检查 .java 注释是否非 ASCII）" }
}

Step 'd8（classes → classes.dex）' {
  $classes = @(Get-ChildItem -Recurse -Filter *.class -Path (Join-Path $work 'classes') | ForEach-Object { $_.FullName })
  if ($classes.Count -eq 0) { throw '没有 .class 可 dex' }
  & $d8 --lib $androidJar --min-api 24 --output $work @classes
  if ($LASTEXITCODE -ne 0) { throw "d8 退出码 $LASTEXITCODE" }
  if (-not (Test-Path $dex)) { throw "d8 未产出 classes.dex" }
}

Step '手工装 assets（正斜杠条目名）＋ classes.dex' {
  # PS 5.1 踩坑：只加载 `System.IO.Compression.FileSystem` **不够**——`ZipArchiveMode` 定义在 `System.IO.Compression` 里
  Add-Type -AssemblyName System.IO.Compression
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  $zip = [System.IO.Compression.ZipFile]::Open($baseApk, [System.IO.Compression.ZipArchiveMode]::Update)
  try {
    # **assets 手工装**：条目名**写成正斜杠**（不用 aapt2 的 `-A`，因为它在本机会产出反斜杠名）
    # `task-154` (b)：**装包时排除 `*.bak`**（备份文件绝不进包）
    $assetsRoot = Join-Path $src 'assets'
    $assetFiles = @(Get-ChildItem -Recurse -File -Path $assetsRoot | Where-Object { $_.Name -notlike '*.bak' })
    foreach ($file in $assetFiles) {
      $relative = $file.FullName.Substring($assetsRoot.Length).TrimStart('\', '/') -replace '\\', '/'
      $entryName = "assets/$relative"
      $existing = $zip.Entries | Where-Object { $_.FullName -eq $entryName }
      foreach ($e in $existing) { $e.Delete() }
      [void][System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $file.FullName, $entryName)
    }
    if ($assetFiles.Count -eq 0) { throw "没有可装的 assets：$assetsRoot" }
    $existingDex = $zip.Entries | Where-Object { $_.FullName -eq 'classes.dex' }
    foreach ($e in $existingDex) { $e.Delete() }
    [void][System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $dex, 'classes.dex')
  } finally { $zip.Dispose() }
  # 装完立刻自检：**不得有反斜杠条目**，**也不得有 `*.bak`**（`task-154`）
  $z2 = [System.IO.Compression.ZipFile]::OpenRead($baseApk)
  try {
    $stillBad = @($z2.Entries | Where-Object { $_.FullName -like '*\*' } | ForEach-Object { $_.FullName })
    if ($stillBad.Count -gt 0) { throw "仍有反斜杠条目：$($stillBad -join ', ')" }
    $bakBad = @($z2.Entries | Where-Object { $_.FullName -like '*.bak' } | ForEach-Object { $_.FullName })
    if ($bakBad.Count -gt 0) { throw "载荷里混入 .bak：$($bakBad -join ', ')" }
  } finally { $z2.Dispose() }
}

Step 'zipalign -f 4' {
  & $zipalign -f 4 $baseApk $aligned
  if ($LASTEXITCODE -ne 0) { throw "zipalign 退出码 $LASTEXITCODE" }
}

Step 'apksigner sign（调试签名）' {
  if (-not (Test-Path $keystore)) {
    & $keytool -genkeypair -keystore $keystore -storepass android -keypass android -alias androiddebugkey -dname 'CN=Android Debug,O=Android,C=US' -keyalg RSA -keysize 2048 -validity 10000 | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "keytool 退出码 $LASTEXITCODE" }
  }
  & $apksigner sign --ks $keystore --ks-pass pass:android --key-pass pass:android --out $final $aligned
  if ($LASTEXITCODE -ne 0) { throw "apksigner 退出码 $LASTEXITCODE" }
}

Step 'apksigner verify（自检）' {
  & $apksigner verify --print-certs $final | Out-Null
  if ($LASTEXITCODE -ne 0) { throw "apksigner verify 退出码 $LASTEXITCODE" }
}

Write-Host "OK 产物：$final"
