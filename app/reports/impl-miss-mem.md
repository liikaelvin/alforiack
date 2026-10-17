# impl-miss-mem —— 记忆侧「未见」三条结构实现（`miss-mem`）

- 单号：`miss-mem`（swarm run「未见211 第一批」）；执行：dev-core。
- 写域（派单指定）：`app/src/core/memory/**`、`app/selfcheck/check-miss-mem.mjs`、本文件、`_tmp/miss-mem/**`。**未越界**。
- 依据件（**只读**）：`app/reports/design-code-pending-master.md`（第 19 行「MEM 片｜部分 5／未见 16」；
  第 64／65／67 行 MEM 片条目，含本单三条）＋ `app/reports/design-code-memory.md`（三列表 21 条）＋
  `app/reports/design-diff-memory.md`（判定 20 条）＋ 资产直读 `记忆系统.md` L94–113／L196–291／L392–410。
- 选条口径（**本单自定，非所有者口径**）：态＝**未见**（落点栏 `/`）∧「建议＝修代码」∧ **不需要新取值**（取值属 B 类）
  ∧ 形态落点在本单写域（`core/memory/**`）。**每条一件、骨架先落**（本文件与检查件先建，再逐条补）。
- 数值纪律：**不动任何既有取值**；三条里**没有任何新常量/阈值**——「重合／共振」的形式、注入的形态文案、
  再巩固窗口的**时长**一律**由调用方传**；缺 ⇒ `undetermined`（不补 0／不补 false／不填默认）。
- 绑定的 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。
  本工作区**不是 git 仓库**（无 diff/commit 可采）。

## 0. 交付物与指纹（`sha256_16`）

| 文件 | 字节 | 行数 | sha256_16 |
|---|---|---|---|
| `app/src/core/memory/retrieval-triggers.ts`（新） | 9832 | 193 | `748ad7a81d0bc802` |
| `app/src/core/memory/reconsolidation.ts`（新） | 7710 | 142 | `e052ea46181f00af` |
| `app/src/core/memory/injection.ts`（新） | 6460 | 114 | `affe28c5fc5a3b73` |
| `app/src/core/memory/index.ts`（改：＋22 行纯追加导出） | 1746 | 48（原 26） | `e8c3fbd4269ca3e4` |
| `app/selfcheck/check-miss-mem.mjs`（新） | 12677 | 210 | `145d55519a036b1e` |
| 本文件 `app/reports/impl-miss-mem.md` | 14682 | 150 | `3238d88e0858a024` |

> ⚠️ 本文件的自指纹口径：上表行的 `sha256_16` 是**把该格换成占位串时的全文指纹**
> （自指不可闭合：写完指纹再改一个字节就变了）。计法原样：
> `$n -e "…createHash('sha256').update(readFileSync('app/reports/impl-miss-mem.md')).digest('hex').slice(0,16)"`。

`app/dist/**` 由 `tsc` 重建（`outDir: dist`，**非手改**）；检查件读的是 `dist/` 产物。

## 1. 逐条：改前 → 改后 ＋ 依据（原样句）

### 条目 A · **检索的四种触发条件**（`记忆系统.md` L281–291 §4.4）

- 依据（原样句）：L283–288 表四行「一 **情境匹配** ｜ 当前输入与记忆的「关联标签」重合」／
  「二 **情感共鸣** ｜ 当前情绪与记忆的「情感标签」共振(**情绪一致性效应**)」／
  「三 **主动联想** ｜ **模型在推演时自行判断**需要调用某段记忆」／「四 **显式请求** ｜ 用户 明确提及过去的事」；
  L290「第三种是唯一一个**由模型而非代码触发**的检索入口」。
  判定出处：`design-diff-memory.md` **#3**（**缺失**／修代码／高，原话「四种触发条件全缺，检索退化为单一阈值通路」）；
  待处置清单第 5 条；`design-code-pending-master.md` MEM 片「L280~L290︱N｜…｜/」（落点 `/`）。
- 改前：`grep -rn -E "情境匹配|情感共鸣|主动联想|显式请求" app/src/` ⇒ **0 命中**；
  检索只有 `library.ts:73` `retrieve()` 一条「激活值 > 阈值」的门 ⇒ L285（与「关联标签」重合）无从谈起。
- 改后（**补**，`library.ts` 一字未改）：
  - `RETRIEVAL_TRIGGERS`／`RETRIEVAL_TRIGGER_SPECS`：四条**同字面**留档，`modelOnly` 只对「主动联想」为 `true`（A1／A2）；
  - `matchByContext(library, {inputKeywords, overlaps?})`：命中与**无「关联标签」**者**分列**（`triggered`／`without`）；
    `overlaps` **缺 ⇒ `undetermined`**（「重合」形式未载 ⇒ 不代拟匹配算法、不按 0 处理）（A3／A4）；
  - `matchByEmotion(library, {currentEmotionLabels, resonates?})`：无「情感标签」者单列；
    当前情绪标签**空集 ⇒ `undetermined`**（「没拿当前情绪」≠「没有共鸣」）；`resonates` 缺 ⇒ `undetermined`（A5／A6）；
  - `matchByModel({entryIds, rationale})`：**保真透传**，不加任何 gating（加 gating ＝ 代码替模型判「该不该想起」）；
    重复 id／空 id／空 `rationale` ⇒ **抛错**（A7）；
  - `matchByExplicitRequest(userMessage)`：时间指代词表（`PAST_REFERENCE_MARKERS`，词表取自 L288 原样句「明确提及**过去的事**」，**非数值**）
    ＋ **定位声明** `EXPLICIT_REQUEST_JUDGMENT_KIND`＝「必要条件近似…命中只作候选，不是判定」（A8）。
- 机检：A1–A8 ＋ 负控制 A2n／A3n／A5n／A8n。

### 条目 B · **提取 → 可改写窗口（再巩固）**（`记忆系统.md` L94–113）

- 依据（原样句）：L100「**提取使记忆进入一个**可以被改写的窗口**（再巩固）**,在那个窗口里更新过的记忆,旧的恐惧反应可以不再出现」；
  L104「而我们的库里已经有了入口 —— 日记系统的重读与主动联想检索」；
  L108 代码块「记忆（被提取）──▶ 情绪　入口 = 提取（重读 / 联想检索）／而它走的是评价通路,不是直连」；
  L112–113「为什么**重读**会同时刷新激活值**与**带来新情绪 —— **因为重读不是『再看一遍』,是把它重新交回给评价层过一遍**」。
  判定出处：`design-diff-memory.md` **#10**（缺失／修代码／中）；待处置清单未列；清单片「L100~L113︱N｜…｜/」。
- 改前：`grep -rn -E "再巩固|reconsolidat" app/src/` ⇒ **0 命中** —— 「提取」与「改写」之间**没有任何状态**：
  `retrieve()` 只读、`writeMemory()` 直落，**中间那次「交回评价层」没有落点**。
- 改后（**补**，`library.ts`／`activation.ts` 一字未改）：
  - `openFrom(source, extraction, previous?)`：**唯一**的窗口开启动作；`source` 只许 L104 的两个入口
    （`'重读' | '主动联想检索'`，第三个 ⇒ **抛错**）；反复提取＝同一窗口续开（`updates` 保留、`openedAt` 更新）；
    拿别的条目续窗 ⇒ **抛错**（B2）；
  - `applyWithin(window, {text, activation, atEpochSeconds, viaAppraisal})`：**只追加**、返回新窗口（不可变，B1）；
    `viaAppraisal !== true` ⇒ **抛错**（L108「走的是评价通路,不是直连」）；时刻早于开启 ⇒ **抛错**（B2）；
  - `close(window, closedAt)`：留档「窗口里到底改了什么」；**0 次更新** ⇒ `changed=false`（「提取了但没改写」是合法结果，不伪造改写）（B3）；
  - **窗口不带任何时长/过期字段**（L100 只说「一个可以被改写的窗口」，没有长度）⇒ 不发明未载的数值（B4）。
- 机检：B1–B4 ＋ 负控制 B1n ＋ 5 条「必须真报错」。

### 条目 C · **记忆注入：极简提示 ＋ 单次 ≤3 条**（`记忆系统.md` L392–410 §七）

- 依据（原样句）：L394–396「**形式:极简提示**」「**不是全量加载。** 每轮只有**被检索到的**记忆被注入,且以极简提示形式出现」；
  L405「1. **单次注入不超过 3 条**」；L406–408 三纪律原样句；L410「第三条是**反绑死**的核心」；
  L436–437「记忆是**情绪来源里的「记忆注入」那一项**,它进入**评价**…**这是记忆影响现在的最短路径**」。
  判定出处：`design-diff-memory.md` **#15**（缺失／修代码／中，原话「≤3 条上限与极简提示形态均无落点」）；
  待处置清单第 7 条；清单片「L393~L401·L405︱N｜…｜/」。
- 改前：`grep -rn "memoryInjection" app/src` ⇒ **1 命中**＝`core/numeric/eight-steps.ts:51` 该行本身（**只有输入名**，无生产者）；
  `core/injection.ts` 全文 0 处「记忆」；`≤3` 与极简提示形态均无落点。
- 改后（**补**；**没有**去改 `eight-steps.ts`／`core/injection.ts`，二者在写域外）：
  - `INJECTION_LIMIT_MAX = 3`（**照抄 L405 原样句**，不是本单自定）＋ `INJECTION_DISCIPLINES`（L406–408 三条原样句）；
  - `renderMemoryInjection({recalled, limit, headerPrefix?, bulletPrefix?, emptyPlaceholder?})`：
    取前 `limit` 条拼极简块；被截掉的条目**如实进 `droppedByLimit`**（不静默丢）；`formKind`／`disciplines` 随产出报出；
  - **拒收**（真报错）：`limit` 越界（4）／非整数／为负／条目 id 空或重复（C3）；
  - 形态**实例文案不写死**：资产 L398–402 的示例自标「某个具体角色的实例」（L180／L448 同款标注）
    ⇒ `headerPrefix`／`bulletPrefix` 缺 ⇒ `undetermined`（`mem_injection_form`），**不代拟**；**无被检索条目** ⇒ 空块 ＋ `empty=true`（不编造一条注入）。
- 机检：C1–C4 ＋ 负控制 C2n ＋ 4 条「必须真报错」。

## 2. 断言与负控制（`app/selfcheck/check-miss-mem.mjs`，**20 条判据全 PASS**）

- 口径：**另写同形状桩**，用**同一条判据**对桩求值 ⇒ 桩必须**不被判过**；桩也过 ⇒ 该行 FAIL（＝判据没有分辨力）。
  桩与判据都写在检查件里（**不调被测函数自证**）。检查件单进程、零 spawn、只读 ⇒ 被 `check-all.mjs` 收录。
- 负控制 **8 条**：A2n（四条都标「模型触发」）／A3n（无标签按不匹配丢掉）／A5n（无情感标签按不共振丢掉）／
  A8n（恒 `true` 桩）／B1n（就地改入参对象）／C2n（不设上限 4 条全塞）＋ 三组「必须真报错」（A7 三条／B2 五条／C3 四条）。

**真回退实测**（临时改源码 → 重建 dist → 跑同一件；**已全部还原**）：

| 回退（临时改源码） | 读数 | 退出码 |
|---|---|---|
| `injection.ts`：`limit` 越界校验置 `false` | `FAIL C3 拒收（四条各自真报错）` | **1** |
| `reconsolidation.ts`：`viaAppraisal` 校验置 `false` | `FAIL B2 拒收（五条各自真报错）` | **1** |
| `retrieval-triggers.ts`：给「情感共鸣」加 `modelOnly: true` | `FAIL A2 只有「主动联想」是模型触发（真=false 桩A2n=false）` | **1** |

还原后 `grep -rn "临时回退" app/src/core/memory/` ⇒ **无命中**；重建后 20/20、exit 0（日志留档 `_tmp/miss-mem/nc-*.log`）。

## 3. 回归读数（本单实跑，命令原样 ＋ 退出码）

| 命令（原样） | 退出码 | 读数（尾段） |
|---|---|---|
| `$n app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` | 0 | 无输出（干净构建） |
| `$n app/selfcheck/check-miss-mem.mjs` | 0 | `[check-miss-mem] 断言 全过；负控制 8 条；自指纹 145d55519a03`（20 行 PASS） |
| `$n app/selfcheck/check-mememo.mjs`（既有记忆判据，含「写入口恰 5 条」C10） | 0 | `[check-mememo] 31/31 通过` |
| `$n app/selfcheck/check-mem-three-quantities.mjs` | 0 | `断言 全过；检查件行数=313` |
| `$n app/selfcheck/check-mem-emo-partial2.mjs` | 0 | `18/18 通过` |
| `$n app/selfcheck/check-code-health.mjs` | **1** | `FAIL ① 单文件 ≤ 400 行 — 文件=172;越线=["cli/ui-shell.ts:439"]`；②③④⑤ 全 PASS，**写入口=5** |
| `$n app/selfcheck/check-all.mjs --filter miss-mem` | 0 | `{"total":69,"passed":1,"failed":0,"skipped":68,"failures":[]}` |
| `$n app/selfcheck/check-all.mjs` | **1** | `{"total":69,"passed":50,"failed":3,"skipped":16}`，failures=[`check-invariants-world.mjs`／`check-miss-emo-aff.mjs`／`check-miss-safety.mjs`] |

**如实记（不裁他单）**：

1. `check-code-health` 的 ① 越线件是 **`app/src/cli/ui-shell.ts`（438 行）**——**不是本单产物**（本单写域不含该文件；
   另有并行单在改 UI 文案）。本单三件最长 193 行／检查件 210 行，**均在 400 行内**。
2. `check-all` 的 3 条 failures 与 `check-invariants-world.mjs`／`check-miss-emo-aff.mjs`／`check-miss-safety.mjs`
   同名（后两件是**并行单正在落盘的检查件**）；**本单的 `check-miss-mem.mjs` 不在 failures 里**（filter 单跑 exit 0）。
   本单**不报「failed 数＝0」**，也不把这三条记在本单账上；`baseline` 因并行批次不可比，**只报绝对读数**。
3. 涉及「不得新增写入口」：`WRITE_ACTIONS` 恰 5 条未变（`check-mememo` C10 仍过；`check-code-health` 末行 `写入口=5`）。
   本单新增的三个文件**都在 `core/memory/` 内**，属既有记忆库边界，不引入新写入口。

## 4. 未决项（**不在本单写域 / 不由我定**）

1. **「情感标签」字段仍未登记**：条目 A 的「情感共鸣」需要一个**情感标签**字段（资产 L209「该事件的**主导情绪**（10 维情绪指纹的简写）」，
   与 A/B 批已落的 `associationTags`／`importance` 同属九字段表），但 `MemoryEntry` 在 **`app/src/types/memory.ts`**
   ——**本单写域外**，故 `matchByEmotion` 只接受**结构参数**（`{id, emotionalTag?}`），**没有**去改 `MemoryEntry`。
   ⇒ **需所有者/后续单在 `types/memory.ts` 补 `emotionalTag?: string` 并接线**。
2. **「情感强度」字段同样缺席**（L210 `0–10`）：本单**只判它的在场与否**、不取任何阈值；登记同上。
3. **三条新函数都是「无生产调用点」的纯函数**：`eight-steps.ts` 的 `memoryInjection` 消费者、
   `core/injection.ts` 的注入块拼装点、`cli/stage5.ts` 的检索路径**都不在本单写域** ⇒
   本单**只落形态与纪律**，**不接线**（接线＝改他单的文件）；L436–437「记忆→评价最短路径」**仍是断的**。
4. **竞争抑制**（L322–331「取 top 2k…竞争者分数减半」）**本单没做**：它的「2k／k」与「减半系数」是**取值位**
   （`mem_top2k_candidates` 自标 `team-constructed`，系数未定）⇒ 按「取值属 B 类」纪律**本单不落**，只在此登记。
5. **`mem_mood` / `mem_mood_now` / `mem_weight`**（L66–92）**本单没做**：三字段的**重算时机**（「每一次提取时按当下状态重算」）
   需要情绪侧现状输入，且属**新字段＋新取值位**，不在本单三条之内。

---

本报告只记录本单改了什么、跑了什么；**不宣称任何「无损失／无影响／等价」**——影响面由核验方判。条款解释权在所有者。
