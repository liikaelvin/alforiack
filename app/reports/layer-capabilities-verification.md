# 独立复核报告：洞③ 逐层权限档位（task-133 产物）—— task-135

**判据冻结版＝ Lead 动手前冻结的 ①–⑥（`task-135`）**；被检五件指纹（**开单核对 ＝ 收尾复核，逐件一致；mtime 全未变**）：
| 被检件 | SHA-256（前 20） | mtime（epoch，开单＝收尾） |
|---|---|---|
| `app/src/core/plugin/layer-capabilities.ts` | `ff350656922af81fb062…` | `1791889509` |
| `app/src/core/plugin/host.ts` | `429669463fe024294c01…` | `1791889581` |
| `app/selfcheck/check-layer-capabilities.mjs` | `7453045b811a4c20469d…` | `1791889564` |
| `app/data/stage133-layer-capabilities.json` | `9a116232e6dfc9bbfe9b…` | `1791889587` |
| `app/src/adapters/ui-api.ts` | `5bf3660d5412b12824ed…` | `1791889613` |

**核验窗口硬要求（本轮新增）**：**窗口内五件未被改写**（指纹与 mtime 逐件同值）⇒ **本版**不是「无法判定」。
**仪器**：`app/verify/check-layer-capabilities.mjs`（verifier 自建；**不引** `check-layer-capabilities.mjs`；不 spawn）。
**每步先断言解析数>0（DF-013）**——下面每行读数都带"解析数="。
**推读/实跑分开（DF-010）**：全部**实跑**（import 断言 ＋ 源码文本解析 ＋ 留档读盘 ＋ 次元壁实算）；**无推读**。

## 0 · 结论行（三态）

| 判据 | 三态 | 原样读数 |
|---|---|---|
| **① 五层档位＝5 且逐层与硬编码期望一致** | **通过** | 解析数：实现表键＝5／源码层名＝5／`LAYER_CAPABILITY_COUNT`＝5；逐层 `表达层✓ 记忆层✓ 日记层✓ 世界层✓ 感知层✓` |
| **② 超档位 ⇒ 可见拒绝 ＋ 与次元壁分开** | **通过** | 拒绝码常量＝`"not-your-layer"`；留档 `refusals`（解析数=5）不合规＝`[]`；**次元壁拒绝码＝`"not-interfering"`、其理由含「这不归插件管」＝false** ⇒ **语义分开** |
| **③ 档位内请求不被拦** | **通过** | 逐层实算（解析数=5）：`表达层/呈报=通 记忆层/记忆写入=通 日记层/日记写入=通 世界层/世界参数写入（她是谁的面）=通 感知层/可能注意到=通`；留档 `intakes`（解析数=5）在档位内者全部落地 |
| **④ 服务端写入口仍恰 5、其它 0** | **通过** | 解析数=5：`[POST /init/archive,/init/compile,/init/confirm,/init/restart,/turn]` |
| **⑤ 两条负控制真报错** | **通过** | 见 §2（放宽档位 ⇒ ① FAIL；静默拒绝 ⇒ ② FAIL） |
| **⑥ 三态＋解析数＋推读/实跑** | **通过** | 本报告全项三态；每步带解析数；无推读 |

**判定数：通过 6／不通过 0／无法判定 0；负控制 2/2 真报错＋正样本 4/4 PASS。**

## 1 · 证据表（**符号名为主，行号仅作提示**）

> **⚠️ 行号会随时间过期**：本表行号为**本次核验时点**的提示位（`task-134` 便订正过一批行号）；**判定以符号名为准**。

| 判据 | 符号名（主） | 行号（提示，易过期） |
|---|---|---|
| ① 五层档位表 | `LAYER_CAPABILITIES`（5 键）／`LAYER_CAPABILITY_COUNT`／`LAYER_REQUEST_KINDS` | `layer-capabilities.ts` L32／L41／L25 |
| ② 拒绝码常量 | `NOT_YOUR_LAYER_CODE`（＝`'not-your-layer'`） | `layer-capabilities.ts` L44 |
| ② 档位闸门与理由句 | `capabilityOf()`／`allowedRequestKinds()`；宿主内闸门与理由模板 | `layer-capabilities.ts` L53／L47；`host.ts` L193–204（提示位） |
| ② 次元壁（须与档位分开） | `crossDimensionWall`（码 `not-interfering`） | `core/protection/dimension-wall.ts` |
| ④ 写入口集合 | `WRITE_ACTIONS` | `ui-api.ts` L62（提示位） |

## 2 · 负控制（2/2 真报错）＋ 正样本

| 用例 | 注入 | 预期 | 实测 |
|---|---|---|---|
| **NC-a 放宽某层档位一条** | `out/layer-nc/nc-a-relaxed-table.json`（表达层额外允许「记忆写入」） | ① 必 FAIL | **① FAIL**：`表达层✗`（其余四层✓）⇒ exit=1 |
| **NC-b 把拒绝做成静默** | 留档 `refusals` 的 `code` 与 `visibleReason` 置空 | ② 必 FAIL | **② FAIL**：不合规＝5 条（`表达层: … 感知层:` 全部空码）⇒ exit=1 |
| **正样本（R-035）** | 真实五件 | 全过 | `[summary] mode=real 项=4 PASS=4 FAIL=0`，exit=0 |

## 3 · 仪器自修登记（T-036）

- **本单未发现新的仪器缺陷**（首轮即 real 4/4；两条负控制首轮即报错）。既有纪律照旧执行：**缺输入判「无效」**、**每步断解析数>0**、**字段/符号以实读为准**。

## 4 · 效力边界与纪律

- **边界**：本报告**只对 §0 表内五个指纹＋mtime 成立**；五件若再变即须按 R-020 重跑。
- **未做／未核**：**未改 `app/src/**`**、未改 `team/**` 规格、未改判据（I-001）、**未读资产**；**未采用** dev-core 的 `check-layer-capabilities.mjs` 读数作结论依据。
- **write-log（单写者制）**：**本单不自行追加**；登记内容另发 Lead／archivist-2 代写（见回报）。
- **分账**：不回改 task-132／133 的结论。
- **输出纪律**：只给数字／指纹／行号／原样输出行（每项 ≤3 行），未倒大日志。
