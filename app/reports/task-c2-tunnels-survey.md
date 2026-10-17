# C2 只读盘点：本机现成隧道工具与自启情况

- 任务 id `c2-tunnels`；**只读**：未安装、未启动、未修改任何程序或配置。
- 红线：全程未读取／未抄录／未转述任何密钥、token、订阅地址的内容。

## 一、SakuraFrp（已安装）

安装目录 `C:\Program Files\SakuraFrpLauncher\`（仅列名，未执行除 `--version` 外的任何程序）：

| 名称 | 大小 | 时间 |
|---|---|---|
| `SakuraLauncher.exe.config` / `.sig` | 2950 / 512 | 2025-04-15 / 08-09 |
| `SakuraFrpService.exe`、`frpc.exe`、`SakuraLibrary.dll`（各带 `.sig`） | 17992592 / 12522496 / 172584 | 2025-08-02 / 06-27 |
| `unins000.exe` / `unins000.dat`、`runtimes/`（目录） | 3203883 / 29453 | 2025-10-19 |

其余为 WPF／WebView2／SkiaSharp 依赖（Google.Protobuf、Grpc.*、MaterialDesign*、libSkiaSharp 等）。
**版本**：`frpc.exe --version` → `0.51.0-sakura-14`；启动器 `3.1.3.2`（由用户数据目录名推得）。
**卸载登记项**：`DisplayName = SakuraFrp 启动器`，`Publisher = SakuraFrp`，`DisplayVersion` 空，`InstallLocation = C:\Program Files\SakuraFrpLauncher\`。

配置／数据目录（只列路径，未抄内容）：

| 路径 | 存在 | 说明 |
|---|---|---|
| `C:\ProgramData\SakuraFrpService\config.json` (+ `.bak`) | 是 | 全局配置 1245 / 1223 B |
| `C:\ProgramData\SakuraFrpService\launcher_settings.json` (+ `.bak`) | 是 | 界面设置 416 B |
| `C:\ProgramData\SakuraFrpService\FrpcWorkingDirectory\` | 是 | **空目录**（递归 0 文件） |
| `C:\ProgramData\SakuraFrpService\Logs\` `Temp\` `Update\` | 是 | 未读 |
| `AppData\Local\SakuraLauncher\...\3.1.3.2\user.config` (+ `.bak`) | 是 | 启动器用户配置 |
| `%APPDATA%\SakuraFrp`、`%USERPROFILE%\*Sakura*` | **不存在** | 简报提到的常见位置本机没有 |

**隧道名计数**：`config.json` 顶层键不含 `tunnels`；`launcher_settings.json` 顶层键为纯界面设置（Width／Height／Theme／LogFontSize／StarredTunnels 等）亦不含；`FrpcWorkingDirectory` 为空。→ **本机无本地隧道定义文件，隧道名计数 = 0（未载于本地）**，条目应由远程账户下发。证据等级：查到。

**凭据处置**：`C:\ProgramData\SakuraFrpService\config.json` 的**顶层键名**含凭据类字段（`token`、`webui_pass`、`webui_cert_key`、`remote_management_key`、`remote_management_auth_conf` 等）。→ **发现疑似凭据存于 `C:\ProgramData\SakuraFrpService\config.json`（及 `.bak`），内容未读、未抄、未转述。** 仅披露字段名与结构，所有值未进入上下文、未落盘。读取方式／保管：由服务自身在该路径读取，所有权与保管方为所有者本人，本报告不提供任何读取接口或值。

## 二、其它隧道类工具（排除法）

| 工具 | 安装目录 | 用户配置目录 | PATH | 结论 |
|---|---|---|---|---|
| Tailscale | `PF\Tailscale`、`PF(x86)\Tailscale` 无 | `.tailscale`、`ProgramData\Tailscale` 无 | 无 | **未发现** |
| Cloudflare cloudflared | `PF\cloudflared`、`PF(x86)\cloudflared` 无 | `.cloudflared`、`ProgramData\cloudflared` 无 | 无 | **未发现** |
| ngrok | `PF\ngrok` 无 | `AppData\Local\ngrok`、`.ngrok2` 无 | 无 | **未发现** |
| frp 官方 frpc/frps | `PF\frp`、`PF(x86)\frp` 无 | — | 无 | **未发现独立安装**（仅 SakuraFrp 自带 `frpc.exe`） |
| ZeroTier | — | — | `zerotier-cli` 无 | **未发现** |
| OpenSSH | — | — | `ssh.exe` = `C:\Windows\System32\OpenSSH\ssh.exe` | 系统自带组件，非隧道服务 |

已安装程序登记项过滤 `sakura|frp|cloudflare|tailscale|ngrok|zerotier|ssh` → **仅命中 `SakuraFrp 启动器`**。

## 三、启动项自启情况（只读注册表＋启动目录）

| 位置 | 匹配 `sakura|frp|cloudflared|tailscale|ngrok` | 结论 |
|---|---|---|---|
| `HKCU\...\CurrentVersion\Run` | 无（仅 OneDrive、MicrosoftEdgeAutoLaunch） | **无隧道自启** |
| `HKLM\...\CurrentVersion\Run` | 无（仅 SecurityHealth、RtkAudUService） | **无隧道自启** |
| `HKLM\...\WOW6432Node\...\Run` | 无 | **无隧道自启** |
| 用户启动目录 `%APPDATA%\...\Startup\` | 无（仅 desktop.ini、发送至 OneNote.lnk） | **无隧道自启** |
| 全局启动目录 `%ProgramData%\...\Startup\` | 无（仅 SOLIDWORKS 两项、desktop.ini） | **无隧道自启** |
| 计划任务（名称过滤）／服务（名称过滤）／`tasklist` | 无 | **无自启、无运行进程** |
| 服务 `SakuraFrpService` | `sc query` → **1060：服务未安装** | 未注册为系统服务 |

## 四、对 C2 的可用性事实（只陈述，不做方案判断）

1. 本机**已具备现成隧道客户端**：SakuraFrp 启动器 `3.1.3.2` ＋ 自带 `frpc.exe 0.51.0-sakura-14`，附 `SakuraFrpService.exe`。
2. 隧道定义**不在本机落地**：本地平面文件计得隧道名 0 个，`FrpcWorkingDirectory` 空；条目需在账户侧配置。
3. 该工具**当前未自启、未运行、未注册为服务**：启动项／计划任务／服务注册表均无痕，进程列表为空。
4. 本机**未发现**其它隧道工具（Tailscale／cloudflared／ngrok／官方 frp／ZeroTier 均无痕迹）。
5. 凭据存于 `C:\ProgramData\SakuraFrpService\config.json`，**内容未读**；保管方为所有者本人。
6. 本次盘点**未安装、未启动、未修改**任何程序或配置，仅执行只读列目录、只读注册表查询与 `frpc.exe --version`。

## 五、证据等级标注

| 条目 | 来源 | 等级 |
|---|---|---|
| 安装目录清单／版本 | `ls`、`frpc.exe --version`、卸载登记项 | 查到 |
| 启动器 3.1.3.2（目录名推得）／隧道名计数 = 0 | `...\3.1.3.2\user.config` 路径名；键名级 JSON 探查 ＋ `FrpcWorkingDirectory` 空 | 查到 |
| 凭据存在性 | `config.json` 顶层键名 | 命中凭据类内容（值未读） |
| 自启情况 | `reg query` ×3 ＋ 启动目录 ×2 ＋ 计划任务 ＋ `sc query` ＋ `tasklist` | 查到 |
| 其它工具未发现 | 目录／PATH／卸载登记项三路过滤 | 查到 |
| SakuraFrp 账户侧隧道明细 | 本机不落地，超出只读范围 | **未载** |

除路径、文件清单与字段名外，本报告不包含任何内容级数据。
