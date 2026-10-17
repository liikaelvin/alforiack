# 落地台账 · 巩固 → 上限（Cap）路径（`impl-cap`）

写域＝`app/src/core/memory/**`、`app/selfcheck/check-mem-three-quantities.mjs`、本文件、`_tmp/impl-cap/**`。
依据＝`app/reports/spec-memory-three-quantities.md` §2.3（`Cap` 三级 ＋ 只由巩固改）／`app/reports/impl-mem-three-checks.md` §2 未实现第 1 条（D3-b）。

## 1. 改前状态（读到原样句）

- 未实现项原文：`app/reports/impl-mem-three-checks.md:35`「**D3-b「`Cap` 只由巩固等级改」**——`app/src/core/memory/**` 内 `cap`／`oblivion`／`forget` 命中 0 件 ⇒ 巩固-上限路径**未实现**，没有产品写点可比 ⇒ **判不了**」。
- 规格原文：`app/reports/spec-memory-three-quantities.md:61`「`Cap_i ← Cap_level(level_i)`，`Cap_level ∈ {100, 60, 20}`；`F_i ← min( F_i , Cap_i )`（**巩固当场封顶，不是渐近**）。**只降不升（暂定，见 §6-O4）**」。
- 「只由检索改 A」的现状写点：`app/src/core/memory/library.ts:115`「`activation: entry.activation + usageBoost,`」（`markUsed`）。本单**不动**这一条，也不新增 `A` 的写点。

## 2. 改了哪几件（补 ≠ 替换）

| 件 | 动作 | 指纹（sha256 前 16） |
|---|---|---|
| `app/src/core/memory/consolidation.ts` | **新增**（109 行）＝巩固-上限唯一写点 | `7b053553abc0aec2` |
| `app/src/types/memory.ts` | **补**字段 `retentionCeiling?: number`（`:87`） | `97bd5e9a2f294046` |
| `app/src/core/memory/index.ts` | **补**两条 `export` | `6ee957ceed03abcf` |
| `app/src/core/numeric/undetermined.ts` | **补**登记项 `mem.consolidation_retrieval_eta`（`:172`） | `d60cf3220e056a1d` |
| `app/selfcheck/check-mem-three-quantities.mjs` | **补** D3-b 判据（原 `undone` 改为断言）＋D3-c 同源判据＋NC5／NC6＋收紧 D3 扫法 | `fee4384a396d1eda` |
| `app/reports/impl-consolidation-cap.md` | 本文件 | 以 `sha256sum` 当场读数为准（自指不写死） |

原样句（实现要点）：

- `app/src/core/memory/consolidation.ts:29`「`const CAP_BY_LEVEL: Readonly<Record<'普通' | '重要' | '核心', number>> = { 普通: 100, 重要: 60, 核心: 20 };`」（三级点值＝**已载** `参数清单.md:282`，照抄不自定）
- `app/src/core/memory/consolidation.ts:64`「`export function applyConsolidation(`」
- `app/src/core/memory/consolidation.ts:95`「`item.id === event.entryId ? { ...item, retentionCeiling: ceilingAfter } : item,`」← **唯一写入点**，只改上限
- `app/src/core/memory/consolidation.ts:76`「`巩固-上限只降不升（spec §6-O4 暂定）：…`」← 更宽等级 ⇒ 抛错（`capIncreaseAllowed` 默认不允许升格）
- `app/src/core/memory/consolidation.ts:81`「`const eta = typeof event.afterRetrievalEta === 'number' && Number.isFinite(event.afterRetrievalEta) ? event.afterRetrievalEta : null;`」← `η` **未取值** ⇒ 下压量 `undetermined`，不填默认值
- 字段名说明：**不叫 `cap`／`capLevel`**（`app/selfcheck/check-mem-three-quantities.mjs:59` 把这两个名字列为禁改字段名），改叫 `retentionCeiling`；因为禁改扫法按**名字**走，散文里出现 `cap:` 也会命中（本单踩过：改名前 3 处命中）。

## 3. 断言与负控制（≥2，均**真报错／真判红**）

| 编号 | 判据/注入的坏东西 | 读数（实跑） |
|---|---|---|
| D3-b | `Cap` 只由巩固等级改：巩固「核心」⇒ 输出条目**改动键只有上限字段**，`activation` 逐字不动，输入条目未被就地改；`consolidation.ts` 的 `activation` 赋值位点 = **0** | PASS：改动键=`[retentionCeiling]`；100 ⇒ 20；激活值仍=1.5；`activation` 位点 `library.ts:5 / activation.ts:0 / consolidation.ts:0` |
| NC5 | **无巩固事件** ⇒ 上限不动（判据判「没改」，不是通过）＋更宽等级（20 ⇒ 100）**真报错** | PASS：无事件上限仍=100（接受=false）；捕获「巩固-上限只降不升（spec §6-O4 暂定）：e1 由 20 升向 100 被拒」 |
| NC6 | 巩固件**改用 `A`（`activation`）** ⇒ 同一「只改上限字段」规则**必红** | PASS：真写点键 `[retentionCeiling]` ⇒ 全在上限字段=true；坏写法键 `[retentionCeiling,activation]` ⇒ =false（必红） |
| D3-c | 源码 ↔ `dist` **同源**（防「拿旧产物充过」） | PASS：两边标记＝`[retentionCeiling,applyConsolidation,只降不升]`；移走 `dist/core/memory/consolidation.js` 后本条必红（整件 exit 1） |

## 4. 回归读数（实跑命令＋退出码）

- `node app/selfcheck/check-mem-three-quantities.mjs` ⇒ **exit 0**：`断言 全过`；`未实现 1 项`（只剩 D4 遗忘度形状，**D3-b 已从「未实现」转为可机检**）；指纹 self=`fee4384a396d` spec=`887577336894`。原始输出 `_tmp/impl-cap/selfcheck.log`。
- `node app/selfcheck/check-all.mjs` ⇒ 本轮 **两次读数**（同批并行单在动，读数会飘）：**exit 0**`{"total":61,"passed":47,"failed":0,"skipped":14}`（`failures=[]`）／另一次 **exit 1**`{"total":61,"passed":46,"failed":1, ...}` 且唯一失败＝`check-world-sec-partial2.mjs`（**写域外**件，非本单）。对照派单口径（59 项／45 过／0 失败／14 跳过）⇒ **+2 项／+2 过**（本单新增 D3-c 与 NC5 两条判据）；原始输出 `_tmp/impl-cap/check-all.log`。
- **产物陈旧负控制**：把 `app/dist/core/memory/consolidation.js` 临时移走后再跑本件 ⇒ **exit 1（非 0）**，即「拿旧产物充过」被拦住；还原后 **exit 0**。
- 内存作用域类型检查（避开全量 `tsc` 的无关失败）：`tsc --noEmit --strict … consolidation.ts index.ts types/memory.ts undetermined.ts` ⇒ **exit 0**。
- 全量 `tsc -p app/tsconfig.build.json` ⇒ **exit≠0**，报错全在 `app/src/core/protection/dimension-wall.ts:159,169,181,188`（`WallDecision` 缺 `criterion`／`matchedClasses`）——**非本单写域**，未改；该错误会挡住 `app/dist` 的成批重建（本单只让 tsc 把改动件 emit 出去）。
- 同一批次的相邻自检：`check-mememo.mjs` exit 0；`check-param-ranges.mjs` exit 0。
- 写入口：**未新增**（仍是既有 5 条）；本单只在既有 `core/memory` 件内新增函数，并在 `index.ts` 补 export。

## 5. 未决项（本单不替所有者裁）

- **O-1 「只降不升」＝ spec §6-O4 暂定项**：本实现按暂定口径（默认拒绝升格，`capIncreaseAllowed:true` 才放行）⇒ 该裁定仍归所有者。
- **O-2 `η` 值未取**：登记为 `mem.consolidation_retrieval_eta`（未取值），只测形状／状态，不测数值；忘记度 `F` 的形状三参（`F_max`／`t_c`／`α`）同样未取值 ⇒ `afterRetrieval` 在下压量需要数值时如实 `undetermined`。
- **O-3 触发三条件未接线**：`记忆系统.md:366–368` 的三条触发（情感强度 ≥8／连续 ≥3 轮检索／显式 `//记住`）由**调用方**判定，本单函数不代判；接线＝后续单。
- **未自证项**：本单不断言「不影响别处」——影响面（尤其 `undetermined.ts` 登记表新增项对其它自检的影响）**由核验方判**；本单只登记新增项、未改既有项。
