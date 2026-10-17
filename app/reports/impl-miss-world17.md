# 未见211·世界（第十七组）实现报告

任务：`miss-world17` —— 从 `世界系统.md` 取 3 条「未见」（既有 `app/src` 行号引用与判据文本均未覆盖）且**不需要取值**的判据，
落成源码常量＋守卫，配机检与负控制。只改 world 侧。

## 一、落了哪三条（引用逐字，剥 Markdown 记号后对齐）

| # | 出处 | 判据 | 落点 |
|---|---|---|---|
| 1 | `世界系统.md` §2.3.1 L154 | 「所以:**情绪不读,记忆不读,日记不读。**」 | `PERCEPTION_READS_WORLD_ONLY_RULE`、`assertPerceptionReadsWorldOnly` |
| 2 | `世界系统.md` §7.1 L591 | 「如果潮汐也去改数值,那"世界"就变成了**一整套对情绪的遥控器**,」 | `WORLD_NOT_EMOTION_REMOTE_RULE`、`assertWorldNotEmotionRemote` |
| 3 | `世界系统.md` §9.7 L911 | 「**它不是一个角色**:没有名字、没有形象、也不进入她的世界。」 | `FILTER_IS_NOT_A_CHARACTER_RULE`、`assertFilterIsNotACharacter` |

### 条一 §2.3.1 L154：感知层的读取边界（情绪／记忆／日记都不读）

主表锚：`design-code-pending-master.md` L74（WS 片·`L141~L144︱N｜§2.3.1 感知层读角色状态只有两项`）。

本单取 `世界系统.md` L154（该节收束句）：「所以:情绪不读,记忆不读,日记不读。」落在 `PERCEPTION_READS_WORLD_ONLY_RULE`，
守卫拒斥「读情绪」「读记忆」「读日记」三种把感知层写成理解者的说法。
该条**不需取值**：判据是读取面的**边界**（读什么／不读什么），不涉及任何阈值／样本量。

### 条二 §7.1 L591：潮汐与月相不改数值（世界不是对情绪的遥控器）

主表锚：`design-code-pending-master.md` L74（WS 片·`L563~L572︱N｜§7.1 周期事件（日出/日落／涨潮退潮约 6 小时／月相29.5…`）。

本单取 `世界系统.md` L591（§7.1 收束段）：「如果潮汐也去改数值,那"世界"就变成了一整套对情绪的遥控器,」
落在 `WORLD_NOT_EMOTION_REMOTE_RULE`，守卫拒斥「潮汐改数值」「用潮汐调情绪」两种把周期性变化当情绪旋钮的说法。
该条**不需取值**：`约 6 小时`／`29.5 天` 等数字在 L573／L574 与主表段题内，本单**未引用、未落成常量**。

### 条三 §9.7 L911：那道过滤器（次元壁）不是角色

主表锚：`design-code-pending-master.md` L74（WS 片·`L762~L774︱N｜§9.5 上帝行为一条判据＋五类（改法则／改她／给她不属于她的／拿…`，同一个「上帝行为阻止＝世界法则对写入的过滤」章节链）。

本单取 `世界系统.md` L911：「它不是一个角色:没有名字、没有形象、也不进入她的世界。」落在 `FILTER_IS_NOT_A_CHARACTER_RULE`，
守卫拒斥「它是一个角色」「给它起名」两种给过滤器加人格的说法。
该条**不需取值**：判据是**形态**（过滤器 vs 角色），无数字。L911 在主表该行登记段（`L762~L774`）之后，§9.7 收束句。

**「未见」怎么查的（不是自称）**：`_tmp/miss-world17/find-candidates.mjs` 扫 `app/src/**/*.ts`（剔 `node_modules`／`dist`）取**已占用的行号集**
（`L\d{2,4}` 与 `:\d{2,4}` 两种写法，动手前共 **717** 个号、**343** 件），并要求所引判据文本在 `app/src` 全文里逐字不存在：

```
$n _tmp/miss-world17/find-candidates.mjs
usedCount=717 srcFiles=343 candidates=10
```

动手前三句检索（剥记号后逐字）各 **0** 命中：`grep -rl --include=*.ts '情绪不读' app/src`／`'一整套对情绪的遥控器'`／`'它不是一个角色'`。
154／591／911 三个号也都不在 717 个已占号集内（`grep -rE "L154([^0-9]|$)" app/src` 等三条各 **0** 命中）。
机检 D4 另把这三条判据文本对 `app/src`（剔本单新件）重扫一次，要求**零出现**（当前读数：3 项／扫 346 件）。
动手后上述三句各 **1** 命中，唯一命中即本单新件 `miss-world17.ts` 自身。

## 二、改动（补，不是替换）

- **新增** `app/src/core/world/miss-world17.ts`（**47 行**；零 import／零写路径／零真实时钟／数据位零 ASCII 数字／零阈值零样本量）。
- **新增** `app/selfcheck/check-miss-world17.mjs`（**125 行**；10 项机检；零写操作、零子进程 ⇒ 总闸不跳过）。
- **加行** `app/src/core/world/index.ts`：末尾追加「未见 211 · 世界（第十七组）」导出块（文件现 **318 行**；追加 **9 行**，纯加行、未改既有行）。
- **新增** `_tmp/miss-world17/run-nc.mjs`（负控制驱动器，57 行）＋ `_tmp/miss-world17/sandbox-{NC0..NC3}/`（沙盒副本，驱动器自动重建）。
- **新增** `_tmp/miss-world17/find-candidates.mjs`／`_tmp/miss-world17/wide.mjs`／`_tmp/miss-world17/ws-ranges.mjs`／`_tmp/miss-world17/why.mjs`／`_tmp/miss-world17/quotes.mjs`（选条探针，只读）。

未触及写域外任何既有文件（构建产物 `app/dist/core/world/miss-world17.js` 由本批规定的构建命令生成）；未新增写入口（仍恰 5 条）；未放宽任何既有判据；资产 `世界系统.md` 一字未动（只读引用）。

## 三、负控制（1 基线 + 3 注入，注入项要求**真报错**）

驱动器把 `miss-world17.ts`／`index.ts` 复制进沙盒，注入一处改动后用 `MISS_WORLD17_SRC` 指过去跑同一机检：

| 编号 | 注入 | 期望 | 实测 |
|---|---|---|---|
| NC0 | 无（基线） | exit 0 | exit 0（10/10） |
| NC1 | L154 常量「情绪不读」→「情绪也读」 | exit 1 | exit 1（A1 红） |
| NC2 | B 守卫列表删「潮汐改数值」 | exit 1 | exit 1（B2 红） |
| NC3 | C 守卫列表删「它是一个角色」 | exit 1 | exit 1（C2 红） |

机检内部另有 6 处 `mustThrow` 负断言（A2 ×2：读情绪／读日记；B2 ×2：潮汐改数值／用潮汐调情绪；C2 ×2：它是一个角色／给它起名），三条正例各自要求原样返回。

## 四、跑过的命令与读数

```
$n = C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe
```

| # | 命令 | 退出码 | 尾部读数 |
|---|---|---|---|
| 1 | `"$n" app/selfcheck/check-miss-world17.mjs` | 0 | `[check-miss-world17] total=10 failed=0`（D4：3 项／扫 353 件，件数随并行单增长） |
| 2 | `"$n" _tmp/miss-world17/run-nc.mjs` | 0 | `[miss-world17-nc] total=4 failed=0`（NC0 绿、NC1–NC3 真红） |
| 3 | `"$n" 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json` | 0 | 无输出；产出 `app/dist/core/world/miss-world17.js` |
| 4 | `"$n" app/selfcheck/check-all.mjs --filter miss-world17` | 0 | `{"total":162,"passed":1,"failed":0,"skipped":161,"exit":0}` |

## 五、指纹

| 文件 | 行数 | sha256 前 16 位 |
|---|---|---|
| `app/src/core/world/miss-world17.ts` | 47 | `bf536a3582397131` |
| `app/selfcheck/check-miss-world17.mjs` | 125 | `4ece212a5f364f6d` |
| `_tmp/miss-world17/run-nc.mjs` | 57 | `82244d944216d4b6` |
| `app/src/core/world/index.ts` | 318 | `3f75a7e5c0347d84` |

## 六、未决／风险

1. **逐字引用随资产位移**：三条判据按行号 154／591／911 对齐；`世界系统.md` 若在**这些行之前**加行，机检 A1／B1／C1 会红（判据本身不失效，只是行号漂）。同批约束是「资产只许加行」，本条依此记录。
2. **本期三行不在主表 WS 行的枚举区间内**：主表 L74 该行的 WS 条目按段登记（§2.3.1 登记 `L141~L144`、§7.1 登记 `L563~L572`、§9.5 登记 `L762~L774`），本单三行是这些段所属章节内／其后**未被登记的**句子；报告三节各以主表行锚 L74 回落，`check-master-anchor` 对本报告三节的读数为「锚上」（该脚本全量读数：报告 76、条目 167、锚上 50、锚不回 115、无法判定 2，nc=6 failed=0，exit 0）。若核验方要求「逐条必须落在主表枚举区间内」，本单需整体改选——请裁决。
3. **并行写入导致的读数漂移**：`find-candidates` 的 `usedCount`／`srcFiles` 在并行单写 `app/src` 时会变（本单观测到 717/343、734/354 两个时刻；机检 D4 的扫描件数读到 346／353 两次）；D4 依赖「这三句在本件之外零出现」，若有并行单引用同一句，D4 会红。
4. 本单**不宣称**任何「无影响／无损失」结论；上面读数是本单当场跑出来的观测值，跨单影响由核验方判定。
