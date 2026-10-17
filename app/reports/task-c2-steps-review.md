# task-c2-steps-review —— C2 隧道步骤单走查：可否照做 · 补漏 · 安全 · 失败面

- 被走查件：`app/reports/task-c2-cloudflared-steps.md`（74 行／6986 B／sha256_16=`59bd876f3a1cdbe7`，`ctx-probe` 口径）。**只读**：走查后再复算，同值同长（§6）。
- 判据（走查前冻结，全程未改）：① 逐条判「可照做／缺步／跳步／术语未解释」并给**草稿行号**；② 缺步补成可执行条文；③ 三条安全要求逐条判「成立／部分／不成立」＋写「不做哪步就漏」；④ 3 种失败情形＝情形＋现象＋怎么办；⑤ 引资产给「文件＋行号＋原样句」；⑥ 报告 ≤80 行；⑦ 不改草稿件、不写写域外文件。
- 一句话：**步骤骨架对（路线、命令、红线没写错），但不能直接交给不懂技术的人照做**——缺 10 处；三条安全要求里 1 条通过、1 条部分成立、1 条**不成立**。

## 1 · 能不能照着做（行号＝草稿）

| # | 草稿行 | 判 | 问题 |
|---|---|---|---|
| 1 | L25 | **缺步** | 「`cmd` 里敲 `cloudflared --version`」——exe 放进 `C:\Cloudflared\bin\` 后该目录**不在 PATH**，照做必报「不是内部或外部命令」 |
| 2 | L25／L37／L52 | **术语未解释** | 「cmd」「新开一个终端」「管理员 CMD」都没说怎么打开 |
| 3 | L23–L25 | **缺步** | 浏览器下来的 exe 会被 Defender／SmartScreen 拦——草稿 L14 自证「**启动器主程序已不在**」（SakuraFrp 正是被 Defender 清掉）；没写怎么核验文件没被杀、怎么放行 |
| 4 | L36 | **缺步（硬）** | 「先让家里服务跑起来」**没给任何启动方式**＝全单最关键的落地点空着 |
| 5 | L36 | **术语＋循环** | 「`GET /pair/qr` 能看到实际端口」——要先知道端口才能打开这个 URL，对不懂技术的人是死结 |
| 6 | L37–L38 | **缺步** | 开完隧道没有「先自检」一步（在**电脑**上打开那条 https 能见手机页＝通）；也没说跑隧道那个窗口**不许关**（L51 才顺带提） |
| 7 | L39 | **跳步** | 具名隧道：`config.yml` **放哪、怎么写**全没给（可选路径，应明确写「不懂就跳过」） |
| 8 | L44 | **指路不明** | 「手机端填」没说填进**哪个框**、点哪个按钮 |
| 9 | L44 | **缺步（硬）** | 手上现成的 APK 内嵌**旧薄壳**：把 `https://` 改写成 `http://`（原文见 §3·S3）⇒ 照 L44 填 https 与手上 APK 不一致 |
| 10 | L52 | **术语＋缺步** | 「管理员 CMD」没教怎么开；`service uninstall` 只对「装过服务」成立（L53 自己承认现无需清理） |

**我复核过、可照做的部分**：L24 下载直链＋winget 包名**今天实测可用**（`curl -sI https://github.com` ⇒ HTTP=200；`winget show Cloudflare.cloudflared` ⇒ 已找到 2026.10.0）；L30「快隧道不用登录」；L44 白名单与拒公网 IP（`app/src/clients/mobile/client.ts` L89／L101／L102 原样句「export const TUNNEL_HOST_SUFFIXES: readonly string[] = ['.trycloudflare.com'];」）；L46「快隧道每次重开域名都变」；L57／L58／L59 三条安全出处**行号逐条对得上**（`team/spec-ui.md` L27 的 C5 行；`team/HANDOVER.md` L127「仅本机/局域网、必须鉴权」／L129「**本地服务口径**（仅本机/私网、必须鉴权、拒绝可见不留痕」）。

## 2 · 补漏（可执行条文；仍写在本报告，**草稿件未改一字**）

- **P1（补 1）**：下载完先切目录再验版本：`cd /d C:\Cloudflared\bin` → `cloudflared.exe --version`（或把该目录加进 PATH）；**能打印版本号**才算装好。
- **P2（补 2）**：开窗口＝按 `Win+R` → 输 `cmd` → 回车（管理员＝开始菜单右键「终端(管理员)」）。
- **P3（补 3）**：`cloudflared.exe --version` 报「找不到文件」＝被 Defender 删了：看「Windows 安全中心 → 保护历史记录」允许该文件，或改走 `winget install --id Cloudflare.cloudflared`。**装完必再验一次版本号**。
- **P4（补 4）**：起服务＝在工作区跑 `node app/dist/cli/ui-shell.js --out-dir app/data --port 8123`（用法见 `app/src/cli/ui-shell.ts` L30；该壳绑 `127.0.0.1`，同件 L125「host: '127.0.0.1',」）。**记下它打印的 `http://127.0.0.1:<端口>`**。
- **P5（补 5）**：不查端口也能看：就用 P4 那行打印的地址；或浏览器开 `http://127.0.0.1:<端口>/pair/qr`，看到含 `serviceId` 的四键 JSON ＝服务在跑。
- **P6（补 6）**：隧道开好后**先在电脑上**打开 `https://xxxx.trycloudflare.com/mobile`：能看到手机页＝隧道通；看不到就先修隧道，别去动手机。跑隧道的窗口**全程不许关**。
- **P7（补 7）**：具名隧道整段**留给会技术的人**；`config.yml` 要放 `%USERPROFILE%\.cloudflared\config.yml`，不懂就别做（快隧道够用）。
- **P8（补 8）**：手机步骤＝打开 App →「电脑地址／隧道域名」框（placeholder 例 `https://xxx.trycloudflare.com`）→ 点「连上并打开」→ PC 窗口显示的配对码手输进手机。
- **P9（补 9，硬）**：先重建手机端再照 §4 做：`powershell -NoProfile -ExecutionPolicy Bypass -File phone/build-apk.ps1`（产物 `phone/out/rolesim-v0-debug.apk`）并重装；**否则**改走浏览器直接开 `https://xxxx.trycloudflare.com/mobile`。
- **P10（补 10）**：`service uninstall` 只对装过系统服务的机器有意义；**本机现在没有自启项**（草稿 §0），这一步可跳过。
- **P11（补安全）**：见 §3·S3 的 (c)——开隧道**前**必须做一次「公网暴露面自检」（不带配对码 `POST /handshake` 应 401）。

## 3 · 三条安全要求：在步骤里真的成立吗

- **S1 只绑本机／私网｜成立**：草稿 L40 红线＋L57 出处对得上；代码有护栏——`app/src/adapters/local-service.ts` L145 原样句「if (!isAllowedListenHost(config.host)) throw new Error(`拒绝监听该地址(只允许本机/私网):${config.host}`);」。**不做哪步会漏**：草稿 L37 把隧道目标写死 `127.0.0.1:<端口>`，若服务改成绑私网地址（家里那档），隧道目标要同步改，否则隧道起得来但回 502。
- **S2 HTTPS｜部分成立**：对外那一段成立（快隧道给的就是 `https://xxxx.trycloudflare.com`，草稿 L38／L44）。**不成立的是内网那段**：手机页自己的提示仍写「**在家**：填电脑显示的局域网地址」（`phone/apk-src/assets/www/index.html` L8 原样句「**在家**：填电脑显示的局域网地址（如 `10.65.50.240:8085`）」）＝**明文 http**。**不做哪步会漏**：在外用隧道、回家又退回局域网 http 地址时，配对码与会话 token 在 WiFi 上明文。
- **S3 必须鉴权｜不成立（有缺口）**，三条各自带证据：
  - (a) 免鉴权路由实际**两条**，隧道会把它们一起带到公网：`app/src/adapters/local-service.ts` L34 原样句「export const UNAUTH_ROUTES: readonly string[] = ['GET /pair/qr', 'GET /mobile'];」（`phone/README.md` L84 亦记「⚠️ 由此**免鉴权路由变成两条**」）。草稿 L59 只引客户端规格的握手/token 两条，**没写这两条的公网可见性**。
  - (b) 配对码强度：本机现存能起 PC 壳的入口把配对码写成固定常量——`app/src/cli/ui-shell.ts` L58 原样句「const PAIRING_CODE = 'pair-ui-shell';」（`stage107.ts`／`mobile-client-smoke.ts` L103 同形）；服务端 `local-service.ts` 全文**无试错次数／限速**（`rate|attempt|lockout` 0 命中）。⇒ 公网域名一旦外泄，`POST /handshake` 可被猜/暴力。
  - (c) 步骤里没有「确认鉴权真的生效」这一步。**不做哪步会漏**：不换掉那串固定配对码、不做自检，等于把「必须鉴权」降级成「一层可猜的码」；不写「域名只给自己手机、别贴进群」就会漏。

## 4 · 三种失败情形（情形＋现象＋怎么办）

| # | 情形 | 现象 | 怎么办 |
|---|---|---|---|
| F1 | 电脑关机／睡眠，或电脑上服务没开（隧道还开着） | 手机打得开隧道域名但页面转圈超时；隧道窗口回 `502`／`521`（≠域名不通） | 唤醒电脑、按 §2·P4 重起服务；**先在电脑上**开 `127.0.0.1:<端口>/pair/qr` 确认服务在，再动手机 |
| F2 | 隧道掉线／隧道窗口被关，或重启后域名变了 | 手机报「域名不通／解析失败」（与 F1 的 502 必须分得开）；重开隧道拿到的是**新**域名 | 重跑 `cloudflared tunnel --url http://127.0.0.1:<端口>`，把**新域名**重填手机；先在电脑上验新域名能开 `/mobile` |
| F3 | 地址填错（该写 `https://` 写成 `http://`／漏端口／填成 `0.0.0.0`、公网 IP 或在外填局域网 IP） | 薄壳页停在原处或跳到错地址、白屏/超时；页内报「只支持 http/https 地址」；隧道域名之外的公网地址被客户端直接拒（`client.ts` L101） | 回家＝`PC 私网 IP:端口`（不带 scheme）；在外＝完整 `https://xxx.trycloudflare.com`（**https 必须写出来**）；别填公网 IP |

## 5 · 无法判定 / 未做的（照实，不写成通过）

- ① **端到端「照做能通」我未实测**：本机无 `cloudflared`（草稿 §0 实测，我复核 `where.exe cloudflared` 亦未找到）⇒ 只能判「步骤层面可执行」，**隧道真连通性＝无法判定**。
- ② 现成 APK **与源码不一致**（确证，非推断）：`phone/out/rolesim-v0-debug.apk` 16995 B／sha256_16=`bfee8c557461b856`／mtime 10-13 20:54，内嵌 `assets/www/client.js` 5441 B=`ba26db028df016e3` vs 盘上 `app/dist/clients/mobile/client.js` 8462 B=`592bcb68513637d0`；内嵌 `transport-fetch.js` 2164 B=`922ad2ff32844d26` vs 2723 B=`52073ab659bb1257`；内嵌 `index.html` 2477 B 里 L44 原样句「var target = 'http://' + host + '/mobile';」vs 源码 `phone/apk-src/assets/www/index.html` 3519 B（L53 已改成保留 scheme）。⇒ **「照 L44 填 https 会跳到 http」已确证；边缘是否 301 回 https ⇒ 无法判定**（无隧道可试）。
- ③ 三条安全要求里 **S2 内网段明文**、**S1 换绑私网地址后隧道目标**、**S3(b) 配对码强度**都属**改法未定**，本报告只指缺口，**不自裁改法**（不在本单写域内）。

## 6 · 边界与自证

- 只读走查：**未改草稿件一字**（走查后 `app/reports/task-c2-cloudflared-steps.md` 仍 74 行／6986 B／sha256_16=`59bd876f3a1cdbe7`）；未装、未启动任何隧道；未读任何凭据文件；未写台账。
- 写入仅：本报告 ＋ `_tmp/c2-steps-review/**`（自写取证脚本与 APK 内嵌件抽取副本）。
