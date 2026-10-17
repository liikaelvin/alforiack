# task-c2-mobile-fix-verify —— 独立核验：C2 手机端缺陷回修逐条

**判据原文（动手前冻结，逐字照录工单，不加试不改样本量）**：① 复算被检件指纹与自陈逐项比对；② **逐条对缺陷节**（核验报告列的每条缺陷是否真修，修了给证据，未修看理由是否成立）；③ **回归确认**：自己跑 `check-mobile-client`／`check-all`／`check-code-health`／`check-dist-sync` 并给退出码；④ **红线**：写入口仍恰 5 条、双地址守卫矩阵仍全绿、失败可见仍成立；⑤ **负控制至少一个真报错**。产出 `app/reports/task-c2-mobile-fix-verify.md`（≤80 行）。

口径：行数＝`ctx-probe`（`text.split(/\r?\n/).length`，比 `read` 口径大 1）。`$n`＝`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（v24.21.0）。
仪器（verifier 自写，**不引用被检方 `_tmp/c2-mobile-fix/**` 任何脚本**）：`_tmp/c2-mobile-fix-verify/{i1-fingerprint,i2-d1-shell-nav,i3-d2-hosts-envelope,i4-redlines,i5-apk-inner}.mjs`＋`nc-check-code-health.mjs`＋`fake-src/`。**推读与实跑分列**：本件所有读数均为**实跑**，无推读。

## 逐条三态

| # | 判据 | 三态 | 读数（带指纹） |
|---|---|---|---|
| 1 | 指纹比对 | **部分通过** | 我自己复算 6 件，**字节／sha256 全 6/6 相符**；**行数 2 件差 1**：`task-c2-mobile-fix.md` 7850B／**79 行**（自陈 79）＝相符；`index.html` `a8757a8ea4c134fd`／4244B／**82 行**（自陈 **81**）＝**不符**；`ui-api-mobile.ts` `e49c9a6a15d8c9a8`／20643B／**396 行**（自陈 **395**）＝**不符**；`dist/adapters/ui-api-mobile.js` `8fb6ff18b5d07f0a`／20252B／**375 行**＝相符；APK `7130bdbc10a53cf2`／16995B＝相符；`client.js` `592bcb68513637d0`／8462B／133 行＝相符。**行数口径差 1，非内容不符**（自陈自称该口径）⇒ 只给部分通过 |
| 2a | D1 薄壳 scheme 截断 | **通过** | 我自造假 DOM＋`vm` 跑 `index.html` **原文 `<script>` 切片**（起 L23，一字未改）：`https://x-y.trycloudflare.com` ⇒ `https://x-y.trycloudflare.com/mobile`；`http://10.6.5.2:8085` ⇒ 正确；带路径两条 ⇒ 砍路径留主机；无 scheme 两条 ⇒ 补 `http://`；`ftp://x/y` ⇒ **导航 0 次＋屏上可见报错**。`[i2] 不符项=0`（EXIT=0） |
| 2b | D2 `/pair/qr` 信封层级 | **通过** | 信封不是我猜的：`local-service.ts` **L198 原样句**`send(response, 200, { code: 'ok', result });` ⇒ `hosts` 确在 `result` 里。我从源**原文抽** `loadAddresses`＋`unreachableHint`＋`addressLink`（源 L309 起 34 行，源指纹 `e49c9a6a15d8c9a8`）真跑：`stat="地址清单已读到（2 个）"`、可点条目 `["http://10.65.50.240:8085/mobile（当前地址…）","https://a-b-c.trycloudflare.com/mobile"]`；旧顶层 `hosts` 兜底仍通；空 `result`／非 200 ⇒ `出错了：读地址清单失败…`。`[i3] 不符项=0`（EXIT=0） |
| 2c | D3 | **通过（未修成立）** | 核验报告 L26 原样句「**实跑否定** … **不算缺陷**」⇒ 回修单「不改、也不复述为无影响」成立：`git` 外无痕；我复算 `index.html`／`ui-api-mobile.ts` 两件里 D3 相关取值径无第二处改动 |
| 3 | 回归四条退出码 | **通过** | 全在**我最后一次改盘之后**真跑，且跑前跑后**被检件指纹全同**（`a8757a8ea4c134fd`／`e49c9a6a15d8c9a8`／`8fb6ff18b5d07f0a`／`7130bdbc10a53cf2`／`592bcb68513637d0` 两轮逐字同）：`$n app/selfcheck/check-mobile-client.mjs` ⇒ **EXIT=0**（`判据：5/5 通过`；负控制 2/2 有效）；`check-code-health.mjs` ⇒ **EXIT=0**（`越线=[]`；`⑥ 写入口恰 5 条 条数=5`）；`check-dist-sync.mjs` ⇒ **EXIT=0**（`源 .ts=136;dist .js=136`／`一一对应=true`）；`check-all.mjs` ⇒ **EXIT=0**（`{"total":38,"passed":28,"failed":0,"skipped":10,"exit":0,"failures":[]}`） |
| 4 | 红线三条 | **通过** | **①写入口**：真 import 编译产物取**运行时**路由表，`buildWriteRoutes({})` ⇒ `["POST /init/archive","POST /init/compile","POST /init/confirm","POST /init/restart","POST /turn"]` ＝5 条，与 `WRITE_ACTIONS`／`MOBILE_CLIENT_WRITES` **三集合逐字互等**。**②守卫矩阵**：真 import `isLocalOrPrivateBaseUrl`，放行 9 条（`localhost`／`127.`／`10.`／`192.168.`／`172.16`／`172.31`／`https://*.trycloudflare.com`／显式 `tunnelHosts`）＋拒绝 7 条（`http://` 隧道域名／`8.8.8.8`／`172.32.`／`0.0.0.0`／`ftp://`／白名单外域名／带路径）＝**不符 0**。**③失败可见**：手机页脚本片段（229 行）`location.href` **赋值处=0**、`showError(` 16 处、含「不自动回退／不自动换」。`[i4] 不符项=0` |
| 5 | 附带：D1 真进了包 | **通过** | 我自带 ZIP 解析（EOCD→中央目录→inflateRaw，不引用被检方探针）：APK 16995B／条目 9，`assets/www/index.html` method=8 解出 **4244B／`a8757a8ea4c134fd`＝源件逐字节同**，含 `schemeEnd`、旧公式**赋值行** 0 行 ⇒ 不是只改了源。`[i5] 不符项=0` |

## 负控制（真报错证据，五支仪器各一）

- **i2**：同一假 DOM 里把 `go()` 拼装公式换回核验报告 L24 记的**改前原文** ⇒ 输出 **`https:/mobile`**，判据变红 ⇒ 仪器对 D1 敏感。
- **i3**：把取值径换回**改前一行**（`parsed.hosts`）⇒ 同一仪器复现核验报告 L25 的原读数 **`出错了：读地址清单失败：HTTP 200（ok）`** ⇒ 对 D2 敏感。
- **i4-a**：守卫放宽成「任意域名都算隧道」⇒ `https://evil.example.com` 变 `true`，矩阵变红。**i4-b**：往脚本切片塞一行 `location.href = …` ⇒ 赋值处 0→1，判据变红。
- **检查件副本**（`nc-check-code-health.mjs`，**唯一改动**＝`ui-api.ts` 取值路径指向我造的 6 条假件）：⇒ **EXIT=1**，`FAIL ⑥ 写入口恰 5 条 — 条数=6;期望=5` ⇒ 「写入口恰 5」这条检查**真会报错**、不是真空 PASS。
- **i5**：把源切片换成旧公式后，我的「旧公式赋值行」判据算出 1 行 ⇒ 会红。

## 未核／核不到（照实记，不填死值）

- 三条前置缺失项我**一条也没补上**，与回修单 §2 自陈一致：**真隧道端点端到端**（本机无隧道程序／无公网出网）、**真机 APK 点按就绪度**（无 Android 设备）、**拆分件搬迁后逐字节不变**（本单不判定）⇒ 记**无法判定**，不写成通过。
- 我**未改任何被检件**（写域＝本报告＋`_tmp/c2-mobile-fix-verify/**`）；`check-*` 跑动只新增 `app/data/*` 留档，被检 5 件指纹两轮逐字同（见判据 3）。
- 行数口径差 1 的两处（`index.html` 81→82、`ui-api-mobile.ts` 395→396）**我不代判**：或为自陈用了 `read` 口径，或为写盘前旧值；字节与 sha256 全对，故判据 1 记**部分通过**。
