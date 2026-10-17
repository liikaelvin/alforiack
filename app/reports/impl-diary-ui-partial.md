# impl-diary-ui-partial —— C 类第三批：日记／UI「部分实现」修正三条（**不动数值**）

- 任务：`c-batch3`（run `推进批：修引用不符＋S3 落地＋S4 表＋C 类第三批＋入账`）。
- 口径：**先建骨架**（先落本文件＋`app/selfcheck/check-diary-ui-partial.mjs`，先跑一遍让断言真报错）→ 再改代码 → 再跑。
- 选条依据（只从任务点名的三件里取）：`app/reports/design-code-pending-master.md`（DY 片 P5／N12 与 FM 片行）、`app/reports/design-code-diary.md`（L19／L25／L27 三行原样句）、`app/reports/gap-ui-surface.md`（L19／L27 原样句）。**只摘不判**。
- 三条**均不取新值**：不含新阈值／默认值／上限／样本量；凡「未载」处一律**留白并指向声明方**，报告内标 `未取值`。

## 0 · 改前读数（基线）

| 读数 | 值 | 命令 |
|---|---|---|
| `check-all` | `total=55 / passed=42 / failed=0 / skipped=13` | `node app/selfcheck/check-all.mjs` |
| 本单新增检件（**改前**） | `2/8 通过；失败 6`（改动①②③ 全 FAIL、负控探针 FAIL）＝**断言确实会真报错** | `node app/selfcheck/check-diary-ui-partial.mjs` |

## 1 · 三条改动（文件＋行号＋原样句；「补」与「替换」分开写）

### 改动① —— `app/src/core/diary/library.ts` L26–L40（**替换**＋**补参数**）

- **依据（原样句）**：`app/reports/design-code-diary.md` L18 第 5 行（表内三态＝**部分**）：
  「时基切点：**墙上时刻，默认凌晨 4 点**，可配置（L30、L510–519）｜`core/diary/library.ts` L20（`TIMEZONE_SPLIT_STUB`＝「桩 · 时区口径未载」）、L26–32（`dayKey` 只按 `offsetHours` 切，**无小时参数**）｜**未见**」
  ；同报告 §三 第 2 条 L44：「`dayKey` 无「墙上切点小时」参数，L20 自标桩 ⇒ 设计件 L30／L513「默认凌晨 4 点切」无落点」。
- **改前（原样句）**：
  ```
  export function dayKey(epochSeconds: number, offsetHours: number): string {
    const shifted = new Date((epochSeconds + offsetHours * 3600) * 1000);
  ```
- **改后（原样句）**：
  ```
  export function dayKey(epochSeconds: number, offsetHours: number, splitHour = 0): string {
    const shifted = new Date((epochSeconds + offsetHours * 3600 - splitHour * 3600) * 1000);
  ```
- **口径（**不动数值**）**：切点时刻**文档给的是 4 但代码侧未载** ⇒ 本文件**不写这个数**：`splitHour` 由调用方（夹具／规格）显式声明；
  **省略**时取 `0`＝本文件既有的等价写法（切点＝本地零点）＝**改前行为逐字不变**，既有调用方（`src/cli/stage5.ts` L117／L160／L168／L184、`src/core/plugin/host.ts` L231、`selfcheck/check-stage5.mjs` L81／L88／L94）**一字不改**。
  `未取值`：默认切点的小时数（仍归文档／所有者）。
- **性质**：`dayKey` 的**行为**未变（第三参省略＝旧式）；**补**的是「可声明墙上切点」这条通路。

### 改动② —— `app/src/core/diary/library.ts` L110–L125（在既有 `backfill` 里**补**守卫；正文不可改）

- **依据（原样句）**：`design-code-diary.md` L19 第 6 行（三态＝**部分**）：「离线补写：查缺口→逐日补→**记录实际书写时间与日记日期的偏差**（L92–102、L413–417）｜`library.ts` L102–117（`backfill`）…**部分**」；
  同件 L50 §三 第 8 条原样句：「设计件 L543 已定「**正文不可改，只能批注**」，代码无该约束的落点」。
- **改前（原样句）**：`backfill` 只判「有没有这一条」⇒ 拿「有内容」日调用会**静默覆写她写好的正文**（实测：改前检件读数「覆写「有内容」日 ⇒ **静默通过**」）。
- **改后（补的守卫，原样句）**：
  ```
  // 【C 类第三批 · 改动②】补写**只**受理「断档」日（`日记系统.md` L102／L413–417：补写＝补断档那几天）。
  if (target.state !== '断档') {
    throw new Error(`${date} 的条目状态是「${target.state}」,不是「断档」——补写只补断档日(正文不可改)`);
  }
  ```
- **口径**：判据就是**既有三态** `state`（不新增档位、不新增数值）；「断档日仍可补」由检件正控守住。
  `未取值`：补写上限（7 天／长眠日记）、「实际书写时间与日记日期偏差」两字段——**仍无依据**，本次不做（见 §4）。

### 改动③ —— `app/src/adapters/ui-api.ts` L47–L50（**删**一句未使用的导入；改前该行是 L47）

- **依据（原样句）**：`design-code-diary.md` L27 第 14 行（三态＝**部分**）：
  「**不主动展示**；仅三条路径间接影响对话（…）｜`adapters/ui-api-self.ts` L45–62（`GET /self/diary`，`editable:false`、`writes:[]`）｜**部分**」；
  `gap-ui-surface.md` L32 表行 B2 原样句：「第三类＝**她自己的东西**：日记（可读）·记忆（可读不可改）·关系阶段｜`ui-api-self.ts` L45／L64／L91 三条 GET；L58／L85／L104 `writes: []`｜**已实现**」。
  ⇒ 该条 `ui-api.ts` 侧只**多挂了一句 `task-139` 拆分后不再使用的导入**（本文件内 0 处调用），让人误读成「日记读入口挂在本文件」。
- **改前（原样句）**：`import { diarySummary } from '../core/diary/library.js';`（`ui-api.ts` L47；实测本文件内除该行外 **0 命中** `diarySummary`）
- **改后（原样句）**：删掉该导入，原位留下**指向真实落点**的一句说明：
  ```
  // 【C 类第三批 · 改动③】此处原有一句 `import { diarySummary } from '../core/diary/library.js';`——
  // `task-139` 把「她自己的东西」三条只读路由拆去 `ui-api-self.ts` 后，**本文件不再使用它**（文件内 0 处调用）。
  // 日记／记忆／关系三条读入口的真实落点＝`./ui-api-self.ts` 的 `buildSelfRoutes`（`diarySummary(config.diaryLibrary)`）。
  ```
- **口径**：**不新增写入口**（`WRITE_ACTIONS` 仍恰 5 条，一字未动）、**不改任何路由**、**不改 `READ_ACTIONS`**（该常量的「旧快照」性质已在 L68–76 注释里说清，本次不碰）。
  真实落点仍在：`ui-api-self.ts` L47 `const summary = diarySummary(config.diaryLibrary);`（检件负控逐字核）。
- **性质**：**删**（不是替换语义）；判「无影响」不属本单。

## 2 · 断言 ＋ 负控制（`app/selfcheck/check-diary-ui-partial.mjs`）

- 断言 9 条（正控 4：改动①②③＋断档日仍可补；探针自检 2；负控制 2；落点核 1）。
- **负控制**（均**从改后文本**构造变异体，落在 `_tmp/c-batch3/check-diary-ui-partial/**` 并即时删）：
  1. **删守卫变异**：把改动② 的守卫条件换成 `if (false)` ⇒ 覆写「有内容」日必须变成**静默通过**（实测：`静默通过 ⇒ 改动② 这条断言确实会失败`）。
  2. **还原签名变异**：把改动① 的签名与 `− splitHour` 整条还原 ⇒ 切点 0 与切点 4 必须得到**同一个**日期键（实测：`同键＝true`）。
  - 两条变异都有**探针自检**（未变异文本必须仍报错／签名原样锚必须存在），防止「负控制恒真」。
- **加载口径**：直接 `import()` 源 `.ts`（本机 Node v24.21.0 **type stripping**；**实测 `data:` URL 不享受此待遇**，报 `Unexpected token ':'`）——**不依赖 `dist` 重建**，避免「验到旧产物而真空通过」。

## 3 · 改后读数（回归）

| 读数 | 值 | 命令 |
|---|---|---|
| 本单检件 | `9/9 通过；失败 0`，exit 0 | `node app/selfcheck/check-diary-ui-partial.mjs` |
| `check-all` | `total=57 / passed=43 / failed=0 / skipped=14`，exit 0（因含写操作被总闸**跳过**） | `node app/selfcheck/check-all.mjs` |
| 类型检查 | exit 0 | `node app/node_modules/typescript/bin/tsc -p app/tsconfig.json` |

源指纹（sha256 全长，`app/` 相对路径）：

- `app/src/core/diary/library.ts` `22321f6f5655f7a182a98f920eee0ca9d2624dd5b8ba9a4ebaae3fc78db929e1`
- `app/src/adapters/ui-api.ts` `a1fe2f1ff525a6af9f83084a0ec60ab7dc4916cafd6334ad57b692eeb0deee3b`
- `app/selfcheck/check-diary-ui-partial.mjs` `303796dd7dddf290fe98c93b48448419e8cb3bc725f9fc73d442bf4f4077df28`

## 4 · 未决项／风险（不属「无影响」断言，只如实登记）

1. **`app/dist/**` 未重建**（本单写域不含它）：`dist/core/diary/library.js` 里 grep `splitHour|不是「断档」`＝**0 命中**、mtime＝`2026-10-16T06:09:14.810Z`（早于源改动 `06:19:27Z`）。
   ⇒ 构建侧重建后应复跑 `check-diary-ui-partial.mjs` 与 `check-dist-sync`（后者现为 `PASS —— 一一对应=true`，但它只核**文件一一对应**、不核内容）。**重建与否需 Lead 裁定**。
2. **未取值（仍无依据、本单不做）**：切点时分的具体小时（默认值）、补写上限天数与「长眠日记」合并规则、`DiaryEntry` 缺的六字段（实际书写时间／补写偏差／情绪十维＋VAD／情感强度／私密标记／关联记忆）、`READ_ACTIONS` 是否升级为权威路由集（涉及 `spec-ui.md` 口径）。
3. 本单**只改代码三处**：未动任何数值、任何资产件、任何自检的既有阈值。
