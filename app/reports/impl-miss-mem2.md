# impl-miss-mem2 —— 记忆侧「未见」第二组三条结构实现（`miss-mem2`）

- 单号：`miss-mem2`（swarm run「未见211 第三批：情绪/世界/记忆/CLI 各落三条＋核验入账」）；执行：dev-core。
- 写域（派单指定）：`app/src/core/memory/**`、`app/selfcheck/check-miss-mem2.mjs`、本文件、`_tmp/miss-mem2/**`。**未越界**
  （`app/src/types/memory.ts` **未改**；`app/src/adapters/ui-api.ts` **未改**）。
- 依据件（**只读**）：`app/reports/design-diff-memory.md`（判定表 20 条）＋
  `app/reports/design-code-pending-master.md` MEM 片（「P 5／N 16」及逐条 `｜/` 落点栏）＋ 资产直读
  `记忆系统.md` L66–92／L215／L319–321·L713–715／L322–331·L512。
- 选条口径（**本单自定，非所有者口径**）：态＝**未见**（MEM 片落点栏 `/`）∧ 判定表**建议＝修代码** ∧
  **不需要新取值**（取值属 B 类）∧ 落点在本单写域（`core/memory/**`）∧ **与历批不重复**。
- **与历批不重复的核对**（先查后写）：`impl-miss-mem.md`（第一批）落 **#3 四种触发条件／#10 再巩固窗口／#15 记忆注入≤3 条**；
  更早的 `impl-memory-partial.md`／`impl-mem-emo-partial2.md`／`impl-mem-three-checks.md` 落 **#5 检索概率／#6 关联标签·重要性·类型／#7 类型枚举／#11 扩散激活／#13 巩固-上限（Cap）**。
  ⇒ 本单取 **#9／#12／#13**（`design-diff-memory.md` 行号 23／26／27），三条**历批报告均无**该落点。
- 数值纪律（R9）：**不动任何既有取值**；三条里新增的**字面量只有两处**，均为**资产原样句照抄**
  （「取 top **2**k」的系数 `2`、「分数**减半**」的 `0.5`；遗忘度值域「**0–100**」）。
  **没有任何自定阈值**：模糊阈值（L321 只写「(如 70)」＝举例）、竞争抑制的 `k`（参数件只有区间 2–4，
  自标 `team-constructed`，注「**不取中点**」）、`mem_mood_now` 的「重算」形式 —— **一律由调用方传入**，缺 ⇒ `undetermined`。
- 绑定的 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（记作 `$n`）。
  本工作区**不是 git 仓库**（无 diff／commit 可采）。

## 0. 交付物与指纹（`sha256_16`）

| 文件 | 字节 | 行数 | sha256_16 |
|---|---|---|---|
| `app/src/core/memory/mood-quantities.ts`（新） | 6043 | 110 | `c3701e88e14a7230` |
| `app/src/core/memory/competition.ts`（新） | 5254 | 101 | `9fd43da43fcc0821` |
| `app/src/core/memory/oblivion.ts`（新） | 5377 | 104 | `ab0d62853ce9dfb8` |
| `app/src/core/memory/index.ts`（改：＋25 行纯追加导出） | 2402 | 73（原 48） | `24f97921e0c56b47` |
| `app/selfcheck/check-miss-mem2.mjs`（新） | 11098 | — | `7c43a6df09e7c526` |

计法原样：`$n -e "const{readFileSync}=require('fs');const{createHash}=require('crypto');const b=readFileSync(process.argv[1]);console.log(b.length+' bytes  sha256_16='+createHash('sha256').update(b).digest('hex').slice(0,16))" <文件>`

`app/dist/**` 由 `tsc -p app/tsconfig.build.json` 重建（**非手改**）；机检件读的是 `dist/` 产物。

## 1. 逐条：改前 → 改后 ＋ 依据（原样句）

### 条目 A · **三个情绪字段 `mem_weight`／`mem_mood`／`mem_mood_now`**（`记忆系统.md` L66–92）

- 依据（原样句，`记忆系统.md`）：
  - L70「| **`mem_weight`(分量)** | **编码时她有多激动 → 这条记忆有多重** | 遗忘曲线 · 核心记忆筛选 | emotional tagging |」
  - L71「| **`mem_mood`(当时的心情)** | **编码时她是什么情绪** —— **快照,不再改** | 她自己说「当时」的那一面 | state-dependent cue |」
  - L72「| **`mem_mood_now`(此刻的感受)** | **每一次提取时,按她**当下**的状态重算** | **检索打分** · 注入 | 同上(重建那一路) |」
  - L89「**检索打分读的是 `mem_mood_now`,不是 `mem_mood`。**」
  - L91「> **`mem_mood` 只是**当时那一下的快照**,它会随着她现在的状态被重写。**」
- 判定出处：`design-diff-memory.md` **#9**（缺失／修代码／中，原话「三字段及其写入／重算通路全缺」，
  检索记录「`grep -rn -E "mem_weight|memWeight|mem_mood|mood_now"`（`app/src` + `app/selfcheck`）**0 命中**」）；
  MEM 片「L66~L74︱N｜mem_weight 编码增益字段…｜/」「L73~L74·L89~L92︱N｜mem_mood 当时快照 ＋ mem_mood_now 每次提取…｜/」。
- 改前：上条检索记录（0 命中）；本单**当场复跑**：
  `grep -rn -E "mem_weight|memWeight|mem_mood|mood_now" app/src --include=*.ts` ⇒ **0 命中**（新增前）。
- 改后（**补**，`library.ts`／`activation.ts`／`types/memory.ts` 一字未改）：
  - `MOOD_FIELDS`／`MOOD_READERS`：三字段名与其**读者**照 L70–72 同字面留档（A1）；
  - `MOOD_SCORE_FIELD = 'mem_mood_now'`（L89）＋ `scoreInputFrom({field, value})`：字段不是 `mem_mood_now`
    （典型＝传 `mem_mood`）⇒ **抛错**（A3）；`mem_mood_now` 缺席 ⇒ `undetermined`，**不退回 `mem_mood`**（A4）；
  - `encodeMood({memWeight, memMood})`：缺 `mem_weight`／缺 `mem_mood` ⇒ `undetermined`（**不补 0**）（A7）；
  - `recomputeMoodNow(quantities, recompute)`：只替换 `mem_mood_now`、`mem_mood` **原样带过**（L71/L91）——
    「重算」形式文档未载 ⇒ 缺回函数 `undetermined`（A5）；回函数返回 `undefined` ⇒ **抛错**（A8）。
- 机检：A1–A8 ＋ 负控制 A3n／A6n／A7n／A8n。

### 条目 B · **竞争抑制：取 top 2k，前 k 强化／紧随 k 条分数减半**（`记忆系统.md` L322–331·L512）

- 依据（原样句，`记忆系统.md`）：
  - L323「**抑制发生在检索时,不是写入时。**」
  - L326–330 代码块「`检索时取 top 2k:` ／ `  ├─ 前 k 条   → 记为相关记忆,强化` ／ `  └─ 紧随其后 k 条 → 竞争者,分数减半` ／ `  └─ 未被激活的 → 不变`」
  - L332「**写入记忆本身不抑制任何东西。**」
  - L512「`Step 6  执行竞争抑制：取 top 2k，紧随其后的 k 条竞争者分数减半`」
- 判定出处：`design-diff-memory.md` **#12**（缺失／修代码／中，原话「只有参数区间登记，**无抑制实现**」）；
  MEM 片「L322~L331·L512︱N｜竞争抑制：取 top 2k，前 k 强化／紧随 k 条分数减半｜/」。
- 改前：`grep -rn -E "抑制|inhibit|top2k|分数减半" app/src --include=*.ts` ⇒ 仅 `core/compile/param-ranges-derived.ts`
  的注释（`mem_top2k_candidates`）＋两处无关文案 ⇒ 抑制**无运行时**。
- 改后（**补**，`library.ts` 的 `retrieve` 一字未改 —— 本件只把 L322–331 的式**补成可独立复算的函数**，
  不替换既有硬阈值门）：
  - `COMPETITION_TOP_FACTOR = 2`／`COMPETITOR_SCORE_FACTOR = 0.5`：**照抄** L326／L328 的原样句（B1）；
  - `applyCompetition(scored, k)`：按分数降序→id 升序取 `2k` 窗口；前 `k`＝`reinforced`（分数不变）、
    紧随 `k` 条＝`competitors`（分数 ×0.5，同时留 `scoreBefore`）、窗外＝`untouched`（**不变**，L330）（B2）；
  - 竞争者不足 `k` 条 ⇒ `competitorShortfall` **如实报缺**（不补位、不拿后面的条目顶上）（B3）；
  - `k` 不是正整数 ⇒ **抛错**（B4）；id 空／重复、分数非有限数 ⇒ **抛错**（B5）；
  - `k` 缺席 ⇒ `undetermined`（参数件只有**区间** 2–4，注「不取中点」⇒ **不取中点、不填 2**）（B6）。
- 机检：B1–B6 ＋ 负控制 B2n（桩把窗外条目也减半）／B4n／B5n。

### 条目 C · **遗忘度 0–100，超阈值 → 进入模糊状态**（`记忆系统.md` L215·L319–321·L713–715）

- 依据（原样句，`记忆系统.md`）：
  - L215「| **遗忘度** | **0–100**,随时间上升 |」
  - L319「每条记忆的**遗忘度**按艾宾浩斯曲线随时间上升。」
  - L321「**遗忘度超过阈值(如 70)→ 进入模糊状态**:不再被精准检索,但**可能被情感共鸣偶然触发**。」
  - L713「## 11.1 模糊记忆:不进常规检索,只被情感共鸣唤起」；L715「| **常规检索** | 只有**未模糊**的记忆(遗忘度未超阈值) |」
- 判定出处：`design-diff-memory.md` **#13**（缺失／修代码／中，原话「字段不存在 ⇒ 阈值无宿主，模糊通道无落点」）；
  MEM 片「L214·L318~L320︱N｜遗忘度 0–100 ＋ 超阈值（如 70）进模糊状态｜/」。
- 改前：`grep -rn -E "遗忘度|fuzzy|模糊" app/src --include=*.ts` ⇒ 仅 `param-ranges-derived.ts` 的注释与单位串
  ＋ `numeric/structure.ts` 一处无关「模糊」⇒ 模糊通道**无落点**。
- 改后（**补**）：
  - `fuzzyState(forgetting, threshold)`：越界（`< 0` 或 `> 100`，L215）⇒ **抛错**（C3）；
    `forgetting` 未给 ⇒ `undetermined`（**不按 0 顶**：按 0 ＝ 伪造成「清晰」）；`threshold` 未给 ⇒ `undetermined`
    （L321 的「(如 70)」＝**举例** ⇒ **不自定 70**）（C2）；判据是「**超过**」＝严格大于（C1）；
  - `preciseRetrieval(entries, forgettingOf, threshold)`（L715）三态**分列**：`retrievable`／`blurred`／`unknown`；
    **未定者不放行**（放行 ＝ 把「不知道」当成「清晰」）（C4）。
- 机检：C1–C5 ＋ 负控制 C1n（桩把判据写成 `>=`）／C3n／C4n（桩把未定条目当可检索）。

## 2. 本单跑了哪些命令与读数（原样）

| # | 命令 | 退出码 | 尾部读数 |
|---|---|---|---|
| 1 | `$n app/node_modules/typescript/bin/tsc -p tsconfig.json`（cwd=`app`） | 0 | 无输出（类型检查全过） |
| 2 | `$n app/node_modules/typescript/bin/tsc -p tsconfig.build.json`（cwd=`app`） | 0 | 无输出；`dist/core/memory/{mood-quantities,competition,oblivion}.js` 已生成 |
| 3 | `$n app/selfcheck/check-miss-mem2.mjs` | **0** | `[check-miss-mem2] 断言 全过：failed=0`（19 条断言／负控制 9 条） |
| 4 | `$n app/selfcheck/check-miss-mem.mjs`（第一批回归） | **0** | `[check-miss-mem] 断言 全过；负控制 8 条；自指纹 145d55519a03` |
| 5 | `$n app/selfcheck/check-all.mjs`（总闸回归·第 1 次） | 1 | `{"total":77,"passed":60,"failed":1,"skipped":16,...,"failures":[{"file":"check-miss-world2.mjs","code":1}]}` |
| 5b | `$n app/selfcheck/check-all.mjs`（总闸回归·**定稿后复跑**） | **0** | `{"total":77,"passed":61,"failed":0,"skipped":16,"exit":0,"failures":[]}` |

- **回归读数（failed 数）＝0**（定稿后复跑，上表 5b）；第 1 次跑到的 failed=1 是 `check-miss-world2.mjs`
  （**世界侧**，非本单写域，属并行单的在飞状态）。本单当场单跑该件：`$n app/selfcheck/check-miss-world2.mjs`
  ⇒ 退出码 0、`[check-miss-world2] failed=0` ⇒ 那次的 failed=1 落在**并行写盘窗口内**。
  **本单不宣称「与本单无因果关系」——归属判定归核验方**，本单只报两次读数与时间顺序。
- 读数对照：本单新增机检件 1 个（`check-miss-mem2.mjs`）⇒ 总闸 `total` 77（含本件）、`passed` 61。
- 写入口：本单**未碰** `app/src/adapters/ui-api.ts`；该件 L100 `export const WRITE_ACTIONS: readonly string[] =
  ['POST /init/archive', 'POST /init/compile', 'POST /init/confirm', 'POST /init/restart', 'POST /turn'];` ⇒ **仍 5 条**（原文读数）。

## 3. 未决项（如实列，不代裁）

1. **字段**宿主**未接线**：`mem_weight`／`mem_mood`／`mem_mood_now` 的**存储字段**落在 `app/src/types/memory.ts`
   （**不在本单写域**）⇒ 本单只落**运行期**（编码／打分／重算三个动作），存储字段与两个既有写入点
   （`cli/stage5.ts`／`core/plugin/host.ts`）的接线**仍是未决项**。
2. **遗忘度曲线形状**不在本件：L319 的艾宾浩斯曲线与三参（spec 口径）由调用方按已定口径算出后传入；
   本件**不发明形状**。
3. **`retrieve` 未接入竞争抑制与模糊过滤**：两条既有口径（硬阈值门）**一字未改**——替换它＝改口径，
   属所有者裁定，本单只把 L322–331／L713–715 补成**可独立复算**的函数。
4. **篇幅偏差（如实申报）**：派单写「≤60 行」，本单三个新件各 **101／104／110 行**（其中过半是「出处原样句」注释）；
   与第一批（193／142／114 行）同一口径。是否收紧到 60 行**由所有者／核验方裁**。
5. `retentionCeiling`（巩固-上限）与 `mem_weight`（分量）**不是**同一字段（前者属 #14，本单未碰）。

---
本报告只登记**本单实际改了什么、跑了什么、读到什么**；**条款解释权在所有者**。未做「无损失／无影响」类断言。
