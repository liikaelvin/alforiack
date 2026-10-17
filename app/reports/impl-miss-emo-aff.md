# 未见211·情绪/感情 —— 三条结构实现（`task-miss-emo`）

- 写域：`app/src/core/numeric/**`、`app/src/types/emotion.ts`、`app/selfcheck/check-miss-emo-aff.mjs`、`app/reports/impl-miss-emo-aff.md`、`_tmp/miss-emo/**`
- 冻结清单：`app/reports/design-code-pending-master.md`（片 AFA／AFB／DD／PC／PL）；差异表：`app/reports/design-diff-emotion.md`
- 口径：只落**结构／枚举／字段／只读面**；**不自定数值**；未取值的钩子一律标 `未取值`。
- 修改文件（4 个）：`app/src/core/numeric/window-shape.ts`（新增）、`app/src/types/emotion.ts`、`app/src/core/numeric/window-drift.ts`、`app/src/core/numeric/index.ts`（＋ 构建产物 `app/dist/**` 由 `tsc -p app/tsconfig.build.json` 重新生成）。

## 落三条（改前 → 改后 ＋ 依据）

### 条目 1｜五量「面」＋ 结构与映射表的对齐校验（新增 `core/numeric/window-shape.ts`）

- **依据**：`感情更新机制.md` **L143–145**「均值 `win_mean` … 频率 `win_freq` … 趋势 `win_trend`」＋ **L159–160**「峰值 `win_peak` … 回落 `win_recovery`」；
  L162–164「均值看强度、频率看出现得多不多，**两者都要**」；`参数清单.md` **L180**「形状有了,**判定的线还没有。**」。
- **`design-code-pending-master.md` 出处格**：AFA 行「`L143~L145`︱N｜§2.2 边际统计三量 `win_mean`／`win_freq`／`win_trend`｜`src/`」「`L159~L160`︱N｜§2.2 形状统计两量 `win_peak`／`win_recovery`」（两格标**未见**；`window-stats.ts` 有实现、无**面登记**＝**无机器可判的「五量面」表**）。
- **改前**：`app/src/core/numeric/` 下无「五量面」登记；五量的**值域面**只隐含在 `types/emotion.ts:39–47` 的接口字段类型里，
  「哪一量读线、哪一量只判有无」散在 `window-drift.ts` 各规则里，**没有任何一处能对表纠错**。
- **改后**：新增 `app/src/core/numeric/window-shape.ts`，导出**只读面**
  `WINDOW_STATISTIC_SPECS`（逐量：`id`／`family`＝marginal|shape／`face`＝number|categorical|boolean／`needsLevel`／`ops`）
  ＋ `WINDOW_STATISTIC_IDS` ＋ `validateWindowStatsShape()`（五量齐备、逐维合面、表外多出量即抛）
  ＋ `statisticNeedsLevel(statistic, op)`（**只由 `op` 决定**：`high`/`low`⇒要线、`present`/`absent`⇒不要线）。
  面登记原文（`window-shape.ts:61–68`）：
  ```ts
  { id: 'win_mean', family: 'marginal', face: 'number', needsLevel: true, ops: ['high', 'low'] },
  { id: 'win_freq', family: 'marginal', face: 'number', needsLevel: true, ops: ['high', 'low'] },
  { id: 'win_trend', family: 'marginal', face: 'categorical', needsLevel: false, ops: [] },
  { id: 'win_peak', family: 'shape', face: 'number', needsLevel: true, ops: ['high', 'low', 'present'] },
  { id: 'win_recovery', family: 'shape', face: 'boolean', needsLevel: false, ops: ['present', 'absent'] },
  ```
  组合自 `index.ts:131–143`（`export { … validateWindowStatsShape, statisticNeedsLevel } from './window-shape.js'`）。
  **判定线的值**未载（`参数清单.md` L180）⇒ `needsLevel: true` 的两量标 **`未取值`**，线的值仍由 `WindowLevels` 入参给，本文件**无默认线**。

### 条目 2｜「两维有意不进统计」从注释升为可机器判的只读面＋校验器

- **依据（原样句）**：`感情更新机制.md` **L204–205**「两维未进入统计：`emo_disgust` 厌恶、`emo_surprise` 惊讶。这是**有意的**」。
- **`design-code-pending-master.md` 出处格**：AFA 行「`L204~L205`︱N｜§2.2 两维有意不进统计：`emo_disgust` 厌恶、`emo_…`｜`core/numeric/vad.ts:32`」（标**未见**：`vad.ts:32` 是**价性**分组，不是窗口统计的排除面）。
- **改前**：这一条只以**散文注释**存在于两处 —— `core/numeric/window-stats.ts:27–29`（`WINDOW_DIMENSIONS` 上方注释）与 `types/emotion.ts:30–31`；
  `window-stats.ts:48–49` 的 `WINDOW_DIMENSIONS_NOTE` 只说「八维名单是**建议值**…待所有者裁定」，**没有任何代码能在名单混进这两维时报错**（`computeWindowStats` 只按名单算，多一维少一维都静默）。
- **改后**：
  - `window-shape.ts:70–76` 新增只读面
    ```ts
    export const WINDOW_EXCLUDED_DIMENSIONS: readonly string[] = ['emo_disgust', 'emo_surprise'];
    export const WINDOW_EXCLUDED_DIMENSIONS_SOURCE = 'L204–205';
    export function validateWindowDimensions(dims: readonly string[]): true { … 含排除维 ⇒ throw WindowShapeError … }
    ```
  - `types/emotion.ts:84`（`WindowCondition.dims` 字段注释）补一句「**两维有意不进统计**：`emo_disgust`／`emo_surprise`（L204–205）」——**字段面**可见。
- **未取值**：无（纯枚举/校验，不涉数值）。八维**名单本身**仍是**建议值**（`WINDOW_DIMENSIONS_NOTE` 不改）⇒ 名单裁定权仍在所有者，本次只落「哪两维**不得**进」这一条资产明写的排除。

### 条目 3｜`win_peak` 读「出现」：条件算子改 `present` ＋ 数值面 `present/absent` 真判

- **依据（原样句）**：`感情更新机制.md` **L275**「读 `win_peak` **出现**而 `win_recovery` **不成立**」（＋ L265 表行、L283–284「形状必须在实现里保留」）。
- **`design-code-pending-master.md` 出处格**：AFA 行「`L162~L181·L325·L336~L358`︱N｜§2.2 均值 vs 频率两者都要；承诺感唯一上升条件＝序列模式」「`L159~L160`︱N」；`design-diff-emotion.md:13` 记「无「峰值出现 ∧ 回落成立」**谓词**」。
- **改前**：`core/numeric/window-drift.ts:39–45`（旧）
  ```ts
  function peakWithoutRecovery(dims: readonly string[]): readonly WindowCondition[] {
    return [
      { dims, statistic: 'win_peak', op: 'high' },
      { dims, statistic: 'win_recovery', op: 'absent' },
    ];
  }
  ```
  ⇒ 把 L275 的「**出现**」读成了「**过一条线**」：`high` 会去要一条 L275 未载的线（`conditionHolds` 的 `high` 分支缺线 ⇒ 整体 `undetermined`），而 L275 判的是**有无**。
  同文件 `conditionHolds`（旧 `:160–173`）**只实现 `high`／`low` 两支**：数值面上的 `present`／`absent` **两支落空**（不判即落空 ⇒ 一律算成立），等于「出现」退化成恒真。
- **改后**：
  - `window-drift.ts:44–50`：`peakWithoutRecovery` 的条件改 `{ dims, statistic: 'win_peak', op: 'present' }`（**不读线、不需要线值**），`win_recovery: 'absent'` 不动。
  - `window-drift.ts:164–168`：数值面补上 `present`／`absent` 两支 ——
    ```ts
    if (condition.op === 'present') continue;        // 数值面「出现」＝该维有取值（不读线）
    if (condition.op === 'absent') return resolved(false);
    ```
    缺取值仍是 `undetermined`（`window-drift.ts:163`），**不静默成立**。
  - `types/emotion.ts:88–91`：`WindowCondition.op` 注释写明 `present`／`absent` **也用于 `win_peak`**（L275 原样句），`statistic` 注释写明**条件面不含 `win_trend`**（`statisticNeedsLevel('win_trend', …)` 即抛）。
- **未取值**：无新增未定项（`present` 侧不读线；阈值侧线的值仍是既有的**未取值** `high`/`low` 入参）。

## 未取值清单（本次未自定任何数值）

- `win_mean`／`win_freq`／`win_peak` 的 `high`／`low` **线的值**：**未取值**（`参数清单.md` L180；仍由 `WindowLevels` 入参给，代码无默认线）。
- `win_trend` 升/降死区、`win_recovery` 的「低位」与「回落轮数」：**未取值**（既有未定项，本次未动）。
- 本次新增代码里**没有**任何数值常量（`window-shape.ts` 只有 id／枚举／布尔）；无新增写入口（仍恰 5 条，见 `core/injection.ts`／权限侧；本次未触碰）。

## 自验

- 单跑：`<node> app/selfcheck/check-miss-emo-aff.mjs` ⇒ `[check-miss-emo-aff] 22/22 passed`，exit 0。
  含 **4 条负控制**（均真报错）：N1 名单混入 `emo_disgust` ⇒ `WindowShapeError`；N2 五量表缺 `win_trend` ⇒ 抛；N3 用 `high` 读三态面 ⇒ 抛；N4 用 `present` 读数值面 `win_mean`（表外算子）⇒ 抛。
- 定向回归（改后单跑，均 exit 0）：`check-mememo` 31/31 · `check-emotion-partial` 16/16 · `check-mem-emo-partial2` 18/18 · `check-mem-three-quantities` 断言全过 · `check-eval-emo` 通过。
- 总闸：`<node> app/selfcheck/check-all.mjs` ⇒ `{"total":69,"passed":52,"failed":1,"skipped":16,"exit":1}`，
  唯一失败件＝`check-miss-safety.mjs`（**不在本单写域、与本次改动无引用关系**：其自述「判据 2/3 通过」，文件 mtime 15:23:52 ＝**并行安全单正在写的件**；本单未改安全侧任何文件——**不下「无影响」断言，交核验方**）。
- 构建：`<node> node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` ⇒ exit 0（`app/dist/**` 随之刷新）。

## 报告指纹

- 本文件（`app/reports/impl-miss-emo-aff.md`）sha256 见回报行；`_tmp/miss-emo/**` 只放探针，**不留**最终产物。

**源文件指纹补记（`report-gaps`，2026-10-17；原报告未给 16 位指纹，此表为本单复核时点实算 `sha256_16`，非交付当时快照）**：

| 文件 | `sha256_16`（复核时点） |
|---|---|
| `app/src/core/numeric/window-shape.ts` | `fe0c464f66b18b53` |
| `app/src/types/emotion.ts` | `3a686dd58fcb3c77` |
| `app/src/core/numeric/window-drift.ts` | `02fb1718e155e75e` |
| `app/src/core/numeric/index.ts` | `a044eba4`（前 8 位；全值见 `report-gaps.md`） |

- 这些读数只能证明**复核时点**的文件内容；交付当时的指纹**不可回算**，本表不代替它。

