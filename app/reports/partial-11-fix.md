# partial-11-fix —— 修 D1–D3（判据清单 ↔ 实际执行 对齐）

- 单号：`p11-fix`；缺陷来源：`app/reports/verify-partial-11.md` §四（逐字引用见下）。
- 写域：`app/src/core/memory/**`、`app/selfcheck/check-partial-11.mjs`、本件、`_tmp/p11-fix/**`。
- **本件只做一件事**：让「判据清单」与「实际执行」一致，并把该一致性做成**机检**；未新增判据、未放宽判据、未取任何数值。
- 未改 `app/src/**`、未改 `app/dist/**`（`tsc` 后两处指纹不变，见 §五）。
- `$n` ＝ `C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`。

## 一、D1–D3 逐处：清单原文｜实际｜改法（三处**全部选「改清单使其与实际一致」**）

判据原文（逐字，`verify-partial-11.md` §四）：

> **D1**：冻结清单 J2 的命令指针写「`P2`／`P2b`」，而被验方脚本**没有 `P2b` 标签**（对应断言实为 `P2 行对应资产某行 <level>`，脚本 L65）。
> **D2**：冻结清单 J5 称「4 类坏形状（缺行／重级别／第 4 优先级／次序错）」并指 `NC3`–`NC6`、J6 指 `NC7`／`NC8`；实跑脚本是 **5 类**（多「说明列空」＝`NC7`）、反空跑在 **`NC8`／`NC9`**。
> **D3**：冻结清单 J7 与报告 §一 都把「新件写盘符号 0」归给 `check-code-health`；实测该符号检查在被验方自己的 `check-partial-11.mjs`（`P6 新件写盘符号 0`），`check-code-health` ⑥ 只数 `WRITE_ACTIONS`。

| # | 清单原文（v1 `_tmp/partial-11/criteria-frozen.md` L12/L15/L16/L17） | 实际（脚本实跑） | 改法（二选一，**已选**） |
|---|---|---|---|
| D1 | J2 → `同上（P2／P2b）` | 无 `P2b`；`P2` 组共 5 条（2 条常量＋3 条 `P2 行对应资产某行 普通·重要·核心`） | **改清单**：v2 写 `P2`×5，删 `P2b`。*不选改实现*：真加 `P2b` 只是把同一断言组劈成两个命名，**不增任何覆盖面** |
| D2 | J5 → `4 类坏形状…NC3–NC6`；J6 → `NC7／NC8` | 坏形状 **5 类**（`NC3`–`NC7`，多「说明列空」）；反空跑 **`NC8`／`NC9`** | **改清单**：J5 写 5 类并逐条列 `NC3`/`NC4`/`NC5`/`NC6`/`NC7`；J6 写 `NC8`／`NC9`。*不选改实现*：迁就 v1 必须**删掉 `NC7 说明列空` 负控**并给反空跑改名——**减覆盖面** |
| D3 | J7 → 两条读数都指 `check-code-health.mjs` | `P6 新件写盘符号 0` 在本脚本；`check-code-health` ⑥ 只数 `WRITE_ACTIONS`=5 | **改清单（改归口）**：J7 拆两条，逐条指到实跑标签。*不选改实现*：把检查搬进 `check-code-health` 会动**非本条写域**的共享件、改写总闸件 ⑥ 语义 |

## 二、改了什么（**补**，非替换；共 2 件在盘上生效）

1. **新件** `_tmp/p11-fix/criteria-frozen-v2.md`（53 行）：**对齐版判据清单**。J1–J8 仍是 8 条（未增删），只改 3 处指针/归口/坏形状计数；§二 逐处列「原文｜实际｜改法＋选择理由」；§三 给 `_tmp/partial-11/` 所有者的**逐字补丁**。
2. **补** `app/selfcheck/check-partial-11.mjs`：`+24 行`（108→132），新增「清单↔实际」机检
   `CRITERIA_MANIFEST`（J1–J7 → 实跑标签）＋ 4 条断言：`M1` 清单所引标签全部实际执行、`M2` 实际标签全部在清单中（互为满射）、
   `M3` 坏形状恰好 5 类且含 `NC7 说明列空`、`M4` 写盘符号检查归口＝本脚本（并断言 `check-code-health` **不含**该检查）。另打印一行 `判据↔标签` 映射。
3. **新件** `_tmp/p11-fix/check-alignment.mjs`（83 行，零 spawn、静态解析、不 import 被验脚本）：核「v2 所引标签 == 脚本 `CRITERIA_MANIFEST`」，
   自带**两条负控制**——①只把 v2 三格改回 v1 措辞 ⇒ 必须恰好 J2/J5/J6 三处不符；②喂整块 v1 原句 ⇒ 必须报出 ≥3 处不符。

**未改** `app/src/core/memory/**`：三处缺陷全部落在「清单/报告措辞」，实现本身读数全绿（见 §四），改 src 无依据。

## 三、未改 v1 清单文件的原因（**这条必须记账方接手**）

- `_tmp/partial-11/criteria-frozen.md`（18 行／2217 B／`sha16 8de16d4529cddc3b`）**不在本单写域**（写域只到 `_tmp/p11-fix/**`）⇒ 该文件**逐字未动**，修复后复测 `sha16` 仍为 `8de16d4529cddc3b`。
- 同一原因：`app/reports/impl-partial-11.md` §一 的 J2 `P2／P2b` 与 J7 归口错误也**未改**。本件与 v2 为对齐后的权威口径，**不声称**那两件已被修好。
- `criteria-frozen-v2.md` §三 已给出逐字可粘的 4 行替换补丁；采用与否由 `_tmp/partial-11/` 的所有者／记账单决定。

## 四、命令与退出码（全部在最终改动**之后**；末尾读数逐字）

| # | 命令 | exit | 末尾读数 |
|---|---|---|---|
| 1 | `"$n" 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json` | **0** | 无输出；`consolidation-priority.js` 3566 B／`37e710fea26230da`（未变） |
| 2 | `"$n" app/selfcheck/check-partial-11.mjs` | **0** | `断言 29/29 通过`（改前 25/25）；`负控制报错文本种类=7/7`；`判据↔标签 J1=P1 J2=P2,NC6,NC7 J3=P3 J4=P4,NC1,NC2 J5=P5,NC3,NC4,NC5,NC6,NC7 J6=NC8,NC9 J7=P6` |
| 3 | `"$n" _tmp/p11-fix/check-alignment.mjs` | **0** | `对齐版不符=0`；`负控①（只改回 v1 三格）不符=3：J2/J5/J6`；`负控②（v1 原句整块）不符=7`；`ALIGN-PASS` |
| 4 | `"$n" app/selfcheck/check-code-health.mjs` | **0** | `⑥ 写入口恰 5 条 条数=5;期望=5`；`文件=377;函数=867;写入口=5`；负控制 7 项全「有效」 |
| 5 | `"$n" app/selfcheck/check-dist-sync.mjs` | **0** | `源 .ts=377;dist .js=377;.d.ts=377;.js.map=377`；`一一对应=true` |

## 五、指纹（`sha256_16`＝前 16 位十六进制，本单实测）

| 文件 | 行 | 字节 | `sha256_16` | 性质 |
|---|---|---|---|---|
| `_tmp/p11-fix/criteria-frozen-v2.md` | 53 | 5649 | `7826cb7dcbca4162` | 新（对齐版清单） |
| `app/selfcheck/check-partial-11.mjs` | 132 | 8668 | `77c2fefff7536ae7` | 改（+24 行 M 系列） |
| `_tmp/p11-fix/check-alignment.mjs` | 83 | 4455 | `1602add0772422c3` | 新（交叉核） |
| `app/src/core/memory/consolidation-priority.ts` | 60 | 3852 | `c38d0334a34ca874` | **未改**（与 impl 自报一致） |
| `app/dist/core/memory/consolidation-priority.js` | 58 | 3566 | `37e710fea26230da` | **未改**（与 impl 自报一致） |
| `_tmp/partial-11/criteria-frozen.md`（v1） | 18 | 2217 | `8de16d4529cddc3b` | **未改**（写域外） |

## 六、未决／如实记（不写成已通过）

1. **v1 清单与 `impl-partial-11.md` 的错句仍在盘上**（写域外）。本条只保证「对齐版存在、且清单↔实际一致被机检」，**不声称**缺陷文件已改。
2. **未跑总闸（178 项）**：属全量、会与他人并行产物交互；本单只跑上表 5 条定向命令，**不声称总闸读数**。
3. `M4` 用「本脚本源码含写盘符号正则、`check-code-health` 不含」来核归口，是对**件级归属**的字符串级判断，不是语义证明；若日后有人把该检查搬进 `check-code-health`，`M4` 会转红（这是预期的）。
4. `check-alignment.mjs` 依赖 `_tmp/p11-fix/**` 与脚本的 `CRITERIA_MANIFEST` 锚同时存在；`_tmp` 被清理后它无法运行（`check-partial-11.mjs` 自身不依赖 `_tmp`，不受影响）。
5. 断言数由 25 增至 29 是本单带来的**读数变化**，与实现读数无关；`M1–M4` 不触碰任何业务断言。
6. 本仓库无 `.git`：未用 git 拓扑作证据；「未改既有件」的依据是写域内实测指纹。
