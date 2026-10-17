# 档C「只能证伪」档 → 定向穿刺检查（暂立／FAIL／无法判定）

> 交付件：`app/selfcheck/check-invariants-probe.mjs`（65 行；只读）。
> 判据（首行冻结，逐字引 `app/reports/god-block-invariants-v2.md` **L10**）：
> 「**只能证伪** ｜ 无法正面验证；但只要出一例反例即判否（负存在性：「没有开关／关不掉／不可绕过／不存在该接口」）
> ｜ **走查＋定向穿刺；查不到反例＝暂立，不等于已证**」
> 本件只做**负存在性**穿刺：查不到反例写**暂立**，绝不写成「通过」。

## 一、读数与指纹（同一时刻引用）

| 项 | 值 |
|---|---|
| 检查件 | `app/selfcheck/check-invariants-probe.mjs` — 65 行，sha256 `25e76a05…04cc84` |
| 报告件 | 本文件 |
| 被引判据库 | `app/reports/god-block-invariants-v2.md` — sha256 `5997f552…12cdfbe` |
| 穿刺面 | `app/src` 全树，**145** 个文本文件（排除 node_modules／.pnpm-store／_asar／归档） |
| 档内条数 | v2 §2 表格**数据行 15 条**（脚本自数，见 §二） |

## 二、穿刺结果（暂立／FAIL／无法判定）

单跑：`node app/selfcheck/check-invariants-probe.mjs` ⇒ **`穿刺 15｜暂立 4｜FAIL 4｜无法判定 7｜表内 15`**（exit 0，默认＝发现型）。

| 三态 | 条数 | 条目 |
|---|---|---|
| **暂立**（搜不到反例，**不等于通过**） | 4 | INV-009、INV-014、INV-076、INV-086 |
| **FAIL**（找到反例，附位置） | 4 | INV-007（1 处）、INV-008（5 处）、INV-043（5 处）、INV-066（5 处） |
| **无法判定**（代码搜索判不了，须语义／人） | 7 | INV-005、INV-013、INV-058、INV-067、INV-070、INV-075、INV-087 |

**四档加总＝15**（4＋4＋7＝15），与表内条数一致；无遗漏、无少算。

### 找到的真反例（4 条不变量，共 16 处命中，去重后 6 个位点）

| 不变量 | 位点（行号为实测） | 读数 |
|---|---|---|
| INV-007 | `app/src/adapters/file-inputs.ts:152` | 由**外部文件输入**直接构造 `emotion:` 字段（未经记忆／情绪写入通道） |
| INV-008 | `app/src/adapters/record-file.ts:14`、`adapters/world-persist.ts:150`、`cli/extract-real.ts:150`、`cli/turn-local.ts:200`、`clients/mobile/token-store.ts:70` | **5 处 `writeFileSync` 裸写**，均不在 `withGate` 闭包内 |
| INV-043 | 同上 5 个位点 | 「每条写入路径都受检」的反面：这 5 处**不是**档案写入闸的受检通道 |
| INV-066 | `app/src/cli/stage8.ts:191/192/209/210/211` | `crossDimensionWall(...)` 的 **CLI 直调**（测试脚手架）——是否算「第二条路」待所有者裁 |

**口径提示（新增，供复核）**：INV-008／043 的 5 处命中全在 `adapters/`（落盘原语层）与 `cli/`（测试／工具）。若所有者认定「落盘原语层＝非角色层」，则这 10 处应改判**暂立**；本件按字面「任何路径」判 **FAIL**，不替所有者放宽。

## 三、负控制（故意弄坏 ⇒ 必须红）

| 控制 | 命令 | 实测 | 结论 |
|---|---|---|---|
| **负控制①** 人造反例 | `PROBE_STRICT=1 PROBE_ROOT=_tmp/inv-impl-probe/fx1 node app/selfcheck/check-invariants-probe.mjs` | `穿刺 15｜暂立 2｜FAIL 6｜无法判定 7` **exit=1** | **红**（4 个不变量被刺穿：INV-007／008／043／076／086／087） |
| **负控制②** 坏表 | `PROBE_TIER_TABLE=_tmp/inv-impl-probe/bad-table.md node app/selfcheck/check-invariants-probe.mjs` | `表内 5｜一致性不满足｜缺 INV-014,043,058,066,067,070,075,076,086,087` **exit=1** | **红**（表被改动 ⇒ 检查本身报错） |
| **正控制** 干净样本 | `PROBE_ROOT=_tmp/inv-impl-probe/fx2 node app/selfcheck/check-invariants-probe.mjs` | `暂立 6｜FAIL 0｜无法判定 9` **exit=0** | 能通过（证明上述红不是「恒红」） |

夹具（均在写域 `_tmp/inv-impl-probe/`）：`fx1/app/src/bad.gen.ts`（4 条人造反例）、`fx2/app/src/clean.ts`（只读样本）、`bad-table.md`（§2 只留 5 行）。

## 四、回归

| 命令 | 输出 | 退出码 |
|---|---|---|
| `node app/selfcheck/check-all.mjs` | `"total":46,"passed":36,"failed":0,"skipped":10,"exit":0` | **0**（failed **0**） |
| `PROBE_STRICT=1 node app/selfcheck/check-all.mjs` | `"total":46,"passed":35,"failed":1,"skipped":10` | 0（failed **1**＝本件刺穿态） |

两种口径（已在检查件首注写明）：
- **默认＝发现型**：反例**全部打印**，但不给总闸添红（总闸的 failed 只统计「检查本身坏没坏」）；
- **`PROBE_STRICT=1`＝刺穿型**：有反例即 exit 1（上表第二行即此态）。

## 五、口径与残留（不自吹）

1. **「暂立」≠「通过」**：4 条暂立只是「本仪器在这一面搜不到反例」，**未证**。§三 负控制证明这些检查**能**变红。
2. **7 条无法判定**：属「需模型／人读判」的负存在性（对象不对称、通道 vs 刺激源、接口粒度等），本件**不冒充**已查。
3. **表内计数旁证**：v2 §2 表格实际数据行＝**15**（脚本自数＋`awk` 复核一致）；**L42** 注文的「16 条」与 **L59** 的「16」是**作废口径**，**L74** 订正为 15，本件按 15 执行。
4. **未做**（不越权）：未改任何被检代码；未新增写入口（仍 5 条）；未写账本（登记另派单）。
