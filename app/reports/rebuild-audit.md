# 重建 · 现状全景（更新路径 ／ tick 全清单 ／ 刷新机制 ／ 空闲是否真静默）

**性质**：**只查不改**——未改任何既有文件；写盘仅本件＋`_tmp/rebuild-audit/**`（`scan-tick-counts.txt`／`scan-tick-team.txt`／`scan-tick-code.txt`／`scan-tick-dist.txt`／`scan-update-paths.txt`／`scan-refresh.txt`／`nc-and-controls.txt`）。
**口径**：每条给「**文件＋行号＋原样句**」；**证据等级**＝资产原文 ＞ 代码实读 ＞ 团队构造；**外部文献 0 引用**（本单无外部文献）；拿不准一律入 **§5 待所有者审**，不猜。
**三态**：**查到**＝当场实跑；**推读**＝仅按形态判（本单无）；**未核**＝未跑（逐条标）。**计数的正/负对照**：`grep -c tick 刺激与接口.md`＝**16**、`世界系统.md`＝**10**（正样本命中）；`grep -c zzz_rebuild_audit_no_such_9817 世界系统.md`＝**0／exit 1**（负对照真报错）。

---

## §1 · 更新路径全图（"状态会因为什么而变化" — 逐条）

| # | 触发源 | 在哪（文件＋行号＋原样句） | 多久／何时一次 | 依据（源头／团队自造） |
|---|---|---|---|---|
| 1 | **用户回合 `/turn`** | `app/src/adapters/ui-api.ts` **L326**「`const result = await runTurn({ llm: config.llm, clock: config.clock }, { archive: config.session.archive as never, state: readStateFile(config.statePath) as never, sentence, … })`」 | 每次点发送 | **资产**（`刺激与接口` §5.13「轮」）⇒ **实测：一轮只读状态＋调模型，不写任何持久状态**（`app/src/adapters/ui-api*.ts` 里 `writeFileSync` **0 命中**） |
| 2 | 初始化① `/init/archive` | `ui-api.ts` **L244**「`config.session.archive = archive;`」 | 用户点一次 | 资产（初始化链）⇒ **只改内存会话** |
| 3 | 初始化② `/init/compile` | `ui-api.ts` **L257**「`config.session.compileFingerprint = fingerprint;`」 | 同上 | **团队**（`spec-stage2`）⇒ 只改内存 |
| 4 | 初始化③ `/init/restart` | `ui-api.ts` **L267**「`config.session.archive = null;`」（**L266** 确认后拒绝：`code: 'frozen-cannot-restart'`） | 同上 | 团队 ⇒ 只改内存 |
| 5 | **初始化④ `/init/confirm`（唯一产品落盘）** | `ui-api.ts` **L307**「`const worldPersisted = persistWorldAtConfirm(config.session, config.statePath);`」→ `app/src/adapters/world-persist.ts` **L150**「`writeFileSync(statePath, hasBom ? `\uFEFF${next}` : next, 'utf8');`」 | 用户点一次 | 团队 T-333／T-340 ⇒ **唯一写产品状态文件处**（写后回读 L152） |
| 6 | **tick 累加（世界时刻自己往前走）** | `app/src/core/world/world.ts` **L64**「`atEpochSeconds: inputs.initialEpochSeconds + (index + 1) * TICK_SECONDS,`」（`TICK_SECONDS` 见 **L20**） | 每 tick＝1 小时 | **已载契约**（`spec-stage4` §8.1／T-117）⇒ ⚠️ 是**累加推**出来的，不是真实钟 |
| 7 | **窗口整段预计算** | `world.ts` **L77–L79**「`for (let index = 0; index < inputs.windowTicks; index += 1) { ticks.push(advance(index, rng, inputs)); }`」 | 一次调用算完整段 | 团队（`spec-stage4` §2.3「离线可精确重放」） |
| 8 | **定时端口（按点叫 core）** | `app/src/ports/scheduler.ts` **L51**「`scheduleAt(dueAt: Timestamp, callback: () => void): Cancel;`」 | **声明存在、调用点 0** | 团队裁定 L-6（缺口 **G-002**，同件 **L29–L37**）⇒ **无任何定时触发真的存在** |
| 9 | **HTTP 请求事件** | `app/src/adapters/local-service.ts` **L151**「`const server = createServer((request: IncomingMessage, response: ServerResponse) => {`」 | 每请求一次 | 团队（`task-107`）⇒ 唯一外部事件源 |
| 10 | 未鉴权／未知路径拒绝 | `local-service.ts` **L167–L170**「`if (auth !== `Bearer ${config.sessionToken}` && !UNAUTH_ROUTES.includes(routeKeyForAuth)) {`」／**L174** `404` | 每错一次 | 团队（`task-131`；**拒绝不留痕**＝同件 L7） |
| 11 | **模型超时** | `app/src/ports/llm.ts` **L41**「**超时**:由 `request.deadline` 表达(裁决三)。**适配器到点 reject**,core 不碰定时器。」；`app/src/adapters/model-remote.ts` **L52**「`if (config.nowMilliseconds() >= deadlineMs) {`」 | 到绝对截止时刻 | 团队（`施工决策` §十四 裁决三） |
| 12 | **插件装载失败＝清理式回滚** | `app/src/core/plugin/host.ts` **L268**「`transforms.delete(manifest.id);`」／**L299**「`transforms.delete(id);`」 | 装载失败时 | 团队（Q-008／T-204） |
| 13 | 情绪衰减／感情回归 | `app/src/core/numeric/decay.ts` **L40**「`export function decayIterate(deviation: number, rate: number, ticks: number, variant: DiscretizationVariant): readonly number[] {`」；`app/src/core/numeric/regression.ts` **L7**「逐 tick 迭代」 | 按 `ticks` 计数 | 资产给式子、**时基口径冲突**（§3·3）⇒ **产品 0 调用点**（只被 `numeric/index.ts` **L44／L56** 转出＋`app/selfcheck/check-stage3.mjs` 装载） |
| 14 | **记忆激活值（读时重算）** | `app/src/core/memory/library.ts` **L116** `activationOf(...)`；调用点 `app/src/adapters/ui-api-self.ts` **L73**「`activationNow: activationOf(config.memoryLibrary, entry.id, config.activationAtEpochSeconds, config.memoryConfig),`」 | 每次 GET 一次 | 资产（ACT-R 式）；**时刻由调用方给** ⇒ `app/src/cli/ui-shell.ts` **L113**「`activationAtEpochSeconds: NOW,`」（**L61**「`const NOW = 1759005000;`」）＝**钉成常量** |
| 15 | 日记 24h 触发／断档事后补 | `app/src/core/diary/library.ts` **L60**「`export function trigger24h(`」／**L82**「`export function inferGaps(`」 | 资产要每 24h | 资产（`日记系统` **L30**）⇒ **产品 0 调用点**（仅 `app/src/cli/stage5.ts` **L118** 与自检） |
| 16 | 客户端 token 文件写／删 | `app/src/clients/mobile/token-store.ts` **L70**「`writeFileSync(path, JSON.stringify(value), 'utf8');`」／**L77／L87** `unlinkSync` | 配对成功／过期时 | 团队（`task-130`） |
| 17 | CLI 一次性留档 | `app/src/adapters/record-file.ts` **L14**「`writeFileSync(path, `${JSON.stringify(record, null, 2)}\n`, 'utf8');`」 | 手工跑一次 | 团队（`spec-stage1` §2） |

**⇒ 更新路径共 17 条**：按"由什么驱动"归并＝**用户动作 5 条**（#2–#5＋#1）／**tick 累加 2 条**（#6／#7）／**网络事件 2 条**（#9／#10）／**端口契约 1 条**（#8，且是空壳）／**超时 1 条**（#11）／**失败回滚 1 条**（#12）／**纯函数按调用算 4 条**（#13–#15＋#17）／**客户端本地 1 条**（#16）。

## §2 · tick 全清单（**含核验指出的 4 处遗漏，已补全**）

**A. 源头**（工作区根 `*.md`，排除 `_备份/`／`归档/`／`team/`）＝**25 件 / 93 行**。逐件原样计数：`刺激与接口` **16**／`错题本` **14**／`世界系统` **10**／`日记系统` **9**／`三部分架构` **6**／`感情更新机制` **4**／`理论总纲` **4**／`记忆系统` **4**／`人格分类` **3**／`项目现状` **3**／`人格分类学调研` **2**／`人格原型库` **2**／`修订档案` **2**／`功能模块` **2**／`蓝安安-与DeepSeek讨论-大肥鱼起源` **2**／`参数清单`／`变量关系表`／`变量定义`／`团队`／`定义层`／`文档索引`／`施工决策`／`术语表`／`模块审计待处置`／`派生量与动力学` 各 **1**。
关键原句：`刺激与接口.md` **L1117**「| **tick** | 真实时间单位 | 世界、**衰减**、日记、记忆遗忘 |」／**L1180**「| 世界 / 衰减 / 日记 / 记忆遗忘 | **tick** |」；`世界系统.md` **L63**「| **更新**(上游·写入) | **自己**;以及**次元壁交互**(§3.2) | 每小时(**tick**,见 §5.13) | **零 token** |」＋**L65**「**缓存刷新契约(`tick ＝ 1 小时`)保留**」；`日记系统.md` **L30**「| **时基** | **tick** —— **等距真实时间**,每 24 小时一次(**在固定的墙上时刻切,默认凌晨 4 点**)+ 离线补写 |」；`记忆系统.md` **L139**「**遗忘 / 巩固 / 成长值重算:tick**(按真实时间戳,不依赖轮次)」；`三部分架构.md` **L437**「**时基是 tick**(见…§5.13)」；**所有者当日行** `世界系统.md` **L426**「**（所有者裁决 2026-10-15：tick 概念待删；刷新机制待定论。）**」＋**L518**「**（所有者裁决 2026-10-15：时间一律与现实同步；具体实现以代码为准。）**」。
**B. 代码**＝`app/src`＋`harness/src` **156 行 / 18 件**（口径：**不分大小写**；区分大小写则为 **129 行／16 件**——差额来自 `TICK_SECONDS` 等大写命中）。逐件：`core/world/world.ts` **25**／`core/numeric/decay.ts` **22**／`harness/src/types/wiring.ts` **22**／`harness/src/types/wiring.notes.md` **19**／`core/numeric/regression.ts` **18**／`types/world.ts` **12**／`core/compile/param-ranges-derived.ts` **11**／`core/perception/perceive.ts` **11**／`cli/world.ts` **6**／`types/time.ts` **2**／`core/numeric/undetermined.ts`／`core/perception/index.ts`／`core/phase.ts`／`core/plugin/host.ts`／`core/time.ts`／`core/world/index.ts`／`core/world/prng.ts`／`types/memory.ts` 各 **1**。原句：`world.ts` **L19**「* **tick 时长(秒)**:1 小时 —— **已载契约**(spec §8.1),非测试输入、非发明。 */」＋**L20**「`export const TICK_SECONDS = 3600;`」；`app/src/types/time.ts` **L54**「`export type TimeBaseKind = 'step' | 'turn' | 'tick';`」；`harness/src/types/wiring.ts` **L205**「`tick: never;`」。
**C. `team/**`**（`*.md`，排除 `.bak`）＝**21 件 / 133 行**（含 `.bak` 则 **28 件 / 155 行**）。逐件：`theory-ledger` **32**／`asset-index` **17**／`spec-stage4` **14**／`tools/asset-catalog-detail-20261015` **12**／`spec-value-layer` **8**／`asset-manifest` **5**／`design-gaps` **5**／`write-log` **5**／`spec-stage3` **4**／`spec-stage5` **4**／`dsh/numeric-intervals-20261015` **4**／`spec-stage0` **3**／`spec-world-presets` **3**／`INDEX` **3**／`dsh/asset-usage-20261015` **3**／`dsh/world-triage-20261015` **3**／`research/seed-mechanism-01` **3**／`dev-brief` **2**／`spec-plugin-paths`／`research/asset-safety-01`／`dsh/decision-world-seed-20261015` 各 **1**。原句：`team/theory-ledger.md` **L4819**「## T-279 裁定（Lead，`task-89`）：世界时间推进＝锚点＋种子的纯函数（**语义取代** tick 驱动状态推进）；**`tick ＝ 1 小时` 契约保留**」／**L4822**「**保留**：**`tick ＝ 1 小时` 作为"缓存刷新／节拍"的契约仍有效**」；`team/theory-ledger.md` **L6131**「| 语义口径（照录，不改写） | 该节状态推进语义**已被取代**（现＝**锚点＋种子的纯函数**）；**缓存刷新契约（`tick ＝ 1 小时`）保留** | 查到 |」。
**D. 核验所指 4 处遗漏（本单补全）**：① `app/dist/**`＝**148 行 / 25 件**（`app/src` 的编译产物镜像，例 `world.js`；与已被列为"生成物"的 `app/verify/.task139-build/**` 同类）；② `harness/dist/types/wiring.d.ts`＝**22 行 / 1 件**；③ `app/verify/check-values-proposal-r2.mjs` **L91**「`['§一 正性维', '刺激与接口 §5.13 tick 注', false],`」＋`check-values-proposal-r2-incr.mjs` **L56**「`['§一 正性维', '刺激与接口 §5.13 tick 注'],`」＝**2 行**；④ `app/verify/out/task58-nc/nc-b-c1-available.md` **L24／L122／L123／L126**＝**4 行**（通配 `app/verify/out/*.json` **盖不到子目录 `.md`**）。
**E. 合计**：源头 **93** ＋ 代码 **156** ＋ `team/**` **133** ＋ 遗漏 **176** ＝ **558 行**（口径：不分大小写、排除 `_备份/`／`归档/`／`.dsh-swarm/`）。**并列存疑不入合计**：`harness/src/types/wiring.notes.md` **19 行**（若"代码"限 `*.ts` 则不算漏；⇒ §5）。

## §3 · 刷新机制全清单（每条：在哪｜何时触发｜谁定义｜**是否已有定论**）

| # | 机制 | 在哪（行号＋原句） | 何时触发 | 谁定义 | **定论** |
|---|---|---|---|---|---|
| 1 | 世界缓存刷新 | `世界系统.md` **L63**「每小时(**tick**,见 §5.13)」＋**L65**「**缓存刷新契约(`tick ＝ 1 小时`)保留**」；`app/src/ports/store.ts` **L33–L34** `readCache()/writeCache()` **只有声明**（0 调用点） | 每小时 | 资产＋台账 T-117 | **无定论**（所有者 **L426** 亲笔「**刷新机制待定论**」） |
| 2 | `tick ＝ 1 小时` 契约 | `world.ts` **L20**「`export const TICK_SECONDS = 3600;`」 | —— | 已载契约（spec §8.1） | **台账有定论（T-279 契约保留）／所有者当日要删**（L426）⇒ **两口径冲突，待所有者** |
| 3 | 情绪衰减（`d·r` 连续退） | 资产 `刺激与接口.md` **L1123**「`d·r`,按 **Δt** 连续退」⟂ 代码 `decay.ts` **L40** 按 `ticks` 迭代；`undetermined.ts` **L21–24** `emo.decay_rate`｜`reason: '具体值文档未载(具体值待定)'` | 源头按 Δt／代码按 tick | 资产＋团队拍值 | **无定论**（**口径冲突**：源头 `刺激与接口` **L1123** vs 代码 tick） |
| 4 | 记忆激活值衰减（读时重算） | `memory/library.ts` **L116** `activationOf`；`ui-api-self.ts` **L73** | 每次 GET | 资产（ACT-R，`记忆系统` **L252–258**） | **有定论（有式子）／无驱动**（时刻由 `ui-shell.ts` **L113** 常量 `NOW` 给） |
| 5 | 日记 24h 触发／重读刷新 | `diary/library.ts` **L60** `trigger24h`；`ports/scheduler.ts` **L51** `scheduleAt` | 每 24h（墙上凌晨 4 点） | 资产（`日记系统` **L30**） | **契约有定论／生产侧无定论**（`scheduleAt` **0 调用点**；缺口 **G-002**，同件 **L29–L37** 自标「团队裁定·文档未载」） |
| 6 | 睡眠巩固（唤醒时一次） | 资产 `记忆系统.md`「**长时间未互动后再次唤醒**时,执行一次」 | 唤醒时 | 资产 | **无定论**（「长时间」＝多久未载；代码 0 实现） |
| 7 | 巩固级别检查（升格） | 资产 `记忆系统.md`「└─ 巩固检查：高情感强度 / 高频检索的记忆升格」 | 未给节拍 | 资产 | **无定论** |
| 8 | 成长值重算 | 资产 `记忆系统.md` **L641–642**「**成长值本身是派生量,所以它不"更新"、只"重算"**」；`param-ranges-derived.ts` **L224–L229** `mem_growth_recalc_period`＝**1–24 tick** | 「**可以**挂在 tick 上」 | 团队构造（区间） | **无定论**（源头只说"可以"、**未说必须**） |
| 9 | 模型超时／降级／取消 | `ports/llm.ts` **L41**；`model-remote.ts` **L52**；`scheduler.ts` **L20** `type Cancel = () => void;` | 到绝对截止时刻／注册时 | 团队（`施工决策` §十四） | **部分定论**（「core 定策略、适配器执行」已裁；**「在途超时」待裁**） |
| 10 | 清理式回滚（插件装载失败） | `core/plugin/host.ts` **L268／L299** `transforms.delete(…)` | 装载失败时 | 团队（Q-008／T-204） | **有定论** |
| 11 | 世界状态重算（纯函数） | 资产 `三部分架构.md` **L437**「**锚点 + 时间种子的纯函数**,随时可重算」；`world.ts` **L70**「**跑一段观测窗口**:纯函数(同输入 ⇒ 逐字节同产出)」 | 随时（无节拍） | 资产＋T-279 | **有定论** |
| 12 | **`CacheRefresh`（缓存刷新的类型分家）**〔核验所指遗漏①〕 | `施工决策.md` **L54**「| **`CacheRefresh`** | **缓存刷新**(世界读游标/注意力/天气) | **下一轮的模块** |」 | **下一轮**（≠每小时） | 团队提案（同件 §一 自标「**我准备这么判,你现在可以拦**」） | **无定论** |
| 13 | **`cache_world_cursor`（感知层读时更新）**〔遗漏②〕 | 资产 `世界系统.md` **L253**「| **`cache_world_cursor`** | **缓存数据(她这一侧)** | **感知层**读取时更新 |」；类型 `harness/src/types/wiring.ts` **L77／L294** | 读到更大序号时 | 资产 | **无定论**（`wiring.notes.md` **L195–198** 登记「写边在 §5.2 写表之外」） |
| 14 | **「落基线」**〔遗漏③〕 | 资产 `三部分架构.md` **L114**「★ 「落基线」—— 缓存的**第一个机制**」＋**L124–127**「**它**不只是一个初始化步骤 —— 它是**可重复调用的**」 | 初始化第 0 秒／熔断 `safe_breaker` | 资产（`初始化清单.md` **L185**） | **半定论**（两调用者已写清；**熔断触发条件未定**） |
| 15 | （核验 3 处之外另查得）**心跳节律** | `世界系统.md` **L545**「| **心跳节律** | **每次模型调用前(步)** | 当前时间 + 会话开始时间 + 距上次心跳 |」 | 每步 | 资产 | **无定论**（代码 `grep 心跳` **0 命中**） |
| 16 | （同）**`on_tick` 挂载点** | `功能模块.md` **L271**「| `on_tick` | 每小时 | 轮询外部源(日程、天气) |」 | 每小时 | 资产 | **无定论**（插件宿主无 tick 挂载实现） |

**⇒ 刷新机制 16 条**：**有定论 3**（#10／#11／#4 式子侧）／**部分·半定论 3**（#5 生产侧／#9／#14）／**无定论 9**（#1／#3／#6／#7／#8／#12／#13／#15／#16）／**口径冲突 1**（#2）。**核验所指 3 处遗漏（#12／#13／#14）全部补入**。

## §4 · 静默假设校验（"空闲时也在算／也在写"＝重建的靶子）

**结论（查到）**：**产品运行期（core ＋ 本机服务）＝真静默**——`setInterval` 在 `app/src`＋`harness/src`＋`app/dist` **0 个非注释命中**（实跑）；core 自标 `app/src/core/time.ts` **L8**「也**没有任何真实定时器**(`setTimeout`/`Date.now` 在这里一次都不出现)」；服务只由 `createServer` 回调驱动（`local-service.ts` **L151**）。**但"空闲也算／也写"的等价物有 4 处**：
1. **提前算完（不是空闲，是抢跑）**：`world.ts` **L77–L79** 一次调用把整段 `windowTicks` 全算完，时刻按 **L64** 累加推 ⇒ **离线几天回来不会自己走到现在**（⟂ 所有者「时间一律与现实同步」，`世界系统.md` **L518**）。
2. **"该算没人算"的死代码**：`decay.ts` **L40**／`regression.ts` **L26** 按 `ticks` 迭代 —— **产品 0 调用点**（只经 `numeric/index.ts` **L44／L56** 转出＋`check-stage3.mjs` 装载）⇒ 现在不烧 CPU，但**一旦接上定时器立刻变成"空闲在算"**。
3. **唯一的真循环等待**：`app/src/cli/turn-local.ts` **L161**「`for (let attempt = 0; attempt < 240; attempt += 1) {`」＋**L166**「`await new Promise((resolve) => setTimeout(resolve, 500));`」（最长 120s）＋**L211**「`await new Promise((resolve) => setTimeout(resolve, 1500));`」——**开发 CLI，非产品**。
4. **检查跑起来就写盘**：`app/selfcheck`＋`app/verify` 共 **17 个文件**含 `writeFileSync`（含 1 个 `.bak`；例 `check-code-health.mjs` **L281** 写 JSON 读数）⇒ `DF-019` 已登记「**检查会写被检产物**」。
**另：反方向 3 处（静默过头 ⇒ 该算时也不算）**：`scheduleAt` **0 调用点**（`scheduler.ts` **L51**）／`trigger24h`／`inferGaps` **产品 0 调用点**（`diary/library.ts` **L60／L82**）／`activationAtEpochSeconds` 被钉常量（`ui-shell.ts` **L113**，**L61** `NOW = 1759005000`）。**客户端**：手机页内联脚本 **0 定时器**（`adapters/ui-api-mobile.ts` 无 `setInterval`）；`token-store.ts` **L70／L77／L87** 只在配对／过期时写删。

## §5 · 待所有者审（不猜、不裁）

1. **tick 删除的层级边界**：源头 **25 件 93 行** ⟂ 代码 **156 行** ⟂ `team/**` **133 行** ⟂ 产物/证据 **176 行**（合计 **558**）——删到哪一层？`tick ＝ 1 小时` **契约**（T-279 明写保留）是否随之一并撤？（`世界系统.md` **L426** 已由所有者写"待删"，但未写范围。）
2. **「与现实同步」的落地口径**：世界时刻改**读真实钟**（`harness/src/adapters/system-clock.ts` **L20**「`return { __kind: 'timestamp', epochSeconds: Math.floor(Date.now() / 1000) };`」）**还是**保留"锚点＋纯函数"？（两者与 **L518** 的关系只有所有者能定。）
3. **`CacheRefresh` 与 `StateUpdate` 是否按 `施工决策.md` §一 分家**（该件自标"**我准备这么判,你现在可以拦**"）——若不分家，§3 #12 的"下一轮"节拍无处落。
4. **并列存疑**：`harness/src/types/wiring.notes.md` **19 行**是否计入"代码侧 tick"（本单按"代码＝`*.ts`"口径**未计入**合计）。

## §6 · 边界与声明

**未改任何既有文件**；写盘仅本件＋`_tmp/rebuild-audit/**`。**本单不落产品代码、不改设计、不新增写入口**（§1 #5 仍为唯一产品落盘处）。**未核**：① 未真跑服务进程观察空闲行为（"真静默"由**静态 0 命中**＋core 自标支撑，非运行期观测）；② T-117 原文（台账 L2731 段）**未逐字读**，只按 `team/research/seed-mechanism-01.md` **L46** 与 `theory-ledger` **L4822** 转引；③ `app/dist/**` 未跑构建核对（按目录形态判为产物）。**外部文献 0 引用**。
**证据合同**：`test -s app/reports/rebuild-audit.md` ⇒ **exit 0**（实跑见末行）。
