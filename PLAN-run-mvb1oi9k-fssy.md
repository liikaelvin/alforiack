# PLAN-run-mvb1oi9k-fssy — 建角色屏（初始化）第 1 轮打样：契约基线 ＋ 原型交件 ＋ 独立复核

**性质**：架构 · 规划者对本轮提案的**复核与细化**（不是重写）。
**工作区根**：`C:\Users\lenovo\Documents\deepseek-harness\default-workspace`（下称 `<W>`）。
**本件写域**：仅 `<W>\PLAN-run-mvb1oi9k-fssy.md`。本件**不写实现代码、不碰 `app/**`、不碰 `team/ui/**`**（那属 t2／t3 写域）。
**证据口径**：本件所有行号均为**本次实读**（读盘时间＝本次会话；命令在 Windows 经 pwsh、工作区根执行）。

---

## 0 · 提案复核结论（先说结论）

提案**方向成立、可执行**，但有 **5 处事实性偏差**与 **3 处会致机检假阳/假阴的空洞**，必须按本件细化后才派单。
未发现「部分任务不可执行」的阻断项；`t1 → t2 → t3` 的依赖链是**真实**的（见 §2）。

### 0.1 已实读复核、**成立**的提案事实（不需改）

| 提案断言 | 实读证据 | 判定 |
|---|---|---|
| 写入口恰 5 条 | `app/src/adapters/ui-api.ts` L100 逐字 5 条 | 成立 |
| 建角色屏最多用 4 条（不含 `/turn`） | 同上；`/turn` handler L275／`turnHandler` L324 | 成立 |
| 握手是鉴权入口、不在 `WRITE_ACTIONS` | `app/src/adapters/local-service.ts` L155–L163 | 成立 |
| 四步顺序 | `app/src/core/compile/world.ts` L165 `INIT_STEP_LABELS`；L168–L170 `initStepMarker`；`team/spec-ui.md` L101 ＝ C7 | 成立 |
| 世界两维逐字 4+4 | `world.ts` L24 `['海洋性','内陆平原','高纬','山地']`／L27 `['城市','乡镇','孤居','府邸']` | 成立 |
| 三种拒绝码 | `world.ts` L135 | 成立 |
| 权威拒绝语在 L140，经 `ui-api.ts` L299 加前缀 | `world.ts` L140（含 `**` 记号）；`ui-api.ts` L299 | 成立 |
| 响应信封 4 个状态码行号 | `local-service.ts` L198／L185／L168（＋握手 L158）／L174／L203 | 成立 |
| `/init/archive` 缺 `blocks` ⇒ `body.blocks 必填` | `ui-api.ts` L243 | 成立 |
| `/init/compile` 无档案句与成功体 | L256；成功体 L261 | 成立 |
| `/init/confirm` 无档案句／成功体／先落盘再置时间 | L306；L312–L320；L308 注释 ＋ L310–L311 代码顺序 | 成立 |
| `/init/restart` 两态体 | L269／L272 | 成立 |
| `/init/radar` 路由与字段 | L201–L218；六组 L125；`position` 恒 `null` L211；`valueStatus` L214；`description` L216 | 成立 |
| `/init/world` 字段与「会话优先、其次盘上」 | `ui-api-world.ts` L46–L56；L23–L34 | 成立 |
| 世界表单构件／四步标题构件 | `ui-api-mobile-form.ts` L29–L49／L52–L55 | 成立 |
| 手机页 `POST /turn` 在「随便看（只读…）」段内（D-02） | `ui-api-mobile.ts` L144 标题；L151–L154 输入＋发送按钮 | 成立 |
| `env_desc` 采集但不提交（D-03） | `ui-api-mobile-form.ts` L44 textarea vs `ui-api-mobile.ts` L200–L206 只回 `{nature, civ}`；服务端**收**该字段 `ui-api.ts` L294 | 成立 |
| 两处拒绝语不一致（D-04） | `ui-api-mobile.ts` L217 vs `world.ts` L140 | 成立 |
| 「动力学」组恒空（D-05） | `ui-api.ts` L350–L357 `groupOf` 兜底；`param-ranges.ts` 表内 index 1–19／22–28 | 成立（t3 须自证表内 index 集合） |
| `InitSession.world` 可选、`ui-shell.ts` L97 未给（D-10） | `ui-api-world-types.ts` L29；`app/src/cli/ui-shell.ts` L97 逐字 `{ archive: null, compileFingerprint: null, confirmedAtEpochSeconds: null }` | 成立 |
| 界面四类名 | `team/spec-ui.md` §2.2；`app/src/cli/ui-surface-classes.ts` L29 | 成立（t1 须自行读行号，本件不代核） |
| 三件必读中的第 2、3 件存在 | `team/spec-ui-handoff.md`（76 行）、`team/spec-ui.md`（存在，L101＝C7） | 成立 |
| 草稿两份存在且待接手 | `team/ui/init-screen-spec.md`（18136 B／151 行）、`team/ui/init-screen-proto.html`（49279 B／894 行） | 成立 |
| HTML 有非法颜色 `#2f5madre` | `init-screen-proto.html` L87 逐字 `border-color:#2f5madre`；`^[0-9a-fA-F]{3,8}$` 匹配该串 ⇒ **false**（3 位以上十六进制里 `m`/`r` 非法） | 成立 |

### 0.2 提案中**必须修正**的偏差（本件已改，见 §3 各任务验收）

**A-1 检索口径的行号集合不完整、命中数不准。**
提案与现有草稿都写「命中 3 处且**全部**在 `team/dsh/ui-team-lead-prompt.md` 自身（L10／L16／L51）」。
本次实读（`Select-String`，扫 `team\*.md` ＋ `team\**\*.md`）：

```
team\dsh\ui-team-lead-prompt.md:10
team\dsh\ui-team-lead-prompt.md:16
team\dsh\ui-team-lead-prompt.md:51
team\ui\init-screen-spec.md:3
team\ui\init-screen-spec.md:8
team\ui\init-screen-spec.md:9
team\ui\init-screen-spec.md:11
team\ui\init-screen-spec.md:130
--- total --- 8
```

⇒ 真读数＝**8 处**，其中 **5 处在上轮草稿 `team/ui/init-screen-spec.md` 自身**（L3／L8／L9／L11／L130）。
**结论不变**（`team/spec-ui-plan.md` 正本仍不存在：全盘 `-Filter 'spec-ui-plan*'` 递归查 ⇒ **0 命中**），
但**「全部命中在提示词自身」这句是错的**，以该句为证会把「本件自述」误算成「外部依据」。
**修正**：t1 必须写**两段式**口径——① 扫 `team/**`（给出上表 8 处真读数）；② 全盘按文件名查正本（0 命中）。
同时必须**分别**标注：哪几处是**外部依据**（提示词 3 处），哪几处是**本轮自述**（草稿 5 处）。

**A-2 工作区根做全盘 grep 会失败（exit 2），检索必须收敛目录。**
实读：在工作区根跑内容检索 ⇒ `rg ... : 目录名称无效。 (os error 267)`，共报错 50 条，全部指向
`<W>\_tmp\gate-sweep\sb\*`。该目录**存在**（属性 `Directory`），但**内含 60+ 个 `Mode: l----`／`Attributes: Directory, ReparsePoint`** 的条目，
名字与工作区根条目同名（`AGENTS.md`、`team`、`app`…）⇒ 是**沙箱镜像/符号链接农场**，rg 递归撞上即整条命令 exit 2。
**危害**：若 t1/t3 用「工作区根全盘搜」做证据，命令会**整体失败**，而失败原因与被检事实无关。
**修正**：所有内容检索**显式限定目录**（本轮只用 `team`、`app`、`app/src`）；**禁止**对工作区根做无目录限定的内容检索。
`_tmp/` 全树（约 400 个子目录）**不属本轮任何任务的写域或读域**。

**A-3 `node` 不在 PATH。**
实读：`node --version` ⇒ `The term 'node' is not recognized as a name of a cmdlet...`（exit 1）。
可用解释器（`load_workspace_dependencies` 返回值 ＋ 实跑 `--version` ⇒ `v24.21.0`，exit 0）：
`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`。
**修正**：t2 的语法检查**不得写裸 `node`**；必须在脚本里**先解析解释器**（优先 `DSH` 运行时路径，回落 `Get-Command node`），解析不到就**如实报「无法执行」**、不得写「通过」。
旁注：`dependencies\node\node_modules` 下只有 `README.txt` ⇒ **无 tsc／无 html 校验器**，故「语法检查」只能是 `node --check` 级（见 §1 风险 R-4）。

**A-4 现有草稿的「偏差与待确认」只到 D-10，缺 D-11。**
实读：`team/ui/init-screen-spec.md` §5 表（L128–L139）**D-01…D-10 共 10 行**，**无 D-11**；
全件搜 `D-11` ⇒ 0 命中。提案要求「逐条处置 D-01～D-11」⇒ **当前交件单不满足**。
**修正**：t2 必须补齐 D-11 行（含 `**` 记号处置结论），t3 必须**逐条点名**核 D-01…D-11 是否 11 行齐。

**A-5 草稿自述的两处内部不一致。**
- 草稿 L9 写「命中 3 处，**全部**落在提示词自身」——与 A-1 真读数（8 处）不符。
- 草稿 L105／L106 引 `ui-shell-view.ts` L89／L100–L102 作为「只读查看与初始化步骤分段」「本屏不放退出按钮」的**同口径证据**；
  本次实读：L89 确为 `'<h2>随便看（只读；不是初始化步骤）</h2>'`，L100–L102 确为「不放退出按钮／只列既有写入口」段——**引用成立**，但同一文件 L99 标题写「退出／退潮（UI 动作，不是角色机制）」而 L100 说「本页不放退出按钮」
  ⇒ 这是**产品侧既有措辞**，**界面侧不得据此新增「退出」按钮**（硬规则 1）。t2 在交件单里须把这条写成边界，不得复述成设计依据。

### 0.3 提案中的**致假阳/假阴空洞**（必须补死，否则机检不可信）

**H-1 「雷达图区不含 `low`/`high` 字样」的判据会假阳。**
实读当前原型：忽略大小写搜 `low` ⇒ **5 次**、`high` ⇒ **1 次**。逐条看清位置：

| # | 上下文（原型行号） | 性质 |
|---|---|---|
| 1 | L93 `filter:saturate(.4)` 同一 CSS 块里的 `cursor:not-allowed` | **CSS 关键词**，非数据 |
| 2 | L145 `overflow:auto` | **CSS 关键词** |
| 3 | L158 `overflow:hidden` | **CSS 关键词** |
| 4 | L161 `overflow:auto` | **CSS 关键词** |
| 5 | L359 注释「内部区间数值（low/high）刻意不引入页面」 | **说明文字**，非数据 |
| 6 | 同 L359（`high`） | 同上 |

⇒ 若按**全文**判「不含 low/high」，原型**改不改都 FAIL**；若按**雷达图区切片**判，又要排除注释。
**修正**：判据改成**两条独立断言**，缺一即 FAIL：
1. **数据层**：**不得存在**任何「区间/带」数值字段（`low`／`high`／`min`／`max` 作为**键名**或**数值**出现）——断言方式：解析原型脚本里的区间表（当前为 L360–L370 `BANDS`），核**每行元素个数恰 2 或 3**（`[index, id]` 或 `[index, id, basisKind]`），**无第 4 个数值元素**。
2. **渲染层**：**雷达图步骤区块**（`[data-dsh-step="3"]`）内**不得出现** `low`／`high` 子串——断言方式：**先按该选择器切出区块再匹配**，避开全文件 CSS 与注释。
（本次估算：当前原型 step3 区块 = L265–L272，其中**不含** `low`／`high` ⇒ 该条现状 PASS。）

**H-2 「写入口文本恰 4 条（不含 `/turn`）」的判据在**整个文件**上必然 FAIL。**
实读当前原型：
- L345 `var WRITE_ACTIONS = ['POST /init/archive','POST /init/compile','POST /init/confirm','POST /init/restart','POST /turn'];` ⇒ **5 条**，这是**正确的**（契约就是 5 条）。
- L891 日志句「写入口共 5 条：…；本屏只用其中 4 条（不含 POST /turn）」 ⇒ 又出现 `/turn`。
- 另有 L444／L537／L818／L825／L826／L842 等多处 `/handshake`（鉴权入口，**非**写入口）。

⇒ 若断言「文件内写入口文本恰 4 条／不得出现 `/turn`」，则**正确实现也会 FAIL**，并且会把握手误判成第 6 条。
**修正**：判据**必须分离三个对象**，缺一即 FAIL：
1. **屏幕面（可点控件）**：`data-ctl` 以 `W-` 开头的控件对应的路径集合 ∈ `{POST /init/archive, POST /init/compile, POST /init/confirm, POST /init/restart}`，**恰 4 条**，且**不含 `/turn`**。
2. **声明面**：`WRITE_ACTIONS` 数组**恰 5 条**、逐字等于 `ui-api.ts` L100。
3. **第 6 条门**：屏幕面上**不得存在**任何指向 `/turn` 或非 `WRITE_ACTIONS` 的 POST 控件；`/handshake` **单列标注**为**鉴权入口**，且**排除在**第 1、2 两条的计数之外。
旁注：`#fault`（L191 注入服务端故障）与六态切换器（L181–L188）是**原型工具**、`data-note="原型工具条，非产品控件"`（L179）——机检**必须把它显式排除在「屏幕面」之外**，否则工具条会污染「恰 4 条」的读数。

**H-3 「被拒态」判据会把**固定提示**误判成**静默失败**。**
实读原型 `applyState`（L599–L645）：`disabled` 分支（L643）与 `refused` 分支（L635–L642）都调 `setDisabled('button.act', true, why)`；
L592–L597 `setDisabled` **只写 `aria-disabled` 与 `title`，不写 `disabled` 属性**；而 CSS 里禁用观感依赖 `button.act:disabled{...}`（L91–L94）。
⇒ 实际元素**既不带 `disabled` 属性**、CSS 也不生效 ⇒ **观感上「禁用态」不生效**（仅靠 `aria-disabled`＋`title`）。
**修正**：判据改为**双断言**：
1. **可点性口径**：禁用必须**既有语义**（`aria-disabled="true"`）**又有可观测理由**（`title` 非空，或可见旁注元素非空）。**不得**要求 DOM `disabled` 属性（会把「保留可见＋给理由」这一设计判死）。
2. **CSS 一致性**：若样式表用 `:disabled` 选择器表达禁用观感，则**必须**同时存在对应的 `[aria-disabled="true"]` 选择器，或实现层真的写 `disabled` 属性；**二者皆无 ⇒ 记偏差**（现状＝偏差，须 t2 处置或如实登记）。

### 0.4 提案中**判定权越界**的一处（须上报，不在本轮自裁）

提案把「雷达图只出六组＋位置＋标签，绝不出 `low`/`high`」当作**已定的验收判据**引用，但 `team/spec-ui.md` L101（C7）**自己的「无法判定」栏逐字写着**：
> **「雷达图」画什么未载** ⇒ 该步的呈现要求判无法判定（待回查）

⇒ **《UI 计划》缺失 ＋ C7 自认「雷达图呈现要求未载」＝ 双重口径缺失**。
本轮可验收的**只有**「不得违反禁展示 ⑤（不出内部区间数值）」这条**禁令**；
「雷达图画成什么样才算对」**本轮判无法判定**，**不得默认通过**。
本条属 **Lead／所有者**决定，本件只登记、不自裁（见 §5 上报项 U-1）。

---

## 1 · 风险登记（flag，随任务携带）

| # | 风险 | 证据 | 处置 |
|---|---|---|---|
| **R-1** | **符号链接农场让全盘检索 exit 2** | `<W>\_tmp\gate-sweep\sb\` 内 60+ 条 `ReparsePoint`；rg 报 `目录名称无效 (os error 267)` ×50 | 所有检索**显式限目录**；`_tmp/**` 不进任何写域／读域 |
| **R-2** | **两个失败命令会让「结构跑通」伪装成「验收通过」** | `node --version` exit 1；根目录内容检索 exit 2 | 任务汇报**必须**区分「命令跑了并给出读数」与「命令本身失败」；后者记「无法判定」 |
| **R-3** | **上游草稿自述的证据不可直接沿用** | 草稿 L9 的「3 处」真读数是 8 处（A-1） | t1 每条**自行实读**；t3 **不得采信** t2 自检（提案已定，本件加：**也不得采信上一轮草稿的自述读数**） |
| **R-4** | **无 tsc／无 HTML 校验器** | `dependencies\node\node_modules` 仅 `README.txt` | 「自证可运行」的**上限**＝抽出 `<script>` 过 `node --check` ＋ 静态断言；**不得**宣称「已验证渲染」或「已验证浏览器行为」；HTML 层（标签闭合、CSS 合法性）只能做正则级断言，且**必须写明这是正则级** |
| **R-5** | **`**` 记号会露星号（D-11）** | `world.ts` L140 含 `**世界两维是强制必选、无默认值**`；`ui-api.ts` L216 `description` 亦含 `**不要把"未定"读成 0**` | 「呈现层转换」还是「服务端去记号」**属口径决定** ⇒ t2 只能**登记待裁**，**不得自改服务端文案**（硬规则 4） |
| **R-6** | **「不可逆感」无契约文本可照抄** | 唯一逐字可用文本＝`ui-api.ts` L319 回显的 `irreversibleNotice`；`ui-shell.ts` L105–L108 的 `text` 是**调用方构造**，非冻结件原文 | t2 的不可逆区**只能照抄接口读回的 `text`**，视觉上自行表达「不可逆」；**不得**自拟承诺句 |
| **R-7** | **六态「禁用」与「被拒」在实现上重叠** | `applyState` L635 与 L643 都先 `setDisabled('button.act',false)` 再各自设态 | 交件单的六态清单必须逐态写清「哪些控件不可点」**且与 `applyState` 实际分支一致**；不一致即记偏差 |
| **R-8** | **`data-dsh-step` 顺序锚是「出现顺序」语义** | `world.ts` L167–L169 注释「机检按**出现顺序**核：写档案 < 编译 < 看雷达图 < 同意」 | 断言不能只数 4 个，**必须核出现顺序** 1<2<3<4；现状 L217／L255／L265／L275 ＝ 顺序正确 |

---

## 2 · 任务 DAG（本件为唯一权威计划）

```
t1 ui-baseline ──▶ t2 ui-prototype ──▶ t3 ui-accept
（契约基线，纯读＋1 份新文件）（原型＋交件单，接手 2 份草稿）（独立复核，1 份新文件）
```

**依赖真实性核验**：三条边都是**真实内容依赖**，不是排期装饰。
- `t2 blockedBy t1`：真依赖——t2 的「控件对照表」要求每行给**契约行号**，而 t1 的产物正是**逐行实读过的行号表**。若无 t1，t2 只能沿用草稿自述的行号，而草稿自述已被 R-3 证伪过一处（3 处 vs 8 处）。
- `t3 blockedBy t2`：真依赖——t3 的机检对象（`data-ctl` 集合、`WRITE_ACTIONS` 文案、六态分支、`data-dsh-*` 锚）**只存在于 t2 的产物里**；t2 未落盘时 t3 无物可检。
- **无并行分支**：本轮**不存在**可安全并行的第二写流。理由：t1／t2／t3 的写域虽**互不相交**，但 t2 的**输入**是 t1 的产物、t3 的**输入**是 t2 的产物 ⇒ 若强行并行，t3 只能检到**上一轮草稿**（而草稿**从未校验过**，见 R-4、A-4），会产生「用草稿当被检件」的假读数。**故本件不合并、不拆并行**：单一 DAG、严格串行。
- 提案未提「跨多个 run 的并行工作流」；已实读确认本轮三单**同属一个 run**（`run-f2366dec2e5b3a157ef9e46dc3d5ba00`）⇒ **无需合并跨 run 工作流**（提案 §三「若拆到多个 run 则合并」的条件**不成立**）。

---

## 3 · 逐任务细化

### t1 ui-baseline — 建角色屏契约基线

| 项 | 内容 |
|---|---|
| **写域** | `<W>\team\ui\contract-baseline.md`（**唯一**写入路径；**只新建这一份**） |
| **读域（只读）** | `team/spec-ui-handoff.md`、`team/spec-ui.md`、`team/dsh/ui-team-lead-prompt.md`、`team/ui-interface-inventory.md`、`team/spec-refusal-visibility.md`、`app/src/adapters/**`、`app/src/core/compile/**`、`app/src/cli/**` |
| **禁区** | `app/**` 任何写入；`team/ui/init-screen-*.{md,html}`（那是 t2 写域）；`_tmp/**`（R-1） |
| **blockedBy** | 无 |

**产出要求（逐条可判）**

1. 单表，列＝`项｜值｜文件:行号｜口径`；**每行必须有 文件＋行号**，且该行号是**本人本次实读**。
2. 必覆盖（缺一即不通过）：
   - 写入口 5 条：路径 ＋ 各自**成功体**（逐字键名）＋ **错误句**（逐字）＋ handler 行号；
   - 只读面：**14 条 GET** 清单（逐条给挂载点行号；并分出**免鉴权恰 2 条**）；
   - 四步顺序：`INIT_STEP_LABELS` 逐字 ＋ `data-dsh-step` 锚函数行号 ＋ C7 行号；
   - 世界两维：类型名逐字 4+4 ＋ 三种拒绝码 ＋ 权威拒绝语 ＋ **加前缀处**行号；
   - 响应信封：200／400／401／404／500 **各一行**，含握手 401 与业务 401 的**不同 reason**；
   - `GET /init/radar`：字段树 ＋ 六组逐字 ＋ `position` 恒 `null` ＋ `valueStatus`／`description` 逐字；
   - `GET /init/world`：8 个字段逐字 ＋ `WorldReadSource` 三值 ＋ 「会话优先其次盘上」行号；
   - **六态定义**：本轮自定的六态（默认／空／加载／错误／被拒／禁用）——**必须显式标注「本轮团队定义，非契约所载」**（这是本件唯一允许的「自定」，且必须自带此标注）；
   - 禁展示 7 条：逐条给 `spec-ui-handoff.md` §3 行号（L45–L53）＋ 该条的**原始依据件行号**。
3. 独立一节「《UI 计划》缺失」，**按 A-1 的两段式口径**写：
   - ① 扫 `team/**` 的真读数（**8 处**，逐条列 文件:行号，并**分别**标「外部依据 3 处／本轮自述 5 处」）；
   - ② 全盘按文件名查 `spec-ui-plan*` ⇒ **0 命中**（写清用的命令与范围）；
   - ③ 结论：《UI 计划》**无正本**；本轮全部设计＝**依契约推**，凡无计划依据者逐条标「待计划确认」。
4. 附一节「本件判定权边界」：**照抄 §0.4**（C7 自认「雷达图呈现要求未载」⇒ 该步呈现判无法判定，上报 Lead，不在本轮自裁）。

**验收标准（独立可核）**

- A1-1 文件存在且非空（≥ 40 行）。
- A1-2 表中**每一行**都含 `文件:行号` 形态；抽查**不少于 8 行**，逐行读盘比对 ⇒ **全部命中**（任何一行对不上即不通过）。
- A1-3 「《UI 计划》缺失」节同时含**真读数 8 处**与 **0 命中**两个读数，且**分别标注来源类别**。
- A1-4 全表**无**「发明第 6 条写入口」，且 `/handshake` **单列**标为鉴权入口、**不**计入写入口。
- A1-5 六态定义行**带**「本轮团队定义，非契约所载」标注。

**验证步骤（命令，PowerShell 兼容、显式限目录）**

```powershell
# A1-1
$f='C:\Users\lenovo\Documents\deepseek-harness\default-workspace\team\ui\contract-baseline.md'
(Test-Path $f) -and ((Get-Content -Encoding UTF8 $f).Count -ge 40)
# A1-3 ①：真读数（限 team 目录，避开 _tmp 符号链接农场）
Select-String -Path 'C:\Users\lenovo\Documents\deepseek-harness\default-workspace\team\*.md','C:\Users\lenovo\Documents\deepseek-harness\default-workspace\team\**\*.md' -Pattern 'spec-ui-plan|UI ?计划|《UI 计划》' -Encoding UTF8 | Measure-Object | Select-Object -ExpandProperty Count
# A1-3 ②：正本 0 命中
(Get-ChildItem -Path 'C:\Users\lenovo\Documents\deepseek-harness\default-workspace' -Recurse -Filter 'spec-ui-plan*' -Force -ErrorAction SilentlyContinue | Measure-Object).Count
# A1-4：/handshake 必须与 WRITE_ACTIONS 分列
Select-String -Path $f -Pattern 'anchors|握手|handshake' -Encoding UTF8 | Measure-Object | Select-Object -ExpandProperty Count
```
预期读数：A1-3① ≥ 8（本次＝8）；A1-3② ＝ 0；A1-4 ≥ 1。

**残留风险**：`team/**/*.md` 若后续新增引用，读数会漂移 ⇒ t1 正文须**写明读数时点**（本次会话），供 t3 复算时对账。

---

### t2 ui-prototype — 可点原型 ＋ 交件单（**接手**两份草稿）

| 项 | 内容 |
|---|---|
| **写域** | `<W>\team\ui\init-screen-proto.html`、`<W>\team\ui\init-screen-spec.md`（**恰两份**；就是接手的那两份草稿路径） |
| **读域（只读）** | t1 的 `team/ui/contract-baseline.md`、`app/src/adapters/**`、`app/src/core/compile/**`、`app/src/cli/**`、`team/spec-ui*.md` |
| **禁区** | `app/**` 任何写入；新增写入口；改任何服务端文案；`team/ui/review-init-screen.md`（t3 写域）；`_tmp/**` |
| **blockedBy** | **t1**（真依赖：控件对照表要 t1 实读过的行号） |

**产出要求（逐条可判）**

1. **接手而非重开**：对两份草稿**明确二选一**（重写／修正），并在交件单里写清「改了什么、为什么」。
2. **必修 1（草稿既有缺陷）**：`init-screen-proto.html` L87 的 `border-color:#2f5madre` **非法颜色**必须消失；替换值须**合法十六进制**且**不得**改变 §4 视觉规范里登记过的语义色（原意疑为深色描边；须在交件单登记「改了哪个值、为什么」）。
3. **必修 2（A-4）**：交件单「偏差与待确认」表**必须恰 11 行 D-01…D-11**，每行给 **已确认／已否证／待计划确认** 三选一 ＋ 证据（文件:行号）。D-11 必须新增。
4. **必修 3（H-2）**：屏幕面写入口**恰 4 条**（`W-INIT-ARCHIVE`／`W-INIT-COMPILE`／`W-INIT-CONFIRM`／`W-INIT-RESTART`），**不含 `/turn`**；`WRITE_ACTIONS` 声明**恰 5 条**且逐字等于 `ui-api.ts` L100；`/handshake` **单列标为鉴权入口**；原型工具条（`data-note="原型工具条，非产品控件"`）与六态切换器须**显式标注为非产品控件**并在机检中排除。
5. **必修 4（H-1）**：`[data-dsh-step="3"]` 区块内**不得出现** `low`/`high`；区间表每行**无第 4 个数值元素**。
6. **必修 5（H-3）**：禁用态**语义＋理由**齐（`aria-disabled="true"` ＋ 非空 `title` 或可见旁注）；若样式表用 `:disabled`，须同时补 `[aria-disabled="true"]` 选择器**或**如实登记为偏差。
7. **六态可切换 ＋ 四步分段**：六态切换控件存在且六态**各有独立分支**；`[data-dsh-step]` 出现顺序 1<2<3<4（不止数量 4）；`[data-dsh-world-section]` 存在。
8. **真实字段名／枚举／文案**：`env_nature`／`env_civ`／`env_desc`／`blocks`／`world`／`atEpochSeconds`／`position`／`stored`／`source`／`restarted`／`code` 全部出现且**用法与服务端一致**；世界两维类型名、三种拒绝码、权威拒绝语、`frozen-cannot-restart`／`restarted`、200/400/401/404/500 五态 reason **逐字照抄**。
9. **页内模拟服务端**：响应形状照 `local-service.ts` 信封（`{code:'ok',result}` / `{code,reason}`），且**显式声明「不是实现方案」**。
10. **零第三方运行时**：无外链 `<script src>`／`<link href>` 到第三方；故**不登记** `team/env-deps.md`。
11. **自证可运行（上限见 R-4）**：
    - 抽出 `<script>` 内容 ⇒ 过 `node --check`（**解释器先解析，见 A-3**）；
    - **另写**一支自检脚本做静态断言（清单见下）；
    - **负控制**：故意改坏一处（**建议改 H-2 的「恰 4 条」**：把某 `W-` 控件指向 `/turn`），自检脚本**必须 FAIL**，并留存「改坏后 FAIL」的原始输出。
12. **交件单四件齐**：① 六态清单（每态：何时出现／屏上看到什么／哪些控件不可点，**且与 `applyState` 实际分支一致**，见 R-7）；② 可点区域标注（控件 id → 点了会怎样 → 契约行号）；③ 控件对照表（`控件 id｜所在屏｜契约里的行｜备注`）；④ 视觉规范（配色／字阶／动效**三类以内**、均 ≤180ms、**无一条动效表现「她随时间变化」**）。
13. **边界声明**：不碰 `app/**`；不新增写入口；**不改文案口径**（不一致只登记）；六态定义自带「本轮团队定义，非契约所载」标注。

**自检脚本必含断言（缺一即不通过；**逐条给独立读数**）**

| # | 断言 | 现状预估 |
|---|---|---|
| S1 | 屏幕面 `W-*` 控件路径集合恰 4 条且不含 `/turn` | 预期 PASS |
| S2 | `WRITE_ACTIONS` 数组恰 5 条、逐字等于 `ui-api.ts` L100 | 预期 PASS |
| S3 | 屏幕面无 `POST` 指向非 `WRITE_ACTIONS` 路径（含**无** `/turn`）；握手**已单列** | 预期 PASS |
| S4 | `data-dsh-step` 值集合 = {1,2,3,4} **且出现顺序递增** | 预期 PASS |
| S5 | `data-dsh-world-section="1"` 存在（且 `data-dsh-world-required="1"` 存在） | 预期 PASS |
| S6 | `[data-dsh-step="3"]` 区块内**无** `low`／`high` | 预期 PASS（区块 L265–L272 现状干净） |
| S7 | 区间表**每行 2 或 3 个元素**，**无第 4 个数值元素** | 预期 PASS（L360–L370 现状 2–3 元素） |
| S8 | 非法颜色 `#2f5madre` **0 命中**；全文件 4 位以上十六进制颜色均合法 | 现状 **FAIL**（L87）⇒ 这是**必修**项 |
| S9 | 六态分支齐（default／empty／loading／error／refused／disabled 各有分支） | 预期 PASS（L605–L645） |
| S10 | 页内模拟服务端**声明过**「不是实现方案」 | 预期 PASS（L336–L339） |
| S11 | **负控制**：把任一 `W-` 控件指向 `/turn` 后重跑 ⇒ **S1／S3 必须 FAIL** | 必须真 FAIL |
| S12 | 外链第三方运行时 **0 命中** | 预期 PASS |

**验收标准（独立可核）**

- A2-1 两份产物均存在且非空（HTML ≥ 700 行；MD ≥ 160 行 —— 现状 894／151，故 spec.md 须增补）。
- A2-2 `#2f5madre` **0 命中**。
- A2-3 自检脚本**可被独立调用**（路径写进交件单），且**首次运行全 PASS**。
- A2-4 **负控制真 FAIL**：改坏后重跑，输出**含明确 FAIL 行**，且 FAIL 条数 ≥ 1。
- A2-5 `node --check` 抽出的脚本 ⇒ **exit 0**；若解释器解析不到，交件单须记「**无法执行**」而**不得**记「通过」。
- A2-6 交件单 §5 恰 11 行 D-01…D-11，每行三选一 ＋ 证据。
- A2-7 视觉规范动效**≤3 类**且**每类 ≤180ms**；**无**一条表现「她随时间变化」。
- A2-8 全件无「完成／完成验收／已验收」字样（终判归人）。

**验证步骤（命令）**

```powershell
$W='C:\Users\lenovo\Documents\deepseek-harness\default-workspace'
$h="$W\team\ui\init-screen-proto.html"; $m="$W\team\ui\init-screen-spec.md"
# A2-2 非法颜色归零
(Select-String -Path $h -Pattern '2f5madre' -Encoding UTF8 | Measure-Object).Count
# A2-1 规模
(Get-Content -Encoding UTF8 $h).Count; (Get-Content -Encoding UTF8 $m).Count
# A2-6 D-01..D-11 行齐
1..11 | ForEach-Object { $n=$_; ($(Select-String -Path $m -Pattern ("D-"+"{0:d2}" -f $n) -Encoding UTF8 | Measure-Object).Count) }
# S4 锚顺序（限文件内，避免 _tmp）
Select-String -Path $h -Pattern 'data-dsh-step="[0-9]"' -Encoding UTF8 | ForEach-Object { $_.LineNumber }
# A2-5 语法检查（解释器解析；不得写裸 node）
$node = 'C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe'
if (-not (Test-Path $node)) { $node = (Get-Command node -ErrorAction SilentlyContinue).Source }
if ($node) { & $node --version } else { 'NO_NODE_FOUND' }
```
预期读数：A2-2 ＝ 0；D-01…D-11 逐条 ≥1；`data-dsh-step` 行号递增；`--version` ⇒ `v24.21.0`。

**残留风险**：H-1／H-2／H-3 若照原文照做，会产生 **3 条必然 FAIL 的假判据**（详见 §0.3）——t2 必须按本件修正版实现断言，否则「结构跑通」会被写成「验收不通过」。

---

### t3 ui-accept — 《UI 审核报告》（独立复核）

| 项 | 内容 |
|---|---|
| **写域** | `<W>\team\ui\review-init-screen.md`（**唯一**写入路径） |
| **读域（只读）** | t2 两份产物 ＋ t1 基线 ＋ 全部 `app/src/**` 取证 |
| **禁区** | 修改 t2 产物（**一字不得改**，含「顺手修」）；引用 t2 自检脚本作为自身结论依据；`_tmp/**` |
| **blockedBy** | **t2**（真依赖：机检对象只在 t2 产物里） |

**产出要求（逐条可判）**

1. **另写脚本**：t3 的机检脚本须**自建**（不同文件名、不同实现），**不得 `require`／调用 t2 的自检脚本**；报告须给出该脚本路径与调用方式。
2. **负控制真报错**：改坏一处 ⇒ t3 自己的脚本**必须 FAIL**，报告留存**改坏后**原始输出（含 FAIL 行）。
3. **机检项**（逐项给读数，不得只给结论）：
   - 字段名：S1 同款字段清单在产物中出现且用法一致；
   - 状态枚举：六态分支齐；
   - **文案字符串**：与服务端**逐字**比对（世界两维类型名 4+4、三种拒绝码、权威拒绝语、`frozen-cannot-restart`／`restarted`、五态 reason）；
   - **按钮 ↔ 写入口**：按 **H-2 三分法**核（屏幕面恰 4／声明面恰 5／第 6 条门），且**显式排除原型工具条**；
   - `data-dsh-*` 锚齐全（`step` 1..4 **顺序** ＋ `world-section`）；
   - **雷达图不出内部区间数值**：按 **H-1 两断言**核（数据层行元素个数 ＋ step3 区块薄切）。
4. **逐屏逐控件核**：通过／偏差／缺失 ＋ **替代方案**（缺失项必须给替代方案，不得只记缺失）。
5. **D-01…D-11 处置点名**：逐条写「t2 是否处置」，**并额外核「是否恰 11 行」**（A-4）。本次预估的**未处置项**（t3 须自行核实、不得照抄本预估）：
   - **D-11 未处置**（草稿表缺该行，实测 0 命中）；
   - **H-3 相关的 D-07**：草稿写「按禁用态设计」，但 `setDisabled` 不写 `disabled` 属性、CSS 又不认 `aria-disabled` ⇒ 「禁用观感未生效」属**未处置**；
   - **D-03／D-04／D-05／D-06／D-08**：草稿只在表里登记、`init-screen-proto.html` 无对应改造痕迹（原型仍收 `env_desc` 并在提交时并入 `world.description`，而产品侧**从不提交**该字段 ⇒ 原型与产品**行为不一致**，须记为偏差而非「已处置」）。
6. **指纹**：被检件 `sha256[0:16]` **检前一次、检后一次**；两次不一致 ⇒ 记「被检件在复核期间被改动」，并将该次结论降级为**无法判定**。
7. **三态结论**：**通过／不通过／无法判定**。判据所需输入或口径缺失 ⇒ **判无法判定**，**不得默认通过**。本件预判至少两条属**无法判定**（t3 须自行给出并说明原因）：
   - **C7「看雷达图」的呈现要求**：`team/spec-ui.md` L101 自己写着「雷达图**画什么未载** ⇒ 该步的呈现要求判无法判定」＋《UI 计划》缺失 ⇒ **双重口径缺失**（见 §0.4）；
   - **不可逆区文案是否合规**：唯一可用文本是接口读回的 `text`（`ui-shell.ts` L105–L108 为**调用方构造**，非冻结件原文）⇒ 「照抄是否照到了正本」**无法判定**（R-6）。
8. **报告自述**：明确列出「**本报告自身哪几条结论属无法判定及原因**」。

**验收标准（独立可核）**

- A3-1 报告存在且非空（≥ 80 行）。
- A3-2 含**两条**指纹读数（检前／检后），且报告写明两次一致或不一致。
- A3-3 含**三态结论**且**至少一条明确写「无法判定」＋原因**（若全部写「通过」，即与 A-1／§0.4 的实读事实矛盾 ⇒ 不通过）。
- A3-4 t3 脚本路径与调用方式在报告里可复现；**负控制输出含 ≥1 条 FAIL**。
- A3-5 报告**不含**对 t2 自检脚本的引用作为自身依据（须可证：报告中 t2 脚本名出现的语境**只能是**「被检对象」而非「依据」）。
- A3-6 D-01…D-11 逐条有点名处置结论，且**恰 11 条**。
- A3-7 **未修改** t2 产物：报告记录的两个哈希一致，且 `git status`／文件 `LastWriteTime` 不得显示 t3 期间被写（若 t2 产物哈希与 t2 汇报值不同 ⇒ 记入风险）。

**验证步骤（命令）**

```powershell
$W='C:\Users\lenovo\Documents\deepseek-harness\default-workspace'
$r="$W\team\ui\review-init-screen.md"
# A3-1
(Test-Path $r) -and ((Get-Content -Encoding UTF8 $r).Count -ge 80)
# A3-3 三态结论与无法判定
Select-String -Path $r -Pattern '无法判定' -Encoding UTF8 | Measure-Object | Select-Object -ExpandProperty Count
# A3-2 指纹两次
Select-String -Path $r -Pattern 'sha256' -Encoding UTF8 | Measure-Object | Select-Object -ExpandProperty Count
# A3-6 D-01..D-11 逐条
1..11 | ForEach-Object { ($(Select-String -Path $r -Pattern ("D-"+"{0:d2}" -f $_) -Encoding UTF8 | Measure-Object).Count) }
# A3-7 被检件哈希（与 t2 汇报值比对）
(Get-FileHash "$W\team\ui\init-screen-proto.html" -Algorithm SHA256).Hash.Substring(0,16).ToLower()
(Get-FileHash "$W\team\ui\init-screen-spec.md" -Algorithm SHA256).Hash.Substring(0,16).ToLower()
```
预期读数：A3-3 ≥ 1；A3-2 ≥ 2；D-01…D-11 逐条 ≥1。

**残留风险**：t3 若按**提案原文**的机检措辞（全文 `low`/`high`、全文写入口恰 4）执行，**必然给出「不通过」的假结论**（§0.3）⇒ 报告会被打回。t3 必须采用本件修正版判据，并在报告里**显式写出**「为什么不能按全文判」＋ 引用 H-1／H-2 的实读证据。

---

## 4 · 与提案的**显式偏差清单**（本件相对派发提案的改动）

| # | 提案原文 | 本件改法 | 依据 |
|---|---|---|---|
| **E-1** | 检索口径「命中仅 3 处且**全部**在 `team/dsh/ui-team-lead-prompt.md` 自身」 | 改**两段式**：扫 `team/**` 真读数 **8 处**（3 处外部依据 ＋ 5 处本轮自述）；全盘按文件名查正本 **0 命中**。t1 的 A1-3 据此判 | §0.2 A-1（实读 8 处） |
| **E-2** | 未限目录的检索 | **禁止**对工作区根做无目录限定的内容检索（会 exit 2）；全部显式限 `team`／`app`／`app/src`；`_tmp/**` 出写域与读域 | §0.2 A-2（os error 267 ×50） |
| **E-3** | 「例如 `node --check`」 | 改为**必须解析解释器**（DSH 运行时路径优先，回落 `Get-Command`）；解析不到 ⇒ 记「无法执行」，**不得**记「通过」 | §0.2 A-3（`node --version` exit 1） |
| **E-4** | 「另加『偏差与待确认』一节，逐条处置 D-01～D-11」 | 加**硬计数**：交件单与复核报告**各须恰 11 行**（D-11 现缺）；A2-6／A3-6 逐条断言 | §0.2 A-4（草稿 L128–L139 只到 D-10） |
| **E-5** | 「雷达图区不含 `low`/`high` 字样」 | 拆成 **H-1 两断言**（数据层行元素个数 ＋ step3 区块薄切）；全文件匹配**作废** | §0.3 H-1（现状全文 6 命中，全是 CSS／注释） |
| **E-6** | 「写入口文本恰 4 条（不含 `/turn`）、无第 6 条」 | 拆成 **H-2 三分法**（屏幕面恰 4／声明面恰 5／第 6 条门），并**显式排除原型工具条**；握手单列不计入 | §0.3 H-2（`WRITE_ACTIONS` 恰 5 且 L891 出现 `/turn`） |
| **E-7** | 未定义「禁用态」的可观测判据 | 加 **H-3 双断言**（语义＋理由；`:disabled` 与 `[aria-disabled]` 一致性），并允许把不一致**如实登记为偏差** | §0.3 H-3（L592–L597 与 L91–L94） |
| **E-8** | 「雷达图只出六组＋位置＋标签」当作已定判据 | 加**判定权边界**：C7 自认「雷达图呈现要求未载」⇒ 该步呈现**判无法判定**，上报 Lead／所有者，本轮不自裁 | §0.4（`team/spec-ui.md` L101 自身） |
| **E-9** | 「每个可点元素带其控件 id」 | 补**工具条排除**：`data-note="原型工具条，非产品控件"`（L179）与六态切换器（L181–L188）须标注为非产品控件，机检排除 | §0.3 H-2 旁注 |
| **E-10** | 未提 `data-dsh-step` 的**顺序**语义 | 加断言：不只数 4 个，还须核**出现顺序递增**（S4／A2-4） | §1 R-8（`world.ts` L167–L169） |

**未改动的部分**：任务数量（3）、三条依赖边、三份产物的路径与名称、写域划分、硬规则 1–6、「终判归人」口径——**全部照提案保留**。

---

## 5 · 必须上报 Lead 的事项（本件不裁定）

| # | 事项 | 为什么本件不裁 | 需要谁 |
|---|---|---|---|
| **U-1** | **《UI 计划》`team/spec-ui-plan.md` 缺失**（＝D-01），且 `team/spec-ui.md` L101（C7）**自认「雷达图画什么未载」** | 口径缺失属**所有者／Lead**决定；本件只登记，不得自拟计划、不得默认通过 | Lead／所有者 |
| **U-2** | **D-11 的 `**` 记号**：走「呈现层转换」还是「服务端去记号」 | 改服务端文案＝**改文案口径**（硬规则 4 禁止本轮自改）；呈现层转换＝新增未载转换规则 | Lead／所有者 |
| **U-3** | **D-04 两处拒绝语不一致**：以服务端 L140 为准，还是以页内 L217 为准 | 同上，属口径；界面侧**只能照抄**、不一致只登记 | Lead／所有者 |
| **U-4** | **H-3 的禁用观感不一致**（`:disabled` CSS vs `aria-disabled` 语义）是否算产品缺陷 | 属 `app/**` 侧判定 ⇒ **本轮不碰代码**（硬规则 6），只能作为偏差上报 | Lead／代码侧 |
| **U-5** | **C7 第 3 步「看雷达图」的呈现要求**是否按「只呈现禁令」临时收口 | 收口范围属判据口径 | Lead／所有者 |

**上报格式**：三项以内即可（U-1／U-2／U-3 优先）；U-4／U-5 可作为随单附注。

---

## 6 · 一句话交接

**t1 先落「契约基线」**（每条自行实读、两段式《UI 计划》口径）→ **t2 接手两份草稿**（修非法颜色、补 D-11、按 H-1／H-2／H-3 修正版做自检＋负控制）→ **t3 另写脚本独立复核**（三态结论、双指纹、D-01…D-11 逐条点名，按修正版判据，否则必出假结论）。
**任何一单都不得写「完成／验收通过」**；**终判归人**。
