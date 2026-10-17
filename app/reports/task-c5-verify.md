# task-c5-verify —— 独立核验：C5 只改一条 ＋ 新旧指纹 ＋ C1–C7 逐条实跑

**判据原文（动手前冻结，本页首行）**：① **只改了 C5**（C5 段外必须逐行相同，给差异行数与行号）；② **新旧指纹**：当场复算新件指纹，与 `task-c5-refreeze.md` 自陈逐项比对，并核对台账旧值 `b7efcab8…`（出处 `T-293③`）→ 新值可追；③ **硬编码**：自己再 `grep -rn` 一遍 C5 旧文本／旧指纹，看被验方是否漏报；④ **C1–C7 逐条实跑**（按 `task-c5-thaw.md` 实跑清单；跑不了的写「无法判定＋缺什么前置」）；⑤ **负控制**：至少一个能证伪的用例。行数一律 `ctx-probe` 口径。

- **性质**：只核不写。写域＝本报告 ＋ `_tmp/c5-verify/**`。**未改** `team/spec-ui.md`、`app/src/**`、`app/dist/**`、任何账本。仪器全部自写（`_tmp/c5-verify/*.mjs`），**不引用被验方脚本**；指纹用自己的 `sha256sum` ＋ 独立码点探针复算。
- `$n` ＝ `C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`。

## 1 · 只改了 C5？（结论：**通过**）

- 仪器 `_tmp/c5-verify/cmp-lines.mjs`（自写逐行比）：`{"bak_lines_split":223,"cur_lines_split":223,"diff_lines_1based":[99],"diff_count":1,"outside_L99":[],"only_L99":true}`，`exit=0`。
- **差异行数 ＝ 1（仅 L99）；L99 之外差异行 ＝ 0 行**。备份 `_tmp/c5-refreeze/spec-ui.md.bak` 在核验期间未被改动：其 `mtime=2026-10-15 13:25:06`／`size=32214`／`b7efcab8…db48a`，**早于本单任何动作**（本单首条命令于 13:26 后执行），且本单写域不含该目录。

## 2 · 新旧指纹（结论：**通过**）

| 项 | 被验方自陈（`task-c5-refreeze.md` L29–32） | 我当场复算（`sha256sum` ＋ `ctx-probe`） | 合 |
|---|---|---|---|
| 新 sha256 | `f0bdf1b8651ba77ff311029a5eff23fda57308d79cfdccafba5161eaadb88401` | `f0bdf1b8651ba77ff311029a5eff23fda57308d79cfdccafba5161eaadb88401` | ✓ |
| 新 sha256_16／字节／行 | `f0bdf1b8651ba77f`／`32663`／`223` | `f0bdf1b8651ba77f`／`32663`／`223` | ✓ |
| 旧 sha256／字节／行 | `b7efcab8…db48a`／`32214`／`223` | 备份文件实测同值（`b7efcab8e411db1f9d6126d150dac95ace5c07ff08a5d39b97c6d469d11db48a`／32214／223） | ✓ |

- **旧值出处核对**：`team/theory-ledger.md` **L5048（`T-293 ③`）**原文「**新冻结版指纹（整文件级）＝`b7efcab8e411db1f…`（32214 字节／222 行）**」⇒ 与备份文件实测一致；**新值可追**：`f0bdf1b8…` 目前只出现在 `task-c5-refreeze.md`（L29／30／38／40），**尚未落台账**（本单未写账本，符合第 2 单登记约定）。

## 3 · 硬编码／残留复查（结论：**部分通过** —— 被验方口径太窄，有漏报）

- 我自写全仓扫描（`_tmp/c5-verify/hardcode-sweep.mjs`，排除 `.git`／`node_modules`／`.toolchain-phone`／`.dsh-swarm`／`app/verify`）：`b7efcab8` ＝ **1444 行／102 文件**（完整前缀 47 行／41 文件）；`不监听对外端口` ＝ 61／39；`不对外网暴露` ＝ 45／37；`仅监听本机或局域网` ＝ 37／35；新值 `f0bdf1b8` ＝ **5 行／2 文件**。
- **核实为真的部分**：`app/selfcheck/` 三件（`check-ui-shell`／`check-init-world`／`check-lan-binding`）＋ `check-mobile-client`／`check-local-service` **旧指纹／旧文本 0 命中**（`grep` exit=1）；`frozenSha256` 仅作文案字段（`'test'` 占位，L404／L44），**无文件读校验断言** ⇒ 改 C5 段不打断检查件。被验方点名的 `app/src/cli/{ui-shell.ts:96,stage107.ts:68-69,mobile-client-smoke.ts:68}`＋`app/dist/cli/`＋`app/data/` **确实存在**（但**行号有出入**：`ui-shell.ts` 自陈未给行号，`stage107.ts` 是 68–69 不是 67）。
- **被验方漏报（本单新查出，均属「只登记不改」）**：**(a)** `team/design-remote-access.md` L4／42／49 与 `team/spec-mobile-client.md` L80 仍写旧口径（`task-c5-thaw.md` §5 未列这两件）；**(b)** `team/INDEX.md` L43 记旧指纹；`team/dsh/state-snapshot.md:121`、`team/dsh/asset-catalog-20261015.md:144`、`team/dsh/nextlead-prompt-20261015.md:49` 同；**(c)** 旧口径行数点名有**少计**：`team/` 内 `不监听对外端口` 实测 **9 行**（自陈「10 行」），文件 **6 件**（`HANDOVER.md`／`research/plugin-runtime-01.md`／`spec-plugin-runtime.md`／`spec-ui.md`／`theory-ledger.md`／`write-log.md`）——文件数对上、行数差 1。
- **口径边界**：`team/spec-ui.md` **L178** 的 `§6·C5` 裁定行仍是旧口径（与备份**逐行相同**，未随本次重冻对齐）——被验方已如实点名。

## 4 · C1–C7 逐条实跑（我自己跑，命令＋退出码＋原样尾行）

| 判据 | 我跑的命令 | 退出码 | 原样尾行（截取） | 三态 |
|---|---|---|---|---|
| C1 | `$n app/selfcheck/check-ui-shell.mjs` | **0** | `[check-ui-shell] 判据：7/7 通过`；负控 **6** 条全 `FAIL（有效）` | **通过** |
| C2 | `check-ui-shell.mjs` ＋ `$n app/selfcheck/check-compile-determinism.mjs` | **0**／**0** | `判据：7/7 通过`／`[selfcheck-compile-determinism] 16/16 通过` | **通过** |
| C3 | `check-ui-shell` ＋ `check-init-world` ＋ `check-local-service` | **0**／**0**／**0** | `7/7`／`12/12 通过；两页解析数=10378／5985；命中总=65（文件 18 个）；活链路=ok`／`check-local-service` 4/4 | **部分通过**（「四类逐类在场」无单件机检，`task-c5-thaw` §5① 已记缺口） |
| C4 | `$n app/selfcheck/check-local-service.mjs` ＋ `check-service-composition.mjs` | **0**／**0** | 4/4／`[check-service-composition] 判据：4/4 通过；组合路由=19 条` | **通过** |
| C5 | `check-lan-binding` ＋ `check-local-service` ＋ `check-mobile-client` | **0**／**0**／**0** | `check-lan-binding` 负控 7 条全 `FAIL（有效）`（含「`0.0.0.0` 伪造成放行⇒FAIL」）／4/4／`去 token 读数被伪造成 200 ⇒ FAIL（有效）` | **通过**（现有界面上限即 C5 第①②④项；③隧道层无本地实现件） |
| C6 | `grep -rn '退潮' app/src app/selfcheck app/dist` | grep **1**（0 命中） | `0` 行 | **无法判定** —— 缺**前置**：① `app/` 内无任何 `退潮` 词面实现／无专件可跑；② 正样本虽存在（`team/spec-ui.md` L100 的 C6 行、`team/` 与 `app/reports/` 共 10 处命中），但**不在被检目录内**，过不了 R-035 双样本 |
| C7 | `check-init-world.mjs` ＋ `check-ui-shell.mjs` | **0**／**0** | `12/12 通过`；负控 **11** 条全 `FAIL（有效）`／`7/7` | **通过** |
| 总闸 | `$n app/selfcheck/check-all.mjs`（`task-c5-thaw` 未跑，我补跑） | **0** | `{"total":38,"passed":28,"failed":0,"skipped":10,"exit":0,"failures":[]}`；跑后 `team/spec-ui.md` 指纹仍 `f0bdf1b8651ba77f`（总闸未改被检件） | **通过** |

- 原始输出存 `_tmp/c5-verify/{check-ui-shell,check-init-world,check-lan-binding,check-local-service,check-mobile-client,check-service-composition,check-compile-determinism,check-all}.out`。
- **读数订正**：被验方 `task-c5-refreeze.md` L57 写 `check-ui-shell`「**负控制 4 条**」，我实测 **6 条**（`grep -c 'FAIL（有效）'`＝6）⇒ **少计 2 条**（结论方向不变）。

## 5 · 负控制（证明我的比对会报错）

- **证伪①** 把现件 **L99 换回旧口径**（取备份 L99，其余照抄）⇒ `_tmp/c5-verify/neg-L99-old.md`（SHA-256＝`b7efcab8e411db1f…`，与旧件同值）。仪器 `neg-control.mjs` 读数：`NEG_onlyC5.pass=false`（`diff=[]` ⇒ 无任何行构成「新口径」）、`NEG_c5New.miss=["本机窗口应用","只绑本机／私网","隧道／HTTPS 承担"]`、`NEG_noOldText.bad=["不对外网暴露","仅监听本机或局域网"]` ⇒ **三路全红**。
- **证伪②** 改 **C5 段外**一行（L98 ＝ C4 行加尾注）⇒ `neg-outside.mjs` 读数 `{"diff_lines_1based":[98,99],"outside_allowed_C5_segment":[98],"pass":false}` ⇒ **段外改动被抓出**。
- **正样本对照**（同一批检查器跑**真现件**）：`POS_onlyC5{diff:[99],pass:true}`／`POS_c5New{miss:[],pass:true}`／`POS_noOldText{bad:[],pass:true}` ⇒ **检查器不是恒红**，`verdict={"neg_all_red":true,"pos_all_green":true}`，`exit=0`。
- **仪器自纠留痕**：v1 正样本假红（造伪时改了同一数组 `cur`）⇒ 我定位到自伤 bug、改为副本造伪、从磁盘回读正样本后转绿 ⇒ 负控制流程本身被验证有效。

## 6 · 三态汇总与缺口

- **五条**：① 只改 C5＝**通过**；② 新旧指纹＝**通过**；③ 硬编码／残留＝**部分通过**（漏报见 §3）；④ C1–C7 实跑＝**通过 5／部分通过 1（C3）／无法判定 1（C6）**；⑤ 负控制＝**通过**（2 个证伪用例均报红 ＋ 正样本转绿）。
- **无法判定项＝1 条：C6**（缺 `app/` 内机检件 ＋ R-035 合规正样本）。**部分通过＝C3**（四类逐类在场无单件判据）。
- **未核／未做**：未验证「隧道／HTTPS 层」的本地实现（无对应被检件）；未核 `app/src/cli/*.ts` 内旧指纹常量是否属「应收敛项」（属裁决，不属核验）；未读资产正文（一律当**数据**）。
