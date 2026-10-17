# impl-miss-init13 —— 未见211 · 初始化/人格（第十三组）：落三条结构实现

> 单号 `miss-init13`｜写域：`app/src/core/init/**`、`app/selfcheck/check-miss-init13.mjs`、本件、`_tmp/miss-init13/**`｜**只改初始化侧**。
> 口径：只落**名／形状／必填**，**不动数值**（唯一出现的 `0` 是资产 L209 自己写死的字面「情感强度为 0」，只作链条文字登记，
> 不做数值断言）；凡文字逐字取自资产行；资产未裁处一律**真抛**。本件自陈：只报「改了什么／跑了什么／未决项」，
> **不下**「无损失／无影响／等价」一类断言。绑定 Node＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`（记 `$n`）。
> 本工作区**不是 git 仓库**。

## 0 · 交付物与指纹（sha256 前 16 位；行数＝按换行切）

| 文件 | 字节 | 行 | sha256_16 |
|---|---|---|---|
| `app/src/core/init/moodless-metadata-infeasible.ts`（新） | 2751 | 56 | `05d7ba458d5fa7f0` |
| `app/src/core/init/mood-owner-at-first-recall.ts`（新） | 1607 | 34 | `824aeb63036afc45` |
| `app/src/core/init/no-past-before-first-recall.ts`（新） | 2530 | 47 | `b188715e0f2b5705` |
| `app/selfcheck/check-miss-init13.mjs`（新） | 10866 | 182 | `26ca11f9df0d6a48` |

- **只新增、未改既有件**：三件源件皆无 `import`、无 I/O、不落盘；未触 `core/persona/**`、`core/memory/**`、`core/world/**`、
  `core/numeric/**`、`core/diary/**`、`adapters/**`、`app/data/**`、根 `*.md`。既有 `core/init/**` 22＋3 件一字未动。
- **未新增写入口**：机检件自打 W1「写入口= 5 条」（读 `adapters/ui-api.ts` 的 `WRITE_ACTIONS`）。
- **构建产物**：按全批约束 3 自跑 `tsc -p app/tsconfig.build.json`，`app/dist` 新出三件的 `.js`／`.d.ts`／`.js.map`（各 3 件，共 9 件）。

## 1 · 落了哪三条（依据原样句 ＋ 判据）

### 条目 1｜§5.2「先把一条不可行排除掉」：`"当作一直存在、不标情绪"` 走不通 ＋ 五步链 ＋ 问题形态（新 `moodless-metadata-infeasible.ts`）

- **依据**：`初始化清单.md` L206「**先把一条不可行排除掉:**」／L208「> **"当作一直存在、不标情绪"是走不通的 ——**」／
  L209「> **记忆的检索靠情绪匹配:没有情绪指纹 → 情感强度为 0 → 激活值最低 → 永远不会被检索到 → 等于不存在。**」／
  L211「**所以真正的选择不是"要不要元数据",而是"它什么时候产生"。**」。
- **改前**：IL 行（`design-code-pending-master.md`）只列 L218／L222~L223；L206–L211 **无独立行**；`app/src/core/init` 内
  `一直存在`／`不标情绪` **0 命中**。
- **改后**：`INFEASIBLE_METADATA_OPTION`（L208 逐字）＋`INFEASIBLE_METADATA_CHAIN`（L209 五步，按资产箭头次序）＋
  `METADATA_QUESTION_FORM`（L211「它什么时候产生」）／`METADATA_QUESTION_NOT`（「要不要元数据」）
  ＋`assertMetadataSchemeFeasible()`（命中被排除方案 ⇒ 真抛）＋`assertMetadataQuestionForm()`（问成「要不要元数据」或含混 ⇒ 真抛）。
- **未落**：情绪匹配的检索算法与「情感强度为 0」的数值判定（`core/memory/**`／`core/numeric/**`，他单写域，只读、不导入）。

### 条目 2｜§5.2 表行「用谁的情绪」＝**她此刻的情绪**,不是"当时"的（新 `mood-owner-at-first-recall.ts`）

- **依据**：`初始化清单.md` L220「| **用谁的情绪** | **她**此刻**的情绪**,不是"当时"的 |」。
- **改前**：IL 行只覆盖同表 L218／L222~L223；L220 **无独立行**；`app/src` 内 `用谁的情绪` **0 命中**。
  `initial-memory-marks.ts` 承接 L217／L218、`first-recall-route.ts` 承接 L219／L222–L223，**都未落 L220**。
- **改后**：`MOOD_OWNER_ROW`（L220 行名）＋`MOOD_OWNER`（「她此刻的情绪」）＋`MOOD_OWNER_NOT`（「当时」）
  ＋`assertMoodOwner()`（任何别的来源，含「当时的情绪」「她当时的情绪」／空串，各自真抛）。
- **未落**：情绪怎么算、新情绪怎么写（`core/numeric/**`／`core/diary/**`，他单写域）。

### 条目 3｜§5.2 那句「必须写进文档的话」：**她没有过去**＋不造时序（新 `no-past-before-first-recall.ts`）

- **依据**：`初始化清单.md` L225「> ### ★ 而由此得到一句必须写进文档的话」／L227「> **她没有过去 —— 她的过去是在「第一次想起」那一刻生成的。**」／
  L229「**这一句把它整件事变简单了:不需要造一段时序,不需要回答"第 3 条发生在第 1 条之后吗"。**」。
- **改前**：IL 行无 L225–L229；`app/src` 内 `她没有过去` **0 命中**；`first-recall-triggers.ts` 只承接触发两侧与来历定性。
- **改后**：`NO_PAST_SENTENCE`（L227 逐字）＋`NO_TIMELINE_NEEDED`／`NO_ORDERING_QUESTION`（L229 逐字）＋`PAST_GENERATED_AT`（「第一次想起」）
  ＋`assertNoPrequelTimeline()`（要造时序 ⇒ 真抛）＋`assertPastGeneratedAt()`（说「初始化时生成过去」／空串 ⇒ 真抛）。
- **未落**：「第一次想起」的阈值与衰减（`first-recall-triggers.ts` 已承接触发两侧；衰减式归 `core/numeric/**`）。
  本件**不建条目序**：L229 的「第 3 条」只作引文登记。

## 2 · 跑了什么（命令 ＋ 退出码 ＋ 尾部读数）

1. 自验（正样本＋负控制真报错＋引用逐字面＋写入口）：

```
$n app/selfcheck/check-miss-init13.mjs
→ A1 被排除=当作一直存在、不标情绪；链条=没有情绪指纹 → 情感强度为 0 → 激活值最低 → 永远不会被检索到 → 等于不存在
  A2 问题形态=它什么时候产生（不是「要不要元数据」）
  B1 行名=用谁的情绪；取值=她此刻的情绪；不是=当时
  C1 句子=她没有过去 —— 她的过去是在「第一次想起」那一刻生成的。；生成于=第一次想起
  Q1 引用逐字面命中 8/8
  PASS Q-nc 改字引文（L227 那一刻生成→那一刻之前生成）⇒ 不命中（比对器会红）
  W1 写入口= 5 条
  [check-miss-init13] failed=0（断言 10 条负控制真报错）
退出码 0
```

2. 负控制模式（挖空判据 ⇒ 应静默通过，证明判据承重）：

```
$n app/selfcheck/check-miss-init13.mjs --nc
→ 5 条挖空点全部「静默通过」
  [check-miss-init13 --nc] 挖空后静默数=5（期望 5）
退出码 0
```

3. 构建（改了 `app/src/**`，末尾自跑）：

```
$n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json
BUILD_EXIT=0（无输出）
```

4. 总闸：

```
$n app/selfcheck/check-all.mjs --filter miss-init13
→ {"total":152,"passed":1,"failed":0,"skipped":151,"exit":0}   退出码 0

$n app/selfcheck/check-all.mjs
→ {"total":152,"passed":128,"failed":1,"skipped":23,"exit":1,
   "failures":[{"file":"check-miss-mem14.mjs","code":1,"error":""}]}   退出码 1
```

- 如实登记：全量总闸**唯一失败件＝`check-miss-mem14.mjs`**，**不在本单写域**（本单未建、未改、未导入该件；
  同批他单正在并行落该文件）。本单不做归因、不代跑他单检查。

5. 侧栏读数（本单关心的四处）：

```
$n app/selfcheck/check-ts-refs.mjs      → 读数：引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0   退出码 0
$n app/selfcheck/check-source-newer-than-dist.mjs → 源 .ts=332；stale=0；missing=0；PASS   退出码 0
$n app/selfcheck/check-dist-sync.mjs    → 源 .ts=332;dist .js=332;.d.ts=332;.js.map=332；PASS 一一对应=true   退出码 0
```

## 3 · 未决项（不自裁，只挂账）

1. **三条都在 IL 表外**：`design-code-pending-master.md` 的 IL 行仍只列 `L37·L70`／`L78`／`L81`／`L82~L84`／`L80`／`L95`／`L98`／
   `L190~L202`／`L218`／`L222~L223`／`L131·L266~L271`／`L151`／`L163~L171`／`L284~L295`／`L294~L295`／`L299`／`L303`／`L338·L346`／
   `L340~L341`／`L386~L392` ⇒ 本单三条如实标为**补格**，需有写域的单补对账（本单不写该表）。
2. **「情感强度为 0」只作文字**：L209 的 `0` 未被本件当判据使用（无 `value !== 0` 一类断言）；该量怎么算、何时为 0 归 `core/memory/**`。
3. **L220「她此刻的情绪」的「此刻」无时基定义**：本件只断言来源归属，未落"此刻"读的是哪一层缓存／哪个 tick（`core/time.ts`／
   `core/numeric/**` 他单写域）。
4. **L227／L229 与「第一次想起」触发面的边界**：触发两侧已由 `first-recall-triggers.ts` 承接；本单不重复、不并口径。
5. **行数口径**：本批约束写「≤80 行」，任务约束写「≤60 行」——按**更严的 60 行**执行（三件分别 56／34／47 行，含末尾换行）。
