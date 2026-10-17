# PLAN · run-mvbvvijv-yrqe —— UI 打样·P1 首次打开＋P3 对话（第 2 轮，拆 6 小单）

**角色**：架构·规划（本件只定边界、写域、验收标准与整合顺序；**不写实现代码**、**不裁定口径冲突**）。
**工作区根**：`C:\Users\lenovo\Documents\deepseek-harness\default-workspace`（下列相对路径均以此为准）。
**基件**：`PLAN-run-mvbvevvc-tt7p.md`（257 行；sha256[0:16]＝`276350c722f62a9d`，本次实读）。本件**取代**其判据与任务划分，**保留**其已核事实；两者冲突时**以本件为准**。
**语言**：中文。

---

## 0 · 复核结论：提案成立，但 5 处必修

| # | 问题（本次实读发现） | 处置 |
|---|---|---|
| 1 | **Lead 改写的 C6 带进两个新洞**：C6 要求**每屏**有「禁用」（`aria-disabled="true"` 控件）与「被拒」（资产原句可见），而 `team/spec-ui-plan.md` §2 · P1 三行**均恒可点**、且本轮**P1 屏 0 个 POST**（不产生拒绝） | §4 **E4／E5**：给默认口径 ＋ 标「已上报」，**不自裁** |
| 2 | **C2／C3／C4／C5／C7／C9 六条在不同读法下可红可绿**（例：`data-control-id` 按「出现次数」还是「取值集合」；`占位恰 2` 按「元素数」还是「id 集合」；「页面发射 POST 恰 1」在没有 fetch 的单文件原型里指什么） | §2 **判定模型 M** ＋ §3 **读法 R1–R8** 先钉死；**T4 与 T6 必须用同一读法**，否则互相判红 |
| 3 | **T2／T3 写同一文件**（`team/ui/p1p3-proto.html`） | 硬串行：T3 `blockedBy` T2；T3 只做**定点插入**，改后自证 P1 区与 token 块**逐字节未变** |
| 4 | **提案未给 blockedBy**；T4 的 C1 依赖「三件齐」 | §5 给全 6 条依赖；T4 `blockedBy` T1,T2,T3,T5 |
| 5 | **T6 与 T4 的并行性未被判断** | T6 与 T4 **可并行**（写域不重叠；T6 禁 import T4 脚本）⇒ 串行链压到 5 步 |

**结论**：6 小单的切法**正确**（每单一个文件，末单只读）；采纳，只补依赖、判据读法与两处上报。

---

## 1 · 实读校正（提案假设 vs 盘上实况；均为本次实读）

| # | 提案说法 | 实读（位点） | 对执行的影响 |
|---|---|---|---|
| F1 | 拒绝原句以源码为准 | `app/src/core/protection/refusal-visibility.ts`:46 ＝ `'用户的消息被世界拒绝了。'`（**无「将」字**） | C8 必须**运行时抽字面量**比对，禁手抄 |
| F2 | `RefusalNotice` 形状 | 同件`:93–104`：`{refused, userText, signal, carrier, oneSentence}` | E1 的模拟输入按此五字段 |
| F3 | 六维＝区间1＋标量4＋选择器1 | `app/src/core/expression-dimensions.ts`:80–92（`:85` `kind:'interval'`；`:91` `kind:'selector'`）；称呼取值`:49` `['默认','直呼','防御式']` | §4 E2 默认口径（句长画条不印端点／称呼出文字） |
| F4 | `label` 带编号前缀 | `app/src/core/shell/presentation.ts`:24–30（`line.split('=')[0]` ⇒ `"1 句长"`） | 呈现去编号、保留键名逐字 |
| F5 | `expression` 恒有值 | `app/src/adapters/ui-api.ts`:176 恒为 `presentExpression(OBSERVATION_PROFILE)`；常量见 `app/src/core/plugin/host.ts`:34–41 | 「未定」分支按**防御性**保留，**不得**声称端点会回 `null` |
| F6 | `/turn` 前置与返回 | `ui-api.ts`:330 `尚未写档案`／`:333` `body.sentence 必填`／`:337–340` `body.deadlineEpochSeconds 必填(绝对截止时刻由宿主给;不发明默认值)`；`:351` 只回 `response`＋`injectionKeys` | mock 逐字回这三句；成功只呈现 `result.response` |
| F7 | 墙钟先例 | `app/src/adapters/ui-api-mobile-boot.ts`:47 `Math.floor(Date.now() / 1000)` | 照抄；不设预算常数、不加秒数 |
| F8 | 信封四码 | `app/src/adapters/local-service.ts`：成功`:198` `{code:'ok', result}`；400`:185` `bad-json`；401`:168` `unauthenticated`；404`:174` `no-such-endpoint`＋`未暴露的路径:<path>`；500`:203` `refusalCodeOf(...)`＋`error.message` | mock 照此五形 |
| F9 | 写入口恰 5 条 | `app/src/adapters/ui-api.ts`:112 `WRITE_ACTIONS` ＝ archive／compile／confirm／restart／turn | 只引**符号名**，不引行号 |
| F10 | `GET /plugins` 形状 | `ui-api.ts`:185 `{note, list, loadCount}` | P1 第三行的数据源 |
| F11 | 禁跑既有自检器 | `app/selfcheck/check-citations.mjs`:10 与`:226` **写** `app/reports/citation-audit.md`；`:30` 扫 `team/**/*.md` | 全程禁跑 `app/selfcheck/*`；`team/ui/*.md` 不得用「`件.md`:NN「引文」」三元组 |
| F12 | 目录现状 | `team/ui` **不存在**（T1 创建）；`_tmp/ui-p1p3-build`、`_tmp/ui-p1p3-review` **不存在**；`$n` 存在且 `node=v24.21.0` | 三个目录均须**幂等创建** |

---

## 2 · 判定模型 M（**先钉死「怎么算」，再让谁写脚本**）

> 目的：让 C1–C12 在**无浏览器、无第三方依赖**下可判定，且 T4（自检）与 T6（独立复核）读同一套「算得出/算不出」的口径。**M 不是实现**，是可测形态的最小约束。

| # | 钉死项 | 硬形状 |
|---|---|---|
| M1 | 屏标记 | `<body>` 内两对注释：`<!-- @screen:p1 begin -->`…`<!-- @screen:p1 end -->`、`<!-- @screen:p3 begin -->`…`<!-- @screen:p3 end -->`。**per-screen 断言（C3 的 P1 段、C5 的 P1 段、C6、C7）只在对应标记区内取样** |
| M2 | 两屏 × 六态板 | 每屏 6 块：`<section class="board" data-screen="p1" data-state="default|empty|loading|error|refused|disabled">`（P3 同，`data-screen="p3"`）。板内是该态的可见内容。`id` **只写在 默认 板**；其余板的同族元素用 `data-part="<控件id>"` 指回 |
| M3 | 控件标识 | `data-control-id` 加在控件**根容器**上；同族内部可点元素（如 P3 的提交按钮）放该容器**子树内**，**不另带** `data-control-id` |
| M4 | 占位 | `data-placeholder="ph-p2"` ／ `"ph-p8"`，文案形如「该页本轮未打样」；元素**不可点**（不得是 `button`／`a`／`[onclick]`／`[role=button]`） |
| M5 | 页内模拟服务 | 单一 `<script>` 放在**两屏标记区之外**，只按字符串键分派（`register(key, fn)`／`call(key, body)`）；**路由键注册在各自屏的标记区内**。⇒ 全文 `POST` 只出现在 P3 区那一个键里 |
| M6 | 信封 | `call()` 返回 `{status, body}`；成功 `body={code:'ok', result}`；失败 `body={code, reason}`，码集照 §1 F8 |
| M7 | token 块 | 块＝从 `/* @tokens-begin */` 行到 `/* @tokens-end */` 行（**含两端**）；`design-tokens.css` 全文**就是**这个块（块外 0 行）；HTML 内联块与之**逐字节相等** |
| M8 | 拒绝句 | 常量 `REFUSAL_ONE_SENTENCE` 1 处（供 mock 的 `RefusalNotice` 模拟值用，**非死代码**）；静态呈现 1 处（P3 被拒板的槽内，见 E5 对 P1 被拒板的处置） |

---

## 3 · 判据读法 R1–R8（T4 与 T6 **必须同读**；实现各自独立）

| # | 覆盖判据 | 读法（写死） |
|---|---|---|
| R1 | C2 | `data-control-id` 的**取值集合**恰＝`{p1-create-role, p1-continue, p1-plugins, p3-turn-input, p3-expression, p3-refusal-slot}`；**同族子树内重复不计次数**；出现第 7 个取值即红 |
| R2 | C3 | 判定域＝**不在任一 `[data-control-id]` 子树内**的可点元素（`button`／`a`／`[onclick]`／`[role=button]`）；这些**必**带 `data-harness="1"`，否则红 |
| R3 | C4 | 占位按 **`data-placeholder` 取值集合**＝`{ph-p2, ph-p8}` 判；每块 P1 板各含这两处；第三个取值（如 `ph-p3`／`ph-p4`）即红。P4 相关可点元素＝0（可点元素的文本／`aria-label` 不得含 `P4`／`她的一天`／`日程`／`侧栏`） |
| R4 | C5 | 五条全过才算过：**C5a** `WRITE_ACTIONS` 字面量解析出**恰 5** 条且均以 `POST /` 起头；**C5b** 全文 `POST` 出现**恰 1** 次，其所在字符串恰为 `POST /turn`，且落在 P3 标记区内；**C5c** 全文 `/turn` 出现**恰 1** 次；**C5d** 4 条禁串（`/init/archive`／`/init/compile`／`/init/confirm`／`/init/restart`）各 0 次；**C5e** P1 标记区内 `POST` 0 次 |
| R5 | C6 | 逐态断言落在**该态板子树**的文本（去标签后的 `textContent`）上：**被拒**＝槽文本逐字＝源码句（P1 被拒板同句，见 E5）；**禁用**＝板内存在 `aria-disabled="true"` 的元素，且其**同板内最近旁注元素**文本非空；**错误**＝出现 `code:` 或 `reason:` 形态，或 `no-such-endpoint`／`handler-failed`／`未暴露的路径:`；**空**＝含「未定」且该板**无 `0` 数字 token**；**加载**＝含 `aria-busy="true"` 或「加载中」，且不含 {`随时间`,`时间线`,`历史回看`,`变化中`}；**默认**＝上述五类痕迹**一个都不出现**（含「未定」） |
| R6 | C7 | 默认板用 `#p3-refusal-slot`，空／加载板用 `[data-part="p3-refusal-slot"]`；三者文本 `===''`；被拒板槽文本逐字＝源码句；槽的 CSS 规则**含 `min-height`**、**不含 `display:none`**；板级隐藏只许用 `hidden` 属性 |
| R7 | C9／C10 | 数字只在**文本节点**上取（不解析 `style=` 属性里的数值）；表达区＝`[data-control-id="p3-expression"]` 子树；C9 禁 {`low`,`high`,`[`,`]`} 且数字 token ∈`[0,1]`；C10 空板含「未定」且表达区无 `0` 值呈现 |
| R8 | C11 | 正则 `#[0-9a-fA-F]{3,8}\b`、`rgba?\(`、`hsla?\(` **只允许出现在 token 块内**，块外 0 处；HTML **块外**不得出现 `--raw-`；两文件 token 块逐字节相等；`design-tokens.css` 里形如 `name: value` 的声明其 `name` 必以 `--` 起头（**不得有布局属性声明**） |

**读法与责任的边界**：R1–R8 是**契约读法**，不是实现；T4／T6 怎么写代码各自决定。**若 T6 认为某条读法本身有误 ⇒ 记「无法判定」并写明缺什么、谁补，不判「不通过」**（读法归本件与 Lead，不归复核方）。

---

## 4 · 上报 Lead：口径缺口 E1–E5（本件不裁定，只给默认口径以免阻塞）

**E1（真缺口·承上轮）「越界提示位」的拒绝传输路径未载。**
`POST /turn` 返回体只有 `response`＋`injectionKeys`（`ui-api.ts`:351）⇒ 界面「从哪里拿到 `refused=true`」**无契约**。
**默认口径**：被拒态由**原型仪器**模拟一次，输入取 `RefusalNotice` 形状的模拟值 `{refused:true, userText, signal, carrier, oneSentence}`（形状据 `refusal-visibility.ts`:93–104）；交件单**显式标注「真实传输路径未载（待裁）」**。**不得**新增写入口、**不得**发明 HTTP 码。

**E2（口径与实现不符·承上轮）「六维刻度 0–1」。** 四个标量按 0–1；**句长画成 0–1 轴上的区间条、不打印端点数字**；**称呼出文字**（默认／直呼／防御式），**不画刻度**；`label` 去编号、键名逐字。

**E3（口径冲突·承上轮）A1 与计划 §2「继续」行。** `team/spec-ui-answers.md` A1 与 `team/spec-ui-plan.md` §2「继续」行的「何时出现」直接冲突；**默认口径**按更具体的 **A1**：P1 默认态（未建角色）两个入口都摆；「已建角色」作为 P1 的另一呈现态登记（**不新增控件**）。

**E4（本次新发现·来自 Lead 改写的 C6）P1 的「禁用」态无合法载体。**
`team/spec-ui-plan.md` §2 · P1 三行**均恒可点**（「何时可点」列），⇒ P1 产品面**不存在**禁用控件；而 C6 要求每屏「存在 `aria-disabled="true"` 的控件且旁注非空」。
**默认口径**：P1 的 `disabled` 板内，把 `p1-continue` 的**副本**标 `aria-disabled="true"`，旁注逐字写「禁用态演示：计划要求本行恒可点；产品默认板不置灰」。**默认板保持恒可点**（契约不变）。**登记「E4 已上报（待 Lead 裁）」**。

**E5（本次新发现·同上）P1 的「被拒」态与「P1 屏 0 个 POST」冲突。**
P1 不发射任何写入 ⇒ 本屏不可能产生拒绝；而 C6 要求每屏被拒态「资产原句可见」。
**默认口径**：P1 的 `refused` 板内放**同一句资产原句**作**不可点纯文本**（无控件、无 POST），旁注逐字写「P1 本轮不发任何写入，故不产生拒绝；按六态口径登记本态」。**登记「E5 已上报（待 Lead 裁）」**。

**复核方处置**：E1–E5 相关点位一律记「无法判定（已上报）」，**不判不通过**；E4／E5 若被按「计划原句优先」读，同样只登记。

---

## 5 · 任务 DAG（6 单；写域互不重叠；唯一重叠已串行化）

```
T1 tokens ──▶ T2 shell+P1 ──▶ T3 P3(同文件·定点插入) ──┬──▶ T5 交件单 ──┬──▶ T4 自检
                                                        │                └──▶ T6 复核   (T4 ∥ T6)
                                                        └── (T5 读最终 HTML)
```

| 任务 | agent | 写域（**只这些**） | blockedBy | 产出 |
|---|---|---|---|---|
| T1 ui-t1-tokens | builder | `team/ui/design-tokens.css`（＋幂等建 `team/ui/`） | 无 | token 件 |
| T2 ui-t2-shell-p1 | builder | `team/ui/p1p3-proto.html` | T1 | 壳＋仪器条＋P1 六态板＋2 占位＋`#p3-mount` 空容器 |
| T3 ui-t3-p3 | builder | `team/ui/p1p3-proto.html`（**只插 `#p3-mount` 内**） | T2 | P3 六态板＋唯一 `POST /turn` |
| T5 ui-t5-spec | builder | `team/ui/p1p3-spec.md` | T3 | 交件单 |
| T4 ui-t4-selfcheck | builder | `_tmp/ui-p1p3-build/check.mjs`（＋临时副本同目录） | T1,T2,T3,T5 | C1–C12＋≥7 负控制 |
| T6 ui-t6-accept | verifier | `team/ui/review-p1p3.md`、`_tmp/ui-p1p3-review/verify.mjs` | T1,T2,T3,T5 | 《UI 审核报告》 |

**并行安全**：T4 只写 `_tmp/ui-p1p3-build/**`，T6 只写 `_tmp/ui-p1p3-review/**`，两者对 `team/ui/**` **只读**，可在 T5 结束后**同时启动**。T2／T3 **严禁并行**（同一文件）。

---

## 6 · 逐任务卡

### T1 · ui-t1-tokens（builder）｜写域 `team/ui/design-tokens.css`

**必须做**：单文件，全文**就是** token 块（M7）。两层：原始值 `--raw-*` → 语义值 `--bg`／`--panel`／`--line`／`--ink`／`--dim`／`--accent`／`--ok`／`--warn`／`--danger`；尺度 `--fs-*`／`--sp-*`／`--r-*`／`--dur`／`--ease`。**只含 `--*` 声明**，无任何布局属性声明；中性占位（单色系＋一个强调色），不做装饰。

**禁止**：写 HTML／`.md`／脚本；改动任何 `app/**`；引第三方。
**验收（R8）**：块标记各 1；非 `--` 声明 0 条；块外 0 行。
**证据**（工作区根，pwsh）：
```powershell
$p='C:\Users\lenovo\Documents\deepseek-harness\default-workspace\team\ui\design-tokens.css'
$c=Get-Content -Raw $p
Write-Output ("bytes={0} begin={1} end={2} noncustom={3}" -f (Get-Item $p).Length,([regex]::Matches($c,'@tokens-begin').Count),([regex]::Matches($c,'@tokens-end').Count),([regex]::Matches($c,'(?m)^\s*(?!-)[A-Za-z_-]+\s*:').Count))
```
通过线：`bytes>0`／`begin=1`／`end=1`／`noncustom=0`。

### T2 · ui-t2-shell-p1（builder）｜写域 `team/ui/p1p3-proto.html`

**必须做（只做到这些）**：
1. 壳：单文件、零外链、零第三方（C12）；内联 token 块与 T1 文件**逐字节相等**（M7）。
2. 仪器条（**产品面之外**，一律 `data-harness="1"`）：屏切换（P1／P3）、六态切换（选中屏的 6 态）、标注开关（只改 `title`／属性或独立标注层，**不得插入产品可见文案**）。
3. **完整 P1**：M1 屏标记；M2 六态板 6 块；三控件 `p1-create-role`／`p1-continue`／`p1-plugins`（默认板**恒可点**）；M4 占位 2 处（`ph-p2`／`ph-p8`）；E4／E5 两块板的默认口径内容。
4. `<div id="p3-mount"></div>` 空容器（**不写 P3 内容**）。
5. M5 模拟服务骨架（键分派，**路径无关**）＋ P1 区注册 `'GET /plugins'`；信封照 M6。

**禁止**：P3 任何内容（`/present/self`、`/turn`、表达区、拒绝槽）；**全文 0 个 `POST`、0 个 `/turn`**；4 条禁串；`<svg>`（含 `xmlns="http://…"`，会撞 C12）；`http(s)://`；`<script src=`／`<link rel="stylesheet"`；布局/色值写死（一律 `var(--…)`）。
**验收**：`data-control-id` 取值集合＝3 个 `p1-*`；六态板 6；占位集合＝`{ph-p2,ph-p8}`；token 块与 T1 块相等；`POST`=0；`/turn`=0；禁串各 0。
**证据**（本件已用合成样本实测可跑）：
```powershell
$p='C:\Users\lenovo\Documents\deepseek-harness\default-workspace\team\ui\p1p3-proto.html'
$h=Get-Content -Raw $p
$ctl=(([regex]::Matches($h,'data-control-id="([^"]+)"')|ForEach-Object{$_.Groups[1].Value}|Sort-Object -Unique) -join ',')
$ph=(([regex]::Matches($h,'data-placeholder="([^"]+)"')|ForEach-Object{$_.Groups[1].Value}|Sort-Object -Unique) -join ',')
Write-Output ("bytes={0} boards={1} ctl={2} ph={3} POST={4} turn={5} svg={6} http={7}" -f (Get-Item $p).Length,([regex]::Matches($h,'data-state="')).Count,$ctl,$ph,([regex]::Matches($h,'\bPOST\b')).Count,([regex]::Matches($h,'/turn')).Count,([regex]::Matches($h,'<svg')).Count,([regex]::Matches($h,'https?://')).Count)
```
通过线：`boards=6`／`ctl=p1-continue,p1-create-role,p1-plugins`／`ph=ph-p2,ph-p8`／`POST=0`／`turn=0`／`svg=0`／`http=0`。

### T3 · ui-t3-p3（builder）｜写域 `team/ui/p1p3-proto.html`（**定点插入**）

**必须做**：只在 `#p3-mount` 内追加 P3；**不动** P1 区、**不动** token 块、**不动**仪器条（态按钮 T2 已建好）。
1. M1 `@screen:p3` 标记；M2 六态板 6 块。
2. `p3-turn-input`（**恒可输入**；提交＝**唯一** `POST /turn`，`deadlineEpochSeconds` 用 `Math.floor(Date.now()/1000)`；成功**只呈现** `result.response`；失败呈现 `body.code`＋`body.reason`；**提交按钮在控件子树内、不另带 `data-control-id`**）。
3. `p3-expression`（**不可点**）：四标量 0–1；句长＝区间条**不印端点数字**；称呼＝文字；label 去编号、键名逐字；**不得**呈现时间线。
4. `p3-refusal-slot`（**不可点**、恒留位、默认/空/加载三板文本为空、`min-height` 预留、**不得** `display:none`、不预置文案）。
5. E1 模拟值（`RefusalNotice` 五字段）＋被拒板呈现；P3 区注册 `'GET /present/self'`、`'POST /turn'`；E4 口径的禁用板（P3 用**提交动作**禁用，旁注用既有串 `先写一句`）。
6. **P3 屏 0 个通向 P4 的可点元素**。

**禁止**：改 P1 区／token 块／仪器条；写第二份 token 块；出现第二个 `POST`；md／脚本文件。
**改前改后自证（必做）**：进入时记 P1 区与 token 块的 sha256[0:16]，改完重算**必须相等**。
**证据**：
```powershell
$p='C:\Users\lenovo\Documents\deepseek-harness\default-workspace\team\ui\p1p3-proto.html'
$h=Get-Content -Raw $p
$p1=[regex]::Match($h,'(?s)<!-- @screen:p1 begin -->.*?<!-- @screen:p1 end -->').Value
$p3=[regex]::Match($h,'(?s)<!-- @screen:p3 begin -->.*?<!-- @screen:p3 end -->').Value
$ctl=(([regex]::Matches($h,'data-control-id="([^"]+)"')|ForEach-Object{$_.Groups[1].Value}|Sort-Object -Unique) -join ',')
Write-Output ("bytes={0} POST_all={1} POST_p1={2} POST_p3={3} turn_all={4} ctl={5} boards_p3={6} slot={7} minh={8}" -f (Get-Item $p).Length,([regex]::Matches($h,'\bPOST\b')).Count,([regex]::Matches($p1,'\bPOST\b')).Count,([regex]::Matches($p3,'\bPOST\b')).Count,([regex]::Matches($h,'/turn')).Count,$ctl,([regex]::Matches($p3,'data-state="')).Count,([regex]::Matches($h,'(?<![-A-Za-z])id="p3-refusal-slot"')).Count,([regex]::Matches($h,'min-height')).Count)
```
**注意**：`slot` 必须用带负向后顾的写法 `(?<![-A-Za-z])id="p3-refusal-slot"`；裸写 `id="p3-refusal-slot"` 会同时命中 `data-control-id="p3-refusal-slot"`（本件实测：裸写得 2，正确得 1）。
通过线：`POST_all=1`／`POST_p1=0`／`POST_p3=1`／`turn_all=1`／`ctl` 恰 6 个既定 id／`boards_p3=6`／`slot=1`／`minh>=1`；且 P1 区与 token 块 sha256 改前＝改后。

### T5 · ui-t5-spec（builder）｜写域 `team/ui/p1p3-spec.md`

**必须做**（四节齐＋一节）：
1. 六态清单（P1／P3 逐态：何时出现／看到什么／哪些控件不可点）。
2. 可点区域标注（控件 id → 点了会怎样 → 契约里的哪一行，用「§2 · P1「继续」行」这种**无行号-引文三元组**写法）。
3. 控件对照表（`控件 id｜所在屏｜契约里的行｜备注`）。
4. token 表说明（哪几行可调、影响什么）。
5. 「已上报口径（本轮默认口径）」：E1／E2／E3／E4／E5 各 2 行，逐条写「已上报 Lead」。

**禁止**：写 HTML／脚本；改任何其它 `team/*.md`；改 `team/env-deps.md`；枚举 4 条 `init` 写路径（免与 C5 撞车）；**不得**使用 `` `件.md`:NN「引文」 `` 形态（会被 `check-citations.mjs`:30 扫到判「无法判定」）；**不得**写「完成／验收通过」。
**证据**：
```powershell
$p='C:\Users\lenovo\Documents\deepseek-harness\default-workspace\team\ui\p1p3-spec.md'
$m=Get-Content -Raw $p
Write-Output ("bytes={0} h={1} triad={2} E={3}" -f (Get-Item $p).Length,([regex]::Matches($m,'(?m)^#{2,3} ')).Count,([regex]::Matches($m,'`[^`]*\.md`:\d+「')).Count,([regex]::Matches($m,'E[1-5]')).Count)
```
通过线：`bytes>0`／`h>=5`／`triad=0`／`E>=5`。

### T4 · ui-t4-selfcheck（builder）｜写域 `_tmp/ui-p1p3-build/check.mjs`

**必须做**：实现 C1–C12（**C6／C11 用改写版**，读法按 §3 R1–R8）；`--nc` 子命令跑 **≥7** 条负控制（**只在内存或 `_tmp/ui-p1p3-build/**` 的临时副本上变异，绝不动交付物**）；末行输出 `RESULT pass|fail` ＋ 红数。
**C1 的三件**＝`team/ui/design-tokens.css`、`team/ui/p1p3-proto.html`、`team/ui/p1p3-spec.md`。
**负控制（7 条，全部须真红）**：①塞第 6 条写入口（C5 红）；②把空态「未定」改成 `0`（C10 红）；③往表达区塞 `low: 0.2`（C9 红）；④标记区外塞 `#ff0000`（C11 红）；⑤删掉 `p3-refusal-slot`（C2／C7 红）；⑥篡改拒绝句一字（C8 红）；⑦**六态假装**：删掉被拒态那句原文、只留 `data-state` 标签（C6 红）。
**纪律**：负控制不红 ⇒ 该检查**作废**，整支自检**不得**声称通过；只用 `node:fs`／`node:path`；**不得**改 `team/ui/**`；**不得**跑 `app/selfcheck/*`。
**证据**：
```powershell
$n='C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe'
Set-Location 'C:\Users\lenovo\Documents\deepseek-harness\default-workspace'
& $n '_tmp/ui-p1p3-build/check.mjs'; Write-Output ("exit=$LASTEXITCODE")
& $n '_tmp/ui-p1p3-build/check.mjs' --nc; Write-Output ("exit=${LASTEXITCODE}")
```
通过线：两条均 `exit=0`；首条末行 `RESULT pass`；次条红数 `>=7`。

### T6 · ui-t6-accept（verifier）｜写域 `team/ui/review-p1p3.md`、`_tmp/ui-p1p3-review/verify.mjs`

**必须做**：
1. 逐控件核 6 行对 `team/spec-ui-plan.md` §2 与 §3 硬边界（B1–B4）。
2. **独立实现**判据（覆盖 C1–C12，读法按 §3 R1–R8）：**不得**调用、**不得** import T4 的 `check.mjs`。
3. **自拟坏样本**（**不许照抄** C 表那 7 条）：至少 1 个**自己造**的坏样本必须**真红**，并写明它证明这套判据抓得住什么。
4. **指纹自证**：被检三件 sha256[0:16] **检前／检后各一次**且相等。
5. **三态结论**（通过／不通过／**无法判定**）：逐控件给；E1–E5 点位记「无法判定＋缺什么＋谁补」；**不得默认通过**。
6. **美术一节只写「本节不评」**。

**禁止**：改 `team/ui/**` 任何文件（发现缺陷只登记）；跑 `app/selfcheck/*`；跑 `check-all`；建 `dist`；把「结构跑通」写成「验收通过」。
**证据**：
```powershell
$root='C:\Users\lenovo\Documents\deepseek-harness\default-workspace'
$n='C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe'
$p=Join-Path $root 'team/ui/review-p1p3.md'
Write-Output ("review bytes={0}" -f (Get-Item $p).Length)
Set-Location $root; & $n '_tmp/ui-p1p3-review/verify.mjs'; Write-Output ("exit=$LASTEXITCODE")
```
通过线：`bytes>0`；`exit=0`；报告含「无法判定」小节与「本节不评」。

---

## 7 · 整合顺序与并行安全

1. **T1** → **T2** → **T3**（同一文件，硬串行）→ **T5** → {**T4** ∥ **T6**}。
2. 写域：T1／T2／T3／T5 在 `team/ui/` 下**各占一个文件**；T4／T6 各占 `_tmp/` 下一个**专属子目录**。**唯一重叠＝`p1p3-proto.html`，已用 blockedBy 串行化**。
3. `team/ui/`、`_tmp/ui-p1p3-build/`、`_tmp/ui-p1p3-review/` 三目录**均须幂等创建**（已存在则跳过）。
4. 本件只写 `PLAN-run-mvbvvijv-yrqe.md`，不碰上述任何路径。
5. 终判归人；本 DAG **不含**「标完成」动作，也不含修单——T4／T6 报出的缺陷由 Lead 决定是否补单。

---

## 8 · 风险登记

| # | 风险 | 处置 |
|---|---|---|
| R1 | E4／E5（C6 与「恒可点／P1 零 POST」相撞）被复核方按「计划原句优先」读 | §4 已写死默认口径与「只登记、不判不通过」；复核方按 R5 读 |
| R2 | 读法不一致导致 T4 与 T6 互判红 | §3 R1–R8 为**契约读法**；T6 有异议记「无法判定」 |
| R3 | T3 改文件时误伤 P1 区或 token 块 | T3 硬要求：改前改后 P1 区与 token 块 sha256[0:16] **必相等**；只用定点插入 |
| R4 | 内联 token 副本与 `design-tokens.css` 漂移 | C11 逐字节相等 ＋ 负控制④ |
| R5 | 单文件原型里「发射 POST」无 fetch 可查 | R4 的 C5b／C5c／C5e 用「字符串唯一性＋屏标记区间」判，可判定 |
| R6 | 六态被「只留标签」假装 | 负控制⑦＋R5 的逐态文本断言 |
| R7 | 第二轮再次因输出过大失败 | 每单只交**一个**文件；**不跑**全套自检（仅 T4）；汇报只三行、**不贴代码** |
| R8 | 误跑 `app/selfcheck/*` → 写 `app/reports/**` | 全线禁跑（§1 F11）；T5 的 `.md` 另按禁三元组写 |
| R9 | 顺手实现 P2／P4–P9 | 占位仅 2 处；P3 无 P4 入口；出现其它屏内容即红 |
| R10 | 美术被写进验收线 | T6 固定一节「本节不评」 |
| R11 | 行号漂移（`handoff` 仍写 L100，实为 `ui-api.ts`:112） | 一律引**符号名**，行号只作辅助 |
| R12 | T5 早于最终 HTML 写完而漂移 | T5 `blockedBy` T3；T6 另做 md↔HTML 一致性核对（id／六态数／占位数） |

---

## 9 · 本件不做什么

不写实现代码（M／R 是可测形态与读法，不是实现）；不裁定 E1–E5（上报 Lead）；不改 `app/**`、`team/*.md`、`team/env-deps.md`；不建 `dist`；不引第三方依赖；不跑 `app/selfcheck/*`；不把任何产出标成「完成／验收通过」；不碰其他单的写域。
