# impl-partial-10 —— C 类「部分实现」第 10 条：`emo_arousal` 的三个消费者（内容锚）

- 单号：`partial-10`；执行：dev-core。
- **顺序照本批硬要求**：① 先落**判据清单**（写码之前冻结）→ `_tmp/partial-10/criteria-frozen.md`（21 行，sha16 `f049c14f9526a31f`）→ ② 再落骨架（`app/src/core/numeric/arousal-consumers.ts` 首版＝头注释＋空接口＋空名册 `[]`＋空违例函数；骨架构建 exit 0）→ ③ 再补行为与负控制 → ④ 末尾构建＋自跑清单。
- **锚定写法（本批新规矩）**：本条对**资产**与**主表**一律按**内容锚**（唯一子串）检索，**判据不依赖行号**；行号只作注释/trace。
- 写域：`app/src/core/**`、`app/selfcheck/check-partial-10.mjs`、本件、`_tmp/partial-10/**`。**动了 3 件**：新件 `app/src/core/numeric/arousal-consumers.ts`（**58 行**）、新件 `app/selfcheck/check-partial-10.mjs`（103 行）、本件；另 `_tmp/partial-10/` 下 `pre-measure.mjs`／`pre-measure.txt`（改前实测留痕）、`criteria-frozen.md`。**未改任何既有文件**（`app/dist/**` 只由 tsc 生成）。
- 捆绑 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。

## 〇、选条（先查锚再声称）

- **主表内容锚**（逐字，`app/reports/design-code-pending-master.md` DD 片）：`L159~L160︱N｜唤醒的三个消费者：句长、动作密度、注意力焦点｜/`。态 `N`＝未见；落点 `/`＝无代码落点。检件只按 `唤醒的三个消费者：句长、动作密度、注意力焦点` 这一**内容锚**检索，**不绑 `L159~L160`**。
- **资产内容锚**（逐字，`派生量与动力学.md`）：`它的三个消费者已经在用:句长(3.1)、动作密度(3.2)、注意力焦点(三部分架构 8.2)。`（实测全文**恰 1 行命中**，故可作唯一子串）。行号 L159 仅作注释。
- **不与前 9 条重复**：`partial-1`＝DD L60~L62 用途三选；`partial-2`＝DL L515~L522 后果四；`partial-3`＝VA L66 六基础值＝I；`partial-4`＝DD L282~L283·L369 到达过并存；`partial-5`＝DD L586~L594 `g(d)` 全层通用；`partial-6`＝WS L631~L653 §八 更新顺序五步；`partial-7`＝WS L540~L546 §6.3 时间感知三层；`partial-8`＝FM L263~L274 §8.3 挂载点四值；`partial-9`＝SA L107~L119 两条结构检查。本条落在 **`core/numeric/`**（前 9 条无一落此目录），主题是**消费者名册**，与上述任一件无交。
- **与相邻条目的边界**：同片 `L156︱P｜emo_arousal = min(1, Σ 负载×维)` 是**算法式**（`core/numeric/vad.ts` 已有 `arousal()`）；`L163~L170︱N｜支配的负载表` 是**支配**的负载。本条只登记「唤醒有哪三个消费者」，**不含式、不含负载表、不取任何数值**。
- **选条口径（本单自定，非所有者口径）**：态＝未见 ∧ 判据＝个数／名称／出处标签／名册行为 ∧ **不需要新取值**（个数＝原句「三个」逐字；三个名字与括号标签＝原句逐字）∧ 落点在写域内 ∧ 与前九条不重复。

## 一、改前实测（不是推定）

留痕：`_tmp/partial-10/pre-measure.mjs` → `_tmp/partial-10/pre-measure.txt`（扫描面＝`app/src` 下 `.ts`；exit 0）：

| 键 | 改前读数 |
|---|---|
| `三个消费者` / `注意力焦点(三部分架构` | 各 **0** 命中 |
| `arousal-consumer` / `AROUSAL_CONSUMER` / `arousalConsumerOf` | 各 **0** 命中 |
| `app/dist/core/numeric/arousal-consumers.js` | **不存在** |
| 扫描件数 | 375 |

⇒ 「唤醒的三个消费者」此前**没有任何代码落点**。既有相关件（`core/expression-dimensions.ts` 的「句长/动作密度」表达维、`core/memory/encoding-three-inputs.ts` 的「注意力焦点」编码输入）说的是**另外的边**（表达基线由唤醒静息值定／注意力焦点作为记忆编码输入），**不是**「`emo_arousal` 的消费者名册」；本单不据此声称重复或已覆盖。

## 二、判据清单（写码前冻结；每条给验证命令）

原样见 `_tmp/partial-10/criteria-frozen.md`。汇总：

| # | 判据 | 验证命令 |
|---|---|---|
| J1 | 消费者**恰 3 个**、名称逐字同序 `句长/动作密度/注意力焦点` | `$n app/selfcheck/check-partial-10.mjs`（`P1`） |
| J2 | 每行 `quote` 整段＝`名字(出处标签)`，标签逐字 `3.1`／`3.2`／`三部分架构 8.2`；每行带 trace | 同上（`P2`） |
| J3 | **内容锚唯一**（资产 1 行命中）；主表行按内容锚（不带行号）可检索 | 同上（`P2`／`P3`） |
| J4 | `arousalConsumerOf` 三名各命中；表外名抛；重复登记抛 | 同上（`P4`／`NC5`／`NC6`） |
| J5 | 真名册 0 违例且 `assert` 不抛；5 类坏形状各自具名抛错 | 同上（`P5`／`NC1`–`NC4`、`NC7`） |
| J6 | 反空跑：合法克隆 0 违例；空名册报「恰 3 个」 | 同上（`NC8`／`NC9`） |
| J7 | 写入口仍**恰 5 条**；新件写盘符号 0 | 同上（`P6`） |
| J8 | 构建 exit 0；dist 与源一一对应 | `$n 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json`；`$n app/selfcheck/check-dist-sync.mjs` |

## 三、改了什么（「补」，非「替换」）

1. **新件** `app/src/core/numeric/arousal-consumers.ts`（**58 行**、零 import、零数值）：`AROUSAL_CONSUMER_SENTENCE`（原句整行）／`ArousalConsumer`（`name`／`where`／`quote`／`source`）／`AROUSAL_CONSUMER_COUNT = 3`（＝原句「三个」）／`AROUSAL_CONSUMERS`（**恰 3 行**）／`arousalConsumerViolations`／`assertArousalConsumers`／`arousalConsumerOf`（表外抛、重复抛）。
2. **行为面（可机检）**：`arousalConsumerOf` 三名真实命中（P4）；`arousalConsumerViolations` 对真名册 0 条（P5）、对 5 类坏样本各自报**不同**文本（NC1–NC4、NC7）；`arousalConsumerOf` 的两条抛错路径真抛（NC5／NC6）。
3. **内容锚（本批新规矩的落点）**：检件对资产的判据是「按唯一子串 `它的三个消费者已经在用` 取**整行**，再与模块原句**全等比较**」；对主表的判据是「含内容锚 `唤醒的三个消费者：句长、动作密度、注意力焦点`」。**断言里不出现 `159`／`L159~L160`**；模块里的 `source: 'L159'` 只是 trace 注释字段，检件只校验其形状（`/^L\d+$/`），**不校验等于 159** ⇒ 资产或主表补行、行号漂移时本条检件**不会**因此变红（这是本批总闸红灯的直接教训，但本单**不声称**已验证「不会红」之外的任何性质）。
4. **未取任何数值**：个数＝原句「三个」；三个名字与三个括号标签全部**逐字**取原句；无阈值、无幅度、无样本量。
5. **写入口纪律**：新件内 `node:fs|writeFileSync|appendFileSync|mkdirSync` 命中 **0**（P6）；`app/src/adapters/ui-api.ts` **未碰**，`check-code-health` ⑥ 实跑 `条数=5;期望=5`。
6. **未加桶面导出**：`core/numeric/index.ts` **未改**（并行单可能同改该桶；`partial-9` 同处置）。⇒ 本件目前只能按下深路径取用，如实记（见 §六-4）。

## 四、断言与负控制（`app/selfcheck/check-partial-10.mjs`；单进程、零 spawn、只读；被测＝`app/dist/core/numeric/arousal-consumers.js`）

自跑 **25/25 通过，exit 0**；负控制报错文本 **7/7 互不相同**。

| 判据 | 正样本断言 | 负控制（必须真抛错且点中该条） |
|---|---|---|
| P1 | 恰 3 个；名称逐字同序 | NC1 砍成 2 个 ⇒ 抛「恰 3 个」；NC2 次序对调 ⇒ 抛「名称或次序」 |
| P2 | 内容锚 1 行命中；模块原句＝该整行；三行 `quote` 各自整段命中 | NC3 出处标签改 `8.9` ⇒ 抛「不在原句里」；NC4 引文拼接 ⇒ 抛「必须整段」；NC7 `source=''` ⇒ 抛「trace 断开」 |
| P3 | 主表内容锚可检索（`master-hit`） | — |
| P4 | 三名各命中 | NC5 `呼吸` ⇒ 抛「不是 emo_arousal 的消费者」；NC6 重复登记 ⇒ 抛「重复登记」 |
| P5 | 真名册 0 违例、`assert` 不抛 | — |
| P6 | 写入口＝5；新件写盘符号 0 | — |
| 反空跑 | NC8 合法克隆违例 0 | NC9 空名册 ⇒ 报「恰 3 个」 |

## 五、命令与退出码（末尾自跑；全部在最终改动**之后**）

| # | 命令 | exit | 末尾读数 |
|---|---|---|---|
| 1 | `$n 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json` | **0** | 无输出；产物 `app/dist/core/numeric/arousal-consumers.js` 52 行／sha16 `2bef5ea5c095c87e` |
| 2 | `$n app/selfcheck/check-partial-10.mjs` | **0** | `[check-partial-10] 负控制报错文本种类=7/7`；`[check-partial-10] 25/25 通过` |
| 3 | `$n app/selfcheck/check-code-health.mjs` | **0** | `文件=375；函数=861；写入口=5`；①–⑥ 全 PASS；`core 违例=[]` |
| 4 | `$n app/selfcheck/check-dist-sync.mjs` | **0** | `源 .ts=375;dist .js=375;.d.ts=375;.js.map=375`；`一一对应=true` |
| 5 | `$n _tmp/partial-10/pre-measure.mjs` | **0** | 改前读数（§一 表）；`criteria-frozen.md` 冻结于写码之前（21 行／sha16 `f049c14f9526a31f`） |

## 六、指纹与未决项

| 件 | 行 | sha16 |
|---|---|---|
| `_tmp/partial-10/criteria-frozen.md`（代码前冻结） | 21 | `f049c14f9526a31f` |
| `app/src/core/numeric/arousal-consumers.ts`（新） | 58 | `9abba316f71501c8` |
| `app/selfcheck/check-partial-10.mjs`（新） | 103 | `39c3186221ff8b84` |
| `app/dist/core/numeric/arousal-consumers.js`（tsc 后） | 52 | `2bef5ea5c095c87e` |
| `_tmp/partial-10/pre-measure.txt`（改前留痕） | 7 | `68567f7ef9f1a171` |

**未决／如实记（不写成已通过）**：

1. **选条口径由执行单自定**（与前九单同一待遇）⇒ 解释权在所有者；本单**不自认**「本条即 C 类第 10 条之正确选条」。
2. **主表锚仍写 `N`**：主表不在本单写域，本单只核「内容锚可检索」、**不改标记**；改标记属主表所有者／记账单。
3. **「消费者」判法＝原句登记的那三个名字**（原句「已经在用」的最小机械读法）。若将来新增消费者，本条名册会与实现不一致而**不会自动报错**——本单未做「扫描全库真实调用点」的推断，也不声称「三个即完备」。
4. **未加桶面导出**（`core/numeric/index.ts` 未改）：如需按桶取用须另单加桶（会动并行单可能同改的件）。
5. **未做「破坏 dist 再自跑」的可证伪实验**：`app/dist/**` 不在本单写域；可证伪性只由 7 条负控制＋反空跑承担，**不声称**「检查器不会空跑」已被真实产物层证明。
6. **总闸（174 项）未跑**：属全量、会重写他人产物；本单只跑上述 5 条定向命令，**不声称总闸读数**。本批总闸当前红灯（`check-partial-7.mjs` 的 `master-hit`）不属本单写域，本单未碰 `check-partial-7.mjs`。
7. **文件计数在并行中会变**：改前实测 `app/src` 下 `.ts` 375 件，末尾 `check-code-health`／`check-dist-sync` 也读 375 件；本单净增 1 件而读数持平，说明同期另有件进出（并行单所致）。本单**不对该差值表态**，只报读数。
