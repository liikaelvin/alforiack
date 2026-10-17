# verify-batches —— 四模块成批核验（独立仪器 · 不采信自报）

判据（原文冻结，动手前抄录）：「逐模块跑对方脚本（不采信自报）；每模块手核 ≥3 条"是否真从部分变完整"；**重点查"清单条数＝脚本断言数"**；给每模块三态。」

核验人：verifier｜核验对象：`app/reports/batch-{memory,world,init,safety}.md` ＋ 各自 `app/selfcheck/check-batch-*.mjs`
数据根：`C:\Users\lenovo\Documents\deepseek-harness\default-workspace`｜Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）
写域：`app/reports/verify-batches.md`、`_tmp/verify-batches/**`（未动被检代码与任何被检件；`tsc` 只跑 `--noEmit`，不写 `app/dist`）

## 一、读数指纹（sha256_16＝前 16 hex；每一读数对应此时的文件状态）

| 件 | 字节 | sha256_16 |
|---|---|---|
| `app/reports/batch-memory.md` | 15479 | `5b39cde3bc205d84` |
| `app/reports/batch-world.md` | 10873 | `78a4dd7bebd2d8dd` |
| `app/reports/batch-init.md` | 9354 | `90c1e83b68402561` |
| `app/reports/batch-safety.md` | 10856 | `cc489ded451ada4a` |
| `app/selfcheck/check-batch-memory.mjs`（19571 B／218 行） | — | `4f78d279283d512c` |
| `app/selfcheck/check-batch-world.mjs`（11443 B／147 行） | — | `0916848c80bfcf20` |
| `app/selfcheck/check-batch-init.mjs`（12759 B／307 行） | — | `52d3e2f599a390e3` |
| `app/selfcheck/check-batch-safety.mjs`（14743 B／155 行） | — | `4d4bb7545fe867d7` |
| 资产 `世界系统.md`／`修订档案.md`／`世界标签库.md`／`世界预设库.md` | — | `9a386f2f5b585f68`／`b0eed98b987968bb`／`db40188ae3e5d1b9`／`20f79b7c33edfd8c` |
| 资产 `记忆系统.md`／`术语表.md`／`初始化清单.md`／`app/data/parameters.json` | — | `dffd493bc5bf0247`／`16133f3506718a34`／`4fa167a70cc8fe93`／`4c1cacb9c29a67ce` |
| 被检源 `types/memory.ts`／`field-hosts.ts`／`ebbinghaus-retention.ts`／`consolidation-wiring.ts` | — | `f852d016754102f7`／`243e05fa5fc4e8f0`／`2b06207264509228`／`133412ae133c1bf0` |
| 被检源 `world/preset-fields.ts`／`world/combo-table.ts`／`world/index.ts` | — | `705cd0504a48a3eb`／`ae39dbc92cc20000`／`26f21b341c7bbce2` |
| 被检源 `init/param-rows-reconcile.ts`／`init/world-preset-products.ts` | — | `e9ff7cba4fddf304`／`5c73669f2751a84f` |
| 被检源 `protection/safety-layer-speaks.ts`／`two-filters.ts`／`two-letters.ts`／`protection/index.ts` | — | `dc3c88a163586f2a`／`74eccc99035a5a0a`／`525783f4bc678dde`／`12bd94b5d6b357ab` |
| 本件仪器 `_tmp/verify-batches/instrument.mjs`（91 行） | — | `2219f589b8812baa` |

四份报告字节数与四份脚本指纹均与交付自述一致（含 init 脚本 `52d3e2f599a390e3`、safety 脚本 `4d4bb7545fe867d7`）。读数落盘：`_tmp/verify-batches/{memory,world,init,safety}.out`（首跑）与同名 `.re.out`（复跑），逐行 `diff` 全同。

## 二、仪器（核验方自写，不 import 任何被检脚本）

- 文件：`_tmp/verify-batches/instrument.mjs`（91 行）。读法：**只读**源 `.ts`、资产 `.md`、`app/data/parameters.json` 与 `app/dist/**`（构建产物＝被测行为），断言自成一套。
- 正样本：`"$n" _tmp/verify-batches/instrument.mjs` ⇒ `[instrument] PASS 20；FAIL 0｜无`、**exit 0**。20 条断言＝脚本体 16 条（每模块 4）+ 清单/断言对账 4 条。
- 负控制：`MUT=1 "$n" _tmp/verify-batches/instrument.mjs` ⇒ 内存注入 4 处坏样本（投影表少一行／曲线末点 25→20／十六格少一格／权重下界 1→2），读数
  `[MUT] 变红=["MEM-1","MEM-3","WLD-1","WLD-2"] 期望=[...] 负控制有效`、**exit 0**；其余 16 条不得变红（实测亦全绿）⇒ 检查能真报错，非恒真。
- 另加只读旁证（不写盘）：`tsc --noEmit -p app/tsconfig.build.json` ⇒ exit 0（0 诊断；等价于「构建无诊断」而**不**触碰 `app/dist`）；`check-source-newer-than-dist` ⇒ `stale=0；missing=0` exit 0；`check-code-health` ⇒ `文件=388；写入口=5` exit 0。

## 三、逐模块

### 1) memory —— 三态：**通过**

- 对方脚本实跑：`"$n" app/selfcheck/check-batch-memory.mjs` ⇒ **exit 0**，尾行 `PASS 50/50 ｜ 判据项 E1=12 E2=6 E3=8 E4=11 E5=9 E0=4 ｜ 负控制全部真报错（14/14）`（与我复跑逐行同文）。
- **清单条数 ⇄ 断言数**：主表 `design-code-pending-master.md` MEM 片 `P 5`（我自数 `︱P｜` 行＝5）⇄ 脚本判据恰 5 组 `E1..E5`（12/6/8/11/9，合计 46）＋`E0` 4 条元判据＝50。**逐条都有 ≥4 条断言，无「清单 5 条、脚本只覆盖 3 条」的空档**。E0 内部 `count=46`／`ids=49` 非矛盾：P4 在 3 条 E0 断言入栈后取 `results.length`，46+4=50 自洽（我按脚本源码行 208–212 复算）。
- 手核 3 条（真变完整，非纸面）：
  - **MEM-1（P1 九字段宿主）**：`FIELD_HOSTS` 10 行、`hostKey===null` 恰 `情感标签/情感强度/遗忘度/巩固级别` 4 项、有宿主 6 项。
  - **MEM-2**：`types/memory.ts` `MemoryEntry` 键表恰 11 个（`id,text,createdAtEpochSeconds,lastUsedAtEpochSeconds,useCount,useEpochSeconds,activation,memoryType,importance,associationTags,retentionCeiling`）⇒ 那 4 个字段确实**没有宿主键**，报告所述「写域外、未越界」站得住。
  - **MEM-3/3b（P4 艾宾浩斯曲线）**：`retentionAt(20/60/1440/10080)`＝`58/44.2/33.7/25`，`20000 分钟`⇒平尾 25，`61 分钟`⇒`undetermined`，`-1` 真抛；资产 `记忆系统.md` L310–L313、L306 逐字在位。
  - **MEM-4（P5 三触发接线）**：`consolidateOnTrigger` 不触发⇒`consolidation===null` 且 `library` 同一引用＋原因串；`//记住`⇒真进写点；未知 id 真抛。
- 未核（推读）：报告 §四 的 `check-all.mjs` exit 1（两红归因并行单）与 `check-citations` 读数**未复跑**（该闸会改写 `citation-audit.md`，在我写域外）。

### 2) world —— 三态：**部分通过**

- 对方脚本实跑：⇒ **exit 0**，尾两行 `PASS W7d — 资产原样句在场（世界标签库.md L267）`／`全部通过`（复跑同文）。
- **清单条数 ⇄ 断言数：不成立（本模块的主要缺陷）**。清单 28 条（主表 WS 14／WP 10／WT 4，我自数一致）⇄ 脚本断言 24 条，但 24 条**只覆盖本批补的 10 条**；其余 **17 条只核「落点文件存在」（报告 §1 自陈「本批未复核其内容」）＋1 条缺口（WP L143~L152）无断言**。⇒ 该模块 18/28 条本批未推进、未断言。
- 手核 3 条（本批补的 3 条，均成立）：
  - **WLD-1（WT L264·L269~L286 十六格）**：从我自解析的资产 L271–L286 十六行逐格对比 `COMBO_TABLE` 的 `#/自然×人文/它像哪/日子性质` 四列，16/16 逐字相同（含资产 `**灯塔**` 等粗体标记原样保留）。
  - **WLD-2（WT L14 权重区间）**：`EVENT_WEIGHT_MIN/MAX=1/5`，`1`／`5` 放行、`0`／`6`／`NaN` 真抛；资产 L14「**事件带权重**(1–5)」在位。
  - **WLD-3（WP L57／L83 字段行）**：自然 7／人文 5，逐个字段名 token 均在 `世界预设库.md` 出现。
  - **WLD-4（守卫）**：十六格全表放行；少一格、乱序（首两格对调）真抛；`comboOf('海洋性','乡镇')`＝渔村、无此格真抛。
- 旁证（报告 §5 声称的既有仪器仍绿，我复跑 2 件）：`check-world-partial.mjs` ⇒ `failed=0` exit 0；`check-miss-world14.mjs` ⇒ `total=13 failed=0` exit 0。
- 未核（推读）：`_tmp/batch-world/run-nc.mjs` 的 4 条负控制、`enumerate.mjs` 的 70/28/42 计数**未复跑**（对方脚本只读，但我以自写仪器替代其判据侧）。

### 3) init —— 三态：**通过**

- 对方脚本实跑：⇒ **exit 0**，尾两行 `13 条：断言失败 0 条；负控制未响 0 条`／`PASS｜13／13 条逐条锚＋断言＋负控制`（复跑同文）。
- **清单条数 ⇄ 断言数：成立**。主表 IL 片 `P 13`（我自数 `︱P｜`＝13；源片表内亦 13）⇄ 脚本 `P1..P13` 恰 13 组，每组＝资产锚 + **真断言** + 负控制（我读脚本 128–295 行：每条的「断言」都是调用落点守卫的**好样本放行／坏样本真抛**，不是「文件存在」）；输出 13 条 `资产锚命中 1`、13 条 `负控制已红`。
- 手核 3 条：
  - **INI-1（P1／P11 参数对账）**：`parameters.json` 31 行；六组 6/3/10/1/4/5＝29（含别名 `漂移分维→动力学`）＋世界 2；`assertRowTotals(31)` 放行、少一行／`ruleIds=[]` 均真抛。
  - **INI-2（P13 可追性）**：权威类抽样 3 项（`aff_intimacy/aff_commitment/aff_trust`）在 `术语表.md` 均命中；团队自造抽样（`env_nature`／`env_civ`／`addr_threshold_anx`）均 0 命中。
  - **INI-3（P2 接口键名）**：`PRESET_PRODUCTS`＝`区域配置/景观配置/天气集合`；按中文三键建对象放行，旧英文键（`region/landscape/weatherSet`）真抛 ⇒ 「接口声明与实读键两套」确已合一。
- 事实限定（非缺陷，报告已自陈）：13 条里**仅 5 条有代码实改**（P1／P2／P10／P11／P13），其余 8 条落点件未改、只新增机检。源片片头「部分 10·合计 27」与表内「13·30」矛盾属**源件缺陷**，报告已登记不调和。

### 4) safety —— 三态：**通过**（含 1 处读数不符，见 §五）

- 对方脚本实跑：⇒ **exit 0**，读数 `判据:3/3 通过`／负控制 A–M 13 条逐条「报出 FAIL(有效)」／自证 3/3 命中／`写入口=5 条(本单新增 0)`（复跑同文）。
- **清单条数 ⇄ 断言数：按该报告的「补/已落/缺口」三分成立**。清单 6 条＝**补 3（BS-1/2/3，各有 1 条判据）＋已落 1（未重复定义、无断言）＋缺口 2（随附「缺口显式」断言）**；断言 3 条、负控制 13 条（A–D／E–H／I–M 各覆盖 1 条判据）、检测器自证 3 条。⇒ 6 条无一条被宣称「已过」而无对应读数，但**已落 1 条与 2 缺口无独立断言**（自陈，不计为已验）。
- 手核 3 条：
  - **SAF-1（BS-1 开口）**：`世界系统.md` L906「平时只拦,不出声。它只在「必须让人面对」时开口」、L907（飞升确认仪式／触犯提示）逐字在位；`team/spec-stage8.md` L98「飞升确认仪式／触犯提示」在位。
  - **SAF-2（BS-2 两条约束）**：`TWO_FILTERS` 恰 2、两条理由互不相同、`OTHER_FILTERS` 恒空、表外⇒`未载`；`修订档案.md` L118「理由不是同一条」在位。
  - **SAF-3（BS-3 两封信）**：`LETTERS` 2、`RECIPIENTS` 2 且互不相同、`userLetterWording()` 恒 `未载`（内容面两说并存未被裁成单一答案）；`修订档案.md` L122 逐字在位。
  - **SAF-4**：`WRITE_ACTIONS` 恰 5 条（我直接读 `adapters/ui-api.ts`），与「未新增写入口」一致。

## 四、清单条数 ⇄ 脚本断言数（汇总）

| 模块 | 枚举条数（我自数主表） | 脚本判据/断言 | 覆盖 | 判定 |
|---|---|---|---|---|
| memory | 5（MEM 片 `︱P`） | E1..E5 五组，46＋E0 4 | 5/5 | 成立 |
| world | 28（WS14/WP10/WT4） | W1–W7 共 24 | **10/28**（17 条只核文件存在、1 条缺口） | **不成立** |
| init | 13（IL 片 `︱P`） | P1..P13 十三组，每组锚+断言+负控 | 13/13 | 成立 |
| safety | 6 | BS-1..3 三条（补条 3/3；已落 1／缺口 2 无断言） | 3 补条全覆盖 | 按三分口径成立 |

## 五、缺陷清单（2 处；另有 2 处属源件缺陷且被检方已自陈，不重复计）

1. **world 覆盖缺口（实质）**：清单 28 条，脚本只断言本批补的 10 条；17 条「前批已有落点」仅以「文件存在」为判据、1 条缺口。⇒ 「清单条数＝断言数」在本模块不成立，属**部分通过**。位置：`app/reports/batch-world.md` §1／§3；实测断言数 24（`_tmp/verify-batches/world.out` 中 `^PASS W` 行）。
2. **safety 一处读数与实物不符（非实质）**：`app/reports/batch-safety.md` §2① 写「`safety-layer-speaks.ts`，66 行」，实测 **69 行**（`awk 'END{print NR}'`＝69，`wc -l`＝69，非空行 57）⇒ 66 非「去空行」口径。该件未登 `sha256`，无法判是笔误还是成文后又被人改动。判据不受影响（脚本 exit 0、13 负控全响）。

已自陈、不重复计：init 源片「部分 10·合计 27」vs 表内 13/30（`batch-init.md` §四.5）；world §1 自陈「17 条未复核内容」与「§6-1 缺口」（已折入缺陷 1 的定量）。

## 六、未核 / 不可核（不写成「通过」）

- **「改前」态不可核**：工作区无 git 仓，无法 diff；对被检件「部分→完整」的判断依据是**现态可执行行为 + 报告所述缺口**，不是改前快照。
- 未复跑（会写我方写域外的件或属对方自证工具）：`check-all.mjs`（写 `citation-audit.md`）、`check-citations.mjs`、world 的 `run-nc.mjs`／`enumerate.mjs`、safety 的 `_tmp/batch-safety/smoke.mjs`、各模块 `tsc -p app/tsconfig.build.json`（写 `app/dist`，改用 `--noEmit` 等价读数）。
- 三处「已落不重复／缺口」条目（safety #4/#5/#6、world #24、memory §二 的 4 个宿主字段）**未判对错**，只核「是否如实登记为缺口」。

## 七、结论（三行）

1. 报告：`app/reports/verify-batches.md`（本件）。
2. 四模块三态：memory **通过**｜world **部分通过**｜init **通过**｜safety **通过**。
3. 缺陷：**2 处**（world 覆盖 10/28；safety 行数读数 66≠69）。
