# UI 交接契约（UI 组 ↔ 本仓代码）

**性质**：交接契约——**只写现状与约束，不含实现**。**证据口径**：以下行号均为本次**实读**（R-012）。
**一句话**：UI 组只做**一套壳**；**只读 14 条 GET**；**能写的只有 5 条**（`WRITE_ACTIONS` 恰 5，`app/src/adapters/ui-api.ts` L100）；其余一律只读。

## 1. 能读什么（只读面）

**共 14 条 GET**＝**Bearer 鉴权 12 条**（`app/reports/task-debug-design.md` L11）＋**免鉴权恰 2 条**（`app/src/adapters/local-service.ts` L34 `UNAUTH_ROUTES = ['GET /pair/qr','GET /mobile']`）。唯一权威挂载＝`app/src/adapters/ui-api-all.ts` L35 `buildAllRoutes`。

| 端点（鉴权） | 关键字段（实读） | 取值域 | 刷新时机 |
|---|---|---|---|
| `GET /present/self`（Bearer） | `expression`／`labels`／`trace`／`installed`（`ui-api.ts` L161–169） | `expression` 六维**刻度 0–1**（无载单位）；`labels` **现算**标签；`installed`＝名＋是否启用 | 每次请求**现读**（`presentExpression`／`traceReadings`／`host.listMounted`） |
| `GET /plugins`（Bearer） | `list`／`loadCount`（L174） | 名＋是否启用（**可含版本号**；本实现无版本字段 ⇒ 不显示） | 现读宿主 |
| `GET /state/self`（Bearer） | `path`／`state`（L179） | 状态快照件内容；无件 ⇒ 如实空 | 现读盘上 `statePath`（`adapters/file-inputs.ts` L143） |
| `GET /init/type`（Bearer） | `status`／`gap`（L184） | `status` 恒 `undetermined`（G-008 规则未载）⇒ **"判不了＋缺什么"** | 常量 |
| `GET /init/conversion`（Bearer） | `status`／`gap`（L189） | `not-done`／`G-012`（换算未做） | 常量 |
| `GET /init/compose`（Bearer） | `status`／`clampGap`（L194） | `not-done`／`G-019`（合成未做、钳制界未载） | 常量 |
| `GET /init/irreversible-notice`（Bearer） | `text`／`frozenFile`／`frozenSha256`／`frozenNote`（L199） | 只读常量（冻结件＝2026-10-13 重冻版） | 常量 |
| `GET /init/radar`（Bearer） | `figure`／`data.groups`／`dimensions`／`valueStatus`／`description`（L203–217） | **六组**；每项 `position` **恒 `null`**（Q-011 未定）；**不给内部区间数值**（L206／L216） | 现算（`PARAM_RANGE_BANDS`／`ATTACHMENT_*`） |
| `GET /init/world`（Bearer） | `stored`／`world`／`source`／`carriedInSession`／`persistedPath`／`reason`／`required`／`noDefault`（`ui-api-world.ts` L46–55） | 拿不到 ⇒ 如实 `stored:false,world:null`（**不发明值、不抛**） | **会话优先、其次既有 `statePath`**（同件 L45 `resolveWorldRead`） |
| `GET /self/diary`（Bearer） | `total`／`recentLimit`／`recent`／`readable:true`／`editable:false`／`writes:[]`（`ui-api-self.ts` L49–59） | 日记**可读不可改** | 现读 `diaryLibrary` |
| `GET /self/memory`（Bearer） | `count`／`entries[id,text,createdAtEpochSeconds,lastUsedAtEpochSeconds,useCount,activation,activationNow]`／`thresholdKind`／`sourceNote`（L66–86） | `activationNow` 按半衰期＋`useCount` **现算**（无量纲）；空库如实「暂无条目」 | 现算（`activationOf`） |
| `GET /self/relation`（Bearer） | `status`／`currentStage`／`reason`／`gap`（L93–105） | `status ∈ resolved\|undetermined`；**现回 `undetermined`**（数值未定） | 现读配置 |
| `GET /pair/qr`（**免鉴权**） | `serviceId`／`hosts`／`handshakePath`／`protocolVersion`（`ui-api-pair.ts` L45–50） | **白名单恰四字段**；**严禁凭据**（配对码本体／token，`ui-api-self.ts` L111–114） | 常量／现取 |
| `GET /mobile`（**免鉴权**） | `text/html`（标记 `data-dsh-mobile-page="1"`，`ui-api-mobile.ts` L48／L55） | 手机页 HTML | 现渲染 |

**全局刷新口径**：**无推送、无长连接**，本地服务＝请求-应答（HTTP）。⇒ UI 只在**用户动作后拉取**；**不要求时间线／历史回看**（`team/spec-ui.md` §6·OQ-1 L186「只呈现『此刻的她』」）。

## 2. 能写什么（只有这 5 条）

`app/src/adapters/ui-api.ts` L100 `WRITE_ACTIONS`（逐字）＋ `buildWriteRoutes` L234–276。

| 写入口 | 用途 | 约束（逐条有据） |
|---|---|---|
| `POST /init/archive` | 初始化①**写档案**（既定动作） | `body.blocks` **必填**（L243）；可选 `world`，**带了但不完整／非法 ⇒ 抛且档案不落**（L281–301） |
| `POST /init/compile` | 初始化内部步骤：**编译**（**本地程序，不改她**） | 未写档案 ⇒ 抛（L256）；只回 `fingerprint`／`outputKeys`／`outputBytes`，**不返回算式与中间值** |
| `POST /init/confirm` | 初始化②**确认**（不可逆） | 未写档案 ⇒ 抛（L306）；**先落盘再置确认时间**（L308）；世界两维在此并入既有 `statePath` |
| `POST /init/restart` | 初始化内部步骤：**重来**（确认**前**） | **确认后拒绝**：`restarted:false`／`code:'frozen-cannot-restart'`（L269；冻结件 C2） |
| `POST /turn` | **对话一轮**（L324 `turnHandler`） | 只回 `response`＋`injectionKeys`；**注入全文不进应答**（`app/reports/task-debug-design.md` L45） |

**其余一律只读**：页面**不得**出现编辑／删除／改档／删档重开等入口（`ui-api-self.ts` L58／L85／L104 三处 `writes: []`）；确认后**无「重来」**（`team/spec-ui.md` §6·OQ-3 L188）。

## 3. 绝不能展示给用户的（逐条给依据）

| # | 不得展示 | 依据 |
|---|---|---|
| ① | **驱动表**（表达式/参数的推导来源表） | `app/reports/spec-expression-derivation.md` L29（引 `变量定义.md` L580「驱动表从来不该出现在给模型的上下文里」；源件引作 L571–584）；`app/reports/impl-miss-expr2.md` L25（§⑥ 驱动表不进上下文）⇒ 界面是更外一层出口，**同样不得出口** |
| ② | **越界判据库细节**（`reason`／`code`／`payload`） | `app/src/core/protection/refusal-detail-seal.ts` L20–22：角色面**键闭集**＝`signal`／`oneSentence`，细节键**一律不得**进角色面；L24–25 `DETAIL_ECHO_RULE`；命中即抛（L13） |
| ③ | **她不知道的东西不得展示成她知道** | `team/spec-refusal-visibility.md` §7 L51（所有者 2026-10-15 原话逐字）「她知道『刚才有件事被拒绝了』，但不知道内容」＋ L52「理由／细节／判据不回显」 |
| ④ | 拒绝提示**不得**挂在「不生效／通过」上 | `refusal-visibility.ts` L14（三态之分：只有「拒绝」才出提示） |
| ⑤ | **参数内部区间数值**；把「未定」读成 `0` | `ui-api.ts` L206（**不给内部区间数值**）／L216（**不要把「未定」读成 0**）／L214（`position` 恒 `null`） |
| ⑥ | 「未定／读不到」**不得**补默认值 | `ui-api-world.ts` L38（四件 `stored/world/source/reason`）／`ui-api.ts` L34（不发明值、不抛） |
| ⑦ | **插件内部细节** | `team/spec-ui.md` §6·B3 L177（逐项名称＋是否启用；**不要求**内部细节） |

## 4. 动效与工具选型建议（3–5 条）

**共同前提**：界面形态＝**本地窗口应用**，**允许内嵌 webview**（`team/spec-ui.md` §6·B1 L176）；配色／排版／动效属**非必须节**（`team/theory-ledger.md` L4333「配色／排版／动效仍只在「非必须」节」）⇒ **不得阻塞功能验收**。
**依赖纪律**：新增任何第三方运行时（Lottie／Rive／Spine 皆属）须由 UI 组登记 `team/env-deps.md`（本件**不代登记、不改该件**）。

| 建议 | 适用场景 | 风险／红线 |
|---|---|---|
| ① **CSS 过渡／Web Animations**（零依赖，首选） | 状态切换、加载态、按钮与面板反馈 | 复杂时间轴难维护；**不得用它表现"她随时间变化"**（§6·OQ-1 L186 只呈现此刻） |
| ② **Lottie**（AE 导出 JSON） | 一次性过场、图标微动效、离线随包 | 体积与 CPU 开销随矢量复杂度上升；依赖 AE 工具链；**须登记依赖** |
| ③ **Rive**（`.riv`＋状态机运行时） | 角色呼吸/表情等**状态机驱动**的交互动效 | 运行时体积＋编辑器版本耦合；**状态机输入不得接「未定」字段**（否则把未定演成有值，违 §3⑤） |
| ④ **Spine**（骨骼动画） | 角色立绘演出 | 运行时授权＋资产管线重；与「只呈现此刻的她」易冲突 ⇒ **建议不做**（属非必须节） |
| ⑤ **禁区（所有选型通用）** | — | 动效**不得**泄露 §3 全部七项，**不得**承担"未定／缺口"的表达（未定须**文字如实**写出） |

## 5. 开发者版：同壳＋调试入口，**不另做一套 UI**

**所有者 2026-10-16 原话（逐字）**：「至于开发者版，**实用才是硬道理，没必要做另一套 UI**。」
**现状（实读）**：调试入口＝`app/src/cli/debug-page.ts`——**只读、0 新接口**（L5）；**只用既有 GET、不发任何 POST**（L6）；产出 `debug-page.html`＋`debug-page.json`（L8）；渲染＝`ui-api-debug.ts`，每项一句话＋**文件行号出处**（L7）；文案字典＝`ui-api-debug-dict.ts`（`[键,显示名,说明,出处,是否只读]`）；**不加任何路由**（`ui-api-debug.ts` L5，`buildAllRoutes`／`WRITE_ACTIONS` 一字不动）；缺项**显式写「未定／读不到＋原因」**（L8）。
**⇒ 接法**：开发者版＝**同一外壳**＋调试入口＋**同一批只读接口**；不做第二套界面。调试页保持**无配色／无动效**（`ui-api-debug.ts` L9；口径句实读在 `ui-api.ts` **L227**，`task-debug-design.md` L50 引作 L224＝**已订正**）。
**登记待裁（本单不裁定）**：调试页当前用 `startLocalService` 起本机服务取数（`debug-page.ts` L20），其与 §6·C5「不监听对外端口」判据的关系，请 Lead／所有者明确。

---
**本件不做**：实现代码、新写入口、数值取值、任何 `app/**` 改动。**待办回流**：§5 末条的裁定。
