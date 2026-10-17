# impl-miss-init15 —— 未见211 · 初始化/人格（第十五组）：落三条结构实现

> 单号 `miss-init15`｜写域：`app/src/core/init/**`、`app/selfcheck/check-miss-init15.mjs`、本件、`_tmp/miss-init15/**`｜**只改初始化侧**。
> 口径：只落**名／形状／必填／禁止面**，**不动数值**（出现的 `0`／`300 多次`／`≤ 5 条` 全是资产字面，只作文字登记，**不做数值断言**）；
> 汉字逐字取自资产行（去强调符／去表线／去反引号），资产未裁处一律**真抛**。本件自陈：只报「改了什么／跑了什么／未决项」，
> **不下**「无损失／无影响／等价」一类断言。绑定 Node＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`（记 `$n`）。
> 本工作区**不是 git 仓库**。

## 0 · 交付物与指纹（sha256 前 16 位；行数＝按换行切）

| 文件 | 字节 | 行 | sha256_16 |
|---|---|---|---|
| `app/src/core/init/core-memory-question-pending.ts`（新） | 3927 | 58 | `7aae0a2ab9ee080c` |
| `app/src/core/init/initial-memory-metadata-pending.ts`（新） | 4433 | 60 | `252283b5a62cfda3` |
| `app/src/core/init/checklist-missing-scopes.ts`（新） | 3733 | 58 | `10474e610d4ca4c1` |
| `app/selfcheck/check-miss-init15.mjs`（新） | 13561 | 203 | `75c77ff0450b1d2b` |

- **只新增、未改既有件**：三件源件皆无 `import`、无 I/O、不落盘；未触 `core/persona/**`、`core/memory/**`、`core/world/**`、
  `core/numeric/**`、`core/diary/**`、`adapters/**`、`app/data/**`、根 `*.md`。既有 `core/init/` 31 件 `.ts` 一字未动；
  改后该目录 34 件 `.ts`＝31＋本单 3 件。
- **未新增写入口**：机检件自打 W1「写入口= 5 条」（读 `adapters/ui-api.ts` 的 `WRITE_ACTIONS`）。
- **构建产物**：按全批约束 3 自跑 `tsc -p app/tsconfig.build.json`，`app/dist/core/init/` 新出三件的 `.js`／`.d.ts`／`.js.map`（各 3 件）。

## 1 · 落了哪三条（依据原样句 ＋ 判据）

### 条目 1｜§3.3「★ 关键一问」：初始的那几条**进不进核心记忆表**（新 `core-memory-question-pending.ts`）

- **依据**：L101（问题）／L103「**核心记忆表是「最深的 ≤ 5 条」,而成长值 = 它的函数。**」／
  L107（**不进** ⇒ 成长值 = 0 → 实际底色 = 基础值，一出生就是"未成长"的，自洽）／L108（**进** ⇒ 一出生就带着成长＝"已经被过去塑造过"）／
  L110「**两种都讲得通,而它决定的是:她的起点是"空白"还是"已经有分量"。**」／L111「**⚠️ 本文不裁,登记为待裁。**」；
  裁决面 L182「✅ **不进** —— 记忆库有初始条目,**核心记忆表为空**」。
- **改前**：IL 行（`design-code-pending-master.md` L87）里 L101–L111 **无独立行**；`app/src` 内 `进不进`／`已经有分量` **0 命中**
  （`core-memory-empty.ts` 承接的是 §5.1 的**空表判据**，不是 §3.3 的两选与后果对比）。
- **改后**：`CORE_MEMORY_QUESTION`／`GROWTH_IS_FUNCTION_OF_CORE`／`CORE_MEMORY_CHOICES`／`CORE_MEMORY_CONSEQUENCES`
  （两选后果逐字）／`START_IS_THE_STAKE`／`QUESTION_REGISTERED_OPEN`（L111）／`RULING_ON_CORE_MEMORY`（L182 逐字「不进」）
  ＋`assertInitialEntriesNotCore()`（选「进」⇒ 真抛）＋`assertQuestionNotOpenAnyMore()`（仍把 L111 当可自选 ⇒ 真抛）。
- **未落**：「≤ 5 条」这个上限值本身（资产括注，本件不复制）；§5.1 的空表断言（归 `core-memory-empty.ts`）。

### 条目 2｜§3.3「初始记忆条目的元数据从哪来」：**三行待填 ＋ 一条必填性**（新 `initial-memory-metadata-pending.ts`）

- **依据**：L113（问题）／L115「**每条记忆都带情绪指纹、激活值、情感强度。而初始的那几条:**」／
  L119（情绪指纹：是"她现在读它时的情绪"还是"当时的情绪"?**两者不同**）／L120（激活值：若按 ACT-R…**那初始的几条没有"写入时刻"**）／
  L121（遗忘度：同上）／L123「**这三样在"从零开始"时都没问题(没有初始条目)。**」／L124「**而一旦用户选了"她记得",它们就必须有定义。**」／
  L125「**⚠️ 登记为待裁。**」。
- **改前**：L113–L125 **无独立行**；`app/src` 内 `从零开始` **0 命中**，`遗忘度` 只出现在 `core/compile/param-ranges-derived.ts` 的**区间推导**里
  （与"初始条目"无关）。已存在件各占**别的**切面：`initial-memory-marks.ts`（L217／L218 带与不带）、
  `moodless-metadata-infeasible.ts`（§5.2 L206–L211）、`first-recall-route.ts`（L219 何时产生）。
- **改后**：`METADATA_QUESTION`／`EVERY_MEMORY_CARRIES`（正文三样）／`INITIAL_METADATA_ROWS`（表三行，逐字）／
  `NO_INITIAL_ENTRIES_NO_PROBLEM`／`MUST_BE_DEFINED_IF_SHE_REMEMBERS`／`METADATA_STILL_OPEN`
  ＋`assertNoMetadataWithoutInitialEntries()`（无初始条目却给槽位 ⇒ 真抛）＋`assertMetadataDefinedIfRemembered()`（三样缺任一件 ⇒ 真抛）
  ＋`assertMetadataSourceStillOpen()`（自行把来源当已裁 ⇒ 真抛）。
- **未落**：三样各自的**实际来源**（L125 明写待裁）；也不并表 —— L115 正文写「情感强度」、L121 表列写「遗忘度」，**两处名不同**，本件只留账。

### 条目 3｜§一「为什么需要这张清单」：**三样没被初始化的东西 ＋ 起点命题**（新 `checklist-missing-scopes.ts`）

- **依据**：L12「**`角色初始化` 现在只初始化「她是一个什么样的人」**」／L13「**没有初始化「她活在什么地方」「从什么时候开始」「之前发生过什么」**」／
  L19（世界系统只写的锚点行）／L21「**—— 而 `k₀ / h₀ / w₀` 从哪来,没人管。**」／L25「**它决定了她的"今天"有没有"昨天"。**」／
  L26「**而「她的今天是否依赖于昨天」—— 正是本项目的核心命题之二。**」／L27「**一份没有起点的状态,就是一个伪装成连续性的快照。**」。
- **改前**：`app/src` 内 `伪装成连续性`／`她的今天`／`从什么时候开始` **0 命中**；IL 行只列 L35 起的清单总表，§一 的**诊断面**无独立行。
- **改后**：`ONLY_SELF_IS_INITIALIZED`／`MISSING_INIT_SCOPES`（三样关闭集）／`WORLD_SYSTEM_ONLY_SAYS`／`ANCHOR_ORIGIN_UNOWNED`／
  `START_DECIDES_HER_TODAY`／`CORE_THESIS_TWO`／`STATELESS_IS_FAKE_SNAPSHOT`
  ＋`assertMissingScopes()`（多一样／少一样／改字 ⇒ 真抛）＋`assertStartIsRequired()`（把没有起点的状态当连续 ⇒ 真抛）。
- **未落**：锚点三元组 `(k₀,h₀,w₀)` 的**取值链**（归 `world-anchor-triple.ts`／`world-seed.ts`，他单写域：只读、不导入）；
  L15 的 `300 多次`／`零` 只作文字，本件不做计数。

## 2 · 跑了什么（命令 ＋ 退出码 ＋ 尾部读数）

1. 自验（正样本＋负控制真报错＋引用逐字面＋写入口）：

```
$n app/selfcheck/check-miss-init15.mjs
→ A1 问=初始的那几条,进不进核心记忆表；两选=不进/进；裁决=不进
  B1 问=初始记忆条目的元数据从哪来；三行=情绪指纹/激活值/遗忘度
  C1 只初始化=角色初始化 现在只初始化「她是一个什么样的人」；缺项=她活在什么地方/从什么时候开始/之前发生过什么
  Q1 引用逐字面命中 23/23
  PASS Q-nc 改字引文（L107 成长值 0→1、未成长→已成长）⇒ 不命中（比对器会红）
  W1 写入口= 5 条
  [check-miss-init15] failed=0（断言 9 条负控制真报错）
退出码 0
```

2. 负控制模式（挖空判据 ⇒ 应静默通过，证明判据承重）：

```
$n app/selfcheck/check-miss-init15.mjs --nc
→ 7 条挖空点全部「静默通过」
  [check-miss-init15 --nc] 挖空后静默数=7（期望 7）
退出码 0
```

3. 构建（改了 `app/src/**`，末尾自跑）：

```
$n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
BUILD_EXIT=0（无输出）
```

4. 总闸（过滤）：

```
$n app/selfcheck/check-all.mjs --filter miss-init15
→ {"total":162,"passed":1,"failed":0,"skipped":161,"exit":0,"failures":[]}   退出码 0
```

5. 侧栏读数：

```
$n app/selfcheck/check-dist-sync.mjs             → 源 .ts=353;dist .js=353;.d.ts=353;.js.map=353；PASS 一一对应=true   退出码 0
$n app/selfcheck/check-source-newer-than-dist.mjs → 源 .ts=353；stale=2；missing=0；FAIL   退出码 1
    两件 stale＝core/memory/growth-properties.ts(+6555ms)、core/memory/model-writeback-paths.ts(+1637ms)，
    **不在本单写域**（本单三件不在 stale 列表里）；本单不改它们，也不代跑别单的构建。
$n app/selfcheck/check-ts-refs.mjs              → 读数：引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0   退出码 0
```

## 3 · 未决项（不自裁，只挂账）

1. **三条都在 IL 表外**：`design-code-pending-master.md` L87（IL 行）只列 L35／L37·L70／L78／L80~L84／L95／L98／L190~L202 等；
   本单三条（L101–L111／L113–L125／L10–L30）如实标为**补格**，需有写域的单补对账（本单不写该表）。
2. **`0`／`300 多次`／`≤ 5 条` 只作文字**：无 `=== 0` 之外的数值断言、无区间判定；`成长值 = 0` 是 L107 的字面。
3. **与 §5.1 的分界**：`core-memory-empty.ts` 断言"初始化期核心记忆表为空"（L192／L198／L202），本单条目 1 只落 §3.3 的**两选与后果对比**
   与 L182 的裁决面；两处口径**未合并**，也未回改（非本单写域）。
4. **§3.3 与 §五 的文本张力如实留账**：L111「本文不裁,登记为待裁」 vs L182「✅ 不进」。本单把 L111 登记为"当时的口径"，
   把 L182 登记为"裁决面"，并让**把 L111 当可自选**的实现**真抛** —— 谁作准，不由本单裁。
5. **元数据三行的来源仍空**：L125 明写待裁；本单只落"必须有定义"与"不许自行定来源"两面，未产出任何来源数据。
6. **行数口径**：全批「≤80 行」／任务「≤60 行」——按**更严的 60 行**执行（三件 58／60／58 行）。
