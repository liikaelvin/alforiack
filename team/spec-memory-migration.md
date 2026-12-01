# 记忆迁移清单 · 提案（未裁定 · 不构成口径）

> **性质**：提案。解释权在所有者；本件只有检索权与建议权，**不改** `team/spec-memory.md`、`team/memory-v2-structure.md`，也不改任何代码。
> **配套正件**：`app/reports/h56-migration.md`（≤160 行，含 36 行对照总表＋三组＋顺序＋三态总判）。本件是明细与依据，正件是结论。
> **写域**：本件／`app/reports/h56-migration.md`／`_tmp/h56/**`。`app/src/**` 只读（自证：`find app/src -type f | sort | xargs sha256sum | sha256sum` = `4a69c7bf999c572a7fc39c0ff6b8bcc94836748410a8c9b0e99e471606696830`，与开工前逐字相同）。
> **所有者口径件的哈希未变**（本稿只读）：`team/spec-memory.md` = `f9c1a25b060313d6`／229；`team/memory-v2-structure.md` = `f93f6540f95ea41c`／203。

## 1 · 口径层（为什么每行要标一个层）

同一功能在仓库里可能有两版口径，且后一版优先：

| 层 | 判据 | 例 |
|---|---|---|
| 设计稿 | `记忆系统.md`（748 行，§一…§11.3） | §三 九字段／§4.3 检索概率 |
| 施工口径 | `team/spec-memory.md` §0–§8（零散订正前的现行口径） | §2.1 小抄 9 格／§3 压缩 |
| `M-xx` 订正 | `team/spec-memory.md` §9（`:102`「旧条目留档，**本节口径优先**」） | M-05 遗忘曲线取代 §5 的 τ_f |

**纪律**：凡引用 `记忆系统.md` 或 `spec-memory.md` §0–§8 的句子，若同一条已被 M-xx 取代，行内必须标「订正」并引 M 条目；**不替所有者择一**，冲突双记。

- 已确认「被取代」的旧句（不得作为迁移依据）：`team/spec-memory.md:55`「取前 5 条；分数 < 2 不注入」（M-10 删）、`:62` τ_f 与「想起强化」（M-05／M-07 取代）、`:73`「相邻间隔 ≤15 天」（M-01-a 删）。
- 仍有效的旧句：τ_a（`team/spec-memory.md:66`「τ_a（激活衰减）13 条未提、未获授权删 ⇒ 原样保留为现行口径」）——故 R19 只能列「待裁」，不能写成「心云不要」。

## 2 · 行是怎么枚举出来的（不凭记忆）

三源叠加，逐条落 `文件:行`：

1. `记忆系统.md` 42 个 `##`/`###` 标题＋散落字段表（九字段、12 格、六路、三级巩固……）。
2. `team/spec-memory.md` 13 条 `M-01…M-13`（`:105`「与所有者确认的 13 条口径一一对应」）。
3. `app/src/core/memory/*.ts` 72 件＋`handlers/{diary,index,memory}.ts` 3 件的文件头与导出符号（机读清单见 `_tmp/h56/cross/modules.txt`）。

**72 件不一一成行**：其中约 40 件是「口径资产件」（把一个 doc 句抄成常量，如 `core-memory-criterion.ts:23`、`fuzzy-channel-experience.ts:25`），按功能粒度合并；真正有行为的有 `library.ts`／`weight.ts`／`recall.ts`／`inject.ts`／`compress.ts`／`evolution.ts`／`garble.ts`／`growth.ts`／`creed-conflict.ts`／`token-index.ts`／`atom.ts`／`schema.ts`／`forgetting-state.ts` 等。合并后的 36 行覆盖 72 件，逐行覆盖清单在正件 §1「迁移代价」列点名。

**被裁撤的候选行（有据地不成行）**

| 候选 | 为什么不成行 |
|---|---|
| 「按需读取」 | `grep -rn "按需读取" app/src app/reports` → 0 命中；「按需」只在心云侧（`app/src/core/subconscious/layers.ts:13`）出现。任务提案里的这一行**是无落点的记忆式列举**，按计划 §6-2 不得成行 |
| 三层存储权威（死档案／记忆／参数·状态） | 属存储分层口径（`team/spec-memory.md:22`），不是某个功能的行为；已被 R01／R04 覆盖字段面，单列会重复计行 |
| 同义词根表 | 与词元库同一检索底座，并入 R05（`team/spec-memory.md:39`） |
| 睡眠巩固模拟 | 与巩固同一条机制链，并入 R06（`app/src/core/memory/sleep-consolidation.ts`） |
| 写入六步 Step1–6 | `记忆系统.md` §九 已被所有者裁决为「对初始化机制不权威」，单列会把一条不权威口径抬成迁移单位；并入 R26 |
| 情绪与记忆三条线（§〇·五 增益／标记／共同上游） | 「三条线」是理论骨架不是功能点；其可执行部分＝情绪三字段（R30）与 weight 式（R31） |

## 3 · 三组的分组规则（可复核）

- **A 能直接搬**＝心云已有等价判据且已落码，迁移动作只是「切读口时删旧分支」。只 2 行（R09／R21）。
- **B 形状不同要重写**＝心云有对应要求，但数据形状或判据换了，旧码不能复用、只能照新形状重写。13 行。
- **C 心云里根本不要**＝心云定稿明文取消。**锚必须指向 §十 五行之一或 §〇／§五／§七／§八／§九 的定稿明文**；锚不上的一律不进 C。
- **D 待所有者裁定**＝心云全文无表态（不是「不要」，也不是「要」）。5 行，**不代拟**。

**关于 C 组锚位的申报（重要）**：§十 五行（`team/memory-v2-structure.md:189-193`）只覆盖「压缩／晋级条件／信条前九名／六路配分／重要度四档侵蚀」五件事。实际被心云取消的功能多于此五件，其余各条的锚落在 §〇-1、§五（同义词表／强度＝比例／流式更新）、§七.2／§七.4、§八.4、§八点五、§九（零智能·确定性）。本稿把它们归 C 并**逐行标出锚位与行号**，归类本身请所有者复核：若所有者认为「锚不在 §十 就不算心云不要」，这 9 行应改列 D。

## 4 · 迁移顺序（只按「卡住产品链」排，不按工作量）

| 序 | 动作 | 卡住谁 | 依赖谁裁定 | 证据（实跑／实读） |
|---|---|---|---|---|
| 1 | 读出通道接进提示词（R32／R34／R25） | 心云「读到的东西」在产品里根本发不出去 | 唤醒度取值口径 | `app/src/core/pipeline.ts:286` 提示词吃 `app/runtime/memory.json`；`app/src/core/subconscious/deliver.ts` 全仓 0 消费者 |
| 2 | 跨日／在线事实源（R36／R22） | §四「两朵云」、概念层、§七 遗忘与沉淀全部 | 日界口径＋`/turn` 入参 | `app/src/core/subconscious/product-wire.ts:73` 恒 0、`:58` 恒 false；真盘 `scenes=1` |
| 3 | 删除／归档接线（R22 后半） | 库只增不减；「遗忘不删」的旧行为被放大 | 删除时机＋归档副本位置 | `app/src/core/subconscious/prune.ts:353` 全仓 0 调用点 |
| 4 | 合并执行入口（R11） | 概念层长不出来 ⇒ 信条链（R07／R08）无法被概念点替代 | 观测序列从哪来 | `app/src/core/subconscious/layers.ts:1236`「`growLayers` 在产品路径上从来没被调用过」；`Store` 只存 `lastLitAt` |
| 5 | 成长（R28／R29） | 决定旧 `growth.ts`／`actual-base-color.ts` 去留 | 封顶形式（`app/src/core/memory/growth-value.ts:20` 自报未载）＋29→10 轴 | `growth-link.ts:2` 现在只「并列展示」旧 `tier:'creed'` |
| 6 | 主动开口去重／后果写回 | 开口链完整性 | 「同一件事」的粒度 | `entry-pipeline.ts:207` 队列只追加 |
| 7 | 归属比例 0.6/0.4 是否落码；注释对齐 | 不卡链 | 所有者裁定 | `app/src/core/subconscious/ingest.ts:264` 现为硬开云；`read-store.ts:28` 注释已过期 |

排序只回答一件事：**不先做哪一项，旧读口就切不掉**。因此第 1、2 项是硬前置；3、4 决定「旧遗忘与旧信条能不能退役」；5 之后才是产品体验项。

## 5 · 风险与上报线（不自裁）

1. **口径冲突双记**：`记忆系统.md` 与 `spec-memory.md` §9 冲突的行（R12／R18／R20／R22／R32／R33）已双记，未择一。
2. **旧注释过期**：`app/src/core/subconscious/read-store.ts:28`「产品链上目前**只有意群层有点**」与真盘 `byLevel {"sense":3,"sentence":3}` 不符（h55 `§2①` 已证）；本稿以代码与读数为准并标「注释过期」。
3. **「心云无此概念」越权风险**：见 §3 的锚位申报；D 组 5 行不写「不要」。
4. **预算挤压**：正件 147 行（≤160）；超预算时把明细挪到本件，不删列、不删三组。
5. **迁移代价凭空写**：每条「动哪些文件」都是仓库内实存路径（`ls` 可核）；核不到的写「无法判定」（R10／R19／R27／R29／R33）。
6. **h55 只作线索**：本稿所有引用 h55 的地方都重新跑过命令（`planPrune`／`growLayers`／`deliver.js` 三个 0 命中为本人实跑）；h55 自报未核项（`growth-link.ts` 未逐行、900+ 报告未重读、`core/diary/**` 未复核）在本稿仍是未核。

## 6 · 未核与无法判定清单

| # | 项 | 为什么核不到 |
|---|---|---|
| 1 | D 组 5 行的去留（R10／R19／R27／R29／R33） | 心云无明文；须所有者表态，本稿不代拟 |
| 2 | C 组 9 行的锚位归类（R05／R14／R17／R23／R24／R26／R31／R34／R35） | 锚在 §十 之外；归类属本稿建议，待复核 |
| 3 | `growth-link.ts` 与旧信条链的等价性 | h55 §5 已列未核，本稿只读其文件头与调用关系，未逐行 |
| 4 | 心云「沉淀」（§七.5）与 `prune` 接线后的实际收缩行为 | 无产品调用点，跑不出反例 |
| 5 | 三张词表（功能／状态／事件）落盘 | 心云侧仍缺（`team/spec-memory.md:223` 登记待裁）；老侧 `app/data/word-class.json` 只覆盖事件词 |

## 7 · 怎么复核本件（可重跑）

```bash
N="C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe"
$N _tmp/h56/cross/check-citations.mjs app/reports/h56-migration.md        # 引文逐条读盘核对 → citations=54 verified=54 bad=0
$N _tmp/h56/cross/check-citations.mjs _tmp/h56/cross/neg-control.md      # 负控制 → 必须 EXIT=1（bad=3）
$N _tmp/h56/cross/check-fingerprints.mjs app/reports/h56-migration.md     # 指纹复算 → fingerprints=12 bad=0
[ $(wc -l < app/reports/h56-migration.md) -le 160 ]                        # 行数预算 → EXIT=0
```

检查器**不是永真**：负控制里「行号＋1」「改一字」「行号越界」三条全部被点名（`bad=3`），另一条正确对照行通过（`verified=1`）。
