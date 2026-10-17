# impl-miss-world4 —— 未见 211 · 世界（第四组）：落三条结构实现

> 单号：`miss-world4`｜写域：`app/src/core/world/**`、`app/selfcheck/check-miss-world4.mjs`、本件、`_tmp/miss-world4/**`｜**只改世界侧**
> 本件指纹：`sha256 = 222e8b61936ad67516fbc99b89f8eb208eaf7ab30aa53e986795aa6fe663e641`（**写本行之前**的一次落盘值；自指后必然变动 ⇒ 复算请以末次落盘为准）。
> 口径：只落**结构**（产出名／类别名／归属），**不动任何数值**；未载处一律**不落**（不发明）。
> 本件自陈：只报「改了什么／跑了什么／未决项」，**不下「无损失／无影响／等价」一类断言**（那属核验方）。
> 判据来源＝资产正文 `世界系统.md`（§2.3 产出表／§2.6 读游标）＋ `app/reports/design-code-world-system.md` 第 16／21 行的 `N` 记号 ＋ `app/reports/coverage-progress.md` §1（避开已落清单）。

## 0 · 与历批不重复核对（动手前先查）

| 已落（历批） | 落点 | 本件是否重复 |
|---|---|---|
| `impl-miss-world.md` ＝段时长式／段天气转移／7×8＝56 | `core/world/segment.ts` | **不碰** |
| `impl-miss-world2.md` ＝锚点持久化重建／环境描述层／`world_seq` 读游标取值 | `core/world/anchor.ts`／`env-description.ts`／`world-seq.ts` | **不碰**（C 条只落**归属与形状**，`world-seq.ts` 一字未改） |
| `impl-miss-world3.md` ＝预设分侧／事件池并集／周期量推导 | `core/world/preset-sides.ts`／`event-pool.ts`／`periodic.ts` | **不碰** |
| 历批（非 miss）：`weather.ts`／`prng.ts`／`world.ts`／`daypart.ts`／`segment.ts`／`time-trace.ts` | 见左 | **不碰** |
| 本件新增 | `percept-outputs.ts`（感知层产出恰五项＋来源分档）、`state-classes.ts`（世界状态读四类＋事件含序号）、`stateless-read.ts`（无状态层＋游标归缓存） | 三件判据名在 `app/src` 内**除声明件外零第二处定义**（机检 D2：24 名 × 各 1 处） |

**避开已落**：`design-code-world-system.md` 第 17 行（§2.3.1 读角色状态只有两项）已由 `impl-miss-sense.md` 落（主表 #114），本件**不重复**。
**写域核**：只新增 `app/src/core/world/` 下三件 ＋ 桶**追加**导出 ＋ 一件机检 ＋ `_tmp/miss-world4/` 驱动器；未改 `segment.ts`／`weather.ts`／`prng.ts`／`world.ts`／`daypart.ts`／`anchor.ts`／`env-description.ts`／`world-seq.ts`／`time-trace.ts`／`preset-sides.ts`／`event-pool.ts`／`periodic.ts`，未改 `app/src/types/world.ts`（不属本单写域），未改任何资材。

## 1 · 三条（指件路径＋行号＋原样句，行号按**现读**资产钉住）

| # | 资产条款（文件＋行号＋原样句） | 本轮落点（文件＋行号） |
|---|---|---|
| A | `世界系统.md:107`「产出一共**五项**(第四、五两项都算「注意到的变化」那一类):」；`:120`「\| 当前**天气** \| **调制信号**(见 2.4) \|」；`:122`「\| **潮汐 / 月相** \| 只进**环境描述**——**不调制**(见 7.1.1) \|」；`:126`「\| **事件序号** \| 配合 `cache_world_cursor` 判断哪些是新的(见 2.6) \|」；`:127`「\| **边界拒绝**(次元壁拒绝后) \| `percept_denied` ——**"用户的消息被世界拒绝了。"就一句**(见 §9.7 乙) \|」；`:130`「> **边界拒绝来自次元壁,不是来自世界。** 它列在这里,是因为它同样是**感知层的产出**。」 | `app/src/core/world/percept-outputs.ts:20` `PERCEPT_OUTPUTS`／`:28` `PERCEPT_OUTPUT_COUNT`／`:31` `PERCEPT_SOURCES`／`:35` `PERCEPT_OUTPUT_SOURCES`／`:45` `BOUNDARY_SOURCE_RULE`／`:57` `assertPerceptOutputs`／`:73` `assertPerceptSource`／`:49` `PerceptOutputError`；桶导出 `index.ts:79–89` |
| B | `世界系统.md:106`「**它只读两样东西:时钟 + 世界状态。** 世界状态里它只用**天气、时段、潮汐 / 月相、事件(含序号)**四类;」；`:123`「\| 正在发生的**事件** \| 一条**可被注意到的变化**(若无则空) \|」；`:241`「世界事件带「单调递增序号」world_seq」 | `app/src/core/world/state-classes.ts:19` `WORLD_STATE_CLASSES`／`:27` `WORLD_STATE_CLASS_COUNT`／`:30` `SEQUENCED_CLASS`／`:33` `WORLD_SEQ_FIELD`／`:36` `SEQ_RULE`／`:47` `assertWorldStateClasses`／`:63` `assertSequencedEvent`；桶导出 `index.ts:90–99` |
| C | `世界系统.md:244`「感知层读 cache_world_cursor(上次读到的序号)」；`:255`「### 它是感知层**唯一的写**,而它写的位置**不在感知层里**」；`:260`「\| **存放处** \| 缓存数据——**她的意识场**,不是感知层的内部状态 \|」；`:263`「**所以"感知层无状态"与"它需要一个游标"同时成立**:」；`:264`「无状态说的是**它不持有任何量**,而游标是**缓存的一部分**,」 | `app/src/core/world/stateless-read.ts:18` `WORLD_CURSOR_FIELD`／`:21` `SOLE_WRITE`／`:24` `CURSOR_HOME`／`:27` `STATELESS_RULE`／`:30` `BOTH_HOLD_RULE`／`:50` `assertStatelessReader`；桶导出 `index.ts:100–109` |

机检 A9／B8／C7 对上述 14 处行号**逐行钉住**（读该行、断言含原样串）——不是只 grep 全文。

## 2 · 改前 → 改后（**补**与**替换**分开记）

- **A**：改前＝`PERCEPT_OUTPUTS`／`PERCEPT_OUTPUT_SOURCES`／`assertPerceptOutputs`／`assertPerceptSource` 在 `app/src` **0 命中**（D2 同一扫描口径）。
  **补**（新件 `percept-outputs.ts`，84 行含注释／零 import）：五项产出名**逐字同序**（`世界系统.md:107` 的「五项」同时是上界与下界 ⇒ 多／少／改名／颠倒均真抛）＋**逐项来源**（`世界`×4 ＋ `次元壁`×1，引 `:130`）＋「`percept_denied` 记成世界来源 ⇒ 真抛」。
  **未落**：`世界系统.md:109`「而"从这四类里挑走哪些"的规则,**不在这份文档里 —— 它在档案的「驱动」区块**」⇒ 挑/滤规则**一律不落**（那属角色设定）。
- **B**：改前＝`WORLD_STATE_CLASSES`／`assertWorldStateClasses`／`assertSequencedEvent`／`world_seq` 在 `app/src` **0 命中**（既有 `types/world.ts` 的 `WorldState` 不属本单写域，本件**不 import 它**）。
  **补**（新件 `state-classes.ts`，75 行，零 import）：四类**逐字同序**（`世界系统.md:106`）＋「事件类必须含 `world_seq` 且为整数」的守卫（引 `:106`「事件(含序号)」／`:241`）。**潮汐／月相周期数一律不落**（逐字对照：`:568~572` 的周期量属取值类）。
- **C**：改前＝`cache_world_cursor`／`SOLE_WRITE`／`assertStatelessReader` 在 `app/src` **0 命中**（`world-seq.ts` 只落序号运算，不落游标归属）。
  **补**（新件 `stateless-read.ts`，70 行，零 import）：游标名（`:244`）＋「感知层**唯一的写**」＋存放处＝缓存数据（`:253`／`:260`）＋读面形状守卫（读面**只有** `readCursor` 一项；容器形字段、多余字段、空对象、非函数 ⇒ 真抛，引 `:264`「不持有任何量」）。**更新动作本身不落**（写者＝感知层、存放处＝她的意识场，均不在本目录）。
- **一处「追加」而非「替换」**：`app/src/core/world/index.ts` 桶 **追加** 8 条 `export` ／ `export type`（原 82 → 113 行；第 79 行起新增，原有导出一字未改、未删）。
- **未动数值**：三件**零数值常量**（机检 D3：6 个取值类记号 × 3 件代码行 0 命中）。

## 3 · 断言 ＋ 负控制（**≥2，且必须真报错**）

机检件＝`app/selfcheck/check-miss-world4.mjs`（208 行，**零写操作／零子进程** ⇒ 总闸不跳过它）。
**被测对象＝源件 `.ts`**（node 类型擦除直读）；本单**未自建 dist**（dist 由全批重建单统一生成），判据不依赖 dist。

| 判据 | 断言 | 读数 |
|---|---|---|
| A1 | 五项逐字同序 ＋ 计数 5 ＋ 来源表 5 条 | PASS |
| A2 | 合法五项 ⇒ 不抛 | PASS |
| A3／A4／A5 | 少一项／颠倒／改名 ⇒ **真抛** | PASS×3 |
| A6／A7／A8 | 前四项＝世界、第五项＝次元壁；第 5 项记成世界 ⇒ 真抛；未知名 ⇒ 真抛 | PASS×3 |
| A9 | 资产 `世界系统.md:107/120/122/126/127/130` 原样句**按行在位** | PASS（6/6） |
| B1 | 四类逐字同序 ＋ 计数 4 | PASS |
| B2 | 合法四类 ⇒ 不抛 | PASS |
| B3／B4 | 多一类（拆潮汐／月相）／少一类 ⇒ **真抛** | PASS×2 |
| B5／B6 | 事件缺 `world_seq` ⇒ 真抛；`world_seq` 非整数 ⇒ 真抛 | PASS×2 |
| B7 | 合法事件（`world_seq` 0／7）⇒ 不抛；`SEQUENCED_CLASS`＝「事件」 | PASS |
| B8 | 资产 `世界系统.md:106/123/241` 原样句按行在位 | PASS（3/3） |
| C1 | 读面＝`{readCursor}` ⇒ 不抛（`null`／整数两种） | PASS（2/2） |
| C2／C3／C4／C5 | 字段名不符／多一个字段／容器形字段／空对象 ⇒ **真抛** | PASS×4 |
| C6 | 游标名＝`cache_world_cursor`、唯一写＝游标名、存放处含「缓存数据」 | PASS（3/3） |
| C7 | 资产 `世界系统.md:244/255/260/263/264` 原样句按行在位 | PASS（5/5） |
| D1／D2 | 三件零 import；24 个新增导出名在 `app/src` 内各只有一处定义 | PASS（3/3；24/24） |
| D3 | 三件代码行 0 命中取值类记号（`29.5`／`6 小时`／`35`／`25`／`5%`／`0.05`） | PASS（3 件 × 6 记号） |

**负控制（5 条 · 在沙盒副本上跑**同一个**检验脚本，必须真报错）**：驱动器 `_tmp/miss-world4/run-nc.mjs`（拷三件进 `_tmp/miss-world4/sandbox-N/app/src/core/world/`，注入一处错，用 `MISS_WORLD4_SRC` 重跑）。

| 注入 | 期望 | 实测 |
|---|---|---|
| NC-1 第 5 项产出名改名 `percept_denied`→`世界拒绝` | FAIL A1 | 退出码 **1**；`FAIL A1,A2,A6,A7` |
| NC-2 `percept_denied` 来源改成「世界」 | FAIL A6 | 退出码 **1**；`FAIL A6,A7` |
| NC-3 世界状态类别删「事件」 | FAIL B1 | 退出码 **1**；`FAIL B1,B2` |
| NC-4 事件序号**不校验整数** | FAIL B6 | 退出码 **1**；`FAIL B6` |
| NC-5 无状态守卫放行任意字段 | FAIL C3 | 退出码 **1**；`FAIL C3` |

## 4 · 跑了什么（命令 ＋ 退出码）

| 命令 | 退出码 | 尾部 |
|---|---|---|
| `& $n app/selfcheck/check-miss-world4.mjs` | **0** | `[check-miss-world4] total=27 failed=0` |
| `& $n _tmp/miss-world4/run-nc.mjs` | **0** | `[run-nc] cases=5 bad=0` |
| `& $n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` | **0** | （无输出） |
| `test -s app/reports/impl-miss-world4.md` | **0** | 本件非空 |

`$n` ＝ `C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`；命令均在工作区根执行。

## 5 · 未决项（不裁）

1. **「从这四类里挑走哪些」的规则不属本单**：`世界系统.md:109` 明写规则在档案的「驱动」区块 ⇒ A 条只落产出名与来源分档，**挑滤规则未落**。
2. **A 条五项名是**表格第二列**的逐字**：资产表头（`:118`）把该列写作「感知层产出」；第一项表格单元为「**调制信号**(见 2.4)」，本件取「调制信号」，**是否该连「(见 2.4)」一起逐字入册，本单不裁**。
3. **「五项」与「注意到的变化」归类**：`:107` 明写「第四、五两项都算『注意到的变化』那一类」，本件按**表列逐字**取五项名，**未把归类另立字段**（归类是否要另立结构，待所有者）。
4. **`assertStatelessReader` 只认「唯一字段 `readCursor`」这一种形状**：资产未载「无状态」在代码里该以何形状承接 ⇒ 本件取**读面唯一项**这一最弱形状；**它是否足以表达「不持有任何量」，本单不裁**。
5. **重建**：本单按全批约束**未自建 dist**；`tsc -p app/tsconfig.build.json` 已跑通（退出码 0），`app/dist/core/world/{percept-outputs,state-classes,stateless-read}.js` 已生成，**最终以重建单产物为准**。
6. **扫描面声明**：D2 只扫 `app/src/**/*.ts`；**未覆盖** `app/dist/**`、`harness/**`、`team/**` ⇒ 本件只声明扫描面，**不做「全系统不存在」的断言**。
