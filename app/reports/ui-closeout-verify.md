# UI 收口四件＋新检件 · 独立核验（verifier）

判据（原文，动手前冻结，逐字）：**核验五件：F1 回填一致（抽 6 行）／F2 旧行未删且无未加注旧口径／F3 六处无 `**` 且渲染命中 0／F4 行号或符号属实／新检件真能报错；跑 `check-citations.mjs`；负控制 ≥2。**

## 1 · 指纹（每条读数与此刻指纹同时刻）

| 件 | sha256[0:16] | 字节 | 行 |
|---|---|---|---|
| `team/spec-ui-plan.md`（F1 被验） | `f5b95a6662126f91` | 14758 | 104 |
| `team/spec-init-options.md`（F2 被验） | `55935a47362d47cb` | 14478 | 110 |
| `app/src/adapters/ui-api-mobile.ts`（F3/F4） | `d479b70e22da0fad` | 22445 | 425 |
| `team/spec-ui-answers.md`（F4 被验） | `3be018206e02b1c3` | 11224 | 71 |
| `app/selfcheck/check-ts-refs.mjs`（新检件） | `72eedc1ff71c78d5` | 6089 | 60 |
| 仪器 `_tmp/co-verify/{f1,f2,f3,f4}.mjs` ＋ `fx.ts/neg.md/pos.md` | 自建，未引用被验方脚本 | — | — |

## 2 · 五核结果（实跑，非推读）

**① F1 回填一致（抽 6 行）＝通过。** `_tmp/co-verify/f1.mjs` exit 0：`Q1 甲=甲／Q2 甲=甲／Q3 乙=乙／Q4 位点+措辞四词全在／Q5 甲=甲／Q6 甲=甲`，`行数 Q=6 答复行=6｜表头列=4｜「需拍板」=0｜不一致=0`。旁证（原两列未删）：answers 对 `:96`「未建角色则创造」／`:97`「P4 独立成页」／`:98`「是否可见、在哪一页？」／`:100`「调试入口是否只在开发者版可见？」／`:101`「配色/排版/动效可自定」的引文，现盘逐行仍在原位。

**② F2 旧行未删＝通过；无未加注旧口径＝不通过（部分通过）。** `f2.mjs`：`L1–81 逐字同=true｜L83/L84 原位同=true｜L82 前缀扩展=true｜尾部后移1行逐字同=true｜行数 110→111 (+1)`（改前 `_tmp/f2/pre-f2.md` sha256 `d34c6e9e…`＝13687 B／109 行，与申报一致；diff 全件仅 2 处）。**但 L108 仍有未加注旧口径**：「那件悬着的事已定…**用户不拖动时，程序按"她本来就该在的位置"给一个默认值**…」——该句同件无 作废／必拖／仅存对照 任何锚注，L104–L108 段内亦无段级声明；与 B2＝甲「必拖」并存 → 命中判据第二句。

**③ F3 六处无 `**`＝通过；渲染命中 0＝部分通过。** `f3.mjs` exit 0：6/6 处 `**=0`（world.ts:62、ui-api-mobile-form.ts:45、ui-api-mobile.ts:118/120/133/134，逐行打印在场）。自建产物（`tsc -p app/tsconfig.build.json --outDir _tmp/co-verify/out`，exit 0，8.4 s）调 `mobilePageHtml()`：`渲染面(剥 script/style) **=0｜全文 **=19｜script 内含**行=6｜全为注释行=true`。**偏差**：现盘 `app/dist`（上屏路径，11:32 早于 src 11:37）同一调用 `渲染面 **=12｜全文 **=31`，仍含 `**另起一段／**一键填入／**相对路径／**不自动回退` 等——f3 报告 §6.1 已如实申报「dist 仍是旧文本」，但判据「渲染命中 0」只在自建产物成立。

**④ F4 行号或符号属实＝通过。** `f4.mjs` exit 0，7/7 当场实读：`WRITE_ACTIONS`@ui-api.ts:112 且 `'POST ` 恰 5 条；`groupOf`@radar-groups.ts:81（ui-api.ts 旧定义=false）；`param-ranges.ts`:52=`export const PARAM_RANGE_BANDS`、:158=`];`（未漂）；world.ts:141 含 `message:` 且无 `**`、`validateWorld` 在位；`readWorldFromBody`@:292＋抛出@:304；`serverRefusalParts`@:224；四行（35/36/38/40）仅剩 `param-ranges.ts`:52–158 一处行号引用；文末 `## F4 订正记录` 在。

**⑤ 新检件真能报错＝通过。** 用**自建**夹具（不含被验方夹具）：`check-ts-refs.mjs _tmp/co-verify/neg.md` ⇒ `FAIL 3（符号全无／行号越界／缺文件）＋DRIFT 1（行号漂）`、**exit 1**；`… pos.md` ⇒ `HIT 1`、**exit 0**（正控，防「永远红」）。对实件复跑：`check-ts-refs.mjs`（默认扫 answers）⇒ **exit 1**，`引用 9 条｜HIT 0｜DRIFT 0｜FAIL 1｜BARE 6｜AMBIG 2`，与申报逐字一致；独立复核该 FAIL：`ui-api.ts:350` 现为 `  );`、全文 `function groupOf(index` 命中 0；`radar-groups.ts:81` 确有其身；`world.ts` 裸基名实为 4 处（`cli/`、`core/compile/`、`core/world/`、`types/`）⇒ AMBIG 判定成立。

**⑥ `check-citations.mjs`**：`exit=0`，`CITATIONS total=1603 exact=1083 lineoff=196 textmismatch=0 undecided=324`；工具 sha256[0:16]＝`adf51cac070e2f3e`。该审计件**自指**（第 10 行嵌入上一版 sha）⇒ 每次复跑其自身 sha 变、读数不变（本核验连跑两次同值）。工具自带副作用：重写 `app/reports/citation-audit.md`（非本单写域，工具行为）。

## 3 · 负控制（本器自身也必须能红）

| 检查 | 负控输入 | 结果 |
|---|---|---|
| F1 比对器 | `--neg`：Q3「乙」→「甲」 | `BAD Q3 计划(甲) vs 答复(乙)`、exit 1（有效） |
| F2 扫描器 | `--neg`：插入一行无注旧口径 | `未加注旧口径=2`、exit 1（有效） |
| F3 扫描器 | `--neg`：:118 注入 `**`；串 `<p>a**b</p><script>// **</script>` | 六处 FAIL、`渲染面=1／全文=2`（有效） |
| F4 符号核 | `--neg`：把 groupOf 指回 ui-api.ts | `F4 FAIL(1)`（有效） |

## 4 · 三态结论

| 件 | 结论 | 依据 |
|---|---|---|
| F1 | 通过 | 6/6 一致＋表头 4 列＋无「需拍板」；负控有效 |
| F2 | **部分通过** | 旧行结构零损；**L108 未加注旧口径 1 处** |
| F3 | **部分通过** | 源码 6/6 干净、自建渲染 0；**现盘 dist 渲染面 12 处**（已申报、未收口） |
| F4 | 通过 | 6 条锚逐条实读在位、行号未漂 |
| 新检件 | 通过 | 自建 4 负 1 正分明；实件 FAIL 1 复核成立 |
| 偏差计数 | **2 例** | ①L108 未加注旧口径 ②dist 上屏仍 12 处（申报过，但判据未满足） |

边界：F2 的 L108 是否该由本单补注，属 Lead 派单；F3 的 dist 需 `tsc` 重建（rebuild-gate 写域），本核验未跑默认构建（避免写 `app/dist`）。
