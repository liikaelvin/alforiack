# task-debug-design —— 开发者调试页：分层与说明设计（只出方案，不改代码、不写账本）

口径：行数一律 `ctx-probe`（`team/tools/ctx-probe.mjs` L42 `text.split(/\r?\n/).length`）。
**§-1 前置如实申报**：`app/reports/task-debug-inventory.md` **本单开始时不存在**（`ls` ⇒ No such file or directory）⇒
本设计**以读到盘上的代码为准**（写域内无代码改动；本报告是唯一产物）。
**只读实盘**（同一次 `ctx-probe`，路径＋行数为本次读数）：`ui-api.ts`=354 行／`ui-api-all.ts`=54／`ui-api-self.ts`=114／
`ui-api-world.ts`=70／`ui-api-mobile.ts`=396／`ui-api-pair.ts`=55／`local-service.ts`=224／`ui-shell.ts`=400／
`turn.ts`=91／`decay.ts`=153／`eight-steps.ts`=215／`memory/library.ts`=91／`model-remote.ts`=121。

## 1 · 先冻结边界：读写入口现状（设计不得越线）
- 只读入口**实盘 12 条 GET**：`ui-api.ts` L158／L170／L175／L180／L185／L190／L195／L200（8）＋ `ui-api-world.ts` L43（1）＋
  `ui-api-self.ts` L45／L64／L91（3）；另有免鉴权 `ui-api-pair.ts` L42 `GET /pair/qr`、`ui-api-mobile.ts` L46 `GET /mobile`
  （`local-service.ts` L34 `UNAUTH_ROUTES = ['GET /pair/qr','GET /mobile']`，**恰 2 条**）。
- **写入口恰 5 条**（`ui-api.ts` L97 `WRITE_ACTIONS = ['POST /init/archive','POST /init/compile','POST /init/confirm','POST /init/restart','POST /turn']`）；
  **本方案一条都不加**（判据 `app/verify/check-layer-capabilities.mjs` L88 断言 `W.length === 5`）。
- 挂载唯一权威＝`ui-api-all.ts` L35 `buildAllRoutes`（五组：ui／write／self／pair／mobile，L54 `ROUTE_GROUPS`）。
- 鉴权：`local-service.ts` L167 除免鉴权集外一律 `Bearer`；`POST /handshake` L155 用配对码换 token。

## 2 · 三层结构（导航 · 来源 · 每项一行说明）

| 层 | 页名 | 看什么（来源路由） | 怎么导航 | 现状可用性 |
|---|---|---|---|---|
| L1 概览 | 她此刻 | 表达断面＋痕迹＋装了什么（`GET /present/self`，`ui-api.ts` L157–166）／世界两维（`GET /init/world`）／关系阶段（`GET /self/relation`）／状态快照（`GET /state/self`） | 进页默认落 L1；每块右上角「→ 对应模块」「→ 原始记录」两个链接，带当前 tick 号 | 全可用；`/self/relation` 现回 `undetermined`（`ui-api-self.ts` L99–104 `status/reason/gap`） |
| L2 模块 | 参数区间／情绪十维／记忆曲线／世界转移 | 参数区间＝`GET /init/radar`（`ui-api.ts` L199–215；`PARAM_RANGE_BANDS`＝`param-ranges.ts` L52 起（26 项），三型枚举 L22）／情绪十维＝**无专属路由**，只在 `GET /state/self` 快照的 `emotion` 键（`types/injection.ts` L40；`file-inputs.ts` L138–145 明写 `emotion` **可选、不参与注入**）／记忆曲线＝`GET /self/memory`（`ui-api-self.ts` L64–87）＋`GET /self/diary`／世界转移＝`GET /init/world` | 左栏模块列表（4 项）＋顶部刻度/时刻选择器；模块内每个数字可点，展开「是什么·从哪来·单位」 | 参数区间现为「位置：未定」（L211 `position` 恒 `null`，Q-011 未定 ⇒ **不得把未定读成 0**）；情绪十维需落盘快照才有；记忆曲线只呈现既有条目与半衰期口径 |
| L3 记录 | 原始记录 | 每轮：注入全文＋实际请求＋原始应答＋用量 —— **以上无一在盘上**（见 §5） | 时间倒序列表，点一条展开四段原文；「只看这一轮」＝按 tick 过滤，不做编辑 | **不可用 ⇒ 需 1 处新只读入口** |

**每项数据的一句话说明**（页面同一行内展示，格式＝「名：是什么｜从哪来｜单位」，全部照实、缺就写缺）：
- L1：`expression` 六维＝她此刻的**外在表达**（注入**有效**的那块，六维缺一不可）｜来源＝状态文件 `expression`（`file-inputs.ts` L138）｜刻度 0–1（无载单位 ⇒ 写「刻度」不写秒）；`labels`＝表达断面的**可读标签**；`trace`＝读痕迹台账（`host.traceLedger()`）；`installed`＝装了什么（名＋是否启用）；`env_nature`／`env_civ`＝世界两维的自然／文明分量｜来源＝会话或既有 `statePath`（`ui-api-world.ts` L45 `resolveWorldRead`）｜**只承载、不参与任何计算**（同文件 L8）；`currentStage`＝关系阶段（`ratchetStage`，`eight-steps.ts` L167）｜未定就写 `status=undetermined`＋`reason`＋`gap`。
- L2：`index/id`＝29 项参数在 `app/data/parameters.json` 的序号与键名｜`low/high`＝**区间／带**（不是点值；开闭未载 ⇒ 照原样，`param-ranges.ts` L53–55 的口径句）｜`basisKind`＝依据三型（`documented-direction`／`external-norm-band`／`team-constructed`，同文件 L22）｜`basisRef`＝可追到 `team/spec-param-basis.md` 的行号；情绪十维每维＝喜悦/悲伤/愤怒/恐惧/惊讶/厌恶/接纳/期待/趋近/疏离之一｜`emotion` 键｜**强度刻度 0–1**，**不参与注入**；记忆 `activation`／`activationNow`＝该条**当前激活值**｜来源＝`activationAt`（`activation.ts` L13–20：按 `halfLifeHours` 半衰期衰减＋`useCount × usageBoost`）｜无单位（无量纲）；
  `thresholdKind`／`retrievalThreshold`＝**检索阈值**（激活值大于它才会被召回，`memory/library.ts` L41–48）；`halfLifeHours`＝遗忘曲线**半衰期**｜单位＝小时｜**文档未载，走夹具/调用方传入**（`activation.ts` 头注）。
- L3：`injection`＝**实际拼进 prompt 的注入对象**｜`injection.text`＝`assembleInjection` 出的系统文本（`turn.ts` L73–80）｜`request`＝**实际下传的请求**（`system`／`messages`／`deadline`，同段）｜`response`＝模型**原始应答文本**（`POST /turn` 只回 `response`＋`injectionKeys`，`ui-api.ts` L327）；`usage.prompt_tokens`／`usage.completion_tokens`＝**本轮用量**｜来源＝远端应答的 `usage`（`model-remote.ts` L114–120，**只解析、不落盘**）｜单位＝token。

## 3 · 给开发者的引导文本（调参 vs 只读观察）
- **适合调参的（都还只是区间／带，不得填死点值 —— 乙口径）**：`r`（情绪**逐维**衰减速率）——**调快 ⇒ 情绪回落快、长情绪更难维持**（`decay.ts` 头注：形状已载、速率值未载；逐维分组见同文件 L138）；`halfLifeHours`／`usageBoost`／`retrievalThreshold` ——**半衰期调大 ⇒ 记忆衰减慢、旧条目更易被召回**（`activation.ts` L13–20、`library.ts` L41–48）；`PARAM_RANGE_BANDS` 里的感情六维与静息值区间 ——**动它们 ⇒ 改变状态快照的可达范围**（`param-ranges.ts` L52 起）。
- **只读观察项（不要当旋钮）**：`expression` 六维与 `emotion` 十维的**当前值**（这是结果不是输入；`emotion` 甚至不进注入）；`labels`／`trace`／`installed`；`env_nature`／`env_civ`、`source`／`reason`；`activationNow`／`count`／`thresholdKind`；L3 全部四段。页面在这类字段旁固定标一枚「只读」标。
- **团队自造口径必须冠名**：凡带 `team-constructed` 的区间，行尾固定加「团队构造 · 文档未载」；`basisKind` 为 `documented-direction` 的写「文档只给方向」。**不得**把区间读成点值、**不得**把「未定」读成 0。

## 4 · 实现路线与分批（只读为主；写入口仍恰 5 条）
- **第 1 批（只读，0 新接口）**：L1＋L2＋全部说明文本。只用既有 12 条 GET＋`/pair/qr`／`/mobile`；所有缺项**显式写「未定／读不到＋原因」**（沿用 `ui-api-world.ts` L20–29 的 `stored/source/reason` 形状）。交付＝能打开、能导航、每个数字有说明。
- **第 2 批（只读，1 新接口）**：L3 记录层＝**新增 `GET /debug/turns`**（只读、受 Bearer 鉴权、**不进** `UNAUTH_ROUTES`）。数据来源＝适配层新增一份**只追加**的轮次记录（落盘写法照 `record-file.ts` L11–15 原样写，不改写、不规范化），由 `POST /turn` 在**既有写入口内**顺手写一条（不新增写入口）。
- **第 3 批（只读，1 新接口 · 需裁定）**：若要把「时长／预算」摆出来 ⇒ 另加 `GET /debug/trace-notes`；**这一步须先裁定**（`TurnResult` 现有 `budget`／`startedAt`／`deadline`，`turn.ts` L51–60，但超时秒数文档未载 ⇒ 不得自造默认值）。
- 路由挂载一律加进 `ui-api-all.ts` L35 `buildAllRoutes` 的既有 `ui` 组（**不新开组**，`ROUTE_GROUPS` 不变）。

## 5 · 结论：只读接口要新开几处
- **必需 1 处**＝`GET /debug/turns`（原因：`POST /turn` 现只回 `response` 与 `injectionKeys`，**注入全文不进应答**（`ui-api.ts` L327）；`usage` 只在 `model-remote.ts` L114–120 被解析、**没有任何落盘**；`injection`／`request` 仅活在 `TurnResult` 内存对象里）。
- **可选 1 处**＝`GET /debug/trace-notes`（须裁定，见 §4 第 3 批）。
- 免鉴权集**不动**（仍恰 2 条）；`WRITE_ACTIONS` **不动**（仍恰 5 条）。

## 6 · 明确不做 / 验收 / 待裁定
- **不做**：① 美化主题（沿用 `ui-api.ts` L224 的「最小 SVG：不做配色/动效」口径）；② 权限体系（沿用**单一 Bearer token**，不引入角色/账号）；③ 常驻后台／开机自启（**启停跟软件同步**）；④ 不做手机端改造（属 C2 单）；⑤ 不写台账（账本留下一批）。
- **本方案自己的验收**：本报告 ≤80 行（`ctx-probe` 口径）；每处数据说明都带「文件＋行号」；写入口与免鉴权集的条数**未变**（5／2）。
- **待裁定（本单不代选）**：第 3 批是否做；L3 记录落盘路径与保留条数上限；`emotion` 十维是否进状态快照（现为可选、且不进注入）。
