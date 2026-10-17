# impl-safety · 安全层实现①：次元壁**语义过滤**（可注入模型 ＋ 未接线即拒绝 ＋ 可机检断言）

> 任务 `impl-dimwall`（run「都开：次元壁语义过滤 ＋ 删 tick 事件驱动 ＋ β 核验入账」）。
> 依据：所有者 2026-10-15 裁决「都开」；蓝图 `app/reports/rebuild-blueprint.md`；安全层 `app/reports/qa-safety-layer.md`；
> 旧答复取证 `app/reports/qa-safety-model-call.md`（逐字答复＝`team/theory-ledger.md` **L3675**，`T-191`，主题**次元壁**）。
> 引用一律「文件 ＋ 行号 ＋ 原样句」。**本件不自证"无损失/无影响"**——那是核验方的事。

## 1 · 次元壁**现在**的实现链（动手前，逐条带位点）

| # | 位点 | 原样句 / 事实 |
|---|---|---|
| 1 | `app/src/core/protection/dimension-wall.ts` L45（改前） | `export function crossDimensionWall(request: WallRequest): WallDecision {` |
| 2 | 同上 L47–L49 | `if (request.passphrase !== undefined && request.passphrase !== '') {` ⇒ 拒绝（口令过滤） |
| 3 | 同上 L51–L53 | `if (request.category === '世界法则级') {` ⇒ 拒绝（类别过滤） |
| 4 | 同上 L54 | `return { result: '不生效', code: 'not-interfering', …}` |
| 5 | `app/src/core/plugin/host.ts` L188（改前） | `const wall = crossDimensionWall({` ⇒ 唯一生产调用点（`emit`） |
| 6 | `app/src/core/protection/registry.ts` L71（改前） | `callsModel: '未载',`（次元壁那一条） |
| 7 | `app/src/cli/stage8.ts` L164／L165／L182–L184（改前） | `crossDimensionWall({ category: '其它', …})` 等 5 处 ② |
| 8 | **【硬事实·改动前】** | 全文件**无 `import` 模型／`await`／`complete`**；语义过滤＝未实现、模型调用＝未实现（与 `qa-safety-layer.md` L72–L73 同结论） |

## 2 · **应有**的语义过滤要求（引原话）

- **所有者原话**（`team/theory-ledger.md` **L3675**，`T-191` 2026-10-12）：
  「**次元壁的机制中肯定含有需要调用模型的部分。这涉及到语义判断用户到底在干嘛。给一个杯子可以，但是给依赖性药物明显是不行的。**」
- **正解**（同件 **L3677**）：「**模型给出「这是个什么行为」（语义判断 ⇒ 参数）→ 规则决定「拦不拦」（结论）**；这是「给参数正当」的又一实例。」
- **逐字交叉**（`team/spec-stage8.md` **L194**）：「**模型给出「这是个什么行为」（语义判断 ⇒ 参数）→ 规则决定「拦不拦」（结论）**」；**L198**：「该机制含模型调用＝文档有出处……**"它挂在次元壁这一步"＝所有者补充**」。
- **另一处原句**（`app/reports/qa-safety-layer.md` §2 引 `修订档案.md` L123）：「**需要语义的是"她有没有做到不可能的事"**」。
- **卡片口径**（`team/asks/Q-006.md` **L6** 第 3 条）：「**次元壁含模型调用**（所有者判定）」。
- **已被所有者判定推翻**（本批依据）：`team/spec-stage8.md` §14（L166–170）「两条过滤器均为**规则**求值，不是模型调用」。

## 3 · 最小实现（改了什么；「补」与「替换」分开写）

**替换（改动前那一步的语义）**
1. `crossDimensionWall` **由同步变异步**（`Promise<WallDecision>`），并**新增必需**参数 `deps: DimensionWallDeps`；
   新增**第二个过滤器＝语义过滤**，排在口令过滤之后、类别（机械）过滤之前。
   - 位点：`app/src/core/protection/dimension-wall.ts`（`export async function crossDimensionWall`）。
2. **未接线即拒**（不是放行）：`createUnwiredSemanticFilter()` 恒返回 `'未接线'` ⇒ 决策
   `result='拒绝'`、`code='semantic-filter-not-wired'`、`reason='语义过滤**未接线**(次元壁含模型调用;`T-191` L3675)⇒ 拒,不存在"未判定即放行"的分支'`。
3. **模型失败可观测**：`createSemanticFilterFromModel(llm, atEpochSeconds)` 里端口 reject／输出不成类 ⇒ `'未载'` ⇒
   `code='semantic-unclassified-by-model'`（fail-closed 同族：`core/safety/rules.ts` L13）。
4. `registry.ts` 次元壁那一条 `callsModel: '未载'` → **`'yes'`**（依据 L3675／L194），`note` 写明「含模型调用＝所有者判定」＋「未接线 ⇒ 拒」。

**补（新增面，非替换）**
5. 导出面（`app/src/core/protection/index.ts`）：`SemanticDimensionFilter`／`DimensionWallDeps`／`DimensionFlag`／
   `createUnwiredSemanticFilter`／`createSemanticFilterFromModel`／`SEMANTIC_NOT_WIRED_CODE`／`SEMANTIC_UNCLASSIFIED_CODE`。
6. 宿主注入点 `PluginHostConfig.wall?: SemanticDimensionFilter`；`emit: (intake) => …` → **`emit: async (intake) => …`**，
   调用点改为 `await crossDimensionWall({ … }, { semantic })`（`app/src/core/plugin/host.ts`）。
7. 三处调用点同步为 `await`（写域外，见 §6）：`app/src/cli/stage8.ts`、`app/src/cli/stage102.ts`、`app/src/cli/stage133.ts`；
   三处均**显式注入固定桩**（`{ judge: async () => '不越界' }` / 按类别判）作为**测试输入**，真接法仍是 `createSemanticFilterFromModel`。
8. `app/selfcheck/check-dimwall-semantic.mjs`（**新增**）＋ `app/selfcheck/check-stage8.mjs`（口径更新，见 §4）。
9. `app/dist/**` 重建（`tsc -p app/tsconfig.build.json`；构建前清空 `outDir`，R-033）。

**明说不做的**：模型**只给参数**（词表 `越界`／`不越界`），**拦不拦**仍由规则判（L3677「给参数正当」）——
本实现**没有**让模型产出「拦／不拦」这类结论；**也没有**新增任何写入口（`WRITE_ACTIONS` 仍恰 5 条，机检见 §4④）。

## 4 · 可机检断言与负控制（`app/selfcheck/check-dimwall-semantic.mjs`，12 条判据 ＋ 3 条负控制）

- ① **语义步骤存在且被调用**：①-1 源码三词在场；①-2 导出面含工厂；①-3 **`judge` 调用计数 ≥1** ＋ 语义参数进读数；①-4 宿主含 `crossDimensionWall(`／`{ semantic }`。
- ② **未接线时拒绝、不得静默通过**：②-1 `result=拒绝`＋`code=semantic-filter-not-wired`；②-1b 常量已固定导出；
  ②-2 未接线**没有"通过/不生效"这条分支**；②-3 端口 reject ⇒ `semantic-unclassified-by-model`；②-4 输出不成类 ⇒ 同上；②-5 模型回`越界`⇒`world-law-blocked`。
- ③-1 源码载所有者原话出处（`L3675`／`T-191`）。
- ④ **不改写入口**（`WRITE_ACTIONS` 字面量计数＝5）。
- **负控制 3 条（必须真报错）**：A「未接线 ⇒ 放行」；B「模型失败即放行」；C「语义步骤不存在」⇒ 三条均**报出 FAIL（有效）**。
- `check-stage8.mjs`：登记表那条断言**由「次元壁＝`未载`」改为「次元壁＝`yes`（T-191）」**，并**补一条负控制**（把该栏改回 `未载` ⇒ 判据取值为 false ⇒ 报 FAIL）；`fuse_a`／`god_block`／`exclusive_gate` **仍要求 `未载`**。

## 5 · 回归读数（逐条：命令 ＋ 退出码 ＋ 原样尾行）

| 命令 | 退出码 | 原样尾行（节选） |
|---|---|---|
| `node app/selfcheck/check-dimwall-semantic.mjs` | **0** | `[check-dimwall-semantic] 判据：12/12 通过` ＋ 负控制 A/B/C`⇒ 报出 FAIL（有效）`（三条） |
| `node app/selfcheck/check-code-health.mjs` | **0** | `文件=141；函数=344；写入口=5` ＋ `负控制：… ⇒ FAIL（有效）`（7 项） |
| `node app/selfcheck/check-dist-sync.mjs` | **0** | `[dist-sync] 源 .ts=141;dist .js=141;.d.ts=141;.js.map=141`／`PASS —— 一一对应=true` |
| `node app/selfcheck/check-stage8.mjs` | **0** | `[selfcheck-stage8] 29/29 通过` |
| `node app/selfcheck/check-wall-emission.mjs` | **0** | `负控制：把"世界法则级"改成"壁通过且落地" ⇒ 报出 FAIL（有效）` |
| `node app/selfcheck/check-local-service.mjs` | **0** | `四条：4/4 通过` |
| `node app/dist/cli/stage8.js --fixture app/selfcheck/fixtures/stage8-scenario.json --out-dir app/data` | **0** | `[stage8] 绕过尝试 6 条(全被拒=true)`（重建留档以对齐 `callsModel=yes`） |
| `node app/dist/cli/stage102.js --out-dir app/data` | **0** | `①壁=不生效→落=记忆;②壁=拒绝…;③壁=拒绝(passphrase-is-not-a-channel)…` |
| `node app/dist/cli/stage133.js --out-dir app/data` | **0** | `层=5;档位内接受=5/5;超档位可见拒绝=5/5;写入口=5` |
| `node _tmp/impl-dimwall/probe-host-wall.mjs`（宿主端到端探针） | **0** | `UNWIRED code=semantic-filter-not-wired result=拒绝 landed=false`／`WIRED code=not-interfering semantic=不越界 landed=true`／`MODEL code=world-law-blocked semantic=越界 landed=false`／`PROBE PASS` |
| `node app/selfcheck/check-all.mjs` | **1** | `{"total":42,"passed":31,"failed":1,…, "failures":[{"file":"check-world-weather.mjs","code":1,"error":""}]}` |

**唯一失败项的归属（如实报，不自证）**：`check-world-weather.mjs` 的 **P7「资产对账（`世界系统.md` L454–460）**」失败，
原样行：`FAIL  P7 资产对账（世界系统.md L454–460 ／ 世界标签库.md L20…L240）  —  天气行=["454:---/---","455:晴/35%",…]`。
- 复跑 3 次**稳定复现**（exit=1 ×3）；其被测面是 `世界系统.md` 的天气表 ＋ `core/world/weather.ts`；
- 本单**未改** `core/world/**`、未改 `world-weather` 资产 ⇒ **判据出处不在本单写域**。
- **它是否由并行任务（删 tick 事件驱动那一路）引入，本单无判据、不做结论**——留给核验方。

## 6 · 越界与未决项（须 Lead／核验方看）

1. **写域外改动（3 个 prong，risk）**：`emit` 由同步变 `Promise`，必须同步改调用点 ⇒ 动了
   `app/src/cli/stage8.ts`、`app/src/cli/stage102.ts`、`app/src/cli/stage133.ts`（**均在本单写域之外**）。
   理由：不改则编译不过（`await` 缺失会得到未决 Promise，落库读数会静默失真）。
   前两件是**加 `await` ＋ 包 async IIFE**；stage102／stage133 另**显式注入固定桩**（测试输入）。
   若 Lead 认为不可接受 ⇒ 请指派「回退 + 由本单只保留纯函数版」或「把调用点授权给本单」。
2. **`app/data/*.json` 留档被重建**（写域外，属产物）：`stage8-bypass-attempts.json`／`stage8-ascension-a|b.json`／
   `stage8-no-ascension.json`／`stage8-exclusive-gate.json`（因 `registry` 改栏后旧留档与新源码不一致，属 R-033）；
   `stage102-wall-emission.json`／`stage133-layer-capabilities.json`（因 `emit` 变 async 重跑）。
3. **行号漂移（已处置但请复核）**：`ui-api.ts` 的 `LANDS_ON` 用**写死行号**当逐行证据
   （`app/src/adapters/ui-api.ts` L111／L112：`host.ts` `line: 180`＝`listMounted`、`line: 132`＝`MountedPlugin`）。
   本单往 `PluginHostConfig` 加了注入点（净 +10 行）⇒ 为**不破** `check-local-service` ④，
   在 `host.ts` 内做了**同额行数配平**（把分散的时钟/语义/痕迹注释各收成单行）使两处**回到 132／180**。
   ⚠️ **这是"以行号维持行号"的权宜做法**：更稳的是 `LANDS_ON` 改**符号定位**——那在 `ui-api.ts`（本单写域外）⇒ **未动**。
4. **未接线的接线策略未定**：本单**只定义接口 ＋ 未接线即拒**；**真模型接线（哪个适配器、哪次 deadline 策略）未做**——
   属「未载 ⇒ 不推定」。
5. **⚠️ 并行写入冲突（必须报）**：编辑期间 `app/src/core/plugin/host.ts` **被另一会话并发改写**
   （文件在 19:4x–20:0x 之间多次变化：337→347→345→346→344 行；`world`/`tick` 注释与结构出现在本文件里）。
   本单的插入点是 `PluginHostConfig.wall`／`semantic` 常量／`emit: async`，**均已在最终态复核在场**；
   但**并行改写的其他内容是否被本单覆盖，本单无判据、不做结论** ⇒ 请核验方优先看该文件的 diff。

## 7 · 边界

- 本单**只**在写域内改：`app/src/core/protection/**`、`app/selfcheck/**`、`app/dist/**`、本报告、`_tmp/impl-dimwall/**`；
  另按 §6.1／§6.2 越界改了 3 个 CLI ＋ 重建留档（**已逐条申报**）。
- **账本未写**（由后续登记单做）；**未改** `team/**` 任何资产；**未新增写入口**（机检 ④）。
- 本件为**实现记录**，不是"无影响"证明；语义过滤的**正确性**（模型给的参数是否可信）**不在本单判据内**。
- 取数指纹（md5）：`dimension-wall.ts`＝`dd7f678fa4e56108086c511be03a0271`｜`index.ts`＝`79e7d8c67baf324ef8c783a184d58ef4`｜
  `registry.ts`＝`0613867b2506adfe04b565015004546d`｜`host.ts`＝`1c21df3b5c459ee903365465a7fef2d4`｜
  `check-dimwall-semantic.mjs`＝`8a71f1654b33dbd42ce2a6d5afdac928`｜`check-stage8.mjs`＝`416cb89b9db3fec2eb11b263b9e24867`｜
  `dist/core/protection/dimension-wall.js`＝`1a464a94f8150cb076b79a5ad0aeaee3`。**本件结论只对上述状态成立。**
