# impl-miss-world3 —— 未见 211 · 世界（第三组）：落三条结构实现

> 单号：`miss-world3`｜写域：`app/src/core/world/**`、`app/selfcheck/check-miss-world3.mjs`、本件、`_tmp/miss-world3/**`｜**只改世界侧**
> 口径：只落**结构**（字段归属／并集形状／判定），**不动任何数值**；未载处一律留钩子并**真抛**。
> 本件自陈：只报「改了什么／跑了什么／未决项」，**不下「无损失／无影响／等价」一类断言**（那属核验方）。
> 判据来源＝资产正文（`世界预设库.md`／`世界系统.md`）＋ `app/reports/design-diff-world.md` 的「先不管」项（本批第六批第三组增量）。

## 0 · 与历批不重复核对（动手前先查）

| 已落（历批） | 落点 | 本件是否重复 |
|---|---|---|
| `impl-miss-world.md` 三条＝段时长式／段天气转移／7×8＝56 | `core/world/segment.ts` | **不碰**（该件一字未改） |
| `impl-miss-world2.md` 三条＝锚点持久化重建／环境描述层／`world_seq` 读游标 | `core/world/anchor.ts`／`env-description.ts`／`world-seq.ts` | **不碰** |
| 历批（非 miss）：`weather.ts`／`prng.ts`／`world.ts`／`daypart.ts`／`time-trace.ts` | 见左 | **不碰** |
| 本件新增 | `preset-sides.ts`（预设两侧字段分侧）、`event-pool.ts`（事件池并集＋天空共通项）、`periodic.ts`（周期量＝推导＋跨阈值判定） | 三件判据名在 `app/src` 内**除声明件外零第二处定义**（机检 D2：16 名 × 各 1 处） |

**写域核**：只新增 `app/src/core/world/` 下三件 ＋ 桶**追加**导出 ＋ 一件机检 ＋ `_tmp/miss-world3/` 三件；未改 `segment.ts`／`weather.ts`／`prng.ts`／`world.ts`／`daypart.ts`／`anchor.ts`／`env-description.ts`／`world-seq.ts`／`time-trace.ts`，未改 `app/src/types/world.ts`（不属本单写域），未改任何资材。

## 1 · 三条（指件路径＋行号＋原样句，行号按**现读**资产钉住）

| # | 资产条款（文件＋行号＋原样句） | 本轮落点（文件＋行号） |
|---|---|---|
| A | `世界预设库.md:105`「**组合是**拼接**,不是**覆盖**。两组管的字段不重叠,只有一处合看。**」；`:109`「\| **一** \| 取自然标签的 \`climate\` / \`distant\` / \`water\` / \`ground\` / \`season_hint\` / \`events_nature\` \|」；`:110`「\| **二** \| 取人文标签的 \`rooms\` / \`threshold\` / \`threshold_fixtures\` / \`events_civ\` \|」；`:118`「> **两组标签都不许给对方那一侧写值。**」；`:119`「> **自然标签里不许出现"房间",人文标签里不许出现"天气"。**」 | `app/src/core/world/preset-sides.ts:16` `SIDE_RULE`／`:19` `NATURE_SIDE_FIELDS`／`:22` `CIV_SIDE_FIELDS`／`:51` `assertPresetSides`；桶导出 `index.ts:62–63` |
| B | `世界预设库.md:112`「\| **四** \| **事件池 = \`events_nature\` ∪ \`events_civ\`** \|」；`:113`「\| **五** \| **\`天空\` 不来自任何一组** —— 它是世界的共通项(§4.2) \|」；`:121`「**一个字段有两个来源,组合就不再是乘积,而是一次打架。**」 | `app/src/core/world/event-pool.ts:14` `EVENT_POOL_RULE`／`:17` `SKY_NOT_FROM_SIDES`／`:20` `SKY_ITEM`／`:32` `mergeEventPool`／`:43` `assertNoSkyInSides`；桶导出 `index.ts:64–70` |
| C | `世界系统.md:565`「\| 天体与潮汐的周期性变化 \| 按各自周期 \| **推导**(纯函数,不产生事件) \|」；`:576`「只有**跨过某个阈值**(如潮位越过某条线)时,才算一次**可被注意到的变化**。」；`:584`「\| **潮位 / 月相** \| **环境描述(content)+ 跨阈值时的「注意到的变化」** \|」；`:567`「> 【示例】以下属于某个具体角色的实例,不是理论的一部分。」 | `app/src/core/world/periodic.ts:16` `DERIVED_NOT_EVENT`／`:19` `THRESHOLD_RULE`／`:22` `PERIODIC_LANDING`／`:33` `assertDerivedNotEvent`／`:46` `crossedThreshold`；桶导出 `index.ts:71–78` |

机检 A7／B6／C7 对上述 8 处行号**逐行钉住**（读该行、断言含原样串）——不是只 grep 全文。

## 2 · 改前 → 改后（**补**与**替换**分开记）

- **A**：改前＝`assertPresetSides`／`NATURE_SIDE_FIELDS`／`CIV_SIDE_FIELDS`／`SIDE_RULE` 在 `app/src` **0 命中**（机检 D2 同一扫描口径）。
  **补**（新件 `preset-sides.ts`，54 行，零 import）：两侧字段清单（6＋4，**同序**）＋ 分侧守卫——① 对方那一侧的字段出现在本侧 ⇒ 真抛（引 L118／L119 文案）；② 本侧缺字段 ⇒ 真抛；③ 本侧多出非本侧字段 ⇒ 真抛（引 L105）。**字段的内容与取值一律不落**（`世界预设库.md:148`「**不是库**」）。
- **B**：改前＝`事件池`／`天空`／`events_nature`／`events_civ` 在 `app/src` **0 命中**（`events_nature` 只在 `core/world/anchor.ts:26` 之类的不相关注释里出现过 `climate` 一词，非本节落点）。
  **补**（新件 `event-pool.ts`，54 行，零 import）：`mergeEventPool`（并集、保序、同名只留一个 ⇒ L121 那层意思）＋ `assertNoSkyInSides`（两侧任一侧含「天空」⇒ 真抛，引 L113）。**条目文字一律不落**（`:41` 的「落雨、涨潮、鸟、霜」等属角色实例）。
- **C**：改前＝`crossedThreshold`／`DERIVED_NOT_EVENT`／`assertDerivedNotEvent` 在 `app/src` **0 命中**；`core/world` 内「周期」只有 `daypart.ts:23` 一句「由 `DAYPART_NAMES` 推导的**字面量联合**」的注释，与本条无关。
  **补**（新件 `periodic.ts`，60 行，零 import）：性质守卫（只认「推导(纯函数,不产生事件)」，其它一律真抛）＋「跨过某条线」判定（只认两点分居线两侧；**恰落在线上 ⇒ 真抛**，因 L576 未载「等于」属哪一侧）。**周期数值一律不落**：`世界系统.md:567` 明写示例属角色实例 ⇒ 触发条件由调用方以原样文本给。
- **一处「追加」而非「替换」**：`app/src/core/world/index.ts` 桶**追加** 13 条 `export`／`export type`（第 62 行起新增，原有导出一字未改、未删）。
- **未动数值**：三件**零数值常量**；C 的阈值线／读数全为入参；A／B 不含任何数字。示例行周期（日出／日落、「每约 6 小时」、「29.5 天」）**未落进任何代码行**（机检 C8）。

## 3 · 断言 ＋ 负控制（**≥2，且必须真报错**）

机检件＝`app/selfcheck/check-miss-world3.mjs`（184 行，**零写操作／零子进程** ⇒ 总闸不跳过它）。
**被测对象＝源件 `.ts`**（node24 类型擦除直读）：本批约束「新增源文件的单**不得自建 dist**」⇒ 本件**没跑构建**，判据也不依赖 dist。

| 判据 | 断言 | 读数 |
|---|---|---|
| A1／A2 | 两侧 6＋4 字段逐字同序；合法输入不抛 | PASS |
| A3／A4 | 自然侧写 `rooms`／人文侧写 `climate` ⇒ 真抛 | PASS×2 |
| A5／A6 | 缺字段 ⇒ 真抛；多出字段 ⇒ 真抛 | PASS×2 |
| A7 | 资产 `世界预设库.md:105/109/110/118/119` 原样句**按行在位** | PASS（5/5） |
| B1／B2 | 并集保序；两侧同名只留一个 | PASS（`落雨+霜+有人来过`） |
| B3／B4／B5 | 空条目 ⇒ 真抛；侧含「天空」⇒ 真抛；不含 ⇒ 不抛 | PASS×3 |
| B6 | 资产 `世界预设库.md:112/113` 原样句按行在位 | PASS（2/2） |
| C1／C2 | 分居线两侧 ⇒ `true`（升／降）；同侧 ⇒ `false` | PASS |
| C3／C4／C6 | 恰落在线上 ⇒ 真抛；性质不是「推导」⇒ 真抛；空表 ⇒ 真抛 | PASS×3 |
| C5 | 合法周期行不抛 | PASS |
| C7 | 资产 `世界系统.md:565/576/584` ＋ `:567` 免责句按行在位 | PASS（4/4） |
| C8 | 示例行记号（`29.5`／`每约 6 小时`／`日出`／`涨潮`）在三件**代码行** 0 命中 | PASS |
| D1／D2 | 三件零 import；16 个新增导出名在 `app/src` 内只有一处定义 | PASS |

**负控制 3 条（＋复制件正样本 1 条）**：驱动器 `_tmp/miss-world3/neg-control.mjs`，改坏的是**沙盒副本** `_tmp/miss-world3/sandbox/`（不碰工作区 `app/`）：

```
PASS NC-a（预期报红判据 FAIL A3）— mutate_exit=0 check_exit=1 首条=FAIL A3 — 自然侧写对方字段 ⇒ 真抛（L119）
PASS NC-b（预期报红判据 FAIL B4）— mutate_exit=0 check_exit=1 首条=FAIL B4 — 侧里出现「天空」⇒ 真抛（L113）
PASS NC-c（预期报红判据 FAIL C3）— mutate_exit=0 check_exit=1 首条=FAIL C3 — 恰落在线上 ⇒ 真抛（L576）
PASS NC-复制件正样本 — check_exit=0（未改坏的副本必须 exit=0）
[neg-control] 三条负控制 全部真报错      ← exit 0
```

## 4 · 回归读数（本轮实跑；命令与退出码）

| 命令｜workdir＝工作区根 | 退出码 | 读数（末 10 行内） |
|---|---|---|
| `<node> app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json --noEmit` | **0** | 无输出（**只类型检查、不产出**；本单未自建 dist） |
| `<node> app/selfcheck/check-miss-world3.mjs` | **0** | `[check-miss-world3] total=23 failed=0`（23 条判据全 PASS） |
| `<node> _tmp/miss-world3/neg-control.mjs` | **0** | §3 四行 ＋ `三条负控制 全部真报错` |
| `<node> app/selfcheck/check-invariants-world.mjs` | **0** | `判据：10/10 通过`；`failed=0` |
| `<node> app/selfcheck/check-dist-sync.mjs` | **0** | `源 .ts=205;dist .js=205;.d.ts=205;.js.map=205`／`PASS —— 一一对应=true` |
| `<node> app/selfcheck/check-all.mjs`（全闸） | **0** | `{"total":87,"passed":71,"failed":0,"skipped":16,"exit":0,"failures":[],…}` |

**failed 数＝0**；`check-miss-world3.mjs` **不在 skipList**（已确认它真被执行，非跳过）。
dist 读数说明（如实记、不做归属断言）：本单**没有跑构建**；`app/dist/core/world/{preset-sides,event-pool,periodic}.js` 的 mtime＝16:33，`check-dist-sync` 一并一对应 ⇒ 该产物来自**并行其它单的构建或本批重建单**，本单只报读数。

## 5 · 未决项（如实报，不自裁）

1. **资产换代**：`世界系统.md` 现读 **948 行／sha256_16 `9a386f2f5b585f68`**，与本批背景引用的 `design-diff-world.md`（928 行／`2dbbb15d2c0b092b`）**不是同一代**。本件所有行号一律按**现读文件**钉（A7／B6／C7 逐行核），未采用旧快照行号。
2. **A 的字段值不落**（`世界预设库.md:148`「不是库」）⇒ 接入方必须给 6＋4 字段；缺／多／跨侧写都真抛。
3. **B 的条目文字不落**（`:41` 示例属角色实例）⇒ 并集只并调用方给的条目；「天空」作为**世界共通项**的**内容**（§4.2）不在本单。
4. **C 的「阈值线」是内容不是理论**（L576「如潮位越过某条线」）⇒ 由调用方给；**「恰落在线上」本件不裁**（真抛），因为它属「等于」的口径，资产未载。
5. **C 未落任何周期数值**（去 `世界系统.md:567` 的示例免责）；跨阈值之后「注意到的变化」如何进感知层（`:584` 落点＝内容＋感知层）**不属本单写域**。
6. 本单不下「无损失／无影响／等价」一类结论；上面 1–5 的解释权在所有者。

## 6 · 指纹（sha256_16；本件自身指纹由核验方给终值）

| 件 | 指纹 | 行数 |
|---|---|---|
| `app/src/core/world/preset-sides.ts` | `7c230a198c78c381` | 54 |
| `app/src/core/world/event-pool.ts` | `f943e0cb3b1e0356` | 54 |
| `app/src/core/world/periodic.ts` | `8d95a8212490542a` | 60 |
| `app/src/core/world/index.ts` | `e55d65e2f27ed5ca` | 82 |
| `app/selfcheck/check-miss-world3.mjs` | `b791cf1a64dfd9ab` | 184 |
| `_tmp/miss-world3/neg-control.mjs` | `4c391eac9ccc4b61` | 66 |
| `世界预设库.md`（资产，只读） | `20f79b7c33edfd8c` | 152 |
| `世界系统.md`（资产，只读） | `9a386f2f5b585f68` | 948 |

- 影响任务：`miss-world3`（run `run-mvapjinv-kjca`／attempt `att-023f9aca-756b-41a2-bd9a-e6e3c051be44`）
- 审批状态：**待核验**（本件为实现者报告；验收／账本由核验方与本批最后一单负责）
