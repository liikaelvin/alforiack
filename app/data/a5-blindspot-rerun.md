# A5 · 总闸盲区补跑留痕（verifier 独立核验，只读，不采信被验方自检）

- 单据：`task-blindspot`（A5）／依据：`team/eng-standards.md` L71–L84 §4.1、`team/dsh/remaining-work-20261015.md` L39
- 取数时点：**2026-10-14T19:29:19+08:00 ~ 2026-10-14T19:30:30+08:00**（下逐件带各自时刻）
- 环境：`$n = C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（v24.21.0，93580104 B，mtime 2025-09-29T18:34）
- 工作区根：`C:\Users\lenovo\Documents\deepseek-harness\default-workspace`

## 0 · 本次要跑的清单（来自实跑 skipList，不是照抄 §4.1 文字）

命令：`& $n 'app\selfcheck\check-all.mjs'` ／ 时刻 **19:29:28** ／ 退出码 **0** ／ 原样汇总行：

```
[check-all] {"total":38,"passed":28,"failed":0,"skipped":10,"exit":0,"failures":[],"skipList":[{"file":"check-all.mjs","reason":"自身（避免递归）"},{"file":"check-apk-build.mjs","reason":"含 child_process／spawn（R-005 多进程）"},{"file":"check-code-health.mjs","reason":"含写操作（总闸不改盘）"},{"file":"check-init-world.mjs","reason":"含 child_process／spawn（R-005 多进程）"},{"file":"check-stage3b.mjs","reason":"含写操作（总闸不改盘）"},{"file":"check-stage4.mjs","reason":"含写操作（总闸不改盘）"},{"file":"check-turn-model.mjs","reason":"含 child_process／spawn（R-005 多进程）"},{"file":"convert-standard-sample.mjs","reason":"含写操作（总闸不改盘）"},{"file":"extract-real-model-record.mjs","reason":"含写操作（总闸不改盘）"},{"file":"import-graph.mjs","reason":"含写操作（总闸不改盘）"}]}
```

- `skipped=10`（含自身）。**实跑清单 = 9 件**：`check-apk-build`／`check-code-health`／`check-init-world`／`check-stage3b`／`check-stage4`／`check-turn-model`／`convert-standard-sample`／`extract-real-model-record`／`import-graph`。
- **与 `remaining-work-20261015.md` L39 的"静态枚举 12 件"不一致（记差异，不记人）**：该行把 `check-stage1-loop`／`check-time-contract` 也算进"含 spawn／写操作"，但实跑 `check-all` 本轮**真的跑了**这两件（`passed=28` 内含它们）。⇒ 静态枚举（grep 关键字）**高估 2 件**；判据以 `skipList` 实跑为准（§4.1 L81 原文即要求"看 skipList 逐条念出来"）。
- `check-all` 自身＝"避免递归"，非盲区（跑了就不是总闸了），仍单跑一次以备全。

## 1 · 逐件单跑（每件分开一条命令；逐件给命令／退出码／原样汇总行／时点）

命令模板：`"$n" "app/selfcheck/<名>.mjs"`（工作区根下执行）

| # | 件 | 时刻 | 退出码 | 原样汇总行（原文） | 三态 |
|---|----|------|--------|-------------------|------|
| 1 | `check-code-health` | 19:29:32 | 0 | `PASS ① 单文件 ≤ 400 行（例外表可读） — 文件=133;越线=[];例外表可读=true` / `PASS ② 单函数 ≤ 80 行 ＋ 棘轮（新超线⇒FAIL／陈旧例外⇒FAIL；债额只许减） — 函数=305;**债额=3**;新超线=[];陈旧例外=[];债表=["core/compile/chain.ts:compileChain","cli/stage5.ts:main","cli/main.ts:main"]` / `[check-code-health] 口径＝app/src/**/*.ts（不含 .d.ts）；取数日＝2026-10-13；文件=133；函数=305；写入口=5` | 通过 |
| 2 | `check-apk-build` | 19:29:33 | 0 | `[check-apk-build] 判据：12/12 通过；APK=16995 B；**载荷条目=6**；**总条目=9**（＝载荷 + 签名信封 3）；构建目录=…\phone\out-check` | 通过 |
| 3 | `check-init-world` | 19:29:44 | 0 | `[check-init-world] 判据：12/12 通过；两页解析数=10378／5985；命中总=59（文件 16 个）；活链路=ok` | 通过 |
| 4 | `check-turn-model` | 19:29:47 | 0 | `[check-turn-model] 判据：3/3 通过（local 路径未跑）`；② 行原样＝`PASS ② --model local（**本轮未跑**：加 --with-local 才真起本机模型） — skipped-without-flag` | 通过（带保留：③ 项 `--model local` 未跑，按设计需 `--with-local`） |
| 5 | `check-stage3b` | 19:29:52 | 0 | `[selfcheck-stage3b] 42/42 通过` / `[selfcheck-stage3b] 读数随附:SHA-256(已批准数值)=3b264fcbe6ae8fe8f2bee561b1011c4d173c0125c7c7e63d88242faee42b9c59` | 通过 |
| 6 | `check-stage4` | 19:29:53 | 0 | `[selfcheck-stage4] 19/19 通过` / `[selfcheck-stage4] 读数随附:锚点 SHA-256=c59c881ceda572a3664d1ffba2acfe36e487a20c37fcd9a318890fa26cae323b;窗口夹具 SHA-256=00f5c1332c6f76d5d6ce84ac5c8f1ce652a0720f24e97fd3bc8cacd306c1c438` | 通过 |
| 7 | `convert-standard-sample` | 19:29:56 | 0 | `[convert] 源 SHA-256 = c7997125c05b25497786490f2a7dcf282215afdd935017ef94f0004247040ae1` / `[convert] 非空区块 5 个 —— identity, user, trait, notice_whitelist, address_terms` / `[convert] trait 切成 4 句(预期 ≥ 4)` | 通过（写检查，无 PASS/FAIL 门；产出留档已生成） |
| 8 | `extract-real-model-record` | 19:29:56 | 0 | `[extract] 输出原文="嗯，休息一下就好。";usage=229/7;失败 2 条` / `[extract] 源 SHA-256=b2b2197b1608183ca5dbb3db5c5c26865fa0b9dc600c44d4283138620bba8d2d` | 通过（同上，注明"失败 2 条"为脚本自带统计，非本检查退出语义） |
| 9 | `import-graph` | 19:29:57 | 0 | `[graph] 世界/感知→模型=0(须 0) 世界/感知→角色或宿主=0(须 0)` / `[graph] 角色/世界/感知→模型=3 裸包=1` / `[graph] 已写出 …\app\data\import-graph.snapshot.json` | 通过（4 条判据全为 0/须 0 满足；"3 裸包=1"为脚本自身分区统计，非门） |
| 10 | `check-all`（自身，非盲区） | 19:29:28 | 0 | 见 §0 | 通过 |

- 负控制口径说明：本批**不新增任何检查**（铁律⑧：不新增／修改业务代码），故**没有自造负控制**；上表引用的负控制原文均属**被跑检查自带**（`check-code-health`／`check-apk-build`／`check-init-world` 各自打印"负控制…有效"）。**这不是我做的负控制，我不为它们背书**——我只核了它们的退出码与汇总行。

## 2 · 指纹（与本文件读数同刻）

| 产物 | mtime | SHA-256 前 16 |
|------|-------|---------------|
| `app/data/code-health.json` | 2026-10-14T19:30:09 | `fe78c089e3110449` |
| `app/data/import-graph.snapshot.json` | 2026-10-14T19:29:57 | `2cf722649ba6b4a1` |
| `app/data/local-model-recorded.json` | 2026-10-14T19:29:56 | `7c38303294556194` |
| `app/data/extraction.standard-sample.json` | 2026-10-14T19:29:56 | `e06aa8a0e5f242ca` |
| `app/data/archive-d1-standardized.converted.json` | 2026-10-14T19:29:56 | `abf422cfacb15aeb` |
| `app/data/turn-local-stub-2026-10-14T11-29-48-323Z.json` | 2026-10-14T19:29:48 | `77a57ac4b901de6c` |
| `team/eng-standards.md`（证据契约 C1 目标，只读） | 2026-10-14T18:31:20 | `543acfb91eee7f56`（12791 B） |

## 3 · 写者窗口快照（规约第 25 条）

**跑前快照（19:29:19）**：`app/**` 最新 mtime 前 8 名＝`app/reports/task-verify-8-worldcode-independent.md` **19:28:28**、`app/data/code-health.json` **19:20:35**、`app/selfcheck/check-init-world.mjs` **19:20:13**、`app/data/check-init-world-child.mjs` **19:20:10**、`app/dist/ports/*` **19:19:05**。

**外写证据（跑前 30 分钟内改动计数，按一级目录）**：`app/dist` **399 件**、`app/src` **4 件**、`app/data` 2 件、`app/selfcheck` 1 件、`app/reports` 1 件。

**跑后快照（19:30:01，19:29:19 之后的所有改动）**：仅 6 件，**全部落在 `app/data/**`，全部由本批检查自己写出**——
`code-health.json` 19:29:32 · `turn-local-stub-…-323Z.json` 19:29:48 · `archive-d1-standardized.converted.json` 19:29:56 · `extraction.standard-sample.json` 19:29:56 · `local-model-recorded.json` 19:29:56 · `import-graph.snapshot.json` 19:29:57。

**结论（窗口观察，按规约第 25 条记）**：
1. **跑窗口内（19:29:19→19:30:01）无第三方写者**——窗口内 6 处改动可逐件归因到本批自己的检查产物，`app/src`／`app/dist`／`app/selfcheck` 在窗口内**零改动**。
2. **但窗口之外存在活跃写者，且本批读数与账本所载数字不一致**——最强证据：`app/src/adapters/ui-api.ts` mtime **19:18:45**；`team/eng-standards.md` L44（**18:31:20** 落盘）载 `新超线=["adapters/ui-api.ts:buildUiRoutes:81","adapters/ui-api.ts:buildWriteRoutes:95"]`、**债额 6→5**；而本批 19:29:32 实跑得 **新超线=[]、陈旧例外=[]、债额=3**。独立量具（自写，只读）复核：`buildUiRoutes` 153–222＝**70 行**、`buildWriteRoutes` 231–274＝**44 行**、`mobilePageHtml` 149–158＝**10 行**、文件行数 `ui-api.ts`354／`ui-api-mobile.ts`397／`cli/ui-shell.ts`399。⇒ **`eng-standards.md` §4.1 叙述的"缺口本体"（`mobilePageHtml` 229 行、`ui-api.ts` 两条棘轮新超线）在本批取数时点已被别人拆掉，不在场**；L44／L75 的数字**是旧数**（L84／规约第 24 条：不得把旧数写成"实测"）。
3. 因此：**"检查是不是真通过"可判（我实跑了）；"这遍读数能不能当收口基线"须打折**——读数时刻的树已被 19:18–19:20 的写者改过，`app/dist/**` 399 件重写亦在同一时段。

## 4 · 总账

**跑了 9 件盲区检查（＋`check-all` 自身共 10 次单跑）：通过 9／不通过 0／无法判定 0。**

保留与限制（不写成通过的部分）：
- `check-turn-model` 的 `--model local` 分支**未跑**（需 `--with-local`，本轮未加）⇒ 该分支＝**未核**，不并入"通过"。
- `convert-standard-sample`／`extract-real-model-record`／`import-graph` 是**写产物型脚本，无 PASS/FAIL 门**：退出码 0 ＋ 产物非空＝"跑了没报错"，**不等于"判据通过"**；本次按"通过（退出码 0）"记，但语义限于此。
- 本文件**未**对 §4.1 叙述的旧缺口做回归判定（树已变）——那需要写者停手后另开窗口复跑，按规约第 25 条办。
