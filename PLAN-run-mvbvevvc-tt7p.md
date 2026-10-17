# PLAN · run-mvbvevvc-tt7p —— UI 打样·P1 首次打开＋P3 对话（第 1 轮）

**角色**：架构·规划（本件只是任务 DAG＋写域＋验收标准；**不写实现代码**）。
**工作区根**：`C:\Users\lenovo\Documents\deepseek-harness\default-workspace`（全部相对路径以此为准）。
**语言**：中文。**交付物落** `team/ui/`（目录**当前不存在**，需由 T1 创建）。

---

## 0 · 对派发提案的裁定

提案**主体成立**（两屏六行控件、三件交付物、四条硬约束、独立复核），可直接执行。但**实读后必须修正 8 处**（§3），并**上报 3 处口径冲突／缺口**（§4）。修正后仍为**单一 DAG、两任务、串行**。

**关键事实校正（提案假设 vs 盘上实况）**

| # | 提案说法 | 实读 | 影响 |
|---|---|---|---|
| F1 | `REFUSAL_ONE_SENTENCE` 在 `app/src/core/protection/` 下 | 在：`app/src/core/protection/refusal-visibility.ts`:46 ＝ `'用户的消息被世界拒绝了。'` | 逐字可机检（T1 必须运行时从源码抽取比对，不手抄） |
| F2 | 六维键名「以 `presentation.ts` 的 `presentExpression` 实读为准」 | `presentExpression` 只是**渲染出口**（`presentation.ts`:24–30）；**键名在** `app/src/core/expression-dimensions.ts`:80–92：句长／动作密度／比喻温度／自我暴露／主动／称呼；`presentation.items` 的 `label` 带编号前缀（`line.split('=')[0]` ⇒ `"1 句长"`），`value` 为字符串 | 提案指错了文件；照原说法会拿不到键名 |
| F3 | 「六维刻度 0–1」 | 4 个标量在 0–1；**「句长」是区间** `render: [min, max]`（`expression-dimensions.ts`:85）；**「称呼」是三路选择器** 默认／直呼／防御式（同件:49、:91），**不是 0–1 刻度** | 与「表达区不含内部区间数值」直接冲突 → 见 §4 E2 |
| F4 | 「`GET /present/self` 的 `expression` **可能**是 `null`（出厂数值未落地）」 | **不成立**：`app/src/adapters/ui-api.ts`:176 恒为 `presentExpression(OBSERVATION_PROFILE)`，而 `OBSERVATION_PROFILE` 是写死的常量（`app/src/core/plugin/host.ts`:34–41）。真正「未定」的是 `/init/radar` 的 `position`（`ui-api.ts`:224 恒 `null`） | 「未定」分支**保留**（B4② 要求），但**不得**声称该端点会回 `null` → 见 §4 E3 |
| F5 | `POST /turn` 信封失败码 | 400 `bad-json`（`local-service.ts`:185）／401 `unauthenticated`（:158、:168）／404 `no-such-endpoint`（:174，reason 形如 `未暴露的路径:<path>`）／500 `refusalCodeOf(error,'handler-failed')`＋`error.message`（:203）；成功 `{code:'ok', result}`（:198） | 模拟服务端照此四处形状 |
| F6 | `POST /turn` 前置 `session.archive===null` ⇒ 抛「尚未写档案」 | 成立：`ui-api.ts`:330；`sentence` 必填（:333）；`deadlineEpochSeconds` 必填且 `>0`（:337–340） | 模拟服务端**预置档案**，界面**不**发 `/init/archive` |
| F7 | `deadlineEpochSeconds` 由本机墙钟给 | 有现成先例：`app/src/adapters/ui-api-mobile-boot.ts`:47 `Math.floor(Date.now()/1000)`（注释 :45–46「不再自造 60 秒」）；`app/src/cli/ui-shell.ts`:179 同口径 | 照抄该口径，**不**设预算常数、**不**加秒数 |
| F8 | 「越界提示位」有拒绝时的措辞来自资产 | `RefusalNotice` 形状＝`{refused,userText,signal,carrier,oneSentence}`（`refusal-visibility.ts`:93–104），`userText`＝`oneSentence`＝`REFUSAL_ONE_SENTENCE`；**但 `/turn` 的返回里没有拒绝信息**（`app/src/core/turn.ts` 无 refusal 字段；handoff:39 只回 `response`＋`injectionKeys`） | 拒绝的**传输路径未载** → 见 §4 E1 |
| F9 | 写入口行号 | `WRITE_ACTIONS` 现 `app/src/adapters/ui-api.ts`:112（`team/spec-ui-handoff.md`:4 仍写 L100＝旧值） | 只引**符号名**，不引行号 |

---

## 1 · 必读件（已实读，T1／T2 均须各自实读，不得凭本件转述）

| 件 | 实读位点（本次实测） | 本轮用处 |
|---|---|---|
| `team/spec-ui-plan.md` | 全文 103 行；P1 三行＝:30–32；P3 三行＝:43–45；硬边界 §3＝:67–74 | **唯一契约** |
| `team/spec-ui-answers.md` | A1＝:12；A4＝:15；A6＝:17；C5＝:39；F4 订正＝:55–73 | 裁定 |
| `team/spec-ui-handoff.md` | 写入口 §2＝:29–41；禁展示 §3＝:43–53；动效选型 §4＝:55–66 | 只读/写入/禁展示 |
| `team/dsh/ui-team-lead-prompt.md` | 六态＝:25；交付物四件＝:31–36 | 六态口径 |
| `team/spec-ui.md` | 背景与 C1–C7（辅助） | 参考 |
| `app/src/core/protection/refusal-visibility.ts` | `REFUSAL_ONE_SENTENCE`:46；`RefusalNotice`:93–104；`createRefusalNotice`:116–127 | 越界文案 |
| `app/src/core/shell/presentation.ts` | `presentExpression`:24–30；`presentedLabels`:33–35 | 响应形状 |
| `app/src/core/expression-dimensions.ts` | 六维表:80–92；称呼三选一:49 | 六维键名与形状 |
| `app/src/core/plugin/host.ts` | `OBSERVATION_PROFILE`:34–41 | 模拟数据取值 |
| `app/src/adapters/ui-api.ts` | `WRITE_ACTIONS`:112；`/present/self`:170–181；`turnHandler`:329–352 | 接口与写入面 |
| `app/src/adapters/local-service.ts` | 信封四码:158／168／174／185／198／203 | 模拟服务端形状 |
| `app/src/adapters/ui-api-mobile-boot.ts` | 单文件页先例：`api()` 信封解包:13／:28；墙钟:45–47 | **风格与形态先例** |

---

## 2 · 本轮范围（逐字照抄 `team/spec-ui-plan.md` §2，共 6 行，多一行都不行）

**P1（3 行）**：`创造角色`（:30）／`继续`（:31）／`插件装卸入口`（:32）
**P3（3 行）**：`对话输入框`（:43）／`表达/标签区`（:44）／`越界提示位`（:45）

**控件 id 由本轮统一钉死**（计划未给 id；id 是交付物标识符，不是新增控件）：

| 控件 id | 屏 | 计划行 | 可点 |
|---|---|---|---|
| `p1-create-role` | P1 | :30 | 可点（跳 P2＝占位） |
| `p1-continue` | P1 | :31 | 可点（进 P3 屏） |
| `p1-plugins` | P1 | :32 | 可点（跳 P8＝占位） |
| `p3-turn-input` | P3 | :43 | 可输入＋提交（唯一 `POST /turn`） |
| `p3-expression` | P3 | :44 | **不可点** |
| `p3-refusal-slot` | P3 | :45 | **不可点** |
| `ph-p2` / `ph-p8` | P1 | — | 占位（非控件，`data-placeholder`） |

**P3 屏不得出现任何指向 P4 的可点元素**（见 §3 D2）。

---

## 3 · 与提案的显式偏差（8 处，必须执行）

**D1 —「单文件」与「`design-tokens.css` 集中处」的冲突裁决。**
`p1p3-proto.html` 必须能**单独双击打开**（提案 A「单文件、零第三方运行时」），故**不得**用 `<link rel="stylesheet">` 依赖外置件。裁决：HTML 内联一份 token 块，用标记区包裹 `/* @tokens-begin */` … `/* @tokens-end */`；`design-tokens.css` 的**同名标记区**与之**逐字节相等**（由自检 C11 强制）。`design-tokens.css` 仍是唯一权威取值处；HTML 内联区是它的受检副本。

**D2 — 删除「P3→P4 占位」。**
提案硬约束 3 举例「P3→P4 必须占位」，但 `team/spec-ui-plan.md` §2 的 P3 三行里**没有任何通向 P4 的控件**（P4 的来路是 `:15`「从 P3 侧栏」——而**侧栏不在本轮 6 行之内**）。加一个侧栏＝**发明计划外控件**，直接违反同一份简报的「计划没写的控件一个都不许出现」。
⇒ **P3 屏无 P4 入口、无 P4 占位**；占位**恰 2 处**：`ph-p2`（`p1-create-role` 的目标）、`ph-p8`（`p1-plugins` 的目标）。此为对提案的**有意偏离**，理由如上，复核方**不得**据此判不通过（见 V4）。

**D3 — 六维呈现按实现形状，不按「六维刻度 0–1」硬套。**
- 4 个标量（动作密度／比喻温度／自我暴露／主动）：0–1 刻度呈现。
- 「句长」：**区间**（`expression-dimensions.ts`:85）⇒ 画成 0–1 轴上的**区间条**，**不打印两个端点数字**（同时满足计划:44「六维刻度 0–1」与 handoff §3⑤「不给内部区间数值」）。
- 「称呼」：**三路选择器** ⇒ 呈现为文字（`默认`／`直呼`／`防御式`，取值域来自 `expression-dimensions.ts`:49），**不画成刻度**。
- `presentation.items` 的 `label` 带编号前缀（如 `1 句长`）⇒ 呈现时**去掉编号前缀、保留键名逐字**（属排版，不改数据）。

**D4 — 「未定」分支按防御性要求保留，但措辞不得声称端点会回 `null`。**
`expression` 当前恒有值（F4）。仍必须实现「拉不到／值为空 ⇒ 如实画**未定**，不得读成 0、不得补默认值」（`team/spec-ui-plan.md`:74 B4②、handoff §3⑥）。交件单里该分支的理由写「B4② 防御性要求」，**不写**「因为端点会返回 null」。

**D5 — 写入口的机检形态改为「源＋发射处」两侧取证，页面内**不出现**另外 4 条路径字符串。**
- 源：`app/src/adapters/ui-api.ts`:112 解析出恰 5 条（只读）。
- 页面：实际发射的 `POST` **恰 1 处**，路径 `/turn`。
- 页面全文**不含** `/init/archive`／`/init/compile`／`/init/confirm`／`/init/restart` 任一字符串（因此不可能出现第 6 条，也不会被误读为「页面挂了 5 个写按钮」）。
- **P1 零写入口**：P1 屏内无任何 `POST` 调用点。

**D6 — 打样仪器（屏切换／态切换／标注开关）必须与产品控件分离并标注。**
`p1p3-proto.html` 需要三个仪器：屏切换、六态切换、标注开关。它们**是可点元素**，但**不是产品控件**。裁决：仪器一律带 `data-harness="1"`，**放在产品面之外的仪器条**内，视觉上与产品面分开；产品控件一律带 `data-control-id`。自检按「`[data-control-id]` 恰 6 个；其余可点元素必带 `data-harness="1"`」判「计划外可点控件 0」。

**D7 — 「禁用态」不得靠禁用计划里写着「恒可点／恒可输入」的控件来实现。**
P1 三行**均恒可点**、P3 输入框**恒可输入**（`team/spec-ui-plan.md`:30–32、:43）⇒ P1 无禁用控件。裁决：
- P1「禁用」态 ⇒ 屏上**无置灰控件**，仪器条旁注如实写「本屏无禁用控件：三行控件均恒可点」。
- P3「禁用」态 ⇒ **提交动作**在输入为空时置灰（输入框本身仍可输入），旁注原因；旁注文案只能用既有代码字符串（`先写一句`，`app/src/adapters/ui-api-mobile-boot.ts`:44）或结构性中性句（形如「不可点：<原因>」），**禁止自拟业务话术**。

**D8 — 禁止运行会写 `app/**` 的既有自检器。**
`app/selfcheck/check-citations.mjs` 会**扫描 `team/**/*.md`**（:28–34）并**写** `app/reports/citation-audit.md`（:10、:225–226）；`app/selfcheck/check-all.mjs` 同理扩散。⇒ 本轮**禁用**任何 `app/selfcheck/*` 与 `check-all`。同时 `team/ui/p1p3-spec.md` **不得**使用 `` `件.md`:NN「引文」 `` 形态（否则被该器判「无法判定／引文改字」）；引用一律写「`team/spec-ui-plan.md` §2 · P1「继续」行」这类**无行号-引文三元组**的形式，或在表格单元格内把行号与引文**隔开**。

---

## 4 · 上报 Lead 的口径冲突与缺口（本件不裁定，但给本轮默认口径以免阻塞）

**E1 —「越界提示位」的拒绝传输路径未载（缺口）。**
`REFUSAL_ONE_SENTENCE` 的值有据（`refusal-visibility.ts`:46），`RefusalNotice` 形状有据（:93–104），但 `POST /turn` 的返回体**不含拒绝信息**（`app/src/core/turn.ts` 无 refusal；handoff:39 只回 `response`＋`injectionKeys`）。⇒ 界面「从哪里拿到 refused=true」**无契约**。
**本轮默认口径**：原型由**六态切换器**模拟一次「被拒」，输入对象取 `RefusalNotice` 形状的**模拟值**（`{refused:true, userText, signal, carrier, oneSentence}`），并在交件单**显式标注**「真实传输路径未载（待裁）」。**不得**为此新增写入口、**不得**发明 HTTP 码。→ 复核方对「被拒态能否由真实链路产生」判**无法判定**，不判不通过。

**E2 —「六维刻度 0–1」与「句长＝区间／称呼＝选择器」不一致（口径待补）。**
计划:44 写「六维刻度 0–1」；实现里句长是区间（`expression-dimensions.ts`:85）、称呼是三选一（:49、:91）。
**本轮默认口径**＝D3（标量 0–1、句长区间条不印端点、称呼文字）。→ 复核方按 D3 核；若认为计划原句优先，记**无法判定**并上报，不判不通过。

**E3 — A1 与计划 §2「继续」行的「何时出现」冲突（须所有者定）。**
`team/spec-ui-answers.md`:12（A1＝甲）「**未建角色时**「创造角色／继续」**两个入口都摆**」；`team/spec-ui-plan.md`:31「何时出现＝**已确认过角色时**」。两句**直接冲突**。
**本轮默认口径**：按**更具体的裁定 A1** —— P1 默认态（未建角色）**两个入口都摆**；「已建角色」作为 P1 的另一呈现态在交件单登记（切换器里用同一屏的两份数据，不新增控件）。
→ 复核方**不得**因该点判不通过；只登记「E3 冲突，已上报」。

---

## 5 · 任务 DAG（两任务，串行；写域互不重叠）

```
T1 ui-p1p3-proto  (builder)   ──blockedBy: 无──▶  T2 ui-p1p3-accept (verifier)
   写域: team/ui/{p1p3-proto.html, design-tokens.css, p1p3-spec.md}      写域: team/ui/review-p1p3.md
        + _tmp/ui-p1p3-build/**                                                + _tmp/ui-p1p3-review/**
```

**为什么必须串行**：T2 的输入就是 T1 的三件产出（逐控件核对、机检、指纹取 sha256[0:16]）；并行会让 T2 读到半成品。**无第三个任务**：口径冲突（§4）是上报项，不是可执行单；若为它单开任务，会诱使 agent 去「自裁」——越界。

### T1 · ui-p1p3-proto（builder）

**目标**：产出三件（`team/ui/` 由本单创建）。

| 产出 | 硬性形状 |
|---|---|
| `team/ui/p1p3-proto.html` | 单文件、零第三方运行时（纯 CSS＋原生 DOM）；P1／P3 两屏可切；页内模拟服务端（信封＝`{status, body:{code:'ok',result}}` / `{status, body:{code,reason}}`，码集照 F5）；六态×2 屏；被拒**不得静默**；禁用**保留可见＋旁注原因**；`data-control-id` 标注可一键开关；占位恰 2（`ph-p2`／`ph-p8`，文案形如「该页本轮未打样」） |
| `team/ui/design-tokens.css` | 两层：原始值（`--raw-*`，只说是什么）→ 语义值（`--bg`／`--panel`／`--line`／`--ink`／`--dim`／`--accent`／`--ok`／`--warn`／`--danger`）＋尺度（`--fs-*`／`--sp-*`／`--r-*`／`--dur`／`--ease`）；内含 `/* @tokens-begin|end */` 标记区；**只含 `--*` 声明，不含任何布局属性** |
| `team/ui/p1p3-spec.md` | 四件齐：①六态清单（P1、P3 逐态：何时出现／看到什么／哪些控件不可点）②可点区域标注（控件 id→点了会怎样→计划行）③控件对照表（`控件 id｜所在屏｜计划里的行｜备注`）④token 表说明（哪几行可调、影响什么）。**并含** §4 E1／E2／E3 三条「已上报、本轮默认口径」小节 |

**模拟服务端数据源（不得自拟）**
- `GET /present/self` → `{expression:{kind:'presentation-only',title:'表达六维(只读呈现)',items:[{label,value}…6]}, labels:[…6], trace, installed}`；`items` 取值取 `app/src/core/plugin/host.ts`:34–41（句长 `[0.2, 0.4]`、动作密度 `0.4`、比喻温度 `0.6`、自我暴露 `0.3`、主动 `0.5`、称呼 `默认`），`label` 形如 `"1 句长"`（`presentation.ts`:28 的 split 口径）。
- `GET /plugins` → `{list, loadCount}`（`ui-api.ts`:185）。
- `POST /turn` → 成功 `{status:200, body:{code:'ok',result:{note:'**对话一轮**（既定动作）',response:<台词>,injectionKeys:[…]}}}`，**只呈现 `result.response`**；前置不满足时照 `ui-api.ts`:330／:333／:337 的**原句**回 500（reason 逐字用源码里的 `尚未写档案`／`body.sentence 必填`／`body.deadlineEpochSeconds 必填(绝对截止时刻由宿主给;不发明默认值)`）；未知路径回 404 `{code:'no-such-endpoint', reason:'未暴露的路径:<path>'}`。
- `deadlineEpochSeconds` ＝ `Math.floor(Date.now()/1000)`（先例 `ui-api-mobile-boot.ts`:47）。
- 档案＝模拟服务端**预置**（内存对象）；界面**不发** `/init/archive`。

**自检脚本**（`_tmp/ui-p1p3-build/check.mjs`，仅用 `node:fs`；`$n` 用绝对路径 `C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`，实测 v24.21.0）必须含 C1–C12：

| id | 断言 |
|---|---|
| C1 | 三件在位且非空（字节>0、行数>0） |
| C2 | `data-control-id` 集合**恰**＝6 个既定 id |
| C3 | 计划外可点控件＝0：非 6 控件的可点元素（`button`／`a`／`[onclick]`／`[role=button]`／`[data-harness]`）**必**带 `data-harness="1"` |
| C4 | 占位**恰 2**（`ph-p2`／`ph-p8`），且**无** P4 相关可点元素 |
| C5 | 写入口：源 `ui-api.ts`:112 ＝5 条；页面发射 `POST` 恰 1 且为 `/turn`；页面**不含**另外 4 条路径字符串；P1 屏内 0 个 `POST` |
| C6 | 六态：每屏 6 个 `data-state`，取值集合＝`{默认,空,加载,错误,被拒,禁用}` |
| C7 | 越界位恒空：默认／空／加载三态下 `#p3-refusal-slot` 文本 `===''`；该槽有预留高度（非 `display:none`） |
| C8 | 拒绝文案逐字：**运行时**从 `app/src/core/protection/refusal-visibility.ts` 抽 `REFUSAL_ONE_SENTENCE` 字面量，与页面常量**逐字节相等** |
| C9 | 表达区 DOM 文本：不含 `low`／`high`；不含 `[` `]` 区间字面；所有数字 token ∈ `[0,1]` |
| C10 | 未定：空态含「未定」；空态表达区**无** `0` 值呈现（不得把未定读成 0） |
| C11 | token：HTML 无 `#hex`／`rgb(`／`hsl(`；HTML **不**引用 `--raw-*`（只准语义 token）；HTML 内联标记区与 `design-tokens.css` 标记区**逐字节相等**；`design-tokens.css` 每条声明都形如 `--name: value` |
| C12 | 单文件零依赖：无 `<script src=`／`<link rel="stylesheet"`／`http(s)://` 外链／`import …from '` 第三方 |

**负控制（必须真报错；`--nc` 子命令，改坏在内存/临时副本上，不动交付物）**：至少 6 条，各须使对应检查 **FAIL**——
`nc1` 加第 6 条写入口 `POST /admin/purge`（C5 红）；`nc2` 把空态「未定」改成 `0`（C10 红）；`nc3` 往表达区塞 `low: 0.2`（C9 红）；`nc4` 页面塞 `#ff0000`（C11 红）；`nc5` 删掉 `p3-refusal-slot`（C2 红）；`nc6` 篡改拒绝句一字（C8 红）。
**负控制不红 ⇒ 该检查作废**，整支自检不得声称通过。

**证据（T1 汇报用，pwsh 在工作区根执行）**
```powershell
$root='C:\Users\lenovo\Documents\deepseek-harness\default-workspace'
$n='C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe'
foreach ($f in 'team/ui/p1p3-proto.html','team/ui/design-tokens.css','team/ui/p1p3-spec.md') {
  $p=Join-Path $root $f
  $ok=(Test-Path $p) -and ((Get-Item $p).Length -gt 0)
  $h=(Get-FileHash $p -Algorithm SHA256).Hash.ToLower().Substring(0,16)
  $b=(Get-Item $p).Length
  $l=(Get-Content $p).Count
  Write-Output ("{0} exists={1} sha256={2} bytes={3} lines={4}" -f $f,$ok,$h,$b,$l)
}
& $n '_tmp/ui-p1p3-build/check.mjs'
```
通过线：三行 `exists=True` 且 `bytes>0`；`check.mjs` 末行 `RESULT pass`、exit 0；`--nc` 输出 6 条全 `red`。

**禁止**：写任何 `app/**`；改 `team/*.md`（除三件产出）；改 `team/env-deps.md`；建 `dist`；新引第三方依赖；动 `model`／`execution`；把产出标成「完成／验收通过」。

### T2 · ui-p1p3-accept（verifier，blockedBy = T1）

**目标**：`team/ui/review-p1p3.md`《UI 审核报告》。

**必须做**
1. **逐控件核对**：6 行逐条对 `team/spec-ui-plan.md` §2（语义／何时出现／何时可点／点了会怎样／显示什么数据）＋ §3 硬边界四条（B1–B4）。
2. **独立机检**：自己写 `_tmp/ui-p1p3-review/verify.mjs`（**不得**调用、**不得** import T1 的 `check.mjs`），覆盖 V1–V10（对应 C1–C12 的**独立实现**，允许更严）：

| id | 断言（独立实现） |
|---|---|
| V1 | 三件在位非空；`review` 报告自证 sha256[0:16] **检前/检后各一次**且相等（被检件未被动过） |
| V2 | `data-control-id` 恰 6；计划外可点控件 0（同 C3 口径） |
| V3 | 写入口：源恰 5；页面发射 `POST` 恰 1＝`/turn`；页面**不含**其余 4 条路径；P1 屏 0 `POST` |
| V4 | 占位**恰 2**（`ph-p2`／`ph-p8`）；**不因缺 P3→P4 占位而扣分**（依据 §3 D2） |
| V5 | 六态×2 屏齐全；被拒态**非静默**（有可见文字）；禁用态**保留可见**且有旁注 |
| V6 | 越界位：默认/空/加载无任何文字（不含占位话术如「暂无」「—」）；有拒绝时文字**逐字**＝源码 `REFUSAL_ONE_SENTENCE`（运行时抽取比对） |
| V7 | 表达区：无 `low`/`high`、无区间字面、数字 token ∈`[0,1]`；未定分支存在且非 0；称呼按三选一文字呈现（依 D3） |
| V8 | token：HTML 无直接色值；只引语义 token；内联标记区＝`design-tokens.css` 标记区；tokens 件无布局属性 |
| V9 | 零第三方：无外链、无 `<script src`、无第三方 import |
| V10 | 负控制：verifier **自己**的 3 条以上负控制（不得复用 T1 的）必须真 FAIL（如把 `p1-continue` 删掉、把拒绝句改一字、塞 `rgb(`） |

3. **三态结论**：`通过／不通过／无法判定`——**逐控件**给，不合并成一个总分。遇 §4 E1／E2／E3 相关点位判**无法判定**并写明「已上报 Lead」，**不得默认通过**，**不得判不通过**。
4. **美术（配色／排版／动效）不进结论**：报告须有一节写「本节不评」。
5. 报告形态：每单三行式读数（报告路径＋sha256[0:16]＋字节/行数；关键读数＝控件数／写入口数／六态覆盖／负控制红数；残留与无法判定项）。

**禁止**：改 T1 的三件（发现缺陷只登记，不回写）；调用 T1 的自检脚本；跑 `app/selfcheck/*`（会写 `app/reports/**`，见 D8）；跑 `check-all`；建 `dist`；把「结构跑通」写成「验收通过」；把任何产出标成「完成」。

**证据（T2 汇报用）**
```powershell
$root='C:\Users\lenovo\Documents\deepseek-harness\default-workspace'
$n='C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe'
$p=Join-Path $root 'team/ui/review-p1p3.md'
Write-Output ("review exists={0} bytes={1}" -f (Test-Path $p),(Get-Item $p).Length)
& $n '_tmp/ui-p1p3-review/verify.mjs'
```
通过线：`exists=True`、`bytes>0`、`verify.mjs` exit 0 且含 `NC red=3`（或以上）与三态结论小节。

---

## 6 · 整合顺序与并行安全

1. **T1 先跑**（无 blockedBy），产三件。
2. **T2 后跑**（blockedBy＝T1，真依赖：读的正是 T1 的三件）。
3. 写域**互不重叠**：T1＝3 件＋`_tmp/ui-p1p3-build/**`；T2＝`review-p1p3.md`＋`_tmp/ui-p1p3-review/**`。唯一共享的是**目录** `team/ui/` 与 `_tmp/`，两者都必须以「已存在则跳过」方式创建（幂等）。
4. 本件（架构计划）只写 `PLAN-run-mvbvevvc-tt7p.md`，不碰上述任何路径。
5. 终判归人；本 DAG 不含「标完成」动作。

---

## 7 · 风险登记

| # | 风险 | 处置 |
|---|---|---|
| R1 | E3（A1 vs 计划:31）若被复核方按「计划优先」读，会误判不通过 | 已在 §4 写死：只登记、不判不通过 |
| R2 | E2（句长区间/称呼选择器）被判「六维不是 0–1」 | D3 已给可同时满足两条的呈现（区间条不印端点／称呼文字） |
| R3 | E1（拒绝传输未载）被判「被拒态造假」 | 交件单须显式标「模拟输入，真实路径未载」 |
| R4 | 自检与交付物漂移（HTML 内联 token 副本 vs `design-tokens.css`） | C11 逐字节相等 + 负控制 |
| R5 | 复核方若跑 `app/selfcheck/*` 会写 `app/**`，违反硬约束 2 并污染工作区 | D8 明令禁止；只允许自带脚本 |
| R6 | 新增 `team/ui/p1p3-spec.md` 被 `check-citations.mjs` 扫到（会写 `app/reports`） | 不跑该器；spec 引用写法按 D8 |
| R7 | 行号漂移（handoff 写 L100、实为 L112） | 一律引**符号名**，行号只作辅助 |
| R8 | 「打样仪器」被误判为计划外可点控件 | D6：`data-harness="1"` 分离，V2 按此口径 |
| R9 | 本轮范围外（P2/P4/P5–P9）被顺手实现 | 占位仅 2 处；出现任何其它屏内容即判计划外控件 |
| R10 | 美术被写进验收线 | T2 报告固定一节「本节不评」 |

---

## 8 · 本件不做什么

不写实现代码；不裁定 E1／E2／E3（上报 Lead）；不改 `app/**`、`team/*.md`、`team/env-deps.md`；不建 `dist`；不把任何产出标成「完成／验收通过」；不跑 `app/selfcheck/*`。
