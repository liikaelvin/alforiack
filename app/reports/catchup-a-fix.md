# catchup-a-fix —— 处置补核 A：1 不通过＋7 部分通过

> 依据：`app/reports/verify-catchup-a.md`（只核不改的补核件）。本件只处置 A 组 8 份，**逐份给「差在哪／修不修／谁修」**。
> 写域：`app/src/**`、`app/selfcheck/**`、本件、`_tmp/catchup-a-fix/**`。**未碰**：`app/dist/**`、`app/reports/impl-miss-*.md`、根资产、`team/**`、`adapters/**`。
> 口径：**能当场修的修，不新增写入口、不放宽判据**；修不了的写「谁修」。本件**不自证**「无损失／无影响」——那属核验方。

## 1 · 逐份处置表（8 份）

| # | 件 | 补核 | 差在哪（引自 verify-catchup-a §1–§3） | 修不修 · 谁修 |
|---|---|---|---|---|
| 1 | `cli` | **不通过** | ①S3 锚不回：`team/spec-ui.md:31` 是空行，被引句实在 **L55**（同错还出现在 `app/src/cli/read-only-canvases.ts:6/41`、`app/dist/cli/read-only-canvases.js:25`）；②新债①：`check-miss-cli.mjs` F1a 条件为 `c.name === mod.CANVAS_NAMES[i]`（模块对自己），改名仍 `failed=0` | **②已修（本单）**：F1a 改为与登记件 `app/reports/impl-miss-cli.md` §2 记的 `CANVAS_NAMES` 字面量逐字比对＋读不到登记件即 FAIL。**①不修**：三处同错须 src＋dist 一起改并重建，`app/dist/**` 不在本单写域 ⇒ 归**同批「重建」单／`impl-miss-cli` 报告主人** |
| 2 | `debug` | 部分 | 三条都锚在 `app/src` 行号、**无主表编号（0/3）**；未给 16 位指纹 ⇒「未动数值」核不到 | 不修（要改 `app/reports/impl-miss-debug.md`，不在写域）⇒ **报告主人**：补主表编号＋登记源指纹 |
| 3 | `diary` | 部分 | 报告登记 `library.ts` 指纹 f44d1163，现值 **9a74133a**（陈旧）；主表 `design-code-diary` 有 L199 行但无编号 | 不修（报告数值＋主表件均不在写域）⇒ **报告主人＋主表维护（Lead）** |
| 4 | `diary2` | 部分 | 新债②：引文歪字「她什么时候**写**」应为「醒来」，且被写进 `check-miss-diary2.mjs:8` 注释；该件**无引文对齐判据**；另登记指纹 ca864c21 陈旧（现值 9a74133a） | **已修（本单）**：注释改逐字引文（L33 原文）＋新增「引文对齐」判据 6 处（L33／248／611／614／693／707，对齐源＝`日记系统.md`，不取被测文件字面量）。**陈旧指纹**不修 ⇒ 报告主人 |
| 5 | `diary3` | 部分 | D7 锚不回：`参数清单.md:354` 引「合取…」实句在 **L678**（L354 是「全局种子」行）；batch9:L54 已记、源报告未回填 | 不修（报告级；`参数清单.md` 是资产不可动）⇒ **报告主人**回填 L678 |
| 6 | `emo-aff` | 部分 | 条 1 锚不回：`参数清单.md:170` 是空行，实句在 **L180**；无指纹 | 不修（报告级）⇒ **报告主人**；该错行补核自陈「无判据覆盖」，是否加判据归 Lead |
| 7 | `emo3` | 部分 | 只指到片报告、**无总表编号**（主表 `design-code-*` 缺行） | 不修（主表＋报告均不在写域）⇒ **主表维护（Lead）** |
| 8 | `emo4` | 部分 | 「`日记系统.md` L247」所引实为 **L555** 概述句（该条自标「排除」）；`numeric/index.ts` 读数过期（记 222／836536a1，现值 **277／a044eba4**） | 不修（报告级读数）⇒ **报告主人**重取读数并标「排除」依据 |

## 2 · 本单改动（**补**与**替换**分开记）

- `app/selfcheck/check-miss-cli.mjs`（**替换** F1a 判据体 ＋ **补** 11 行；139→150 行；sha256_16 `627d4dbde20b317a`）：
  F1a 不再拿 `mod.CANVAS_NAMES` 自比，改从登记件 `app/reports/impl-miss-cli.md` 的 `CANVAS_NAMES = [...]` 字面量取期望名，逐字比对；读不到登记件 ⇒ FAIL。判据**收紧**（改名现在真红），未放宽。
- `app/selfcheck/check-miss-diary2.mjs`（**替换** 2 行注释 ＋ **补** 25 行；180→205 行；sha256_16 `f3c2176e9aa16c7a`）：
  ① 头注 L8 的歪字「她什么时候写」改为资产 L33 逐字「"一天"的边界由**墙上时刻**决定,不由"她什么时候醒来"决定」；② 新增判据「引文对齐 6 处」（照 `check-miss-diary5.mjs` 的 CITES 口径），`日记系统.md` 读不到 ⇒ FAIL（不静默跳过）。
- 未动：`app/src/**` 一字未改；`WRITE_ACTIONS` 未动（见 §3 读数）；无新路由、无新文件落在 `app/dist`。

## 3 · 自验（`$n`＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`）

| 命令（cwd＝`app` 或根，见列） | 退出码 | 尾巴 |
|---|---|---|
| `$n selfcheck/check-miss-cli.mjs`（cwd＝app） | **0** | `PASS F1a … 登记件=退出退潮归界面动作层／…`；`源指纹 sha256_16=b7e8a608769bc28e`；`failed=0` |
| `$n selfcheck/check-miss-diary2.mjs`（cwd＝app） | **0** | `PASS 引文对齐 … 全部对齐（L33／L248／L611／L614／L693／L707）`；`failed=0` |
| `$n selfcheck/check-all.mjs --filter miss-cli` | **0** | `{"total":129,"passed":2,"failed":0,"skipped":127,…}`（未入 skipList ⇒ 真跑） |
| `$n selfcheck/check-all.mjs --filter miss-diary2` | **0** | `{"total":129,"passed":1,"failed":0,…}` |
| **负控制 A**（影子树改名）：`$n _tmp/catchup-a-fix/nc/selfcheck/check-miss-cli.mjs` | **1** | `FAIL F1a … 名字=退出退潮归界面层…／登记件=退出退潮归界面动作层…`；`failed=2` ⇒ 改名现在**真红** |
| **负控制 B**（影子树把 L33 引文改指 L55）：`$n _tmp/catchup-a-fix/nc/selfcheck/check-miss-diary2.mjs` | **1** | `FAIL 引文对齐 … 对不上：L55` ⇒ 歪引现在**真红** |
| 影子树正样本（未变异）：同上两件（`_tmp/catchup-a-fix/nc0/`） | **0／0** | `failed=0` 两件 ⇒ 影子树保真，负控制读数可信 |
| `$n _tmp/catchup-a-fix/gate.mjs`（根，cwd＝根） | **0** | `WRITE_ACTIONS count=5` ⇒ 未新增写入口 |
| `test -s app/reports/catchup-a-fix.md` | **0** | 本件在场非空 |

影子树＝`_tmp/catchup-a-fix/nc/`（`selfcheck`／`reports`／`dist`／`src` 副本 ＋ `node_modules` 目录联接），负控制只在**副本**上做，原树未动。

## 4 · 未决项与风险

1. `cli` 的 S3 锚（`spec-ui.md` L31→L55）**仍错在 3 处**（src:6/41、dist:25、报告:16）：需 src 改＋`tsc` 重建，dist 不在本单写域 ⇒ 交「重建」单或报告主人。**本单未改**，故 `read-only-canvases.ts` 源指纹仍 `b7e8a608`。
2. `check-miss-cli.mjs` 新 F1a **依赖 `app/reports/impl-miss-cli.md` 里 `CANVAS_NAMES = [...]` 那行字面量**；若该报告被重写删掉这行，判据会 FAIL（有读数可查，不静默）。
3. ③ 陈旧指纹／读数（`diary`／`diary2`／`emo4`）与 ④ 主表编号（`debug`／`emo3`）**均未修**：写域不含 `app/reports/impl-miss-*.md` 与主表件，属报告主人／Lead。
4. `check-ts-refs`／`check-code-health` 两件红（`ui-api-mobile.ts` 426 行、`registry.ts` 408 行、`spec-ui-answers.md:68` BARE 引用）**不在本单范围**，本单未碰。

## 5 · 三行结论

1. 报告：`app/reports/catchup-a-fix.md`；指纹＝被改两件 `check-miss-cli.mjs` sha256_16 `627d4dbde20b317a`（150 行）、`check-miss-diary2.mjs` sha256_16 `f3c2176e9aa16c7a`（205 行）；本件自身哈希留给核验方自算。
2. 修了 **2 份**：`cli`（F1a 名字判据自比 → 对登记件逐字比，负控制真红）、`diary2`（歪字注释改正＋新增引文对齐 6 处判据，负控制真红）。
3. 仍待处置 **6 份**（`debug`／`diary`／`diary3`／`emo-aff`／`emo3`／`emo4`，全属报告级数值与主表编号）＋`cli` 的 S3 锚 1 处（须随 src＋dist 重建同改）。
