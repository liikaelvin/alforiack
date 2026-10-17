# C 类 · 世界「部分实现」修正三条（不动数值 · 不新增写入口）

- 写域：`app/src/core/world/**`（本批只动这里）＋ 仪器 `app/selfcheck/check-world-partial.mjs` ＋ 本件 ＋ `_tmp/impl-world-partial/**`
- 条目来源：`app/reports/design-code-pending-master.md` L75／L76／L80（WS／WP 行）、`app/reports/design-diff-world.md` #9／#10／#11／#7
- 硬约束：**不动数值**（新落常量逐字取自资产原样行，见 §1 各行）；本件**未新增任何写路径**——`grep -rn "node:fs\|writeFileSync\|process.exit" app/src/core/world/` ⇒ 0 命中；
  「全批恰 5 条写入口」这一条本单**未复核**（不属本单改动面）。
- 本件只写「改了什么＋依据＋读数」；**不做**「无损失／等价／不影响别处」之类断言（那属核验方）。

## §1 三条（改前 → 改后 ＋ 依据）

### 条 1 · `app/src/core/world/prng.ts`（**补**；旧函数一字未改）
- **改前**：文件止于 `createPrng`（原 L54–55 原样句：`  return {` / `    next,` / `    nextFloat: () => next() / 0x100000000,` / `  };` / `}`）；全仓无「(种子, 段序号, 域)」子流派生。
  原样句（`design-diff-world.md` #9）：`core/world/prng.ts:35–51` `createPrng` 是**单一连续流**（第 k 个输出取决于前 k 次调用）；`world.ts:74–76` 循环推进 ⇒ 与「一张可以随时查阅的表」（`:416`）语义不同。
- **改后**：新增 `createPrngForStep(seed, step, domain)`（L63–84，导出于 `index.ts`）——先把 `(seed, step, domain)` 合成键，再走**既有** `seedToState`（L14，FNV-1a）；`step` 只作键、不进任何系数。`createPrng` 一字未改（既有调用链的取值路径不变）。
- **依据**（逐字）：`世界系统.md` L410「# 天气由 时间 决定,不由 调用顺序 决定」；L415「**关键性质:同一个 k,永远得到同一个结果。**」；L416「所以它不是"跑到哪里算哪里",而是**一张可以随时查阅的表**。」；L420「| 随机源 | **每世界种子 ⊕ 段序号**(不是运行时 `random()`) |」；`世界预设库.md` L136「| **具体房间名 / 家具名 / 水面叫什么** | `PRNG(种子, ·, "room"/"fix"/…)` 从清单里抽 |」。

### 条 2 · `app/src/core/world/weather.ts`（**补**；原 5 个导出与 `selectWeather` 签名一字未改）
- **改前**：`weatherStaticWeights()`（原 L53–55）之后**直接**是 `assertWeatherVocabulary`，**无 `w₀`**；台账原样句（`design-code-pending-master.md` L80）：`L134︱P｜w₀ ＝PRNG(种子, 0, "wx") 在 climate 权…｜/`（**落点空**）。
- **改后**：新增 `W0_STEP = 0`（L81）、`WX_DOMAIN = 'wx'`（L84）、`initialWeather(seed, weights)`（L97–101）——守卫**先跑**再抽（与 `world.ts` 调用链同序）；新增 `import { createPrngForStep } from './prng.js'`（L19，同目录、同侧）。
- **依据**（逐字）：`世界预设库.md` L132「| **`k₀`** | 常数 0 |」；L134「| **`w₀` 初始天气** | `PRNG(种子, 0, "wx")` 在 `climate` 权重下抽 |」；`世界系统.md` L415（同上）。
- **未落**：权重一律由调用方传入（`weather.ts` 文件头 ⚠️：预设库数值仍挂起）——本件**不设任何权重默认值**。

### 条 3 · `app/src/core/world/daypart.ts`（**新件 · 补**，69 行）
- **改前**：全仓检索 `昼夜八段|daypart|凌晨|清晨|上午|中午|下午|傍晚|夜晚|深夜|timeSlot` ⇒ **0 命中**；`design-diff-world.md` #10／#11 记「**缺失 · 修代码**」；台账原样句（master L76）：`L522~L531︱N｜§6.2 昼夜八段范围表（00:00–05:00 … 22:00–…）｜src/`。
- **改后**：`DAYPART_NAMES`／`DAYPART_START_HOURS`／`DAYPART_SET_SIZE`／`DEFAULT_UTC_OFFSET_HOURS`／`hourOfDay`／`daypartOf`（导出于 `index.ts`）。
- **依据**（逐字）：`世界系统.md` L517「| 时区 | 默认 UTC+8 |」；L518「> **（所有者裁决 2026-10-15：时间一律与现实同步；具体实现以代码为准。）**」；L522「## 6.2 昼夜八段」＋ L526–533 八行：
  `| 凌晨 | 00:00–05:00 |`／`| 清晨 | 05:00–08:00 |`／`| 上午 | 08:00–11:00 |`／`| 中午 | 11:00–14:00 |`／`| 下午 | 14:00–17:00 |`／`| 傍晚 | 17:00–19:00 |`／`| 夜晚 | 19:00–22:00 |`／`| 深夜 | 22:00–00:00 |`。
- **未落**：§2.4 乙 的**三列调制度量**（唤醒基线／句长／自我暴露）——`design-diff-world.md` #10／#14 记其承接形状未定；本件只落「时刻 → 段名」（**字符串类别**，像七种天气名）。

**数值申报**：本批新落常量**逐字取自资产**＝`0`（k₀，预设库 L132）、`'wx'`（L134）、`0,5,8,11,14,17,19,22`（八段起点，世界系统 L526–533）、默认 `UTC+8`（L517）。`3600`／`24` 为**单位换算**，非产品数值。**未改任何既有数值**。

## §2 断言（`app/selfcheck/check-world-partial.mjs`，14 条；只读；被测＝`app/dist/`）

| 判据 | 断言 |
|---|---|
| P1a | 同 `(种子, 7, 'wx')` 与**调用次序无关**：先消费 0..6 段后仍得同值 |
| P1b | 三段探针（7/wx、8/wx、7/evt）**逐段**与本件**独立复算**（就地 FNV-1a＋xorshift，不 import 被测模块）一致 |
| P1c | 换 k／换域 ⇒ **模块输出**确实不同流 |
| P1d | 非法段序号（−1）抛错 |
| P2a | `w₀` 确定（同输入同值） |
| P2b | `w₀` ＝第 0 段 `"wx"` 子流在权重下抽（对**独立复算**的值） |
| P2c | `w₀` 落在七名集合内 |
| P2d | `w₀` **先跑类别守卫**：三行的表被拒 |
| P2e | 资产原样句在场（`世界预设库.md` L134） |
| P3a | 资产 §6.2 八行**逐字对账**（定位 `## 6.2 昼夜八段` → 读到 8 行；名字与范围逐字相符） |
| P3b | 八段名与序＝资产；起始小时＝`0,5,8,11,14,17,19,22` |
| P3c | **16 个边界探针**（含左右端点）全中：00:00–04:59 凌晨 … 22:00–23:59 深夜 |
| P3d | 偏移是**入参**：本地 08:00(UTC+8)→上午；同刻 UTC+0→凌晨 |
| P3e | 非整数时区偏移被拒 |

## §3 负控制（4 条 · 在沙盒副本上跑**同一个**检验脚本，**必须真报错**）

驱动器：`_tmp/impl-world-partial/run-nc.mjs`（拷 `app/dist/core/world/{prng,weather,daypart}.js` 进 `_tmp/impl-world-partial/sandbox/app`，注入一处错，用 `--root 沙盒/app --assets <工作区根>` 重跑同一仪器）。

| 注入 | 期望 | 实测 |
|---|---|---|
| NC-1 段起点 `[0, 5, …]`→`[0, 6, …]` | FAIL P3* | 退出码 **1**；`FAIL P3b, FAIL P3c` |
| NC-2 子流派生**忽略段序号**（恒用 7） | FAIL P1* | 退出码 **1**；`FAIL P1b, FAIL P1c, FAIL P2b` |
| NC-3 `w₀` 用第 1 段而非 k₀＝0 段 | FAIL P2* | 退出码 **1**；`FAIL P2b` |
| NC-4 `w₀` **不跑**类别守卫（三行表被放行） | FAIL P2* | 退出码 **1**；`FAIL P2d` |
| — | 合计 | `[run-nc] 负控制 4 条,未如预期=0`，退出码 **0** |

> 口径注：NC-2 首轮**未报红**（注入串落在了报错文案上、派生未变）⇒ 已改成对**派生式**的唯一注入点，并把 P1c 从「本件复算」改成「**模块输出**」比对后才报红。如实记：**仪器第一版在这一点上无效**。

## §4 回归读数（node＝`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`，v24.21.0）

| 命令 | 退出码 | 读数（尾行） |
|---|---|---|
| `"$N" app/selfcheck/check-world-partial.mjs` | **0** | `[check-world-partial] failed=0`（14/14 PASS） |
| `"$N" _tmp/impl-world-partial/run-nc.mjs` | **0** | `[run-nc] 负控制 4 条,未如预期=0` |
| `"$N" app/selfcheck/check-all.mjs` | **1** | `{"total":52,"passed":38,"failed":1,"skipped":13,...}`；**唯一 failed＝`check-emotion-partial.mjs`（别单件，非本单改动）** |
| `"$N" app/selfcheck/check-all.mjs --filter world-partial` | **0** | `{"total":52,"passed":1,"failed":0,"skipped":51}` |
| `"$N" app/selfcheck/check-dist-sync.mjs` | **0** | `[dist-sync] 源 .ts=150;dist .js=150;.d.ts=150;.js.map=150` / `一一对应=true` |
| `"$N" app/selfcheck/check-world-weather.mjs` | **0** | `判据＝11 条（P1–P9 ＋ NC-A／NC-B）；通过 11／失败 0` |
| `"$N" app/selfcheck/check-invariants-world.mjs` | **0** | `判据：10/10 通过；failed=0` |
| `"$N" app/selfcheck/check-event-driven.mjs` | **0** | `19/19 通过` |
| `"$N" app/selfcheck/check-time-trace.mjs` | **0** | `17/17 通过` |
| `"$N" app/selfcheck/check-stage4.mjs` | **0** | `19/19 通过` |
| `"$N" app/node_modules/typescript/bin/tsc -p app/tsconfig.json --noEmit` | **0** | （无输出） |
| `"$N" app/node_modules/typescript/bin/tsc -p app/tsconfig.build.json` | **0** | （无输出；重建 `app/dist/**`） |

**指纹**（sha256 前 16 位）

| 件 | 指纹 | 行数 |
|---|---|---|
| `app/reports/impl-world-partial.md` | **见任务回报**（自指纹会因本次写入而变，故本件不内嵌自指纹） | 103（10910 字节） |
| `app/selfcheck/check-world-partial.mjs` | `65e74d8c6e1dc68d`（骨架版） | 130 |
| `app/src/core/world/daypart.ts` | `bd3f73f2c79f3b49` | 69 |
| `app/src/core/world/prng.ts` | `2f89d2e132f8032f` | 84 |
| `app/src/core/world/weather.ts` | `38f6f876dac12902` | 124 |
| `app/src/core/world/index.ts` | `022f8b56279f19cb` | 47 |
| `_tmp/impl-world-partial/run-nc.mjs` | `4d0403ea0f541d64` | 63 |
| `app/dist/core/world/{daypart,prng,weather,index}.js` | `080df471ee65b445`／`331e707c1bf8f8ee`／`aae3897980595cb3`／`d50de1b3ff7ed9e0` | — |

## §5 未决项（**不自证**）

1. **`app/dist/**` 在写域之外**：本单的源码改动必须经 `tsc -p tsconfig.build.json` 落到 `app/dist/**`（**全量 outDir 重写**，非手改；已如实申报）。器具件在 `app/` 内新增 dist 件 3 个（`daypart.js/.d.ts/.js.map`）。
2. **键的形状是本件选的**：资产只给「每世界种子 **⊕** 段序号」的**语义**，未给字符拼接式 ⇒ 本件用 `种子 NUL 段序号 NUL 域`。换键形会改「同 k 的值」（**是取值变化**，须所有者裁，本单不裁）。
3. **段时长式／马尔可夫转移式未落**（`世界系统.md` L411／L412）：与已删的 tick 口径、段序号 k 的持久化锚点（L423）耦合，属挂起项；本单只落「同一 k 同结果」的派生原语与 `w₀`。
4. **§2.4 乙 三列调制度量未落**（L191–199）：`design-diff-world.md` #10／#14 记其承接形状未定、宜与情绪模块合裁。
5. **`check-all` 全量唯一 failed 属别单件**（`check-emotion-partial.mjs`，未登记的 VAD 权重 id）；本单**未触碰**该件。
6. **`check-world-partial.mjs` 130 行**，超本批「≤60 行」的建议——它是**仪器件**（同目录既有仪器 100–200 行）；如需按 ≤60 行拆分，请示下。
7. 本单**未写账本**（本批口径）；也**未**在 `app/src/core/compile/world.ts` 留改动（写域内的该件本单不动）。
