# fix-m15-c2 — M15 保留留痕（注释）＋ C2 收窄口径（含负控制）

- 任务：`m15-c2`（run `按推荐办：M15 保留留痕＋C2 收窄口径（含入账）`）
- 裁决来源：所有者 2026-10-15 已拍——**M15＝保留**、**C2＝收窄**（真实钟只允许在 CLI／适配器的**事件入口**读一次）
- 写域（本单只动这些）：`app/src/cli/turn-local.ts`、`app/verify/check-static.mjs`、本报告、`_tmp/m15c2/**`
- 行数口径：`wc -l`（与 `ctx-probe` 同口径；下同）

## 一、结论（本单只报读数，不下「无损失」类断言）

| 文件 | 改动性质 | 行数 before → after（`wc -l`） | 末态 sha256（前 16 位） |
| --- | --- | --- | --- |
| `app/src/cli/turn-local.ts` | **只加注释 8 行**（文件头），实现零改动 | 232 → 239 | `0bc412668b1653ba` |
| `app/verify/check-static.mjs` | C2 判定段重写（收窄＋负控制） | 237 → 301 | `ed65231c63dc18fc` |
| `app/reports/fix-m15-c2.md`（本报告） | 新建 | — → 147 | 见第四节末行（自指 sha 不能写进自身） |

### ① M15 保留留痕（实现一行未改）

新增位置：`app/src/cli/turn-local.ts` 文件头注释块，紧接原「失败必须可见」条目之后（现 `L16`–`L23`）：

```
 * ## M15 留痕（**保留**，2026-10-15 所有者裁定）
 * - **本机模型就绪轮询**（`L172`：每 `500ms`、上限 `120s`）为**「事件入口」内的等待**——
 *   它**只在「跑一轮」的触发边界内运行**（`--model local` 且本进程新起服务时的一段有界等待），
 *   **空闲期不运行**（不常驻、不自转、无背景钩子）；`L217` 的收尾等待同理，只在同一边界内。
 * - 故其**不构成「在事件入口外读真实钟」**：本文件真实钟读点仅 `L146`／`L181`（各一次）。
 * - **本裁定＝保留**（不删、不改行为）；本段**只是把口径写进文件头**，**实现一行未改**。
 *
```

原文参照（未改动，现 `L172`，原 `L165` 前一行注释起）：

- `L172` 原样句：`        await new Promise((resolve) => setTimeout(resolve, 500));`
- `L165` 原样句：`      // 等健康（最多 120s＝240×500ms）；起不来 ⇒ **可见失败**（不许退回 stub）`

「实现一行未改」的证据（工具自算，命令与读数见第四节 ④）：把上述 8 行注释**原样删除**后，
对全文做「剔除注释＋压缩空白」再比对，两侧 sha 相同（`9b6deae2f71a37d4` ＝ `9b6deae2f71a37d4`）。
本单**不据此宣称**语义等价——那属核验方。

### ② C2 收窄（`app/verify/check-static.mjs`）

原判据（旧 `L231`）：`report('C2', strippedTotal === 0, ...)` —— 全 `app/src`＋`app/selfcheck` 零命中，
基线在 14 处剔除注释后命中上 FAIL。新判据：

- `L287`（现）：`report('C2', c2.viol.length === 0, ...)`

`c2.viol` 由 `c2Rules()`（现 `L244`–`L275`）逐条判定，**五类位置**：

1. **零容忍区**（`C2_STRICT`＝`src/core/`、`src/ports/`、`src/types/`）：先判定、无条件，任何定时器／轮次计数命中 ⇒ 违规。**core 仍须零定时器这一条没有被删、没有被绕过。**
2. **产品入口面之外的一切** `src/**`：同样不豁免（命中即违规）。
3. **产品入口面**（`src/cli/`、`src/adapters/`）：仅**逐行登记**在 `C2_ENTRY_ALLOW`（现 `L219`–`L230`，10 条，每条附理由），
   未登记的行、或模式不在该行许可集合内 ⇒ 违规。
4. **测试装置**（`app/selfcheck/**`）：另列 `C2_TEST_RIG`（现 `L233`–`L239`，逐行登记；它们是**判据文本/断言**，非调度），未登记或模式不符 ⇒ 仍违规。
5. **轮次计数**（`turnCount`/`roundCount`/`tickCount`/`stepCount`/`counter`/`count++`/`for(;;) turn`）：
   **任何文件都为 0**——本收窄**只覆盖定时器读点**，计数判据一字未动。

范围与理由（原文写在 `L207`–`L218` 注释）：

```
//   范围与理由：
//     ① 零容忍区 `C2_STRICT`（core／ports／types）——**先判定、无条件**，任何定时器／轮次计数命中直接 FAIL
//        （**core 仍须零定时器**：本次收窄**不动**这一条）。
//     ② 入口面之外的一切 `src/**`（含 `src/selfcheck/**`）——同样零容忍：零容忍区外的命中**不豁免**。
//     ③ 测试装置 `app/selfcheck/**` 另列 `C2_TEST_RIG`：它们是**判据文本/断言**（用计时器名做文本匹配），
//        不是业务调度，故与产品入口面分开登记；未登记或模式不符 ⇒ 仍 FAIL。
//     ④ **轮次计数在**（turnCount/roundCount/…）**任何文件都为 0**：本收窄**只覆盖定时器读点**，不动计数判据。
```

登记表原文（`L219`–`L230`，逐行理由）：

```
  ['src/adapters/node-builtins.d.ts:66', ['setTimeout', 'node 内建类型声明：只作 declare 形状，供事件循环回调签名']],
  ['src/adapters/ui-api-mobile.ts:140', ['Date.now', '请求入口：按下「同意」时把当时时刻写进请求体（一次读，非循环）']],
  ['src/cli/extract-real.ts:130', ['Date.now', 'CLI 事件入口：本轮墙钟起点（一次读）']],
  ['src/cli/extract-real.ts:136', ['Date.now', 'CLI 事件入口：同上，作为适配器 nowMilliseconds 读点传入']],
  ['src/cli/probe-local.ts:73', ['Date.now', 'CLI 探活入口：把宿主墙钟作为一次性端口实现交给调用方']],
  ['src/cli/stage9-repeat.ts:227', ['roundCount', 'CLI 执行报告字段：只记录已完成轮数，不参与调度']],
  ['src/cli/turn-local.ts:153', ['Date.now', 'CLI 事件入口：本轮事件起点的墙钟（一次读）']],
  ['src/cli/turn-local.ts:179', ['setTimeout', 'M15 保留：本机模型就绪轮询的等待（500ms/次）——只在「跑一轮」的触发边界内运行，空闲期不跑']],
  ['src/cli/turn-local.ts:188', ['Date.now', 'CLI 事件入口：模型适配器的 nowMilliseconds 读点']],
  ['src/cli/turn-local.ts:224', ['setTimeout', 'M15 保留：跑完收尾等待（单进程内起停 llama-server），同上，只在触发边界内']],
```

### ③ 负控制（两种，均实跑）

- **A｜内置（`--selftest`）**：把 core／入口面／轮次计数三类合成样本喂进**同一台** `c2Rules()`；
  三者任一不报错 ⇒ 打印 `INVALID` 且退出码 1。读数：
  `[C2:selftest] 负控制 · core 塞定时器 ⇒ FAIL（有效）｜入口面塞未登记位置 ⇒ FAIL（有效）｜轮次计数 ⇒ FAIL（有效）`，退出码 **0**。
- **B｜真文件注入（临时，已还原）**：向 `app/src/core/time.ts` 追加 `export const __c2negctrl = setTimeout(() => {}, 1000);`
  （原文件 sha 前 16 位 `e2f293c9aa801c37`，注入后 `cc676f1cba6fa367`），单跑该件：
  `[C2] 违规命中: src/core/time.ts:99 模式=setTimeout ⇒ 零容忍区（core／ports／types）` ＋ `FAIL  C2`，退出码 **1**。
  随后按备份整文件还原，复核 `core/time.ts == backup : True e2f293c9aa801c37 2980`（字节数与 sha 均回到原值）。
  注入内容为临时文件改写、**未提交任何写入口**，且已还原；此处只报读数。

## 二、未决项／需要核验方独立复核的点

1. **行号即指纹**：`C2_ENTRY_ALLOW`／`C2_TEST_RIG` 以「文件:行」为键 ⇒ 被登记文件**增删任意行都会让 C2 变红**（这是设计意图，但也意味着后续任务改这些文件必须同步登记）。
2. **不覆盖 `app/verify/*.mjs` 自身**：本件不扫 `app/verify/`，故它**无法**给自己的判据代码做零定时器断言（否则以文本匹配判自己会自指）。**该项本单未处理**。
3. **本单未跑**：`app/selfcheck/check-all.mjs` 只覆盖 `app/selfcheck/*.mjs`，**不含** `app/verify/check-static.mjs`；两处读数分别给出，未合并。
4. 未对「口径是否恰当」下结论；`M15` 注释里引用的 `L172`／`L217`／`L146`／`L181` 系**改动前**行号（现为 `L179`／`L224`／`L153`／`L188`），注释中已按原行号书写并注明，是否需要改成现行行号留待裁决。

## 三、改动清单（本单实际写入）

| 路径 | 动作 |
| --- | --- |
| `app/src/cli/turn-local.ts` | 头注释 +8 行（含 1 空行），实现零改动 |
| `app/verify/check-static.mjs` | 新增 `import { argv }`；C2 段（原 `L204`–`L232`）重写为 `C2 口径（C2-rev）` 段（现 `L205`–`L290`），旧 `strippedTotal === 0` 判据替换为 `c2.viol.length === 0` |
| `_tmp/m15c2/**` | 本单用的比对/注入脚本与备份（不入产品） |

## 四、回归读数（命令原文＋退出码＋输出尾巴）

全部命令在 `C:\Users\lenovo\Documents\deepseek-harness\default-workspace` 下执行，`$n` ＝ `C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`。

1. 单跑该件（**主判据**）：
   `$n app/verify/check-static.mjs` → **exit 0**
   ```
   [C2] 扫描范围：app/src(145 文件) + app/selfcheck(44 文件)
   [C2] 原文命中（含注释）= 31 处；剔除注释后命中 = 14 处；其中违规 = 0 处
   [C2] 口径：① 零容忍区 core/ports/types 定时器 0；② 全量轮次计数 0；③ 产品入口面 cli/adapters 仅逐行登记位置；④ 测试装置 app/selfcheck 仅逐行登记；⑤ 其它 src 模块不豁免，命中即 FAIL
   PASS  C2  —  零容忍区(core/ports/types) 0 定时器 ＋ 全量 0 轮次计数；产品入口面(cli/adapters) 与测试装置(selfcheck) 仅逐行登记位置。违规 0 处（剔除注释后命中 14 处／原文含注释 31 处）
   [summary] FAIL 项 = 无
   ```
2. 负控制 A：`$n app/verify/check-static.mjs --selftest` → **exit 0**
   ```
   [C2:selftest] 负控制 · core 塞定时器 ⇒ FAIL（有效）｜入口面塞未登记位置 ⇒ FAIL（有效）｜轮次计数 ⇒ FAIL（有效）
   ```
3. 负控制 B（真文件注入，已还原）：`$n app/verify/check-static.mjs` → **exit 1**
   ```
   [C2] 违规命中: src/core/time.ts:99 模式=setTimeout ⇒ 零容忍区（core／ports／types）
   FAIL  C2  —  ... 违规 1 处（剔除注释后命中 15 处／原文含注释 32 处）
   [summary] FAIL 项 = C2
   ```
   还原核验：`core/time.ts == backup : True e2f293c9aa801c37 2980`
4. 「实现一行未改」自算：`python _tmp/m15c2/comment-only-check.py` → **exit 0**
   ```
   added_comment_lines= 7
   code_only_equal(after_strip_comments)+whitespace_norm = True
   cur_code_sha= 9b6deae2f71a37d4 orig_code_sha= 9b6deae2f71a37d4
   ```
   （`added_comment_lines=7` 不计末行 ` *` 之后的空行；实际插入 8 行含 1 空行；`wc -l` 232→239）
5. 总闸：`$n app/selfcheck/check-all.mjs` → **exit 0**
   ```
   [check-all] {"total":43,"passed":33,"failed":0,"skipped":10,"exit":0,"failures":[],"skipList":[...]}
   ```
   **failed = 0**（该总闸不收集 `app/verify/check-static.mjs`，故第 1 条为独立读数）
6. 证据件：`test -s app/reports/fix-m15-c2.md` → 非空。
   报告自身指纹（末次定稿后由外部复核，自指 sha 无法写进自身）：以
   `sha256sum app/reports/fix-m15-c2.md` 现场取数；本报告末态行数 `wc -l` = 147。
