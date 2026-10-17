# impl-miss-diary —— 未见 211 · 日记：落三条结构实现

> 单号：`miss-diary`｜写域：`app/src/core/diary/**`、`app/selfcheck/check-miss-diary.mjs`、本件、`_tmp/miss-diary/**`｜**只改日记侧**
> 口径：只落**结构**（标记／批注／重开），**不动数值**；取值未载处留桩、不发明默认值。
> 本件自陈：**只报「改了什么／跑了什么／未决项」，不下「无损失／无影响／等价」一类断言**（那属核验方）。
> 三态口径（已实现／部分／未见）取自 `app/reports/design-code-diary.md` §一 三列表。

## 1 · 选取（3 条，均自「未见 211」且**不需新取值**）

| # | 资产条款（行号＋原样句） | 片内三态 | 本轮动什么 |
|---|---|---|---|
| D1 | `日记系统.md:199`「**"划掉"不是第四态,是「有内容」上的一个标记。**」＋`:202`「内容**被保留在系统中**,但标记为私密 + 划掉。」 | 未见（片报告 §一 L199–203 行：检索 `划掉\|strike\|struck` 于 `app/src` **0 命中**） | **补**：`strikeEntry()` —— 只受理「有内容」的**标记**操作（`state` 不变、`text` 不动） |
| D2 | `日记系统.md:203`「**她可以在未来的某一天"重新打开"这段被划掉的文字。**」 | 未见（同上，**无落点**） | **补**：`reopenEntry()` —— 撤回 `struck`；`private` 因 `:202` 与划掉**并列**而原样保留 |
| D3 | `日记系统.md:244`「**批注** ｜ 日记库 ｜ 重读时她可能留一行 ｜ §9.3」＋§9.3 `:498`「### 重读可以留下一行批注」＋`:543`「**已定 A。**」（`:539`「**A. 绝不改正文,只能批注**」） | 未见（片报告 §一：检索 `批注\|annotation\|annotate` 于 `app/src` **0 命中**） | **补**：`annotateEntry()` —— **只追加**批注，`text` 一字不改 |

**为什么是这三条**：三条都属「结构能做、取值不做」——
D1／D2 只需要一个**布尔标记**与一个**撤回**，`struck`／`private` 的语义逐字来自 L199／L202／L203；
D3 的载体（`annotations`）两栏 `实际书写时间`＋`正文` 都是同件 `:183`／`:186` 已载字段，
**时刻由调用方传入** ⇒ 本单**没有任何自定数值**。
未动 D2 里未载的那半边：`:202` 只说「标记为私密 + 划掉」，**没说重开时私密要不要一并翻回去** ⇒ 留在 §4 未决项，不猜。

## 2 · 改前 → 改后（逐条＋依据）

### D1 划掉标记（`app/src/core/diary/library.ts`）

- **改前**：全仓无落点（片报告 §一「划掉」行：`0 命中`）。`DiaryEntry`（`app/src/types/memory.ts:165`）只有
  `date/state/author/text/trace/inferred/backfilled` 七项，**没有任何标记位**。
- **改后**：
  - `library.ts:134–141` 注释写明依据与守卫；`:141` `export function strikeEntry(library, date): readonly DiaryEntry[]`
  - `:143–145` 无此日 ⇒ 抛；`:146–148` `state !== '有内容'` ⇒ 抛（`空白日` 无正文可划、`断档` 不是她的选择）；
    `:149` `{ ...entry, struck: true, private: true }` —— **`state` 与 `text` 一字不改**。
  - `types/memory.ts:181` `readonly struck?: boolean;`｜`:186` `readonly private?: boolean;`（**可选**，既有构造点一字不改）
- **依据（逐字）**：`日记系统.md:199`、`:202`；`types/memory.ts:159` 三态联合**未扩展**（L199 明写「不是第四态」）。
- **一处替换而非补**：无 —— 既有 `writePresentDay`／`trigger24h`／`inferGaps`／`backfill`／`dayKey`／`daysBetween`
  `diarySummary` **一字未改**；本单是**追加**。

### D2 重新打开（同件）

- **改前**：无落点。
- **改后**：`library.ts:157` `export function reopenEntry(library, date)`；
  `:159–161` 无此日 ⇒ 抛；`:162–164` **没被划掉** ⇒ 抛；`:165` 只把 `struck` 置 `false`（`private` 不动）。
- **依据（逐字）**：`日记系统.md:203`（重新打开）；`:202`（私密与划掉并列）。

### D3 一行批注（同件）

- **改前**：无落点（片报告 §一「批注」行：`0 命中`）；`DiaryEntry` 无批注载体。
- **改后**：`library.ts:174` `export function annotateEntry(library, date, annotation)`；
  `:180–182` 无此日 ⇒ 抛；`:183–185` **空批注** ⇒ 抛；`:187–189` `[...kept, annotation]` **追加**。
  `types/memory.ts:192` `readonly annotations?: readonly { readonly atEpochSeconds: number; readonly text: string }[];`
- **依据（逐字）**：`日记系统.md:244`（写表：批注 → 日记库）、`:498`（重读可以留下一行批注）、
  `:543`「**已定 A。**」＋ `:539`「绝不改正文,只能批注」；载体两栏＝`:183`（实际书写时间＝真实时间戳）、`:186`（正文）。
- **桶导出（追加式）**：`app/src/core/diary/index.ts:13` `annotateEntry,`｜`:19` `reopenEntry,`｜`:20` `strikeEntry,`。

## 3 · 自检与负控制（`app/selfcheck/check-miss-diary.mjs`）

- **被测对象＝源文件**：`import()` 直接读 `app/src/core/diary/library.ts`（Node 24 type stripping；口径抄
  `check-diary-ui-partial.mjs:11–20`）⇒ **不验 `dist`**，免得改源码没重建时验到旧产物。
- **判据 8 条**：D1a 三种非法划掉真报错；D1b 正控（`struck=true` 且 `state`／`text` 不变）；
  D2a 正控（重开后 `struck=false`、`private` 原样、正文不动）；D2b 未划掉而重开真报错；
  D3a 正控（批注追加 2 行、正文逐字相同）；D3b 空批注／无此日两种都真报错；
  ＋负控制①②。
- **负控制 ≥2（在 `_tmp/miss-diary/**` 的**文本变异副本**上真报错／真静默）**：
  - 负控①自检：守卫原样锚 `if (target.state !== '有内容') {` 在场且未变异文本必报错；
  - 负控①：守卫改成 `if (false) {` ⇒ 划掉「空白日」**变成静默通过**（⇒ D1a 的报错是真守卫，不是巧合）；
  - 负控②：空批注守卫拿掉 ⇒ 写空批注**变成静默通过**。
- **本件零 spawn、零写 `app/**`**：只在 `_tmp/miss-diary/check-miss-diary/` 落临时变异件，跑完 `rmSync` 删除。

### 实跑读数（`$n` ＝ `C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`）

| 命令 | 退出码 | 尾巴 |
|---|---|---|
| `$n app/selfcheck/check-miss-diary.mjs` | **0** | `PASS D3b … 两种都真报错`／`[check-miss-diary] 源码指纹 sha256_16=f44d1163a644a972`；`failed=0` |
| `$n app/node_modules/typescript/bin/tsc -p app/tsconfig.build.json --noEmit` | **0** | 无输出（无 `app/src` 类型错误） |
| `$n app/selfcheck/check-all.mjs` | **1** | `{"total":71,"passed":54,"failed":1,"skipped":16,...,"failures":[{"file":"check-miss-expr.mjs","code":2,"error":""}]}` |
| `$n app/selfcheck/check-all.mjs --filter diary/mem/invar/emo` | 0／0／0／0 | `mem` 4 过 0 败；`invar` 3 过 0 败；`emo` 5 过 0 败 |
| `$n app/selfcheck/check-dist-sync.mjs` | **1** | `[dist-sync] **缺失 .map**(1):types/params.js.map` |

**两条非零读数的如实归属（均**不是**本单改动造成，且都不在本单写域）**：
1. `check-miss-expr.mjs` —— **并行单 `miss-expr` 的骨架件**（该文件 `:12–13` 自己写着
   `console.error('[check-miss-expr] 骨架：判据待回填'); process.exit(2);`）⇒ `failed=1` 出自它，非日记侧。
2. `check-dist-sync` 缺失的是 `types/params.js.map` —— 本单**未新增任何 `src` 文件**（只改 `library.ts`／`index.ts`／`memory.ts`），
   该缺失属**构建侧既有状态**；`app/dist/**` **不在本单写域**，故本单**未重建 dist**（见 §4 第 2 条）。
   ⇒ 现状 `app/dist/core/diary/library.js` **不含** `strikeEntry`／`reopenEntry`／`annotateEntry`。

**指纹订正（`report-gaps`，2026-10-17，只加行／不改上表原读数）**：上表那一行的 `sha256_16=f44d1163a644a972` 是**该次实跑当时**的读数，原样保留；
`app/src/core/diary/library.ts` **现值**（本次复核时点，`sha256sum` 实算）＝`9a74133a122242dbdae6dfc595150ce7a86a3fb12ebf1aece7a0b34492a73eb0`（前 16 位 `9a74133a`）。
两读数不同 ⇒ 该源文件内容与那次实跑时**已不相同**；变更来源、以及本单三个函数是否仍在，**本件不下结论**（交核验方）。

**增行数（如实记）**：本单在源侧共增 **约 69 行**（`library.ts` 约 50 行含注释＋`types/memory.ts` 约 19 行含注释），
**超过简报「≤60 行」的约束** —— 差额主要由**资产原样句注释**（每条都要求「文件＋行号＋原样句」）造成；无删行、无替换行。

## 4 · 未决项（只报不改）

1. **`private` 与「重新打开」的关系未载**：`日记系统.md:202` 只说「标记为私密 + 划掉」，**没说重开时私密要不要一起翻回去**
   ⇒ 本单按「并列」处理（重开只清 `struck`）。要一并翻回 ⇒ 需所有者裁定，属**另一条条款**。
2. **`app/dist/**` 未重建**（不在本单写域）：`app/dist/core/diary/library.js` 目前仍是改前产物（见 §3 两处读数）。
   本单检件因此**直接读源文件**；下游若要从 `dist` 取这三个函数，须由构建侧统一重建。
3. **「谁把标记位翻上去」的入口未载**：本单只落 `功能`（函数），**未新增写入口**；
   `struck`／`private`／`annotations` 三个字段声明为**可选**，是为**不改**既有构造点（`cli/**`、`core/plugin/**` 等在写域外）——属暂态，与 `memoryType`／`importance` 同款处理。
4. **「一行批注」的行数上限未载**：本单按「每篇可多行」实现（§9.3 的示例是连着的几句），**未设上限数值**。
5. **未做**：条目结构 8 字段的其余五项（情绪指纹＋VAD／情感强度／补写偏差／关联记忆等）**不在本单**（其取值多依赖情绪侧，属「部分」而非本单三条「未见」）。
