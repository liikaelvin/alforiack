# C3 实况勘察（只读）：错方向那批改了什么 · 现状 · 写入口计数

口径：行数＝`ctx-probe`（`text.split(/\r?\n/).length`）。本件只读；**未改任何代码、检查件、账本**。
写域＝本件 ＋ `_tmp/c3-recon/**`。外部文献：0 条（本件未引库外文献）。
取证时点＝2026-10-14 23:43（本地）＝15:43Z。上一批 `c3-impl` **未留报告**（`app/reports/task-c3-impl*.md` 不存在，run-mv89no3k 面板记 `running`）⇒ 与它的「改后」自陈**无法对比**，只能与 v1 设计件所载「改前」对比。

## 0 · 一句话现状

上一批（23:33 落盘源码／23:34 重建 dist）**确实动了 2 件**（`src/cli/turn-local.ts`、`selfcheck/check-turn-model.mjs`），**没动** `src/cli/main.ts`、`adapters/model-local-endpoint.ts`（mtime 仍是 10-12）。
默认路径**已翻成走本机真模型**，且当场有真模型留档（23:43 两次）。但检查件**现恒 3/6 → exit 1**，根因是「新增留档」差分**取基线取晚了**（见 §1.2）。

## 1 · `app/selfcheck/check-turn-model.mjs`（现 135 行／8637 B／`sha256_16=211fd54563ec8755`／mtime 23:33:53）

**1.1 现存判据＝6 条**（3 条真判据 ＋ 3 条负控制；输出 6 行 PASS/FAIL）。逐条原文与行号：

| # | 行 | 判据原文（首句） | 现值 |
|---|---|---|---|
| ① | L6–8 | 「**默认即真模型**：**不带 `--model`** 跑一轮 ⇒ exit 0，且**新增**留档里必须存在 `isStub=false` 的真模型件…`isStub=true` 的默认留档一律判 FAIL」；调用点 **L92 `run([])`** | 已改为 `run([])`（线索属实） |
| ② | L9–10 | 「**`--model stub` 逃生口仍可用**：`run(['--model','stub'])` ⇒ exit 0，留档 `isStub=true`、`model='stub'`、`endpoint=null`、`rawResponse` 非空」；调用点 L96 | 保留 |
| ③ | L11–12 | 「**端点不通必须可见失败**：`--no-start --endpoint http://127.0.0.1:1/v1/chat/completions` ⇒ 必须非 0 退出，且该次运行**新增的留档为 0 件**」；调用点 L102 | 保留（已去掉 `--model local` 字样） |
| NC-1 | L15／L107 | 「对①：默认一轮指向不通端点 ⇒ 判据① 必须 FAIL」 | 有 |
| NC-2 | L16／L111–120 | 「对②：真跑一次 stub 后**把留档 `isStub` 篡改成 `false`** ⇒ 判据② 必须 FAIL」 | 有 |
| NC-3 | L17／L122–124 | 「对③：伪造一份『默认成功却 `isStub=true`』新增留档 ⇒ 判据③ 必须 FAIL」 | 有 |

与 v1 设计件所载「改前」（71 行；判据①在 L36 写死 `run(['--model','stub'])`；判据③负控制 L55 带 `--model local`；`--with-local` 门控）对比，**差异点 5 处**：L36 写死参数已删／L92 改 `run([])`；① 断言翻转为 `isStub===false`（L68–73）；② 由旧①降级重写（L75–78）；负控制由 1 条扩为 3 条（L105–128）；`--with-local` 只作兼容参数不再门控（L21）。

**1.2 硬缺陷（本件现跑复现：`$n app/selfcheck/check-turn-model.mjs` ⇒ exit 1，逐字 `3/6 通过`）**
读数：`FAIL ① exit=0;新增留档=[]` · `FAIL ② exit=0;新增留档=[]` · `PASS ③ exit=4;新增留档=[]` · `PASS NC-1` · `FAIL NC-2 无可篡改留档（负控制无效）` · `PASS NC-3`。
根因（L51–58）：`run()` 里 `spawnSync` **跑完**才建 `before` 快照（L57 `result.before = new Set(listRecords(dir))`）⇒ 本次刚写的留档**已被算进基线**，`added()` 恒空；② 因此找不到可篡改留档 ⇒ NC-2 也失效。
负控制（本件现跑，`_tmp/c3-recon/nc-added.mjs`）：同形差分在 **spawn 前**取基线 ⇒ `post-count=16 added=["turn-local-stub-2026-10-14T15-43-40-811Z.json"]` ⇒ **差分逻辑本身没错，是取序错**。
未定：上一批 23:37 那次运行是否也 3/6（当时无 `--with-local` 读数留存，本件不复算）。

## 2 · 三件实现（现指纹；与「上一批之前」的差异点，只列不评）

| 件 | ctx-probe 行／字节／sha256_16 | mtime | 差异点（读码，v1 设计件所载改前 → 现） |
|---|---|---|---|
| `app/src/cli/turn-local.ts` | 189／10031／`bc3b4816ebdbae5f` | **23:33:26**（本批动过） | 改前 160 行、默认 stub。现：L34 USAGE 逐字「（默认走本机模型；--model stub 为逃生口）」；**新增** `resolveModelKind` L50–54（`undefined`／`local`⇒local，`stub`⇒stub，其他⇒`CliError(2)`）、**新增** `resolveLocalModel` L57–61（`DSH_LOCAL_MODEL_SERVER`／`DSH_LOCAL_MODEL_GGUF` 覆盖＋字面量兜底）、L64–71 `probeHealth`、L109–133 可连则连／不可连则起（`-WindowStyle Hidden`、240×500ms）、L111–113 模型文件缺失**起服务前**判 `CliError(4)`、L137 模型创造分支按 `modelKind` 选 `createLocalEndpointModel`／`createStubModel`、L148 留档名 `turn-local-${modelKind}-…` |
| `app/src/cli/main.ts` | 237／8081／`22601866d5492e48` | **10-12 01:58（未动）** | 无差异：L21 只 import `createStubModel`、L146–152 非 `stub` 抛 `CliError(3)`、L163 唯一模型创造点，与 v1 设计件所述改前逐行同形 ⇒ **两条入口口径仍不一致（阶段1 入口仍只认 stub）** |
| `app/src/adapters/model-local-endpoint.ts` | 101／5406／`b24d80f3a11ae821` | **10-12 13:35（未动）** | 无差异（v1 设计清单第 5 条要求「零改动」，满足）：L24 `LocalEndpointConfig`、L40 `createLocalEndpointModel`、L92–99 `extractUsage` |
| dist（重建件） | `dist/cli/turn-local.js` 168 行／`cab9b9115a6aa5ea`；`dist/cli/main.js` 204／`4fbbc89dd2f12476`；`dist/adapters/model-local-endpoint.js` 84／`b6c820958887956f` | 23:34:14–23:34:15 | 三件 dist **晚于** src 1 分钟 ⇒ 上一批跑过编译；`check-dist-sync` 现 PASS（§4） |

旁证：`app/data/turn-local-local-2026-10-14T15-43-02-234Z.json`（本件现跑期间写真模型件）＝`modelKind=local,isStub=false,model=Qwen2.5-7B-Instruct-Q5_K_M,endpoint=http://127.0.0.1:8085/v1/chat/completions,rawLen=46,usage={inputTokens:91,outputTokens:31}`；对应 `%TEMP%/dsh-llama-g6fbOZ/err.log` 写于 23:42:57（起服务）。

## 3 · 写入口计数（`check-code-health` ⑥ 口径）

`$n app/selfcheck/check-code-health.mjs` ⇒ **exit 0**，L6 逐字：`PASS ⑥ 写入口恰 5 条 — 条数=5;期望=5;清单=["POST /init/archive","POST /init/compile","POST /init/confirm","POST /init/restart","POST /turn"]`；L7 同读 `写入口=5`、`文件=134`、`函数=308`。L2 逐字：`PASS ② … **债额=3**;新超线=[];陈旧例外=[]`（债表＝`core/compile/chain.ts:compileChain`・`cli/stage5.ts:main`・`cli/main.ts:main`）。
⇒ **写入口＝5 条，未破**；两件被改的文件都不在 `WRITE_ACTIONS` 上。

## 4 · 回归现状（本件现跑，原样汇总行）

| 命令 | 退出码 | 原样汇总行 |
|---|---|---|
| `$n app/selfcheck/check-code-health.mjs` | **0** | `[check-code-health] 口径＝app/src/**/*.ts（不含 .d.ts）；取数日＝2026-10-13；文件=134；函数=308；写入口=5` |
| `$n app/selfcheck/check-all.mjs` | **0** | `[check-all] {"total":38,"passed":28,"failed":0,"skipped":10,"exit":0,"failures":[],…}`（跳过项含 `check-turn-model.mjs`：含 child_process／spawn） |
| `$n app/selfcheck/check-dist-sync.mjs` | **0** | `[dist-sync] 源 .ts=134;dist .js=134;.d.ts=134;.js.map=134` / `PASS —— 一一对应=true` ⇒ **dist 与 src 一致** |
| `$n app/selfcheck/check-turn-model.mjs`（**非证据项，实况读数**） | **1** | `[check-turn-model] 判据：3/6 通过（默认路径＝本机模型，已真跑）`；见 §1.2 |

## 5 · 边界与交接（钉住，供 c3-harden 用）

- 本件只读；**唯一盘面副作用**＝跑检查件本身在 `app/data/` 新写 4 件 `turn-local-*` 留档（23:43:02／23:43:04／23:43:40／23:43:52／23:43:55Z 中本单所出者），**未删未改**；`app/data/` 不在四单写域内，是否清理由账本单裁定。
- 复算用脚本落在 `_tmp/c3-recon/`：`recon.mjs`（指纹）· `nc-added.mjs`（差分负控制）· `ctm.out`／`ctm2.out`／`cch.out`／`call.out`／`cds.out`（原样输出）。
- 待办（本单不自裁）：① L57 快照取序修正归属哪单；② `main.ts` 是否与 `turn-local.ts` 统一口径（v1 设计件 §0 已列为待所有者拍板）；③ `--model api` 第三值仍无实现（`turn-local.ts` L50–54 只接受 local／stub，与本轮「三值扩面」口径待接）。
