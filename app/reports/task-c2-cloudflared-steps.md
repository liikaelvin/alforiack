# task-c2-cloudflared-steps —— Cloudflare Tunnel 步骤单（草稿）＋ 本机现状核查

- 边界：**只读本机；未安装、未启动、未改任何配置**；**未读任何凭据文件**。行数＝`ctx-probe` 口径（`team/tools/ctx-probe.mjs`）。
- 路线口径：C2 走**现成隧道（免费优先）**；SakuraFrp 出局（免费档要实名账号）；改 **Cloudflare Tunnel**。
- 依据件：`app/reports/task-c2-remote-design.md`／`app/reports/task-c2-tunnels-survey.md`／`team/spec-ui.md` L27／`team/HANDOVER.md` L127·L129。

## 0 · 本机现状核查（只读实测，2026-10-15）

| 项 | 结论 | 怎么查的 |
|---|---|---|
| `cloudflared` | **无** | 程序目录（`PF`／`PF(x86)`／`ProgramData`）＋`%USERPROFILE%\.cloudflared` 均不存在；PATH 无匹配；`where.exe cloudflared` 未找到；`sc query cloudflared`＝1060 未安装；启动项（HKCU/HKLM Run＋Startup 目录）无；`tasklist` 无进程 |
| `tailscale` | **无** | 同上五路（目录／PATH／服务／启动项／进程）全部无 |
| ngrok／ZeroTier／官方 frp | **无** | 同法排除 |
| SakuraFrp 残留 | **启动器主程序已不在** | `C:\Program Files\SakuraFrpLauncher\` 仍在（42 文件），但 **`SakuraLauncher.exe` 已无、只剩 `SakuraLauncher.exe.sig`（512 B）**；`frpc.exe`、`SakuraFrpService.exe` 仍在；卸载登记项已查不到 ⇒ 与 `task-c2-tunnels-survey.md` L8／L18 对照＝**已变**（该件当时有启动器与卸载项） |
| 其它残留 | 数据目录仍在（未读） | `C:\ProgramData\SakuraFrpService\config.json`（1245 B）等仍在；**内容未读、未抄**；进程 0、自启 0 |
| 本机私网 IPv4 | `10.65.50.240/17` | `ipconfig` |
| 本机服务 | **当前无监听** | `netstat` 未见 8123／8085 等本机服务端口（`127.0.0.1:19387` 是本 GUI，与隧道无关） |

**⇒ 本机是否已有这类工具：`cloudflared`／Tailscale 都没有**（ngrok／ZeroTier／官方 frp 也没有）；隧道类只剩 SakuraFrp 的残缺文件（启动器主程序被清掉、数据目录还在）。

## 1 · 第 1 步：装什么、从哪下（免费优先）

1. 装 **Cloudflare Tunnel 客户端 `cloudflared`**——免费；官方 Quick Tunnels 页明说**快隧道不需要账号、也不需要域名**。
2. 下载（Windows 64 位，官方直链）：`https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe`（同目录另有 `-amd64.msi`）。本机有 `winget`，也可 `winget install --id Cloudflare.cloudflared`。
3. 把 exe 放进固定目录（例：`C:\Cloudflared\bin\`），cmd 里敲 `cloudflared --version`，能打印版本号就算装好。
4. **不要**回去装 SakuraFrp；也不要装任何需要你交出凭据给我们的东西。

## 2 · 第 2 步：登录／授权（**你自己在本地完成**）

1. **快隧道：不用登录、不用授权**——跳过这步，**不要在浏览器里点任何授权页**。
2. 只有要「固定域名」的具名隧道才需要登录：终端跑 `cloudflared tunnel login`，**弹出的 Cloudflare 页面由你自己在本地登录并点同意**。
3. **我们不索取、不代填账号与密码**；登录生成的 `cert.pem`／`<Tunnel-ID>.json` 等凭据文件**只留你本机**，任何人不读、不抄、不落盘（`task-c2-remote-design.md` L45–L46）。

## 3 · 第 3 步：给本地服务开一条 HTTPS 入口（指向 `127.0.0.1:<端口>`）

1. 先让家里服务跑起来，记下它监听的本机地址＋端口（形如 `127.0.0.1:8123`；PC 侧窗口／`GET /pair/qr` 能看到实际端口）。
2. 新开一个终端，敲：`cloudflared tunnel --url http://127.0.0.1:8123`（`8123` 换成你的端口）。
3. 屏幕上会打印一条 `https://xxxx.trycloudflare.com`——**这就是 HTTPS 入口**，手机就填它。
4. 要固定域名才用具名隧道：`cloudflared tunnel create <名字>` ＋ `config.yml` 里 `ingress` 指向 `service: http://127.0.0.1:<端口>`。
5. **红线：服务侧一行不改**——仍只绑本机／私网，对外那层由隧道扛（`task-c2-remote-design.md` L8）。

## 4 · 第 4 步：手机端填什么

1. 填隧道给的地址，**必须带 `https://`**，形如 `https://xxxx.trycloudflare.com`（客户端已内置 `*.trycloudflare.com` 白名单、隧道域名只收 https：`app/src/clients/mobile/client.ts` L89、L102）。
2. 仍拒 `0.0.0.0`／`::`／字面公网 IP（同件 L101）——隧道域名之外的公网地址不放行。
3. **快隧道每次重开域名都变** ⇒ 手机要重填一次。
4. 配对流程不变：PC 窗口显示配对码，手机手输（`team/spec-mobile-client.md` L13）。

## 5 · 第 5 步：怎么停、怎么取消开机自启

1. 停：回到跑 `cloudflared tunnel --url ...` 的那个窗口按 **Ctrl+C**（或直接关窗口）；进程一停，那条域名叫停即失效。
2. 取消开机自启（**只有装成系统服务才会自启**；快隧道默认不自启）：管理员 CMD 跑 `cloudflared.exe service uninstall`；也可在「服务」里把 `cloudflared` 设为「手动／禁用」。
3. 本机现状：**当前没有任何隧道自启项**（见 §0），这一步现在无需清理。

## 6 · 三条安全要求（照做；出处给行号）

1. **家里服务只绑本机／私网**：`0.0.0.0`／公网直接暴露＝反例 —— `team/HANDOVER.md` L129「本地服务口径（…**仅本机/私网、必须鉴权**…）」；`team/spec-ui.md` L99「**服务只绑本机（`127.0.0.1`）或私网段**」。
2. **入口必须 HTTPS** —— `team/spec-ui.md` L99「**③ 对外那层由隧道／HTTPS 承担**」。
3. **必须鉴权（现有配对码换 token）** —— `team/HANDOVER.md` L127「**仅本机/局域网、必须鉴权**」；实现＝`POST /handshake` 带 `x-pairing-code` ⇒ 换 `sessionToken`，其后每请求 `Authorization: Bearer`（`team/spec-mobile-client.md` L13–L14、L23）。

## 7 · 隧道断了，手机端会看到什么（失败可见）

| 情况 | 手机端应看到 | 不得做 |
|---|---|---|
| 隧道程序没开／域名解析失败 | 屏上「打不开隧道地址」，并**区分「域名不通」与「电脑服务没开」**；日志区保留原文 | 静默吞掉失败后显示「已连接」 |
| 隧道通、但回 `502`／`521` 之类 | **按原状态码显示**（隧道侧错码与 `401`／`404` 必须可区分） | 自动改写成成功文案 |
| 退出 | 停在当前态、留着失败原因，**用户再点才重试** | 自动跳回上一个可用地址 |

- 出处：`app/reports/task-c2-remote-design.md` L48–L57；同源要求＝`team/guide-phone-connect.md` L17「必须给出**可读原因**（哪一环断了），不能只说"连不上"」。

## 8 · 本单没做的事（边界）

- 未安装、未启动、未改任何配置；未读任何凭据文件；未替所有者选路线（快隧道 vs 具名隧道）；未写台账（账本归本批第 6 单）。
