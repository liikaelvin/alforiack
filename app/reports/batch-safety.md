# 成批推进：safety 模块（safety/protection 部分实现 → 补 3 条 · 枚举 6 条）

> 单号 `batch-safety`｜写域：`app/src/core/protection/**`、`app/src/core/authority/**`、`app/selfcheck/check-batch-safety.mjs`、`app/reports/batch-safety.md`、`_tmp/batch-safety/**`。
> **域外未手改一字**（`app/dist/**` 由构建命令产出，非手改）。判据即脚本＝`app/selfcheck/check-batch-safety.mjs`（含负控制／检测器自证）。
> 只落**结构**（闭集／负存在性／判定无第三态）：**不新取值、不新增写入口**（自检机读 `WRITE_ACTIONS` 仍恰 **5** 条）。

## 1 · 先枚举（口径写死，可复核）

- **枚举源**：`app/reports/qa-safety-layer.md` §5 铁则 R1–R15 ＋ §6 U1–U7 中，**代码落点＝「仅文档／无实现体／未落」**且在**本单写域**（`core/protection/**`、`core/authority/**`）内者。
- **复核方式**：逐条 `grep -rn --include=*.ts '<原样句片段>' app/src`，**非本批命中数**记作「改前」。命中数取 2026-10-17 本单实测。
- **条数＝6 条**；本批**补 3 条**／**已落不重复 1 条**／**缺口 2 条**（缺口照登，不当已完成）。

| # | 条目（依据件 §5 铁则） | 依据原句（逐字，行号实测） | 改前非本批命中 | 处置 |
|---|---|---|---|---|
| 1 | 安全层**开口**：平时只拦不出声，只在必须让人面对时开口（R8 邻；§7 边界） | `世界系统.md` L906／L907；`team/spec-stage8.md` L98 | `必须让人面对`=0｜`飞升确认仪式`=0｜`触犯提示`=0 | **补** → `safety-layer-speaks.ts` |
| 2 | **两条约束**：安全层／上帝阻止，理由不是同一条（R9） | `修订档案.md` L118；`世界系统.md` L778／L780／L784／L785 | `理由不是同一条`=0｜`保护世界的成立`=0｜`保护人与她`=0 | **补** → `two-filters.ts` |
| 3 | **两封信不对称**（R10） | `修订档案.md` L122 | `两封信不对称`=0｜`你触犯了安全保护`=0 | **补结构**（内容面未裁）→ `two-letters.ts` |
| 4 | 「**没有解冻**」＝不可撤销（U 邻；飞升面） | `修订档案.md` L144 | 非本批命中已有落点（见下） | **不重复定义**（`core/authority/ascension-flow.ts:41` 已持「操作不可逆…」） |
| 5 | **排他闸门**的 core 落点（R15） | `术语表.md` L723 | core 侧 0；仅 `app/src/cli/stage8.ts:262-275` inline | **缺口**：归位需所有者裁，自建即与 cli 处重复定义 |
| 6 | `dimension_wall` 的 `callsModel` 栏（U2） | `app/src/core/protection/registry.ts:69-73` 记 `未载`；`team/asks/Q-006.md` L6 所有者判定「次元壁含模型调用」 | 两说并存 | **缺口**：U2 明写「待所有者审」，本单不改栏 |

## 2 · 逐条（改前 → 改后 ＋ 原样句 ＋ 实测读数）

### ① 安全层开口（`app/src/core/protection/safety-layer-speaks.ts`，66 行）
- **改前**：`必须让人面对`／`飞升确认仪式`／`触犯提示` 在 `app/src/**` **0 命中**（L906 的「平时只拦,不出声」已由 `core/world/miss-world18.ts` 持有，故本件**只引用**）。
- **改后**：`QUIET_RULE`（引用 `../world/miss-world18.js` 的同一登记，**不另写值**）／`SPEAKS_WHEN`／`NOT_A_CHARACTER`／`OPENING_OCCASIONS` **恰 2**／`OTHER_OPENING_OCCASIONS` **恒空**／`judgeSafetyLayerSpeaks()`：在册两场合 ⇒ `开口`，表外 ⇒ `未载` 且 `speaks: false`（**不默认开口**）／`SafetySpeaksVerdict` 里**没有「一直开口」**。
- **原样句**：`世界系统.md:906`「**平时只拦,不出声。它只在「必须让人面对」时开口**——」；`世界系统.md:907`「即[三部分架构](三部分架构.md) 8.3 的**飞升确认仪式**,以及这里的**触犯提示**。」；`team/spec-stage8.md:98`「（飞升确认仪式／触犯提示；**它不是角色**）」。

### ② 两条约束（`app/src/core/protection/two-filters.ts`，98 行）
- **改前**：`理由不是同一条`／`保护世界的成立`／`保护人与她` **0 命中**（「都是判定不是模块／只在写入被允许之前发生」已由 `core/world/miss-world15.ts` 持有，本件**只留指针、不复制**）。
- **改后**：`TWO_FILTERS` **恰 2**／`FILTER_ROWS` 逐条登记**条文出处＋形状**（不互换）／`OTHER_FILTERS` **恒空**／`judgeFilterReason()`：两条理由**不同**（`sameAsOther` 恒 `false`），表外 ⇒ `未载` 且空理由／`filterRowOf()` 表外恒 `未载`／`FilterReasonVerdict` 里**没有「理由相同」**。
- **原样句**：`修订档案.md:118`「**安全层**(保护人与她)/ **上帝阻止**(保护世界的成立)——**理由不是同一条**」；`世界系统.md:778`「这个过滤器**不是一层**,它也没有一条自己的"边"」；`世界系统.md:780`「**上帝行为阻止是「世界法则」对写入的过滤**,它和§9.2 第一行的安全层是**两种约束**」；`世界系统.md:784`「`safe_rules`(档案里,只读) ｜ **每一条写入路径上的约束**」；`世界系统.md:785`「**世界法则** ｜ **在次元壁这一处求值**的过滤器」。

### ③ 两封信不对称（`app/src/core/protection/two-letters.ts`，59 行）
- **改前**：`两封信不对称`／`你触犯了安全保护` **0 命中**。
- **改后**：`LETTERS` **恰 2**／`RECIPIENTS` **恰 2**（用户／她）／`judgeLetterRecipient()`：两封**各投不同人**，表外 ⇒ `未载`／`OTHER_LETTERS` **恒空**／`LetterVerdict` 里**没有「同一封信」**。
- **内容面冲突 ⇒ 不裁**：`userLetterWording()` **恒返 `未载`**——`修订档案.md:122` 说用户收「你触犯了安全保护」，而 `世界系统.md:841` 说用户可见提示「**"用户的消息被世界拒绝了。"** ——**就这一句**」（PO-21，所有者 2026-10-16 已批，落点 `app/src/core/protection/refusal-visibility.ts:46`）。**两说并存，交所有者裁**（R-004：不顺手改）。
- **原样句**：`修订档案.md:122`「| 五 | **两封信不对称** | 用户收到"你触犯了安全保护";**她只收到"消息被世界拒绝了"**」。

## 3 · 导出同步（**只追加**）

`app/src/core/protection/index.ts`：**220 → 260 行**（+3 组注释／值导出／类型导出），**既有导出行一字未改**。

## 4 · 判据即脚本（`app/selfcheck/check-batch-safety.mjs`，只读）

- **判据 3 条**：**BS-1**（L906／L907／spec-L98 逐字在位；`SPEAKS_WHEN`／`NOT_A_CHARACTER`／两场合**自源码读出**且逐字对行；`QUIET_RULE` 确认是**引用**而非另写值；闭集恰 2；之外恒空；无「一直开口」态）｜**BS-2**（L118／L778／L780／L784／L785 逐字在位；两条理由各自逐字且**不同**；条文／形状两列逐字；闭集恰 2；无「理由相同」态）｜**BS-3**（L122 逐字在位；两封文案／收件人两闭集；各投不同人；无「同一封信」态；**缺口显式**＝`userLetterWording()` 恒 `未载`）。
- **负控制 13 条**（弄坏实现或资产引用 ⇒ 该条必须 FAIL；与正式断言**同一份判据**）：A 场合漏一条｜B 之外表被填｜C 冒出「一直开口」｜D 清空 L906｜E 两条理由改成同一条｜F 闭集漏「上帝阻止」｜G 冒出「理由相同」｜H 清空 L785｜I 她那封换字｜J 收件人漏「她」｜K 冒出「同一封信」｜L 内容面缺口被填成单一答案｜M 清空 L122。**报出 13／未报出 0**。
- **检测器自证 3 处**（金丝雀）：字面量读取器／闭集读取器／（空表＋负存在性＋恒值函数）读取器各喂合成文本 ⇒ **3/3 命中**。
- 只读：不写盘、不起子进程、不新增写入口。

## 5 · 回归读数（命令／退出码／尾部；均为**本单末尾**时点读数，并行单会改动这些总数）

| 命令 | 退出码 | 尾部读数 |
|---|---|---|
| `"$n" app/selfcheck/check-batch-safety.mjs` | **0** | `判据:3/3 通过`；负控制**报出 13／未报出 0**；自证 **3/3 命中**；`写入口=5 条(本单新增 0)`；`资产指纹 世界系统=a15ba46 修订档案=cb17f86c` |
| `"$n" app/selfcheck/check-all.mjs --filter batch-safety` | **0** | `{"total":183,"passed":1,"failed":0,"skipped":182,"exit":0,"failures":[]}`（本单判据件**真被总闸执行**；分母随并行单新增判据件增长，本读数取本单末尾时点） |
| `"$n" 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json` | **0** | 无输出（无类型错误） |
| `"$n" '…/tsc.js' -p _tmp/batch-safety/tsconfig-scope.json`（**只本批 3 件**，独立 type-check） | **0** | 无输出 |
| `"$n" _tmp/batch-safety/smoke.mjs`（跑**编译产物**） | **0** | `[smoke] 25/25 通过` |
| `"$n" app/selfcheck/check-code-health.mjs` | **0** | `文件=388；函数=896；写入口=5`；`core 文件=302;违例=[]` |
| `"$n" app/selfcheck/check-dist-sync.mjs` | **0** | `源 .ts=388;dist .js=388;.d.ts=388;.js.map=388`／`PASS —— 一一对应=true` |
| `"$n" app/selfcheck/check-source-newer-than-dist.mjs` | **0** | `源 .ts=388；stale=0；missing=0`／`PASS` |
| `for p in …; do grep -rn --include=*.ts "$p" app/src \| grep -vE 'protection/(safety-layer-speaks\|two-filters\|two-letters\|index)\.ts' \| wc -l; done`（**改前读数**） | **0** | `必须让人面对=0`／`飞升确认仪式=0`／`触犯提示=0`／`理由不是同一条=0`／`保护世界的成立=0`／`两封信不对称=0`／`你触犯了安全保护=0` |
| `test -s app/reports/batch-safety.md`（证据契约件在位且非空） | **0** | 无输出（本件） |

## 6 · 未决（只报不改；**缺口**照登）

- **G-1 两封信的**内容面（用户侧到底哪一句）两说并存：`修订档案.md:122` vs `世界系统.md:841`（PO-21）。本单**不裁**，`userLetterWording()` 恒 `未载` ⇒ **交所有者裁**（阻塞：用户可见拒绝文案无法单一取值）。
- **G-2 排他闸门的 core 落点**：`术语表.md:723`「**开发模式下,正常模式不得运行**」目前只有 `app/src/cli/stage8.ts:262-275` 的 inline 判定，`core/**` 无落点 ⇒ **补法待裁**：或把该判定归位 `core/authority/**`（本单写域内，但须先确认不与 cli 处构成两处定义），或维持现状并在 `registry.ts` 改「代码落点」栏 —— **裁决权在所有者**。
- **G-3 `dimension_wall` 的 `callsModel` 栏**：`app/src/core/protection/registry.ts:69-73` 记 `未载`，与 `team/asks/Q-006.md:6` 所有者判定（次元壁含模型调用）不一致；`qa-safety-layer.md` §6 **U2 明写待所有者审** ⇒ 本单**不改栏**。
- **本单不断言**「无损失／不影响别处」：改动只新增 3 件＋`index.ts` 追加导出；影响面以第 5 节各读数为准，判读权在核验方。
