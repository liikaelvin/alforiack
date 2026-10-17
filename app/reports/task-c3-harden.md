# C3 回正：把错方向半成品改回已定口径（默认仍 stub ＋ 本地测试路径保留）

口径：行数＝`ctx-probe`（`text.split(/\r?\n/).length`）。前置＝`app/reports/task-c3-recon.md`（**在盘**，62 行／8426 B／`sha256_16=7cd4a34bf9f82ee8`）⇒ **未自创**。
写域内改动＝2 件源码 ＋ `app/dist/**`（重建）；未写账本、未改根目录资产、未碰 `app/data`、未碰 `app/src/adapters/**`。
取证时点＝2026-10-14 23:50（本地）。改前原件留档 `_tmp/c3-harden/before/`。

## 0 · 一句话

判据件与 `cli/turn-local.ts` 已回正到「**默认仍 stub ＋ `--model local` 显式测试路径**」；`check-turn-model.mjs` 现 **7/7 PASS、exit 0**，三条判据各有负控制且**均真报错**。`main.ts`（阶段 1 入口）**本来就只认 stub**，未动。

## 1 · 回正了哪几件（改前 → 改后，`ctx-probe` 口径）

| # | 件 | 改前 行／B／指纹 | 改后 行／B／指纹 | 回正内容（**补** ≠ **替换**） |
|---|---|---|---|---|
| 1 | `app/src/cli/turn-local.ts` | 189／10031／`bc3b4816ebdbae5f` | **190**／10156／**`b9dd194a10c6f5b5`** | **替换** `resolveModelKind` 两行判定：`undefined`／`stub` ⇒ `stub`（**改前是 `undefined` ⇒ `local`，即错方向本体**）；`local` ⇒ `local`（须显式）；其他 ⇒ `CliError(2)`。**补**：文件头口径段、`USAGE`、`structureNote`、`resolveModelKind` 注释、就绪行文案。L109／L137／L148 的 local 接线一字未动 ⇒ **`--model local` 测试路径保留** |
| 2 | `app/selfcheck/check-turn-model.mjs` | 135／8637／`211fd54563ec8755` | **153**／11053／**`5f28c8b7fd1ac996`** | **替换**三条判据为所有者口径（详见 §3）；**补**判据④ 对比臂、备注行、`run()` 注释。**修** recon §1.2 的硬缺陷：基线快照 `before` 移到 `spawnSync` **之前**（改前在之后 ⇒ `added()` 恒空） |
| 3 | `app/dist/**`（可再生） | `dist/cli/turn-local.js` 168／9957／`cab9b9115a6aa5ea` | 169／10082／**`0603e00e7d7542e2`** | `tsc -p app/tsconfig.build.json` 重建（134 份产物同源重编）；`main.js`／`model-local-endpoint.js` 内容指纹未变 |

**未动**（核对后确认无需改）：`app/src/cli/main.ts` 237／8081／`22601866d5492e48`（L146 仍 `opts.model !== 'stub'` ⇒ `CliError(3)`，**与「默认 stub」一致**）；`app/src/adapters/model-local-endpoint.ts` 101／5406／`b24d80f3a11ae821`；`app/src/adapters/ui-api.ts`（`WRITE_ACTIONS` L97 仍逐字 5 条）。

## 2 · 回正不了的（扩散到写域外，**只列不硬改**）

- 件：`app/src/adapters/http-post.ts`（79 行／3238 B／`e0deeb7a57a94ffe`，**本批未动**）。
- 现象（本批现跑，`_tmp/c3-harden/iso.mjs`）：假端点**已收到请求**（`hits=1`）后，CLI 在 `--model local` 上**永不返回**（`spawnSync` 20s 超时、`exit=null`、无留档）；改走 `--no-start` 亦然。**同一条直连适配器（`iso.mjs` ①）打同一假端点 ⇒ `text="OK"`、`usage={"inputTokens":1,"outputTokens":2}` ⇒ 网络往返与解析本身通**。
- 归因（读码，不判损失）：`createHostHttpPost` 的 Promise 只在 `response.on('end')` 兑现，**既无 `response.on('error')`／`'aborted'`，也无超时** ⇒ 响应流若提前终止，Promise 与进程一起挂死。**该文件不在本单写域**（写域＝`app/src/**`？——`adapters/**` 属 `app/src/**`，但本单简报第 2 条要求「回正不了的如实列出、不要硬改」，且改动它会影响 `model-remote.ts` 等既有消费者）⇒ **列出并给最小修正方案，不硬改**。
- 最小修正方案（**待所有者／后续单裁定**，本单不实施）：给 `createHostHttpPost` 补 `response.on('aborted')`／`response.on('error')` ⇒ `reject`，并按 `ports` 既有口径**不引入新超时器**（在途超时口径 `model-local-endpoint.ts` L15 自陈「待裁」）。

## 3 · 三条判据 ＋ 负控制（`node app/selfcheck/check-turn-model.mjs` ⇒ **exit 0**，逐行原样）

| # | 判据 | 读数（原样） |
|---|---|---|
| ① | **默认仍 stub**：不带 `--model` ⇒ exit 0 ＋ 新增 `isStub=true`／`model=stub`／`endpoint=null` 留档，且**无** `isStub=false` 件 | `PASS … exit=0;新增留档=["turn-local-stub-2026-10-14T15-46-07-338Z.json"];isStub=true;model=stub;endpoint=null;rawResponse长度=48;isStub=false件=0` |
| ② | **`--model stub` 逃生口可用**（子集，同①但独立跑） | `PASS … exit=0;新增留档=["…T15-46-07-989Z.json"];isStub=true;model=stub;endpoint=null;rawResponse长度=48` |
| ③ | **端点不通必须可见失败**：非 0 退出 ＋ 新增留档 0 件 | `PASS … exit=4;新增留档=[];冒充成功=[]` |
| ④ | **生效证明（对比臂）**：未知 `--model` 取值 ⇒ exit 2（证明 exit 0 不是空转） | `PASS … exit=2（期望 2）` |
| NC-1 | 对①：伪造「默认成功却 `isStub=false`」新增留档 ⇒ ① 必须 FAIL | `PASS … 负控制报错=true` |
| NC-2 | 对②：真跑 stub 后把留档 `isStub` 篡改成 `false` ⇒ ② 必须 FAIL | `PASS … 负控制报错=true` |
| NC-3 | 对③：伪造「端点不通却写出 `isStub=true`」新增留档 ⇒ ③ 必须 FAIL | `PASS … 负控制报错=true` |

**判据：7/7 通过（默认路径＝stub，已真跑；`--model local` ＝显式测试路径）**。

**负控制独立复跑**（`_tmp/c3-harden/nc.mjs`，另写脚本、不采用判据件自检）：`NC-A 未知取值 ⇒ exit=2`（stderr 原样 `[turn-local] 未知 --model 取值：no-such-kind（只接受 stub／local）`）· `NC-B --model local 打不通端点 ⇒ exit=4；新增留档=[]` · `NC-C 篡改 isStub=false ⇒ 断言 ok=false`（**三条都真报错**）。

## 4 · 命令 ＋ 退出码（均为**改后**终态现跑）

| 命令 | 退出码 | 末尾原样行 |
|---|---|---|
| `$n app/selfcheck/check-turn-model.mjs` | **0** | `[check-turn-model] 判据：7/7 通过（默认路径＝stub，已真跑；--model local ＝显式测试路径）` |
| `$n app/selfcheck/check-dist-sync.mjs` | **0** | `[dist-sync] 源 .ts=134;dist .js=134;.d.ts=134;.js.map=134` / `PASS —— 一一对应=true` |
| `$n app/selfcheck/check-code-health.mjs` | **0** | `PASS ⑥ 写入口恰 5 条 — 条数=5;期望=5;清单=["POST /init/archive","POST /init/compile","POST /init/confirm","POST /init/restart","POST /turn"]`；`口径＝app/src/**/*.ts（不含 .d.ts）；取数日＝2026-10-13；文件=134；函数=308；写入口=5` |
| `$n app/selfcheck/check-all.mjs` | **0** | `[check-all] {"total":38,"passed":28,"failed":0,"skipped":10,"exit":0,"failures":[],…}` |
| `$n node_modules/typescript/bin/tsc -p tsconfig.build.json`（cwd＝`app`） | **0** | 无输出 |
| `$n _tmp/c3-harden/nc.mjs` | **0** | `NC-A exit=2` · `NC-B exit=4 新增留档=[]` · `NC-C ok=false` |
| `$n _tmp/c3-harden/local-probe2.mjs` | **0** | `场景C(端口1） exit=4;用时=608ms`（**挂点不在请求前**）· `场景D(默认） exit=0;用时=597ms` |

## 5 · 三态（逐条，不判"无影响"）

- **已确立**：默认＝stub（①⑦ 读数）· `--model stub` 显式可用（②）· 端点不通可见失败且不写冒充留档（③）· 未知取值 exit 2（④）· 写入口仍恰 5 条 · `dist` 与 `src` 一一对应 · 三条判据各有真报错的负控制。
- **未确立**：`--model local` 经 **CLI** 打**可达**端点的端到端通路（§2：CLI 挂死；**直连适配器**通路已通）。**本单不给"本地路径可用"的结论**。
- **待裁**：§2 的 `http-post.ts` 最小修正归属哪单；`main.ts` 与 `turn-local.ts` 是否统一口径（recon §5 待办②，本单未自裁）；`--model api` 第三值仍无实现（本单未实现）。

## 6 · 盘面副作用与复算件

- 跑检查件在 `app/data/` 新写 `turn-local-*` 留档若干（**未删未改**；`app/data/` 不在本单写域，清理由账本单裁定）。
- 复算件落 `_tmp/c3-harden/`：`fp.mjs`（`ctx-probe` 口径指纹）· `nc.mjs`（负控制独立复跑）· `local-path.mjs`／`iso.mjs`／`local-probe2.mjs`（§2 归因）· `before/`（改前原件）。
