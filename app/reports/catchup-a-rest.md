# catchup-a-rest —— 处置补核 A 剩余 6 份「部分通过」

> 依据：`app/reports/verify-catchup-a.md`（只核不改）＋`app/reports/catchup-a-fix.md`（前 2 份已处置：`cli`／`diary2`）。
> 写域：`app/src/**`、`app/selfcheck/**`、本件、`_tmp/catchup-a-rest/**`。口径：能当场修的修，**不新增写入口、不放宽判据**。
> **未碰**：`app/src/**`（一字未改）、`app/dist/**`、`app/reports/impl-miss-*.md`、主表件、根资产。

## 1 · 逐份处置表（6 份）

| # | 件 | 差在哪（verify §1–§3） | 本单可修? | 做了什么 · 谁还欠 |
|---|---|---|---|---|
| 1 | `debug` | 三条锚在 `app/src` 行号、主表编号 0/3；无 16 位指纹 | **报告侧不可修**（写域不含 `impl-miss-debug.md`） | 本单未改；补主表编号（`design-code-master.md`／`gap-ui-surface.md` 的 U 系列）＋登记 16 位读数 ⇒ **报告主人／Lead** |
| 2 | `diary` | 自陈 `library.ts` `f44d1163` ≠ 现值 `9a74133a`；主表 `design-code-diary` 有 L199 行无编号 | **check 侧可修（已修）** | 补 C1「引文对齐」8 处（`check-miss-diary.mjs`），引用从此逐行机检；陈旧指纹＋主表编号不修 ⇒ **报告主人／Lead** |
| 3 | `diary3` | D7 引 `参数清单.md:354` 实句在 L678；且该件检查里同错（头注 L354／L654、D7 段注 L354）无判据 | **check 侧可修（已修）** | `check-miss-diary3.mjs` 行号改 **L378／L678**（实测两处 #75 行）＋补 C1 判据 14 处；报告 D7 仍写 L354 ⇒ **报告主人**回填 |
| 4 | `emo-aff` | `参数清单.md:170` 空行，实句在 L180；无 16 位指纹 | **check 侧可修（已修）** | 补 C1「引文对齐」8 处（`check-miss-emo-aff.mjs`）；报告错行＋缺指纹不修 ⇒ **报告主人** |
| 5 | `emo3` | 只指片报告、总表无编号 | **报告侧不可修** | 本单未改 ⇒ **主表维护（Lead）** 在 `design-code-master.md` 补行 |
| 6 | `emo4` | 「`日记系统.md` L247」所引实为 L555 概述句；`numeric/index.ts` 读数过期 | **报告侧不可修** | 本单未改；现值 **277 行／`a044eba4`**（见 §3）⇒ **报告主人**重取读数 |

## 2 · 本单改动（**补**与**替换**分开记；判据只加不减）

- `app/selfcheck/check-miss-diary3.mjs`（**替换** 2 处注释行的行号 ＋ **补** 3 行头注 ＋ **补** C1 判据 14 处；179→**208** 行；`sha256_16=cd5690e046e95811`）：
  头注 L354／L654 → **L378／L678**（实测：L354＝「65 全局种子」行、L654＝`编码权重 = min(...)` 代码块；#75 两行在 L378／L678），并新增 C1 把日记系统 L280／L281／L284／L285／L366／L367／L411／L692 ＋ 参数清单 L378／L678 逐行核；读不到资产 ⇒ FAIL（不静默跳过）。
- `app/selfcheck/check-miss-diary.mjs`（**补** C1 判据 8 处；166→**189** 行；`sha256_16=c903b0c53415a664`）：该件原先**零资产读取**，引文（L199／L202／L203／L244／L488／L508／L543）只是注释 ⇒ 现逐行机检。
- `app/selfcheck/check-miss-emo-aff.mjs`（**补** `readFileSync` 导入 ＋ C1 判据 8 处；222→**251** 行；`sha256_16=478842361f19fd21`）：同上，引文（L143／L145／L159／L160／L204／L205／L275）逐行机检。
- `debug`／`emo3`／`emo4` 三件的检查件**本单未改**：它们已有「引用逐行核」（`check-miss-emo3.mjs`／`check-miss-emo4.mjs`）或档内「原报引用逐行校准」（`check-miss-debug.mjs`），本单在其写域内未发现新的可修点。

## 3 · 实测读数（本单自取，`$n`＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`）

| 读数 | 值 | 与补核的关系 |
|---|---|---|
| `app/src/core/diary/library.ts` | `sha256_16=9a74133a122242db`／376 行 | `diary`（f44d1163）／`diary2`（ca864c21）自陈仍陈旧 ⇒ 只在报告侧能改 |
| `app/src/core/numeric/index.ts` | **277 行**／`sha256_16=a044eba400407766` | `emo4` 自陈 222→258／`836536a1` 已过期 |
| `参数清单.md` | L170 空行；L180 含「形状有了,判定的线还没有」；L354＝`65 全局种子`；**L378／L678 两行 #75 均含「合取…长期未重读」** | 证实 `diary3`（L354→L678）与 `emo-aff`（L170→L180）两条锚不回仍成立 |
| `日记系统.md` | L33 含「她什么时候**醒来**」；L247＝「情绪(写完的情感底色)」表行；L555＝`## 9.7 情感底色` | 证实 `emo4` 的 L247→L555 仍成立 |
| `impl-miss-debug.md` | 16 位指纹 0 个；但 3 条 **64 位 sha256 与现值逐字节相同**（`19c0ef9a…`／`79f0aaf1…`／`9bf79146…`） | 该件「核不到」是**格式**（未留 16 位读数），不是数值漂移 |
| 主表提及 | `design-code-master.md`／`design-code-pending-master.md`／`gap-ui-surface.md` 内 `impl-miss-debug`＋`impl-miss-emo3` 提及 **0** 次 | `debug`／`emo3` 无总表编号仍成立 |
| 写入口 | `WRITE_ACTIONS count=5`（`POST /init/archive`、`/init/compile`、`/init/confirm`、`/init/restart`、`/turn`） | 未新增写入口 |

**自验（命令 · 退出码 · 尾巴）**

1. `$n app/selfcheck/check-miss-diary3.mjs` → **0**：`PASS C1 引文对齐 … 14/14 对齐`；`failed=0`
2. `$n app/selfcheck/check-miss-diary.mjs` → **0**：`PASS C1 引文对齐 … 8/8 对齐`；`failed=0`
3. `$n app/selfcheck/check-miss-emo-aff.mjs` → **0**：`PASS C1 引文对齐 … 8/8 对齐`；`23/23 passed`
4. `$n app/selfcheck/check-all.mjs --filter miss-diary` → **0**：`"total":134,"passed":3,"failed":0`
5. `$n app/selfcheck/check-all.mjs --filter miss-diary3` 与 `--filter miss-emo-aff` → **0／0**：`"passed":1,"failed":0`（两件均真跑，未入 skipList）
6. **负控制**（影子树 `_tmp/catchup-a-rest/`，只在副本上变异，原树未动）：`nc/`（L378→L354）→ **1**，`FAIL C1 … 对不上：参数清单.md:354「封存判据」`；`ncd/`（L199→L198）→ **1**，`FAIL C1 … 日记系统.md:198`；`nce/`（L204→L203）→ **1**，`FAIL C1 … 感情更新机制.md:203`；未变异正样本 `nc0/` → **0**，`failed=0`
7. 资产缺失路径：影子树未放资产时 `C1` 报 `读不到资产：ENOENT` 并 `failed=1`（⇒ 不静默跳过）
8. `$n app/selfcheck/check-source-newer-than-dist.mjs` → **0**：`[src-newer] 源 .ts=293；stale=0；missing=0`／`PASS`
9. `$n _tmp/catchup-a/gate.mjs <root>` → **0**：`WRITE_ACTIONS count=5`
10. `test -s app/reports/catchup-a-rest.md` → **0**：本件在场非空

## 4 · 未决项（本单**不**当完成）

1. 6 份的报告级缺口（陈旧指纹、错行引文、缺 16 位读数、无总表编号）**一处未改**：`app/reports/impl-miss-*.md` 与主表件均不在本单写域。
2. 三件的 C1 都依赖根资产（`日记系统.md`／`参数清单.md`／`感情更新机制.md`）**行号稳定且可读**：资产增删行或读不到 ⇒ 变红（读数可查，不静默跳过）。

## 5 · 三行结论

1. 报告：`app/reports/catchup-a-rest.md`；指纹＝被改三件的 `sha256_16`：`check-miss-diary3.mjs` `cd5690e046e95811`（208 行）、`check-miss-diary.mjs` `c903b0c53415a664`（189 行）、`check-miss-emo-aff.mjs` `478842361f19fd21`（251 行）；本件自身哈希留核验方自算。
2. 修了 **3 份的 check 侧**（`diary`／`diary3`／`emo-aff`：错行号改正 ＋ 新引文对齐判据，三处负控制均真红）；**仍挂 6 份**的报告级缺口，0 份可整份关闭。
3. 归属：`debug`／`emo3` 的**总表编号**⇒ 主表维护（Lead）；`diary`／`diary3`／`emo-aff`／`emo4` 的**指纹与错行引文**⇒ 各报告主人；本单未越界代写。
