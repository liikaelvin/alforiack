# 成批推进 · world 模块（`batch-world`）

- **写域**：`app/src/core/world/**`（新建 2 件 ＋ `index.ts` 追加导出）｜`app/selfcheck/check-batch-world.mjs`（新建）｜本件｜`_tmp/batch-world/**`（枚举/负控制）
- **指纹（sha256 前 16 hex，本批改动面）**：`src/core/world/preset-fields.ts` `705cd0504a48a3eb`（130 行）｜`src/core/world/combo-table.ts` `ae39dbc92cc20000`（94 行）｜`src/core/world/index.ts` `26f21b341c7bbce2`（只追加导出块）｜`selfcheck/check-batch-world.mjs` `0916848c80bfcf20`（147 行）。行数超 120 的仅 `preset-fields.ts`（批量单放宽）。
- **条目来源**：`app/reports/design-code-pending-master.md` L74–L81（WS／WP／WT 三片明细行；`<tr>` 续行已并入）
- **枚举读数（脚本复算，非人眼）**：世界三片共 **70** 条＝**部分实现 28**（WS 14／WP 10／WT 4）＋未见 42（WS 16／WP 11／WT 15）——与主表声明的 `P 14／10／4`、`N 16／11／15` **逐格相符**（`_tmp/batch-world/enumerate.mjs`，退出码 0）。
- **本批口径**：只推进「部分实现」28 条；**未见 42 条不在本单**。本件只写「改了什么＋依据＋读数」，**不做**「无损失／等价／不影响别处」断言。

## §1 二十八条逐条状态（枚举 → 处置）

| # | 片 | 条目（资产行／缺什么） | 本批处置 | 落点 |
|---|---|---|---|---|
| 1 | WS | L63~L71 §1.3 时基 | 前批已有落点（本批未复核其内容） | `core/world/world.ts` |
| 2 | WS | L106 §2.3 世界状态读四类 | 同上 | `types/world.ts` |
| 3 | WS | L107·L118~L127 感知层五项 | 同上 | `core/world/percept-outputs.ts` |
| 4 | WS | L177~L185 §2.4 甲 七种天气调制表 | 同上 | `core/world/weather-modulation.ts` |
| 5 | WS | L230~L233 §2.5 调制倾向非值 | 同上 | `core/world/modulation-paths.ts` |
| 6 | WS | L283~L287 §2.7 事件通路 | 同上 | `core/world/modulation-paths.ts` |
| 7 | WS | L327~L335·L425 §3.1 tick 是缓存刷新 | 同上 | `core/world/miss-world14.ts` |
| 8 | WS | L415~L416 §5.1 同一个 k 同结果 | 同上（`impl-world-partial.md` 条 1） | `core/world/prng.ts` |
| 9 | WS | L442~L446 §5.1.2 随机事件由种子抽 | 同上 | `core/world/miss-world16.ts` |
| 10 | WS | L502~L504 §5.4 调制不在世界层产生 | 同上 | `core/world/modulation-paths.ts` |
| 11 | WS | L512~L518 §6.1 与现实同步 | 同上 | `core/world/time-sync.ts` |
| 12 | WS | L631~L653 §8 更新顺序五步 | 同上 | `core/world/update-order.ts` |
| 13 | WS | L689~L713·L73 §9.2／9.4／9.6 次元壁 | 同上 | `core/protection/dimension-wall.ts`／`core/world/wall-verdicts.ts` |
| 14 | WS | L879~L883 §9.7 丙 代价走已有通路 | 同上 | `core/world/miss-world15.ts` |
| 15 | **WP** | **L57 `nature_id`／`name`** | **本批补** | `preset-fields.ts` `assertPresetIdentity` |
| 16 | **WP** | **L83 `dwell_id`／`name`** | **本批补** | 同上 |
| 17 | **WP** | **L58 `climate` 七维权重向量** | **本批补** | `preset-fields.ts` `assertClimateWeights` |
| 18 | **WP** | **L63 `events_nature` 自然类事件清单** | **本批补** | `preset-fields.ts` `assertEventCatalog` |
| 19 | **WP** | **L87 `events_civ` 人文类事件清单** | **本批补** | 同上 |
| 20 | WP | L116~L122 两组标签互不写值 | 前批已有落点（本批未复核） | `core/world/preset-sides.ts` |
| 21 | **WP** | **L133 `h₀` 双输入** | **本批补** | `preset-fields.ts` `assertH0Inputs` |
| 22 | WP | L134 `w₀` | 前批已有落点（`impl-world-partial.md` 条 2） | `core/world/weather.ts` `initialWeather` |
| 23 | WP | L135 段时长／段天气原式 | 前批已有落点（本批未复核） | `core/world/segment.ts` |
| 24 | WP | L143~L152 §七 自述「不是库」 | **缺口** | 未落：见 §6-1 |
| 25 | **WT** | **L12 `climate` 未归一化／按行归一** | **本批补** | `preset-fields.ts` `normalizeClimateRow` |
| 26 | **WT** | **L14·L300 事件权重区间 1–5** | **本批补** | `preset-fields.ts` `EVENT_WEIGHT_MIN/MAX`＋`assertPresetEvent` |
| 27 | **WT** | **L264·L269~L286 十六格全写** | **本批补** | `combo-table.ts` `COMBO_TABLE`＋`assertComboTableFull` |
| 28 | **WT** | **L271~L274 组合次序** | **本批补** | `combo-table.ts` `CIV_ORDER_PER_NATURE` |

**计**：枚举 28 条；**本批补 10 条**（15–19、21、25–28）；前批已有落点 17 条（本批只核「落点文件存在」，**未复核其内容是否满足条目**）；**仍缺口 1 条**（#24）。

## §2 改了什么（「补」与「替换」分开写）

| 动作 | 文件 | 说明 |
|---|---|---|
| **新建** | `app/src/core/world/preset-fields.ts` | 字段表（七／五）＋事件条目/清单守卫＋身份对守卫＋climate 七维守卫/按行归一＋h₀ 双输入守卫 |
| **新建** | `app/src/core/world/combo-table.ts` | 十六格（WT L271–L286 **逐行照抄**）＋`CIV_ORDER_PER_NATURE`＋全写/次序守卫＋`comboOf` |
| **追加**（非替换） | `app/src/core/world/index.ts` | 只**追加**两段导出块；既有导出行一字未改 |
| **新建** | `app/selfcheck/check-batch-world.mjs` | 判据即脚本（W1–W7，24 条断言；只读） |
| **新建** | `_tmp/batch-world/{enumerate,run-nc}.mjs`、`tsconfig.world.json` | 枚举复算／负控制驱动／world 子图类型检查 |

- **未替换任何既有实现**：无 `git` 仓可 diff，用两条机检口径代替——①`index.ts` 只增行（既有导出块未动）；②`check-world-partial.mjs`／`check-miss-world14.mjs`／`check-world-sec-partial2.mjs` 三个既有世界仪器在本批改动后**仍 exit 0**（见 §5）。
- **数值申报**：本批新落常量全部**逐字取资产**——`7`（WT L12「七维」／WP L58）、`1`／`5`（WT L14「事件带权重(1–5)」）、`16`（WT L264「四 × 四」＝资产表 16 行）、`4`／`4`（组合两维各四，取自 `compile/world.ts` 的权威枚举）。**无自定阈值、无样本量、无权重默认值**。
- **写入口**：本批未新增任何写路径（新件零 `node:fs`／零 `writeFileSync`／零 `process.exit`）；「全批恰 5 条写入口」这一条**本单未复核**（不属本单改动面；既有仪器 `check-world-sec-partial2.mjs` 自陈仍 5 条）。

## §3 判据（`app/selfcheck/check-batch-world.mjs`，24 条；只读；被测＝`app/dist/`）

| 判据 | 覆盖条目 | 断言要点 |
|---|---|---|
| W1a–W1d | WP L57／L83 | 字段表行数 7／5 与**首列名逐字同序**，基准从 `世界预设库.md` 现读（不取模块字面量） |
| W2a–W2e | WP L63／L87 ｜ WT L14·L300 | 区间端点**从资产 L14 现读**再与模块常量比对；边界 `1`／`5` 放行、`0`／`6`／`NaN` 真抛；空表／越界／非人话描述／重名 四种坏清单真抛 |
| W3a–W3c | WP L58 ｜ WT L12 | 未归一化（合计 280 ≠ 1）放行；按行归一后合计＝1、比值不变、**入参未被改**；六维／零和／负权重 真抛 |
| W4a–W4b | WP L57／L83 | 资产身份对放行；中文名当 id／slug 当 name／前缀不符 真抛 |
| W5a–W5c | WT L264·L269~L286 | 十六格与资产 L271–L286 **逐格逐字对账**（16/16 一致）；少一格／一格无话／一格重复 真抛 |
| W6a–W6c | WT L271~L274 | 次序＝资产首四行所显（孤居→城市→乡镇→府邸）；每个自然维内四格次序一致；`comboOf` 可取格、无此格真抛 |
| W7a–W7d | WP L133 ｜ 三处资产原样句 | 两件齐→放行；缺时刻／缺倾向／四值之外→真抛；L133／WT L12／WT L267 原样句在场 |

## §4 负控制（4 条 · 沙盒副本上跑**同一个**检验脚本，**必须真报错**）

驱动器：`_tmp/batch-world/run-nc.mjs`（拷 `app/dist/core/{world,compile}` 进临时目录，注入一处错，用 `--root 沙盒 --assets 工作区根` 重跑同一仪器）。

| 注入 | 期望 | 实测 |
|---|---|---|
| NC-1 首格「它像哪」`**灯塔**`→`海边` | FAIL W5b | 退出码 **1**；命中 W5b |
| NC-2 次序改 `城市→孤居→乡镇→府邸` | FAIL W6* | 退出码 **1**；命中 W6a／W6b（连带 W5c） |
| NC-3 权重上界 `5`→`6` | FAIL W2* | 退出码 **1**；命中 W2a／W2c／W2d |
| NC-4 删掉第 16 格 | FAIL W5a | 退出码 **1**；命中 W5a（连带 W5c／W6b） |

读数：`负控制全部真报错`（退出码 0）。

## §5 读数（命令 ＋ 退出码 ＋ 尾巴）

1. 枚举复算：`"$n" _tmp/batch-world/enumerate.mjs "$WS"` → **exit 0**；末行 `{"total":70,"P":28,"N":42,...,"counts":{"WS":{"P":14,"N":16},"WP":{"P":10,"N":11},"WT":{"P":4,"N":15}}}`
2. 构建（本批末尾）：`"$n" 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json` → **exit 0**（无输出）
3. world 子图类型检查：`"$n" ...tsc.js -p _tmp/batch-world/tsconfig.world.json` → **exit 0**（无输出）
4. 判据脚本：`"$n" app/selfcheck/check-batch-world.mjs` → **exit 0**；末两行 `PASS W7d — 资产原样句在场（世界标签库.md L267）` / `全部通过`
5. 负控制：`"$n" _tmp/batch-world/run-nc.mjs` → **exit 0**；末行 `负控制全部真报错`
6. 既有世界仪器（本批改动后仍过）：`check-world-partial.mjs` → exit 0（`failed=0`）；`check-miss-world14.mjs` → exit 0（`total=13 failed=0`）；`check-world-sec-partial2.mjs` → exit 0（`failed=0`）

## §6 未决项（不糊）

1. **缺口 · WP L143~L152（§七 自述「不是库，八个标签的具体描述还未写」）**：本批**未落**——它要的是八个标签的**具体描述正文**（资产内容），主表落点是 `team/INDEX.md`（改判记录），不属本单写域；**阻塞**：该条只能靠「标签描述正文」入库才算补上，本单不写资产正文。
2. **两处次序不一致（按 R-004 上报，不顺手改）**：`core/compile/world.ts` 的中文名枚举序＝城市→乡镇→孤居→府邸；而 `世界标签库.md` L271–L274 的组合表序＝孤居→城市→乡镇→府邸。本批只把**组合表次序**落进 `combo-table.ts` 并**注明二者不同**；`compile/world.ts` 在写域外，**未动**。裁点：`worldCombos()` 若要照资产序出格，是否改 `compile` 侧枚举序（改则影响既有调用点）。
3. **WP L57／L83 的 slug 权威位**：八个 slug／四个中文名的权威登记仍在 `core/compile/world.ts`（本批**只引用、不另登记**，守卫的 `prefix` 由调用方传入）。若将来要让「两维标签 id 进档案／指纹」，需所有者裁（原 `design-code-world-tags.md` 待处置清单第 2 条同此）。
4. **本批只核落点存在性，不核内容**：§1 里 17 条「前批已有落点」的判据是「文件非空存在」，**未逐条复核其内容是否满足条目** —— 那属核验方。
