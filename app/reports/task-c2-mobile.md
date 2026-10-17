# task-c2-mobile —— C2 手机端 4 处改动：支持隧道地址 ＋ 双地址 ＋ 失败可见

口径：行数＝`ctx-probe` 口径（`text.split(/\r?\n/).length`）；命令一律用捆绑 node（记作 `$n`）。
依据＝`app/reports/task-c2-remote-design.md` §0／§1／§3（80 行，逐行读过）。**本单不自创方案**。

## 0 · 一处行号漂移（照实记，以现场为准）
设计件写的 `client.ts`「146 行／L75–84 守卫／L96–99 构造期拒」与现场**一致**（读盘核过，未漂）。
设计件第 4 行写 `client.js`（产物，5441 B）「同含 L25–26 正则、L52 拒绝语」；现场该产物为 **5441 B，正则在第 26–27 行**（本单读盘读数）⇒ 差 1 行，**以现场为准**；本单改完后该产物 **8462 B**（由 tsc 重生成，非手改）。

## 1 · 4 处改动（改了什么／落在哪）

| # | 文件（sha256 前 16 位） | 改前 → 改后 | 性质 |
|---|---|---|---|
| 1 | `phone/apk-src/assets/www/index.html` **9e371b240ef313fc…**（3519 B／74 行） | 提示语＋placeholder 补「在外面填隧道给的公网域名」；`go()` 由「剥 scheme ＋ 硬拼 `http://`」改为「**你写的 scheme 就留着**（无 scheme 才补 `http://`）」；非 http/https 的 scheme **不导航并在屏上报错**；失败日志区分「在家查地址／在外查隧道」 | **替换**（`go()` 原逻辑被替换，非新增分支数量不变） |
| 2 | `app/src/clients/mobile/client.ts` **98190eca4ecd3eb7…**（11247 B／194 行，原 146 行） | `isLocalOrPrivateBaseUrl`：`^http:\/\/` → `^(https?)`；**新增** `TUNNEL_HOST_SUFFIXES = ['.trycloudflare.com']`、`isTunnelHostname()`、`unreachableHint()`；`MobileClientConfig` **新增可选** `tunnelHosts`（自持域名**显式登记**才放行）；构造期拒绝语按 R-031 改写；L13 注释加「改前→改后」。**仍拒** `0.0.0.0`／`::`／字面公网 IP／白名单外域名／非 http(s)；隧道域名**只收 https** | 新增 ＋ 替换 |
| 3 | `app/src/clients/mobile/transport-fetch.ts` **3b9351f035f7dc3d…**（3397 B／62 行，原 57 行） | 传输层的第二道守卫**同源放行隧道域名**（复用同一 `isLocalOrPrivateBaseUrl`，不各写一套）；`FetchTransportOptions` 加可选 `tunnelHosts`。**改前**：隧道域名在这一层直接被拒（设计件只提了客户端那道，本层同类问题**一并处理并申报**） | 新增 |
| 4 | `app/src/adapters/ui-api-mobile.ts` **4389bf093d8cba49…**（20246 B／392 行） | ① L341「同一 WiFi？」文案 → `unreachableHint(location.href)`（隧道/私网两套提示）；② **新增**「连接地址」段＋页内 `loadAddresses()`：读只读 `GET /pair/qr` 的 `hosts`，逐个列成可点链接（当前地址标「当前」）、**每次失败留一行日志**、**不自动回退／不自动重试**，换址由用户点。**未新增任何接口、未新增写入口**。设计件第 4 项「相对路径本身无需改」保持不变（绝对基址命中数＝0） | 替换 ＋ 新增 |

**附带拆分（因触发 §1 单文件 ≤400 行红线，按 R-031「就地搬运、不改内容」，内容一字未改）**：
- `app/src/adapters/ui-api-mobile-samples.ts` **cc715f774033a7f5…**（2399 B／45 行）＝`SAMPLE_ARCHIVES` 表**整块搬出**（原址仍 `export { SAMPLE_ARCHIVES }`）。
- `app/src/adapters/ui-api-mobile-form.ts` **2b9787ad19f53d01…**（3696 B／56 行）＝`worldSectionHtml`／`initStepHeading` **整块搬出**（`ui-api-mobile.ts` 再出口，`cli/ui-shell.ts` 的 import 未动）。
- ⚠️ **本单不申报"搬迁后产物逐字节不变"**（那是核验方的事）。可申报的：搬迁后 `check-init-world`／`check-apk-build` 判据⑪⑫ 在**现场真跑**下全绿（见 §3）。
- 拆分**原因与读数**：改后 `ui-api-mobile.ts` 先到 **468 行**（`check-code-health` ① **FAIL**），拆完 **392 行**（① PASS）。

## 2 · 失败可见（不得静默回退成假成功）——逐条落在哪
- 隧道域名不通 ⇒ `unreachableHint()` 屏上写「打不开隧道地址（host）＋两种成因（隧道程序／电脑服务）」，**不设"已连接"**（`ui-api-mobile.ts` `api()` 的 catch＋`showError` 原文保留）。
- 隧道侧回 502/521 等 ⇒ 仍走既有「HTTP <status>（path）」原样显示，**状态码不被改写**（同一段未动）。
- 多地址：`loadAddresses()` 里**读不到清单／请求失败**都 `showError` ＋ `log('仍停在当前地址 …，不自动换'）`；**没有任何自动跳转/自动重试**（页面只有 `<a href>`，点了才走）。
- 薄壳：`go()` 失败时 `showError('导航失败（没跳成，页面停在原处）…')`，日志写明「失败就停在这里，不会自动换地址」。

## 3 · 回归读数（改完后逐条真跑；`$n` ＝ 捆绑 node）
1. `$n app/selfcheck/check-mobile-client.mjs` → **EXIT=0**。新增**判据⑥**（本单加）：`PASS ⑥ 隧道域名判据同源（clients/mobile/client.ts ↔ 手机页脚本） — client.ts 后缀=".trycloudflare.com";手机页后缀=".trycloudflare.com"`；①–⑤ 全 PASS，5/5，负控制 2/2 有效。
2. `$n app/selfcheck/check-code-health.mjs` → **EXIT=0**。`PASS ① 单文件 ≤ 400 行（例外表可读） — 文件=136;越线=[]`；`PASS ② … 函数=315;债额=3;新超线=[];陈旧例外=[]`；⑥ 写入口=5。
3. `$n app/selfcheck/check-all.mjs` → **EXIT=0**，原样行 `[check-all] {"total":38,"passed":28,"failed":0,"skipped":10,"exit":0,"failures":[]…}`。
4. `$n app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` → **EXIT=0**；`$n app/selfcheck/check-dist-sync.mjs` → **EXIT=0**（`源 .ts=136;dist .js=136;.d.ts=136;.js.map=136` / `PASS —— 一一对应=true`）。
5. 产物重生成：`pwsh -File phone/build-apk.ps1` → **EXIT=0**，脚本自身同步步打印 `client.js: 592BCB68513637D0`／`transport-fetch.js: 52073AB659BB1257`（与 `app/dist/clients/mobile/**` 逐字节同）；`phone/out/rolesim-v0-debug.apk` **16995 B／sha256=28b4b3f902934198a8d75a8c789bd5c35198541dc93caba6d33b345ac13d5eeb**。
6. `$n app/selfcheck/check-apk-build.mjs` → **EXIT=0**，12/12＋负控制 7/7 有效；其中 ⑦ 原文 `equal:true`（`client.js 8462/8462`、`transport-fetch.js 2723/2723`）、⑨⑩（薄壳无 `fetch(`／手机页无绝对基址）PASS。

**自带探针（本单新写，含负控制）** `_tmp/c2-mobile/c2-guard-probe.mjs` **6f3aae00cf5fcee1…**（93 行）→ **EXIT=0**：
守卫矩阵 10 条（本机/私网/`https://xxx.trycloudflare.com`/大小写 → 放行；`http://` 版隧道域名、`0.0.0.0`、`192.0.2.9`、`example.com`（含 https）、`ftp://` → 拒）＋ `createMobileClient` 构造期 3 条 ＋ fetch 传输 2 条 ＋ **判据⑥ 三条漂移负控制（改任一侧或删后缀 ⇒ 必须 FAIL）**，全部符合预期，`不符项=0`。

## 4 · 未决／边界（不申报为"无影响"）
- 隧道域名的**内置白名单只有 `.trycloudflare.com`**（设计件 §1 第 2 行只给了这一种形态）；**自持域名必须由调用方显式写进 `tunnelHosts`**——谁填、从哪读，设计件 §1 的「选做／归所有者拍板」**本单未代选**。
- `phone/apk-src/assets/www/*.js` 由**脚本第 0 步同步＋`tsc` 产物**得来（非手改）；`phone/apk-src/assets/www/` 现只余 3 件、`.bak` 数＝0。
- **未做**：服务侧一行未动（红线①）；未新增写入口（仍恰 5：`POST /init/archive|compile|confirm|restart|turn`，`check-code-health` ⑥ 与 `check-mobile-client` ②⑤ 同读）；未新增免鉴权路由（仍恰 2）。
- **未核**（无依据，不填死）：隧道真实端点下「域名不通 vs 服务没开」两端到端的可分辨性——本单只做到**文案与状态区分**，**真隧道环境未实测**。
