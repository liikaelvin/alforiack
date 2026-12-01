# UI 蓝图（团队自写；只从代码与真实路由出发）

- 出件：C 单（`run 一起派…`／task `c`）· 2026-10-23 本机
- **本件的唯一依据**：`app/src/**` 的源码 ＋ 由当前 `src` 自编译起真服务后的**真实 HTTP 读数**（仪器见 §9）。
- **不引用任何被删文档**；凡"团队构造"（命名、界面顺序、屏归属）逐条标注，凡"代码所载"给**文件 ＋ 内容锚**（RULES §0.2：不写行号）。
- **旧稿痕迹已清**：本路径上的上一版已不在盘上；仓内仍有两处**引旧稿**（`team/ui/handoff-components.md` 的「六态对账（对应 ui-blueprint.md §4）」、`team/ui/questions-for-code-group-init.md` 的「22 条路由的覆盖表」）。**它们的旧数字（22 条／六态）一律不算**，以本件的实测读数为准（25 挂载 ＋ 2 服务内置 ＝ 27；启动态 **4** 个，不是 6 个）。

---

## 1 · 真实路由面（由读数生成，勿手改）

口径：`app/src/adapters/ui-api-all.ts` 的 `buildAllRoutes` 是**唯一权威组合**；`/health` 与 `POST /handshake` 由 `app/src/adapters/local-service.ts` 自己注册（不在 `buildAllRoutes` 里，也不在 `ui-api.ts` 的 `READ_ACTIONS`／`WRITE_ACTIONS` 里 —— **路由表有两个来源，查表时要两个都查**）。

<!-- ROUTES-TABLE:BEGIN（由 _tmp/uiC/gen-blueprint-tables.mjs 从 observations.json 生成；勿手改） -->

| 方法 | 路径 | 形态 | 空参实测 | 出现在哪一屏（按页面文件引用扫得） |
|---|---|---|---|---|
| GET | `/present/self` | JSON | 200 | P3 手机页（/mobile 文档）；P4 调试页（CLI 产物，非产品面）；P2 PC 窗口壳（CLI 产物）；P2 PC 窗口壳（静态快照产物） |
| GET | `/plugins` | JSON | 200 | P3 手机页（/mobile 文档）；P2 PC 窗口壳（CLI 产物）；P2 PC 窗口壳（视图渲染）；P2 PC 窗口壳（静态快照产物） |
| GET | `/state/self` | JSON | 200 | P4 调试页（CLI 产物，非产品面）；P2 PC 窗口壳（CLI 产物）；P2 PC 窗口壳（静态快照产物） |
| GET | `/init/type` | JSON | 200 | P2 PC 窗口壳（CLI 产物）；P2 PC 窗口壳（静态快照产物） |
| GET | `/init/conversion` | JSON | 200 | P2 PC 窗口壳（CLI 产物）；P2 PC 窗口壳（静态快照产物） |
| GET | `/init/compose` | JSON | 200 | P2 PC 窗口壳（CLI 产物）；P2 PC 窗口壳（静态快照产物） |
| GET | `/init/irreversible-notice` | JSON | 200 | P2 PC 窗口壳（CLI 产物）；P2 PC 窗口壳（静态快照产物） |
| GET | `/init/radar` | JSON | 200 | P3 手机页（/mobile 文档）；P4 调试页（CLI 产物，非产品面）；P2 PC 窗口壳（CLI 产物）；P2 PC 窗口壳（静态快照产物） |
| GET | `/init/world` | JSON | 200 | P3 手机页（/mobile 文档）；P4 调试页（CLI 产物，非产品面）；P2 PC 窗口壳（CLI 产物）；P2 PC 窗口壳（视图渲染）；P2 PC 窗口壳（世界块）；P2 PC 窗口壳（静态快照产物） |
| GET | `/init/preview` | JSON | 500 | **无页引用** |
| GET | `/proactive` | JSON | 500 | P3 手机页（页内动作/对话/心跳）；P2 PC 窗口壳（CLI 产物） |
| GET | `/heartbeat` | JSON | 200 | P3 手机页（页内动作/对话/心跳） |
| POST | `/init/archive` | JSON | 500 | P3 手机页（/mobile 文档）；P2 PC 窗口壳（CLI 产物）；P2 PC 窗口壳（世界块） |
| POST | `/init/compile` | JSON | 500 | P3 手机页（/mobile 文档）；P2 PC 窗口壳（CLI 产物）；P2 PC 窗口壳（视图渲染）；P2 PC 窗口壳（静态快照产物） |
| POST | `/init/confirm` | JSON | 500 | P3 手机页（/mobile 文档）；P2 PC 窗口壳（CLI 产物）；P2 PC 窗口壳（世界块） |
| POST | `/init/restart` | JSON | 200 | P3 手机页（/mobile 文档）；P2 PC 窗口壳（CLI 产物）；P2 PC 窗口壳（视图渲染）；P2 PC 窗口壳（静态快照产物） |
| POST | `/turn` | JSON | 500 | P3 手机页（页内动作/对话/心跳）；P2 PC 窗口壳（CLI 产物） |
| GET | `/app/open` | JSON | 200 | **无页引用** |
| GET | `/app/close` | JSON | 200 | **无页引用** |
| GET | `/tick` | JSON | 200 | **无页引用** |
| GET | `/self/diary` | JSON | 200 | P3 手机页（/mobile 文档）；P2 PC 窗口壳（CLI 产物） |
| GET | `/self/memory` | JSON | 200 | P4 调试页（CLI 产物，非产品面）；P2 PC 窗口壳（CLI 产物） |
| GET | `/self/relation` | JSON | 200 | P4 调试页（CLI 产物，非产品面）；P2 PC 窗口壳（CLI 产物） |
| GET | `/pair/qr` | JSON | 200 | P3 手机页（/mobile 文档） |
| GET | `/mobile` | 页（HTML） | 200 | P3 手机页（/mobile 文档） |
| GET | `/health` | JSON | 200 | P2 PC 窗口壳（静态快照产物） |
| POST | `/handshake` | JSON | 401（缺配对码） | P3 手机页（/mobile 文档）；P3 手机页（页内动作/对话/心跳）；P2 PC 窗口壳（CLI 产物） |

<!-- ROUTES-TABLE:END -->

<!-- ROUTES-JSON:BEGIN（机读块：`_tmp/uiC/check-blueprint.mjs` 与实时路由表逐条比对；由 `_tmp/uiC/gen-blueprint-tables.mjs` 生成，勿手改） -->
```json
{
  "routes": [
    "GET /present/self",
    "GET /plugins",
    "GET /state/self",
    "GET /init/type",
    "GET /init/conversion",
    "GET /init/compose",
    "GET /init/irreversible-notice",
    "GET /init/radar",
    "GET /init/world",
    "GET /init/preview",
    "GET /proactive",
    "GET /heartbeat",
    "POST /init/archive",
    "POST /init/compile",
    "POST /init/confirm",
    "POST /init/restart",
    "POST /turn",
    "GET /app/open",
    "GET /app/close",
    "GET /tick",
    "GET /self/diary",
    "GET /self/memory",
    "GET /self/relation",
    "GET /pair/qr",
    "GET /mobile",
    "GET /health",
    "POST /handshake"
  ],
  "absent": [
    "/boot",
    "/boot/state",
    "/boot/skip",
    "/init/state"
  ]
}
```
<!-- ROUTES-JSON:END -->

**读数含义三条（把「没做」与「做坏了」分开）**

1. **"空参实测 500"不是坏接口**：`/init/preview` 与 `/proactive` 的空参 500 是**缺输入就报错**（原因见 §7 原文），页面调用时都带参数。
2. **只有一条 `raw` 页**：`GET /mobile`（`contentType: 'text/html'`，`ui-api-mobile.ts` 的 `buildMobileRoutes` 里 `raw: true`）。**启动屏 `GET /boot` 本该是第二条 raw 页，但没挂**（见 §6）。
3. **免鉴权恰 2 条**：`local-service.ts` 的 `UNAUTH_ROUTES` ＝ `['GET /pair/qr', 'GET /mobile']`；`POST /handshake` 在鉴权检查**之前**单列（凭 `x-pairing-code`）。**其余一律要 `Authorization: Bearer`**（实测未带 ⇒ 401 `{"code":"unauthenticated",…}`）。
4. **写入口恰 5 条**：`ui-api.ts` 的 `WRITE_ACTIONS` ＝ archive／compile／confirm／restart／turn。**页面不得再有第 6 个 POST**；`/proactive`、`/heartbeat`、`/app/*`、`/tick` 全是 GET（它们会写断面，但不算写入口，见各自文件头）。

---

## 2 · 屏清单（屏＝用户看得见的一页；屏 ≠ 路由）

> **屏归属与屏名＝团队构造**（命名判断）；"这页由哪个文件产出、调了哪些路由"＝代码所载。

### P1 启动屏（补演／复苏／跳过）——**代码齐、路由未挂 ⇒ 目前不可达**

- 产物：`app/src/adapters/ui-api-boot.ts` 的 `bootPageHtml(state)`（一页 HTML）＋ `BootState` 四态。
- 应有入口：`GET /boot`（页）／`GET /boot/state`（读数，页面轮转）／`GET /boot/skip`（跳过）；三条常量在 `ui-api-boot.ts`（`BOOT_PATH`／`BOOT_STATE_PATH`／`BOOT_SKIP_PATH`），构造器 `buildBootRoutes`。
- **现状实测**：三条全 404（§6-1）；而页内脚本自己就 `fetch('/boot/state')`、`fetch('/boot/skip')` ⇒ **页面即使挂上也拿不到数据，只能停在首帧静态块**。
- 屏内区块：态名（`phase`）／进度条（`progress`＝`done/total`，段数未知 ⇒ `null`＝"进度未定"）／世界句（`hibernate`＝入睡那句；`revive`＝复苏那句，`{年}／{天}` 未填则画**模板块**）／补演分段（`steps`）／她的告别（`farewell`）／复苏冲击（`revivalShock`）／`note`（这一态怎么来的）／「跳过（欠账保留）」按钮（仅 `catchup`／`revive` 给）／聊天区（`phase==='chat'` 时启动块整块 `hidden`）。
- 空态：`factsReady !== true` ⇒ **`idle`**（只说"检查中"，**不显示时长、不冒充已进聊天**）；`catchUp` 缺 ⇒ `progress:null`（"进度未定"，**不写 0%**）；`hibernatedFor` 缺 ⇒ 复苏句 `filled:false`（模板块，**不编时长**）。
- 错误态：`assertBootFacts` 对坏输入**当场抛**（`hibernating` 非布尔／段缺 `id`／段 `id` 重复／`done` 非布尔／`gapDays` 负／时长非有限数）。落到 HTTP 就是 `500 handler-failed ＋ reason`。

### P2 PC 窗口壳（本机窗口）——**CLI 产物，没有 HTTP 路由**

- 产物：`app/src/cli/ui-shell.ts` 跑一遍全链，写 `<out-dir>/ui-shell-view.html`（仓库里的静态快照是 `app/data/ui-shell-view.html`，由 `renderViewHtml`（`cli/ui-shell-view.ts`）拼装）。
- **关键事实**：PC 壳**不自己不提供路由**——它起本机服务（`startLocalService`）后**当客户端**（`createHostHttpGet`／`createHostHttpPost`）打 PC 自己那份 `buildAllRoutes`。**所以"PC 端窗口"目前不是服务页面，是一次 CLI 运行的产物快照**（§6-7）。
- 屏内区块（照 `renderViewHtml` 拼装顺序）：① 写档案（角色 blocks ＋ 世界·场景 S1b 两维必选）→ ② 编译（指纹）→ ③ 看雷达图（图＋数据＋描述三件套）→ ④ 同意／重来（`data-dsh-step="1".."4"` 四步锚）→ 必答项 V1–V8（`cli/ui-shell-readings.ts`）→ 随便看（只读：`/health`、`/present/self`、`/plugins`、`/state/self`、`/init/type`、`/init/conversion`、`/init/compose`、`/init/irreversible-notice`、`/init/radar`）。
- 空态：雷达 26 项 `position` 全 `null` ⇒ 画"位置：未定"（**不要把"未定"读成 0**）；`/self/*` 空库 ⇒ "暂无条目"；关系阶段判不了 ⇒ `undetermined ＋ 理由`。
- 错误态：世界门缺维 ⇒ `500 ＋ code world-required-*`；`/init/preview` 无 `bits` ⇒ `500`；确认后重来 ⇒ `200 ＋ {"restarted":false,"code":"frozen-cannot-restart"}`（**不是错误码**，是语义拒绝）。

### P3 手机页 `GET /mobile`（**唯一一条 HTML 路由；免鉴权**）

- 产物：`ui-api-mobile.ts` 的 `mobilePageHtml`（六段构件按序拼接：文档头＋配对区／第 1 步／第 2–4 步＋面板／失败面＋样例＋世界 S1b／token·日志·呈现／页内动作与启动自检）。
- 屏内区块与调用：
  - **配对区**：`POST /handshake`（`x-pairing-code`）；拿回 `sessionToken` 后所有请求带 `Authorization`。**未配对时页内一律 `showError('还没配对')`，不发请求**。
  - **第 1 步 写档案**：样例甲／乙一键填入（`SAMPLE_ARCHIVES`，页上标"测试样例（团队构造，非文档所载）"）＋ 世界·场景两维（`worldSectionHtml`，**两维必选、无默认值、页内先拒后再发**）→ `POST /init/archive`（body ＝ `{blocks, world}`）→ 回显 `archiveCheck`／`world` 三态。
  - **第 2 步** `POST /init/compile` → 指纹；**第 3 步** `GET /init/radar` → 图＋数据＋描述；**第 4 步** `POST /init/confirm`（`atEpochSeconds`＝本机墙钟秒）／`POST /init/restart`。
  - **只读栏**：`GET /init/world`（世界两维读回）、`/present/self`、`/plugins`、`/self/diary`、`/init/type` 等。
  - **对话与后台**：`POST /turn`（`sentence` ＋ `deadlineEpochSeconds`＝本机墙钟；可选 `world.seed`／`window.windowRounds`）；`GET /proactive`（**页面重新获得焦点时打一次**，不调模型）；`GET /heartbeat`（页面可见时按返回的下一拍继续，不可见就停）。
  - **失败面**：`window.onerror` ＋ `unhandledrejection` ＋ 屏上状态／日志区（加载失败／脚本报错／配对失败／网络不可达都显示）。
- 空态：未配对（一切按钮前置拒绝）；样例未选（"当前选中：未选"）；`/init/world` 读不到 ⇒ `stored:false, world:null`（**不发明值**）。
- 错误态：缺维 → 页内先用服务端拒绝语拦截（锚 `——缺：`／`。请各挑一类：`）；真打服务端 → `500 ＋ world-required-*`；未配对 → 401 `unauthenticated`；轮转失败 → 日志区。

### P4 开发者调试页（**工具面，非产品面**）

- 产物：`app/src/cli/debug-page.ts` ＋ `app/src/adapters/ui-api-debug.ts`，写 `<out-dir>/debug-page.html`；**不加任何路由**、**不发 POST**、只用既有 GET。列在此处只为说明"它不是产品屏"，**UI 蓝图不把它算进覆盖表**（表里保留是为"页面文件引用"完整）。

### P5 **缺失屏**：确认后只读快照（"她成了什么样"）

- 应是什么：`POST /init/confirm` 之后能**只读**看回：死档案 blocks／十轴（`classId`＋26 值＋待定名）／世界两维／编译摘要（`compileFingerprint`、`outputKeys`、`outputBytes`）／确认时间（`confirmedAtEpochSeconds`）／`canRestart`。
- 现实：**没有任何 GET 能读回前五样**，`canRestart` 全仓不存在（§6-2 实测与全仓 grep）。客户端要知道"还能不能重来"，只能**真打一次 `POST /init/restart`**（写动作）看返回。

**屏数**：产品面 **3** 屏（P1 启动／P2 PC 壳／P3 手机页）＋ 应有而缺 **1** 屏（P5 确认后只读快照）＋ 工具面 **1** 页（P4 调试页，不计入产品面）。

---

## 3 · 接口 → 屏 的覆盖（机器扫得；数字都在 §1 表里，这里只做汇总）

- **25 条挂载路由里，21 条至少被一页引用**；**4 条零页引用**：`GET /init/preview`、`GET /app/open`、`GET /app/close`、`GET /tick`。
- 解释（不是"没人用就删"）：
  - `GET /init/preview`＝**十轴预览的唯一接口**（`init-preset.ts` 的 `presetPreview`：`presetOf(bits)`＋`applyGain`），但**两页都不打它**——手机页与 PC 壳写档案时**都不带 `preset` 段**（手机页 `step('/init/archive', { blocks, world })`；PC 壳同形）。⇒ **七屏 1–4（十轴选型）在产品上没有任何屏**（§6-3）。
  - `GET /app/open`／`/app/close`／`/tick`＝生命周期事件入口（`ui-api-wired.ts` 的 `buildSignalRoutes`），**页面上零引用** ⇒ 真机页从不上报"打开／关闭／心跳"⇒ **启动回溯与冬眠判定在页面上不会触发**（§6-6）。
- 服务内置 2 条：`GET /health`（只在 PC 壳静态快照文字里出现）、`POST /handshake`（手机配对用）。

---

## 4 · 用户操作顺序（写路径；顺序不是建议，是代码闸门）

### 4.1 主链：写档案 → 编译 → 确认（**严格此序**）

| 序 | 动作 | 前提（代码闸门） | 缺前提的实测 |
|---|---|---|---|
| ① | `POST /init/archive`（`blocks` 必填；可选 `world`、可选 `preset` 段） | `body.blocks` 对象 | `500 handler-failed ＋ "body.blocks 必填"` |
| ② | `POST /init/compile` | 会话里已有档案（`config.session.archive !== null`） | `500 ＋ "尚未写档案（POST /init/archive）"` |
| ③ | `POST /init/confirm`（`atEpochSeconds` 可带） | 会话里已有档案 | `500 ＋ "尚未写档案"` |

- 实测正链（本单仪器）：`archive:200 → compile:200 → confirm:200`，确认回执含 `confirmedAtEpochSeconds`／`compileFingerprint`／`world`／`worldPersisted`／`preset`／`snapshotPath`／`irreversibleNotice`。
- **确认是一次原子提升（三样一次写）**：`draft-store.ts` 的 `confirmDraft` 要求草稿里同时有 `classId`＋`preset`（26 值＋待定）＋`archive`（死档案 6 项）＋`prose`（初始记忆的事件来源）；三样任一缺 ⇒ **抛**，且**一个字节都不落**。提升顺序：记忆（按 id 幂等合并）→ 断面（`rename` 覆盖 → 回读逐字校验）→ 死档案（**最后**，作封存；落盘即不可改）。
- **草稿不在 ⇒ 确认仍 200，但没东西落下**：实测 `preset:{"promoted":false,…reason:"草稿不存在…"}`，且断面文件**未被创建**。⇒ 界面上"确认成功"不等于"她有了数值"，两者必须分开显示（§6-2）。

### 4.2 重来（`POST /init/restart`）**只能在确认之前**

- 确认前：`200 {"restarted":true,"code":"restarted", draft:{…}}`（顺带丢草稿：`discardPresetDraft`；草稿本来没有 ⇒ `discarded:false` 不算错）。
- 确认后：`200 {"restarted":false,"code":"frozen-cannot-restart"}`（`window==='confirmed'` 语义拒绝，**不是 4xx**）；会话里的档案与指纹**不动**。
- ⇒ **界面顺序硬约束**：`restart` 按钮只出现在确认之前那一屏；确认后不得再给"再改一次／删掉她重来"的入口（`GET /init/irreversible-notice` 的文本就是这条冻结口径）。

### 4.3 世界两维（S1b）：在①里带，在③里回显＋落盘

- 写：`POST /init/archive` 的可选 `world: {nature, civ, description?, seed?}`；`validateWorld` 不过 ⇒ **在写入之前**抛（**不留半写入的会话**）。
- 读回：`GET /init/world`（会话优先、其次盘上 `statePath` 的 `world` 键；都没有 ⇒ `stored:false, world:null, reason`）。
- 落盘时点：`POST /init/confirm`（`worldPersisted`）。**世界不参与任何计算**（不进编译链、不改指纹、不进公式）。

### 4.4 十轴（bits／gains）路线：**产品上不可达**（接口在、屏不在、确认必 500）

1. 写草稿的唯一入口是 `POST /init/archive` 的**可选 `preset` 段**（`{bits:'LRLRLRLRLR', gains:'S1:…'}`）。`bits` 长度必须＝轴数（`app/data/preset-axis.json`）、字母只能 L／R；`gains` 里未知轴名即抛。
2. 该段**只写 `classId`＋`preset`（26 值＋待定）**，**不写** `archive`／`prose` ⇒ 随后的 `POST /init/confirm` **必 500**：
   `{"code":"handler-failed","reason":"草稿缺 archive（…/draft.json）：确认要一次写三样（死档案＋初始记忆＋26 值），死档案不可后补"}`
   （实测：`archive(带 preset):200 → preview:200 → compile:200 → confirm:500`。）
3. **没有任何路由能往草稿里写 `archive`／`prose`** ⇒ 想走"十轴 → 确认"这条产品路，**当前只能手工造草稿文件**。这是缺口，不是用法问题（§6-3）。
4. 预览接口 `GET /init/preview?bits=…&gains=…` 本身可用（实测 200，回 `classId`／`version`／26 值／待定名单）；**它不落盘、不读草稿**，只是"按你给的串重算一遍"。

### 4.5 对话

- `POST /turn`：前提＝已有档案（否则 `500 "尚未写档案"`）；`sentence` 必填；**`deadlineEpochSeconds` 必填**（绝对截止时刻由宿主按真实墙钟给；**本层不发明预算**）。
- 同一个 `messageId` 再投一次 ⇒ 不跑一轮，回 `duplicate:true` ＋ 上一轮产物（盘上有据时）。
- 页面上还要另外两个 GET 才有"活着"的感觉：`/heartbeat`（可见才跳，不可见直接回"不跳"）与 `/proactive`（重新聚焦时算一次率）。

---

## 5 · 启动状态机（`/boot*` 与 `/init/*` 的分层）

### 5.1 分层（谁管什么）

| 层 | 落点 | 吃什么事实 | 现在通不通 |
|---|---|---|---|
| **L0 配对**（手机） | `POST /handshake`（服务内置） | `x-pairing-code` | 通（401／200 实测） |
| **L1 启动**（补演／复苏／跳过） | `ui-api-boot.ts` 的 `bootStateOf(facts)` → 4 态 | `lifecycle`／`hibernate` 给的**事实**（`factsReady`／`hibernating`／`hibernatedFor`／`catchUp`／`farewell`／`revivalShock`／`skippedAt`） | **不通**：`buildBootRoutes` 零外部引用、三条 404 |
| **L2 初始化四步** | `/init/*`（5 写 ＋ 7 GET 之一部） | 会话 `InitSession`（`archive`／`world`／`compileFingerprint`／`confirmedAtEpochSeconds`）＋ 草稿／断面文件 | 通（除十轴路线，§4.4） |
| **L3 聊天与在后台** | `/turn`、`/heartbeat`、`/proactive`、`/app/*`、`/tick` | 断面文件 ＋ 钟 ＋ 模型口 | 接口通；**页面只接了 `/turn`＋`/heartbeat`＋`/proactive`，`/app/*`／`/tick` 零接线** |

### 5.2 四态与边（`idle`／`catchup`／`revive`／`chat`；"跳过"是**边**不是态）

```
        factsReady !== true
        ┌──────────────▶ idle（只说"检查中"，不显示时长、不冒充已进聊天）
        │
   skippedAt 有值 ⇒ 直接 chat（欠账未清）
        │
        ├─ 有补演欠账（catchUp 段未补齐）─▶ catchup ──补齐──▶ revive ──▶ chat
        └─ 无补演、也无冬眠标记 ─────────▶ chat
   catchup ──「跳过」──▶ chat ／ revive ──「跳过」──▶ chat（debt 原样交回）
```

- **判定优先级（代码所载，`bootStateOf`）**：① `skippedAt` 非空 ⇒ `chat`；② `factsReady !== true` ⇒ `idle`（**fail-closed**）；③ 段数未知（`catchUp` 缺）⇒ 有冬眠标记则 `revive`、否则 `chat`；④ 段未补齐 ⇒ `catchup`；⑤ 补齐 ⇒ 有冬眠标记 `revive`、否则 `chat`。
- **fail-closed**：`idle` 时 `worldLines` 清空、进度不给数 —— 宁可"还不知道"，也不冒进聊天。
- **跳过不写盘**：`skipBoot` 只把"还没走的段"原样放进 `debt`，**不清欠账**；`/boot/skip` 是 `GET`（不是服务端写入口），跳过只在**本进程内存**生效（`buildBootRoutes` 内的 `skipped` 标记）。⚠️ 它确实改内存态却是 GET —— 这是 `ui-api-boot.ts` 文件头自己写的**未决项**，本件照录、不替它裁。
- **页面与服务端两处同口径**：`bootSectionHtml`（首帧）与页内 `paint()`（轮转后）都做"`chat` ⇒ 启动块整块 `hidden` ＋ 聊天区上桌"；未填的句都画成模板块。

### 5.3 与 `/init/*` 的边界（**团队构造的界面顺序**，代码里没有装配顺序）

代码里**没有**任何文件把 L1 与 L2 排成一条流程（`buildBootRoutes` 未被挂载、`buildAllRoutes` 里没有 boot）。本件给的产品顺序（**团队构造**，供实现方按此接线）：
`配对 → 启动（L1：补演／复苏／跳过 → chat）→ 初始化四步（L2）→ 聊天（L3）`。
判据只有一条硬的：**L1 的 `chat` 态是"启动块退场"的边**，不是 `/init/*` 的开关；`/init/*` 自己在没档案时各自 500（§4.1），**不依赖 boot 态**。

---

## 6 · 缺失项（每条都在 §7 有实测原文；每条的"复核"都能独立重跑）

| # | 缺什么 | 证据 | 复核（重跑即知是否已修） |
|---|---|---|---|
| 1 | `GET /boot`／`/boot/state`／`/boot/skip` **未注册** | 三条实测 404（§7-1）；`buildBootRoutes` 在 `app/src/adapters/ui-api-boot.ts` **零外部引用**；`ui-api-all.ts` 里没有任何 `boot` 字样 | `node _tmp/uiC/measure.mjs` → 看 `[absent]` |
| 2 | `GET /init/state` **不存在** ⇒ 确认后无只读读回；`canRestart` 全仓不存在 | `/init/state` 404；确认回执里的 `confirmedAtEpochSeconds`／`compileFingerprint`／`promoted` **只在 POST 响应里出现一次**，GET 面零命中（`blocks`／`classId`／`compileFingerprint`／`confirmedAtEpochSeconds`／`canRestart` 五样命中格全空，只有 `world` 命中 `/init/world`） | 同上，看 `[readback]` 与 `[absent]` |
| 3 | **十轴屏整条缺**：`/init/preview` 零页引用；草稿的 `archive`／`prose` 无写入口 | §3 的零引用清单；§4.4 实测 `confirm:500 草稿缺 archive` | `measure.mjs` 的 `[bad-presetOnly]` |
| 4 | `/init/type`／`/init/conversion`／`/init/compose` ＝**常量空壳**（V3／V5／V6 恒读同一段常量） | §7-2 三条原文 | `measure.mjs` 的 `[GET]` ＋ 原文 |
| 5 | `radar.position` **恒 `null`**（26 项）⇒ 雷达屏只能画"未定" | 初值：`radar-groups.ts` 的 `position: null as null`（类型层 `readonly position: null`）；接口自述 `valueStatus` | 同上，看 `/init/radar` 原文 |
| 6 | **生命周期三条 GET 零页引用**（`/app/open`／`/app/close`／`/tick`） | §3 | `measure.mjs` 的 `routeRefs` |
| 7 | **PC 壳没有 HTTP 路由**：窗口视图是 CLI 产物 `app/data/ui-shell-view.html` | `cli/ui-shell.ts` 写盘；全仓没有"窗口壳"这类页面路由，也没有根路由 | `measure` 的 `[GET]`（无 `/`）＋ §1 表 |
| 8 | **错误态口径不区分"缺参"**：缺参一律 `500 handler-failed`（不是 400） | `POST /init/archive` 空 body ⇒ 500；`GET /init/preview` 无 `bits` ⇒ 500 | `measure.mjs` 的 `[POST-empty-body]`／`[bad]` |
| 9 | **世界门 500 而非 4xx**（码对、HTTP 状态不区分） | §7-3 原文（`code: world-required-civ`，HTTP 500） | `[bad]` |
| 10 | **路由表两个来源**：`/health`／`POST /handshake` 在 `local-service.ts`，不在 `buildAllRoutes`／`READ_ACTIONS`／`WRITE_ACTIONS` | §1 口径行；`/health` 不在 25 条里却实测 200 | `measure.mjs` 的 `[builtin]` |

---

## 7 · 空态与错误态：真实响应原文（本单仪器实跑，逐字；过长处只截尾）

**7-1 未挂载／不存在（404 信封，来自 `local-service.ts` 的 `no-such-endpoint`）**

<!-- ABSENT-TABLE:BEGIN（同上，由脚本生成） -->

| 路径 | 实测 | 响应原文 |
|---|---|---|
| `/boot` | 404 | `{"code":"no-such-endpoint","reason":"未暴露的路径:/boot"}` |
| `/boot/state` | 404 | `{"code":"no-such-endpoint","reason":"未暴露的路径:/boot/state"}` |
| `/boot/skip` | 404 | `{"code":"no-such-endpoint","reason":"未暴露的路径:/boot/skip"}` |
| `/init/state` | 404 | `{"code":"no-such-endpoint","reason":"未暴露的路径:/init/state"}` |

<!-- ABSENT-TABLE:END -->

**7-2 三条空壳（200，常量申报）**

- `GET /init/type` → `{"code":"ok","result":{"status":"undetermined","gap":{…G-008…},"note":"A3：类型判定**未实现**…"}}`
- `GET /init/conversion` → `{"code":"ok","result":{"status":"not-done","gap":"G-012","note":"A5：换算是\"做了/未做\"⇒ 本实现**未做**…"}}`
- `GET /init/compose` → `{"code":"ok","result":{"status":"not-done","clampGap":"G-019","note":"A6：合成**未做**；钳制界**未载**…"}}`

**7-3 世界门（缺维）**——`POST /init/archive`（只给自然环境）：

```
500 {"code":"world-required-civ","reason":"世界两维必选（S1b）：世界两维是强制必选、无默认值（所有者裁：「这是强制。用户必须挑」）——缺：人文环境。请各挑一类：人文环境：城市／乡镇／孤居／府邸"}
```

（两维都缺 ⇒ `world-required-both`；只缺自然 ⇒ `world-required-nature`。**细分码走 `code` 字段，HTTP 仍是 500**。）

**7-4 缺参／缺前提（500，`handler-failed`）**

| 调用 | 原文 |
|---|---|
| `GET /init/preview`（无 `bits`） | `{"code":"handler-failed","reason":"bits 长度 0 ≠ 轴数 10：「」（轴表＝app/data/preset-axis.json）"}` |
| `GET /init/preview?bits=LRLRLRLRLR&gains=S1:1` | `{"code":"handler-failed","reason":"[preset-gen] 轴「S1」增益 1 越零：预设侧 L 只能朝退回中点方向偏移"}` |
| `POST /init/archive`（空 body） | `{"code":"handler-failed","reason":"body.blocks 必填"}` |
| `POST /init/compile`（未写档案） | `{"code":"handler-failed","reason":"尚未写档案（POST /init/archive）"}` |
| `POST /init/confirm`（未写档案） | `{"code":"handler-failed","reason":"尚未写档案"}` |
| `POST /turn`（未写档案） | `{"code":"handler-failed","reason":"尚未写档案"}` |
| `POST /init/confirm`（草稿只含 `classId`＋`preset`） | `{"code":"handler-failed","reason":"草稿缺 archive（…）：确认要一次写三样（死档案＋初始记忆＋26 值），死档案不可后补"}` |
| `GET /proactive`（断面缺 `character.emotionResting`） | `{"code":"handler-failed","reason":"主动表达率的情绪腿缺 断面 character.emotionResting（静息值＝人格参数、由轴给、不变）：读不到即报错，不以 0 顶、不拿当前值顶"}` |

**7-5 语义拒绝（200，不是错误）**

| 调用 | 原文 |
|---|---|
| `POST /init/restart`（确认后） | `{"code":"ok","result":{"restarted":false,"code":"frozen-cannot-restart","note":"重来＝初始化环节内部动作；**确认后拒绝**（冻结件 C2）"}}` |
| `POST /init/confirm`（无草稿） | `result.preset` ＝ `{"promoted":false,"promotion":null,"reason":"草稿不存在（…）：本次确认不提升断面（缺 classId 不默认某类，需重新初始化）"}` |
| `GET /init/world`（没挑过世界） | `{"stored":false,"world":null,"source":"none","reason":…}`（**不发明值、不抛**） |
| `GET /boot/state`（应有） | `idle` 态：`worldLines:[]`、`progress:null`、`note:"事实未就绪…"`（**fail-closed**） |

**7-6 鉴权**

- 未带 `Authorization` 打任何要鉴权的路由 ⇒ `401 {"code":"unauthenticated","reason":"未鉴权：拒绝（拒绝可见，且不留痕）"}`；`POST /handshake` 配对码不对 ⇒ `401 {"code":"unauthenticated","reason":"配对码不对：拒绝（拒绝可见，且不留痕）"}`。
- 免鉴权两条：`GET /pair/qr`、`GET /mobile`（页面本身必须能在配对前打开）。

---

## 8 · 与 B 单（修初始化链）的接口：本件会怎么变红

B 单要动的是 `/boot*` 挂载、`GET /init/state`、`radar.position`、`compose`、`type`、`conversion`。**本件不预写"B 落地后长什么样"**（会变成替实现方编事实）。落地后按三步更新：

1. 重编译 ＋ 重跑 `node _tmp/uiC/measure.mjs`（读数就会变：`[absent]` 少几条、`[happy]` 里 `/init/state` 变 200）。
2. 重跑 `node _tmp/uiC/gen-blueprint-tables.mjs`，把 §1／§7-1 的两个生成块换掉（脚本生成，勿手改）。
3. 重跑判据 `node _tmp/uiC/check-blueprint.mjs`——**它会对不上并变红**（`/boot` 一旦进实时表，A2「缺失项零命中」立刻红）⇒ 红就是对的方向：把 §6 对应行从"缺失"改成"已挂载（B 单）"，并把新屏接进 §2。

---

## 9 · 判据与复现（本件的数字都是跑出来的）

```bash
cd C:/Users/lenovo/Documents/deepseek-harness/default-workspace
N="C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe"

# ① 自编译**当前 src**（不读 app/dist，避免"读的是旧产物"）
"$N" app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js \
  -p app/tsconfig.build.json --outDir "$(pwd)/_tmp/uiC/out" --declaration false --sourceMap false

# ② 起真服务、真打 27 个端点、跑正链与坏路 → 写 _tmp/uiC/observations.json
"$N" _tmp/uiC/measure.mjs

# ③ 由读数生成 §1／§7-1 的表（不手写）
"$N" _tmp/uiC/gen-blueprint-tables.mjs

# ④ 判据：文档 ⇔ 实时路由表逐条一致 ＋ 缺失项确实缺失（三条断言，各配负控制）
"$N" _tmp/uiC/check-blueprint.mjs
```

判据（`check-blueprint.mjs`）三条断言与三条负控制：

- **A1** 文档机读块 27 条 ⇔ 实时 `buildAllRoutes`（25）＋ `local-service.ts` 内置 2 条，**集合相等**；负控制：文档表少一条 ⇒ 必须红。
- **A2** 文档"缺失项"四条在实时表里**零命中**；负控制：往假实时表塞一条 `GET /boot` ⇒ 必须红。
- **A3** 正文里出现的每个 `METHOD /path` 必须在实时表或缺失项里；负控制：正文独写一条不存在的路径 ⇒ 必须红。
- 三条断言绿 ＋ 三条负控制红，退出码才 0（**只绿不红＝检查瞎，不算核验**）。

**取证基线（脚本读数的指纹与时刻）**：见 `_tmp/uiC/observations.json` 的 `measuredAt` 与 `routeCount`；原始响应对应 `_tmp/uiC/` 下的 `state-c*.json`／`snapshot-c*.json`／`draft-c3.json`（本单仪器自己的写域，**未碰 `app/**` 与产品运行时目录**）。

---

## 10 · 这版与旧稿的关系（明确清痕）

| 项 | 旧稿（已不在盘上） | 本件（实测） |
|---|---|---|
| 路由条数 | 22（`team/ui/questions-for-code-group-init.md` 引的旧数） | **25 挂载 ＋ 2 服务内置 ＝ 27** |
| 启动态 | "六态对账"（`team/ui/handoff-components.md` 引的旧说法） | **4 态**（`idle`／`catchup`／`revive`／`chat`；"跳过"是边） |
| 依据 | 文档转述 | **只认代码 ＋ 真实 HTTP 读数**；"团队构造"处逐条标注 |

- 两处引旧稿的文字（`handoff-components.md`、`questions-for-code-group-init.md`）**不在本单写域**，本件不改它们，只声明：那两处引的**旧数字不算**。
- 本件**不引用任何被删文档**做依据；凡本文出现"所有者裁"字样的，都是从**代码里的原文常量**转引（例如世界必选那句），不是本件替谁下裁定。

---

**未实现／未接通清单（一句话版）**：`/boot` 三条未挂载（启动屏不可达）；`GET /init/state` 不存在（确认后无只读读回、`canRestart` 不存在）；十轴屏整条缺（`/init/preview` 零页引用＋草稿三样无写口）；`type`／`conversion`／`compose` 三条为常量空壳；`radar.position` 恒 `null`；`/app/open`／`/app/close`／`/tick` 零页引用；PC 壳无 HTTP 路由（CLI 产物）；缺参一律 500（不区分 4xx）。
