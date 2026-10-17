# task-c2-mobile-fix —— C2 手机端缺陷回修（逐条）

口径：行数＝`ctx-probe`（`text.split(/\r?\n/).length`）；命令一律用捆绑 node（记作 `$n` ＝
`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`）。
依据＝`app/reports/task-c2-mobile-verify.md` §缺陷（35 行，逐行读过）＋ `app/reports/task-c2-mobile.md`（46 行）。
**本单不自证"无影响"**；下面每句都是本单**自己真跑**的读数，不引用核验方结论当证据。

## 1 · 逐条回修（改前 → 改后）

### D1 薄壳把带 scheme 的地址改坏 — **已修**
- 件：`phone/apk-src/assets/www/index.html`，改前 **9e371b240ef313fc…／3519B／74L** → 改后 **a8757a8ea4c134fd…／4244B／81L**。
- 根因（核验报告 L24 原样句）：「`raw.replace(/\/.*$/, '')` 在 `//` 的**第一个斜杠**处截断」。
- **改前**（原文那行，我在探针里原样跑通作负控制）：`var target = (hasScheme ? raw.replace(/\/.*$/, '') : 'http://' + host) + '/mobile';`
  ⇒ 实跑 `https://x-y.trycloudflare.com` → **`"https:/mobile"`**（与核验报告读数逐字相符）。
- **改后**（替掉那两行，非新增分支数）：先 `var schemeEnd = raw.indexOf('://')`，从 scheme 之后找**第一段路径**再只砍路径：
  ```js
  var pathFrom = hasScheme ? schemeEnd + 3 : 0;
  var afterSlash = raw.indexOf('/', pathFrom);
  var base = afterSlash === -1 ? raw : raw.slice(0, afterSlash);
  var target = (hasScheme ? base : 'http://' + base) + '/mobile';
  ```
- 性质：**替换**（`go()` 原拼装逻辑被换掉，分支数量不变）；另加 3 行注释写明改前→改后（R-031），路径 `/mobile` 与 `/^https?:\/\//i` 守卫一字未动。

### D2 手机页地址清单取不到（信封层级不符） — **已修**
- 件：`app/src/adapters/ui-api-mobile.ts`，改前 **4389bf093d8cba49…／20246B／392L** → 改后 **e49c9a6a15d8c9a8…／20643B／395L**（仍 ≤400 红线）。
- 根因（核验报告 L25 原样句）：「而 … 页面脚本 **L323** 是 `var hosts = parsed && parsed.hosts ? parsed.hosts : null;`（全文只有这一处取值，**无 `result.hosts` 兜底**）」。
- **改前**：`var hosts = parsed && parsed.hosts ? parsed.hosts : null;` ⇒ 真端点下恒 `undefined` ⇒ 走 `showError('读地址清单失败：HTTP 200（ok）')`。
- **改后**（替掉那一行，**不新增接口／不新增写入口**；旧顶层形态仍作兜底）：
  `var top = parsed && parsed.result ? parsed.result : null;` ＋
  `var hosts = top && top.hosts ? top.hosts : (parsed && parsed.hosts ? parsed.hosts : null);`
- 性质：**替换**（取值径一行换两行）；失败分支（`showError` ＋ `log('… 不自动换')`）与 `unreachableHint` 一字未动。

### D3 — **本单未动**
核验报告自己已把 D3 排除（L26 原样句：「**实跑否定** … **不算缺陷**」）⇒ 本单**不改**，也不复述为"无影响"。

## 2 · 剩余未修／修不了的（照实记，不粉饰）

**核验报告 §未核**三条本单**一条也没能补上**，原因＝**缺前置，不是懒**：① 真隧道端点端到端可分辨性——本机**无隧道程序／无公网出网**（本单只跑通本机回环真服务，`https://*.trycloudflare.com` 未真连）；② 拆分两件"搬迁后产物逐字节不变"——本单不改这两件、**无新依据 ⇒ 不申报**；③ 真机 APK 点按就绪度——**无 Android 设备**。⇒ 三条**修不了，留白**，不填死点值。
未新增写入口（仍恰 5，见 §3-2）；未新增免鉴权路由；未碰服务侧一行。

## 3 · 回归读数（**全部在最后一次改动之后**真跑；逐件退出码）

1. `$n app/selfcheck/check-mobile-client.mjs` → **EXIT=0**
   `PASS ⑥ 隧道域名判据同源（clients/mobile/client.ts ↔ 手机页脚本）  —  client.ts 后缀=".trycloudflare.com";手机页后缀=".trycloudflare.com"`
   `[check-mobile-client] 判据：5/5 通过` / `负控制：客户端多一条写入口 ⇒ FAIL（有效）；去 token 读数被伪造成 200 ⇒ FAIL（有效）`
2. `$n app/selfcheck/check-code-health.mjs` → **EXIT=0**
   `PASS ① 单文件 ≤ 400 行（例外表可读）  —  文件=136;越线=[];例外表可读=true`
   `PASS ⑥ 写入口恰 5 条  —  条数=5;期望=5;清单=["POST /init/archive","POST /init/compile","POST /init/confirm","POST /init/restart","POST /turn"]`
3. `$n app/selfcheck/check-all.mjs` → **EXIT=0**
   `[check-all] {"total":38,"passed":28,"failed":0,"skipped":10,"exit":0,"failures":[],…}`
4. `$n app/selfcheck/check-dist-sync.mjs` → **EXIT=0**（重建了 dist）
   `[dist-sync] 源 .ts=136;dist .js=136;.d.ts=136;.js.map=136` / `[dist-sync] PASS —— 一一对应=true`
5. 附带（本单重建了 APK）：`$n app/selfcheck/check-apk-build.mjs` → **EXIT=0**
   `PASS ⑨ 薄壳页：含 window.onerror ＋ 无 fetch( ＋ 无 type="module"  —  含 onerror=true;含 fetch(=false;含 module=false`
   `[check-apk-build] 判据：12/12 通过；APK=16995 B；载荷条目=6；总条目=9`；负控制 7/7 有效
6. 重建链：`$n app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` → **EXIT=0**；`pwsh -NoProfile -File phone/build-apk.ps1` → **EXIT=0**，脚本自打印 `client.js: 592BCB68513637D0`／`transport-fetch.js: 52073AB659BB1257`；
   `phone/out/rolesim-v0-debug.apk` **16995 B／sha256=7130bdbc10a53cf253875b2730942d9e4009cfa3153d4854f8d3033298604907**（**与改前不同是预期的**：薄壳 `index.html` 是 `-A assets` 直装、不经 dist 同步；`client.js` 8462B／133L 两处仍逐字节同，见 §5）。

## 4 · 自带探针（本单新写，**每条带负控制**；均真跑）

- `_tmp/c2-mobile-fix/fix-probe.mjs` → **EXIT=0**，`[fix-probe] 不符项=0`（14 条）：
  D1 六条（隧道 https／私网 http／带路径／无 scheme 两种／`ftp://` 不导航）＋负控制（把改后两行塞回改前 ⇒ 实跑 `"https:/mobile"`，探针确实会红）；
  D2 五条（真端点信封取到两条／旧顶层兜底／空 result ⇒ null／负控制「只看顶层 ⇒ 真端点取不到」／源与 dist 同口径）。
- `_tmp/c2-mobile-fix/hosts-under-test.mjs`：从**源里原文抽出**取值径两句跑（抽不到即抛），**不手抄**——避免探针自造一份与被检件无关的代码。
- `_tmp/c2-mobile-fix/e2e-hosts-probe.mjs` → **EXIT=0**：真起 HTTP 服务按核验报告记录的信封回 `/pair/qr`，实跑 `stat="地址清单已读到（2 个）"`、可点条目 `["http://10.65.50.240:8085/mobile","https://a-b-c.trycloudflare.com/mobile"]`（＝核验报告 L25 里"改成 `result.hosts` 后即 PASS"的同一读数形态）。
- `_tmp/c2-mobile-fix/apk-shell-probe.mjs` → **EXIT=0**：从**构建产物 APK** 里解出 `assets/www/index.html`（method=8），`含 D1 回修（schemeEnd）=true；仍含旧截断行=false` ⇒ D1 确实进了包，不是只改了源。

## 5 · 改了哪些件（写域内，逐一）

| 件 | 指纹（sha256 前 16） | 字节／行数 |
|---|---|---|
| `phone/apk-src/assets/www/index.html` | **a8757a8ea4c134fd** | 4244B／81L（原 9e371b240ef313fc…／3519B／74L） |
| `app/src/adapters/ui-api-mobile.ts` | **e49c9a6a15d8c9a8** | 20643B／395L（原 4389bf093d8cba49…／20246B／392L） |
| `app/dist/adapters/ui-api-mobile.js` | **8fb6ff18b5d07f0a** | 20252B／375L（tsc 重生成，非手改） |
| `phone/out/rolesim-v0-debug.apk` | **7130bdbc10a53cf2…** | 16995B（重建） |
| `phone/apk-src/assets/www/client.js` | 592bcb68513637d0（**未变**） | 8462B／133L |

`client.ts`／`transport-fetch.ts`／`-samples.ts`／`-form.ts` **本单一字未动**。证据契约：`app/reports/task-c2-mobile-fix.md` 存在且非空，契约命令 EXIT=0。
