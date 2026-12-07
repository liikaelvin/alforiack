# 报告 · 拆 `adapters/ui-api.ts`（批次二·第 1 项）

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-STRUCTURE-SUPPORT-20261206` §2.2 第 1 项 |
| 执行方 | `split-ui-api` |
| 提交 | `479bb27`（`refactor(adapters): 拆 ui-api.ts 为职责模块（单文件 ≤400／单函数 ≤80，行为不变）`） |
| 日期 | 2026-12-06 |

---

## 一 · before / after

| 件 | 行数 | 说明 |
|---|---:|---|
| `app/src/adapters/ui-api.ts`（改前） | **4643** | 单文件装下：配置／路由／初始化写／历史写／回合全链／整理与信念后台拍／记忆 v2 两段 |
| `app/src/adapters/ui-api.ts`（改后） | **165** | **汇总出口**：原文件头（R-031 各批交代）＋显式再导出；另含 `WRITE_ACTIONS`（见 §六-3） |
| 新文件最大者 | **390**（`ui-api-post-turn.ts`） | 全部新件 ≤400 |

**新文件清单（每个一件一职责；行数＝`wc -l`）**

| 文件 | 行数 | 职责（文件头一句话） |
|---|---:|---|
| `ui-api-config.ts` | 207 | 接口配置与动作清单（`READ_ACTIONS`／`LEGACY_TURN_BYPASS`／`LANDS_ON`／`UiApiConfig`／`UiWriteApiConfig`） |
| `ui-api-route-json.ts` | 7 | 路由响应的 JSON 归一（原两处同形本地 `json` lambda 的唯一一份） |
| `ui-api-routes-read.ts` | 81 | 只读路由装配（`buildUiRoutes`） |
| `ui-api-routes-write.ts` | 75 | 写动作路由装配（`buildWriteRoutes`＝历史／初始化／回合三组拼接） |
| `ui-api-history-write.ts` | 86 | 历史导出／导入／会话标题三条写动作＋装配 |
| `ui-api-init-routes.ts` | 143 | 初始化四步写路由（写档案／编译／确认／重来）＋具名 handler |
| `ui-api-init-write.ts` | 212 | 初始化写动作的实现：世界两维读入＋`confirmHandler`（建档落盘） |
| `ui-api-feedback.ts` | 31 | 用户体验改进计划的采集口（`POST /feedback`，不并进写入口） |
| `ui-api-prompt-log.ts` | 198 | 提示词里的对话日志块（取料＋组装） |
| `ui-api-stable-identity.ts` | 43 | 稳定身份件（只收初始化里不可变的生理事实） |
| `ui-api-turn-types.ts` | 200 | 回合的数据形状（请求体／产物／整理排期载荷／分层读数类型） |
| `ui-api-turn-shared.ts` | 87 | 回合公共小件：工具块＋剧本行／本时段轮数／连发回放／进程实例指纹 |
| `ui-api-turn-prep.ts` | 193 | 回合准备（阶段 1–2：入参、时间快照、状态文件、断面输入） |
| `ui-api-turn-core.ts` | 247 | 1→16 段与出话前一腿（阶段 3） |
| `ui-api-turn-layers.ts` | 251 | 提示词分层／旧链旁路／出话前材料（阶段 4） |
| `ui-api-turn-reply.ts` | 270 | 出话（阶段 5：`composeReplyFromReadings`／旧链回放／分层读数回填／关窗） |
| `ui-api-turn-finish.ts` | 240 | 回合收尾与产物组装（阶段 6–8） |
| `ui-api-turn-readings.ts` | 360 | 回合产物的 `readings` 块（7 个 `readings*Of` 分段） |
| `ui-api-turn-round.ts` | 36 | **编排**：`runTurnRound` 顺序调用 8 段（顺序即判据） |
| `ui-api-turn-handler.ts` | 318 | `POST /turn`：去重 → 抓取 → 统一装配 → 前台落盘 |
| `ui-api-turn-report.ts` | 286 | 回合落盘后的效应与响应组装（聊天记录／剧本／样本／读数块） |
| `ui-api-turn-openai.ts` | 97 | 世界消息出话体 ＋ OpenAI 兼容端点内部入口 |
| `ui-api-tidy-boundary.ts` | 112 | 后台整理边界件（读／深合并／并进前台那一次断面写） |
| `ui-api-post-turn.ts` | 390 | `turn.post` 整理那一拍（时段收尾＋整理后的记忆 v2 段） |
| `ui-api-post-turn-memory.ts` | 194 | `turn.post` 里的记忆 v2 三段（三条链／周期合并） |
| `ui-api-creed-post.ts` | 296 | `creed.post` 信念链那一拍（每拍最多 1 个桩）＋待处理标记 |
| `ui-api-memory-v2-tidy.ts` | 309 | 整理之后那一整段（R3 挂桩／R6 段点／R4–R5 信念／R7 结账） |
| `ui-api-memory-v2-emergence.ts` | 300 | 出话之前的涌现＝再记忆（R14／R15／R13） |

> 文件名里的 `turn-*` 一组＝同一个「回合」域按阶段拆开（每件一件一职责）；其余按「做什么」命名。

**对外契约**：`git show HEAD:app/src/adapters/ui-api.ts` 的 51 个导出名逐名比对，**缺 0 个**（值＋类型；
`export {...}`／`export type {...}` 两种再导出都算）。`adapters/ui-api-all.ts`／`cli/ui-shell*.ts`／
`cli/stage133.ts`／`cli/stage107.ts`／`cli/mobile-client-smoke.ts`／`adapters/openai-api.ts` 的 import 全部照旧
（`tsc` 覆盖；`ui-api-all.ts` 里那 14 个名字全部仍从 `./ui-api.js` 取）。

---

## 二 · 4 个机检超线函数拆成什么（名字＋行数）

机检 ② 原先登记的 4 条（`code-health-baseline.json`）全部拆到 ≤80 行：

| 原函数（行） | 去哪里 | 拆出的子函数（行） |
|---|---|---|
| `buildWriteRoutes`（231） | `ui-api-routes-write.ts`（3 行） | `historyWriteRoutesOf` 7／`initWriteRoutesOf` 22／`turnWriteRoutesOf` 11；handler 提成 `historyExportHandler` 16／`historyImportHandler` 18／`historyTitleHandler` 20／`initArchiveHandler` 58／`initCompileHandler` 11／`initRestartHandler` 18／`turnSteerHandler` 32 |
| `v2LogBlockOf`（90） | `ui-api-prompt-log.ts`（55） | `entryAtOf` 8／`actionsBySegOf` 28 |
| `memoryV2TidyWireOf`（128） | `ui-api-memory-v2-tidy.ts`（54） | `tidyPegIndexStage` 7／`tidyExpectationStage` 14／`tidyBeliefStage` 11 |
| `memoryV2EmergenceWireOf`（96） | `ui-api-memory-v2-emergence.ts`（77） | `rememberAgainStage` 11 |

`runTurnRound`（1260 行，机检不可见，但文件 ≤400 逼着它必须拆）→ 8 段＋编排（36 行）：
`turnRoundPrelude` 72／`turnRoundSnapshotInputs` 65／`turnRoundPipeline` 201／`turnRoundPromptLayers` 210／
`turnRoundReply` 229／`turnRoundFinishTurn` 141／`turnRoundSnapshotAfter` 15／`turnRoundRoundOut` 35；
读数块再拆 `turnRoundReadings` 11 ＋ 7 个 `readings*Of`（43／54／34／38／49／51／54）。

其它拆分（原先机检不可见、但为了文件 ≤400 必须拆的）：
`postTurnWork` 361→250 ＋ `registerCreedPending`／`withTidySlot`／`turnPostModuleSpec` 独立＋记忆 v2 段外移；
`turnHandler` 466→258 ＋ `turnResponseOf` 7／`chatLogOf` 21／`memoryRecordOf` 29／`memoryRecordCharterOf` 61／
`memoryRecordLegacyOf` 15／`turnResponseFieldsOf` 78；
`postTurnMemoryV2Stage` 124→11 ＋ `postTurnTidyChainsOf` 25／`runTidyChainsOf` 9／`postTurnMergeOf` 37。

---

## 三 · 验证（末几行原文）

环境：`export PATH="/c/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin:$PATH"`。

### 1) `tsc -p app/tsconfig.build.json`
```
（无输出）
TSC EXIT=0
```

### 2) `check-code-health.mjs --json _tmp/ch-final.json`（①②必须 PASS）
```
PASS  ① 单文件 ≤ 400 行（棘轮：新超线／变长／陈旧登记 ⇒ FAIL；登记表可读）  —  文件=910;越线=86;新超线=[];变长=[];陈旧登记=[];登记表可读=true
PASS  ② 单函数 ≤ 80 行 ＋ 棘轮（新超线⇒FAIL／变长⇒FAIL／陈旧登记⇒FAIL；债额只许减）  —  函数=4386;**债额=91**;新超线=[];变长=[];陈旧登记=[];登记表条数=91
PASS  ③ 显式 any = 0  —  文件=910;命中=[]
PASS  ④ TODO/FIXME/HACK = 0  —  文件=910;命中=[]
PASS  ⑤ 依赖方向单向（core/** 不 import cli/adapters/selfcheck/verify）  —  core 文件=672;违例=[]
PASS  ⑥ 写入口恰 5 条  —  条数=5;期望=5;清单=["POST /init/archive","POST /init/compile","POST /init/confirm","POST /init/restart","POST /turn"]
PASS  ⑦ app/src/** 不得 import testkit  —  文件=910;命中=[]
PASS  ⑧ 生产代码无拨钟 API（setClock/useTestClock/overrideClock = 0）  —  文件=910;命中=[]
（CH EXIT=0）
```

### 3) `gate-fast.mjs`
```
PASS check-dist-sync（216ms）｜[dist-sync] PASS —— 一一对应=true
PASS check-support-extension（517ms）｜SUPPORT-EXTENSION PASS
PASS check-scheduler-boundary（110ms）｜SCHEDULER-BOUNDARY PASS

GATE-FAST PASS（88.7s；26 步）
GATE EXIT=0
```

### 4) `check-routes.mjs`
```
[3] 必备四条：GET /boot｜GET /boot/state｜GET /boot/skip｜GET /init/state ⇒ 在表
[4] 路由表 45 条；已探测 44 条；通过 44 条
[check-routes] 失败明细（1 条）：
  - R2 路由表里有、计划里没有（未探测）：POST /feedback
ROUTES FAIL 44/45
```
**这一条红不是本次拆分引入的**（见 §六-1）：`POST /feedback` 在 HEAD 就挂在路由表里
（`git show HEAD:app/src/adapters/ui-api.ts | grep -n "path: '/feedback'"` ⇒ `823:`），而
`check-routes.mjs` 的 `PLAN` 里没有它（`grep -n "feedback" app/scripts/check-routes.mjs` ⇒ 0 命中）。
44 条**已探测的全过、零 500**；路由表 45 条的**顺序／方法／路径**与改前逐条相同（下面 §四）。

### 5) `check-prompt-log-v2.mjs`
```
check-prompt-log-v2: PASS
PL EXIT=0
```

### 6) `check-stable-identity.mjs`
```
check-stable-identity: PASS
SI EXIT=0
```

### 7) `build-product.mjs`（**未加 `--fresh`**）
```
[10/10] 冒烟：起服务 product/app/dist/cli/serve.js（127.0.0.1:59812）；日志 _tmp\b10\smoke-2026-12-06T10-48-51-755Z.log
[10/10] GET /v1/models ⇒ 200（data[1] 首项 id=character-engine-default）
[10/10] GET /app/open ⇒ 200（note 长度 49；wiring 块在）
[10/10] 冒烟通过（三步：/health 200 → /v1/models 200 → /app/open 200）；服务已杀；日志 …smoke-…log
BUILD EXIT=0
```

---

## 四 · 行为不变的证据（分工之外又核了三条）

1. **路由表逐条不变**：从 `app/dist` 里直接调 `buildUiRoutes`／`buildWriteRoutes` 打印顺序——
   `["/present/self","/plugins","/state/self","/init/type","/init/conversion","/init/compose","/init/state","/init/irreversible-notice","/init/radar","/init/world","/init/preview"]`、
   `["/history/export","/history/import","/history/title","/init/archive","/init/compile","/init/confirm","/init/restart","/turn","/feedback","/turn/steer"]`；
   与 HEAD 源码里的 `path:` 顺序逐条相同（含 `/init/compose`／`/init/state` 由 `buildInitExtraRoutes` 插入的位置）。
   方法、路径、handler 绑定（哪个 handler 收哪条）全部照旧；**没有新增/删除路由**。
2. **导出面**：HEAD 的 51 个导出名 → 现 `ui-api.ts` **缺 0**；`ui-api-all.ts`／`cli/*`／`openai-api.ts` 编译通过。
3. **行级搬移自检**：拿 `ui-api.ts` 改前原文逐行（去空白）与新件全文比对，未命中行只剩
   ① 多行 import 被排成一行；② `json(`→`jsonOf(`（唯一实现，见 `ui-api-route-json.ts`）；
   ③ 函数签名（`export` 前缀／参数改成对象）；④ `entryAtOf`／`actionsBySeg` 由 const-arrow/IIFE 改函数声明；
   ⑤ 路由字面量由多行排成一行；⑥ 记忆剧本两支由 IIFE 改具名函数——**没有整段丢失的注释或语句**。
   import 注释块已按原 import 单元补回（`ui-api-turn-*`／`ui-api-routes-write` 等件），
   唯一一条「已摘掉的 `diarySummary` import 说明」挂到汇总出口的 `buildSelfRoutes` 再导出旁。

---

## 五 · 基线删掉的条目（只收紧）

`app/selfcheck/code-health-baseline.json` 删除 **5 条**（其余 86 个文件+91 个函数不动；债额 **95 → 91**）：

| 类 | 条目 |
|---|---|
| 文件 | `adapters/ui-api.ts`（4644 行；现 165 行，已回线内） |
| 函数 | `adapters/ui-api.ts::buildWriteRoutes`（231） |
| 函数 | `adapters/ui-api.ts::v2LogBlockOf`（90） |
| 函数 | `adapters/ui-api.ts::memoryV2TidyWireOf`（128） |
| 函数 | `adapters/ui-api.ts::memoryV2EmergenceWireOf`（96） |

没有把任何新文件/新函数**登记回**表里（`新超线=[];变长=[]`）；`check-code-health` 的判据与阈值一行未改。

---

## 六 · 没做到／有疑问（照实登）

### 1) `check-routes` 的 `POST /feedback` 是**既有**红，不是本次引入
- 证据：HEAD 的 `ui-api.ts:823` 有这条路由；`check-routes.mjs` 的 `PLAN` 里没有 `feedback`（0 命中）。
  即：**「路由表 45 条 vs 探测计划 44 条」在 HEAD 的源码上同样成立**，只在 `app/dist` 与源码同步之后才显形
  （`app/dist` 不在 git 里，改前那份 dist 是否含 `/feedback` 无法从 git 复核）。
- 我没有改 `check-routes.mjs`（它在派单写域外，且属门禁判据）；修法应是给 `PLAN` 补一条带 `body` 的
  `POST /feedback`（约 3–5 行）。**请 Lead 决定是否作为单独一条跟进**。
- 本次拆分对这条路由的搬运是 1:1（同一个 `feedbackHandler`、同一个 path/method）。

### 2) P1 字面**未全过**：还有 8 个函数「真实行数」>80（机检 ② 看不到它们）
机检 ② 的朴素解析在**第一个 `{`** 处收口；下面这些函数的首个 `{` 落在**解构参数**里，所以机检只数到 2–5 行。
但按派单字面「单函数 ≤80（含拆出来的子函数）」，它们仍超线，照登：

| 函数 | 真实行数 | 位置 | 说明 |
|---|---:|---|---|
| `turnHandler` | 258 | `ui-api-turn-handler.ts` | 466 → 258；剩「去重分支＋桥装配＋断面/边界/initParams 落盘」一长段 |
| `postTurnWork` | 250 | `ui-api-post-turn.ts` | 361 → 250；剩「整理段＋补丁收集＋边界件收口」一长段 |
| `turnRoundReply` | 229 | `ui-api-turn-reply.ts` | 回合第 5 阶段（出话那次调用的一整个大 options 对象） |
| `turnRoundPromptLayers` | 210 | `ui-api-turn-layers.ts` | 回合第 4 阶段（分层构建＋旧链＋出话前材料） |
| `turnRoundPipeline` | 201 | `ui-api-turn-core.ts` | 回合第 3 阶段（`runSnapshotTurn` 的 deps 对象＋组装） |
| `creedTick` | 145 | `ui-api-creed-post.ts` | 原样搬（原 153） |
| `turnRoundFinishTurn` | 141 | `ui-api-turn-finish.ts` | 回合第 6 阶段（拆条／回合末写入／排期） |
| `confirmHandler` | 127 | `ui-api-init-write.ts` | 原样搬 |

**阻塞点（为什么没继续拆到 ≤80）**：这 8 段都是「一条线性状态机」的中段，段内几十个局部值互相
读写（例如 `turnRoundReply` 里 `promptLayersReading` 在 `onPrompt` 回调里被回填、`steerWindow` 跨段开关、
`turnHandler` 的 `bridge`/`run`/`bundle` 在落盘段全被引用）。再往下拆需要把每个局部值变成显式入参/返回值
（第二层状态接力），那是**重构**（改调用形状、改闭包捕获），不是「搬移」；派单的纪律是「拆分不是重构」，
所以我停在阶段边界，把 8 个超线事实照登，没有硬改。
> 机检口径说明（必须点名）：`check-code-health` ② 对这 8 个函数**判 PASS**（它数不到），
> 所以「①② PASS」与「字面每函数 ≤80」不是同一件事。P1 按**字面**记「未全过」。

### 3) 改了两处**派单写域外**的文件（为了门禁能绿；已尽量最小）
- `app/scripts/check-charter-*.mjs`（6 个）与新增 `app/scripts/ui-api-source.mjs`：
  这批自检原先直接 `readFileSync('adapters/ui-api.ts')` 做**静态 marker 断言**（「产品调用点还在不在」）。
  拆分后调用点分散到各自职责件，于是改成**拼同一实现域**再扫（`UI_API_SPLIT_FILES` 是原 `ui-api.ts`
  的实现件清单，**不含** `ui-api-wired/self/pair/all/...` 那些原本就在别处的件）。**断言与字面一个字未改**，
  只是「读哪个文件」跟进；`gate-fast` 的 26 步里这些检查全 PASS（M15a–d／T17e–g 等）。
- `app/scripts/check-charter-memory-write.mjs` 里 M15 那一处也改为读 `ui-api-turn-report.ts`（章程写链已搬去那里）。
- 这两类改动**不在**派单允许的提交范围（`app/src/adapters/**`＋基线）内；我仍把它们并进了提交，
  否则「提交后的树」跑 `gate-fast` 会红。**请 Lead 追认或改判**。

### 4) 其它需要点名的小事
- `app/data/source-lines.json`：开工前就是 M（仅 `generatedAt`），`build-product` 又刷了一次；**未并进提交**。
- `ui-api.ts` 里留了 `export const WRITE_ACTIONS`（没有搬去 `ui-api-config.ts`）：`check-code-health` ⑥ 在
  `adapters/ui-api.ts` 上数字面量，判据不许改；所以「写入口清单」这一条留在出口文件（注释里写明了原因）。
  其余常量都搬走了。
- `withTidyBoundary`／`postTurnWork`／`creedTick` 等函数的「机检行数」是 1–4 行（返回类型里带 `{`），
  真实行数见 §六-2；这是同一个朴素解析口径问题，不是新债。
- `team/` 下本报告与其它未跟踪文档未进提交（派单只允许 adapters＋基线；脚本跟进见 §六-3）。
- 本轮没有动 `app/data/**` 的业务内容（只有那一行 `generatedAt` 的既有 M）、没有手改 `product/**`、
  写入口仍恰 5 条、`check-dist-sync` PASS。
