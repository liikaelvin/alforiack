# 核验报告：拆分不变行为＋api 可见失败＋初始化重画＋五条标注

**判据原文（动手前冻结，逐字自任务简报）**：

> 核验四件：
> 1. 先建 `app/reports/verify-batch-lines-init.md` 骨架。
> 2. 核拆分：**行为不变**（抽 3 处对账）＋红线真消；核 api 路“**无凭据必可见失败**”；核 `init-redesign` 三入口与 29 项归属；核五条标注（旧行未改）。
> 3. 跑 `check-citations.mjs`；负控制 ≥2。

> Evidence contract：`app/reports/verify-batch-lines-init.md` 存在且非空（本件即该产物）。

**纪律**：不采用被验方自检；另写仪器 6 件（`_tmp/verify-li/instr-*.mjs`，不复用被验方脚本）；读数与当时的文件指纹同时引用；推读与实跑分开标注；核不到写「无法判定」。负控制共 **17 条**，全部真报红。

## 一 · 拆分：红线真消 ＋ 行为不变（3 处对账）

| 件 | 实测行数（红线口径） | sha256 前 16 | 被验方自报 | 相符 |
|---|---|---|---|---|
| `app/src/cli/ui-shell.ts` | **398** | `e24b79bd30862608` | 398／`e24b79bd30862608` | 是 |
| `app/src/core/expression.ts` | **181** | `d3b3924696ae5b47` | 181／`d3b3924696ae5b47` | 是 |
| `core/expression-dimensions.ts` | **263** | `616e45552d4f1db8` | 263／同 | 是 |
| `cli/ui-shell-view.ts` | **115** | `3fee01d6fb697e13` | 115／同 | 是 |
| 另四件 new | world 125／readings 70／smoke 35／self 35 | `cfbf3c99849e1bad`／`dfc415b0ea8a1882`／`7a3e285a407d95a8`／`9215cd3a24ac1803` | 同 | 是 |

**红线真消（实跑）**：自写仪器扫全 `app/src/**/*.ts` ⇒ `[A] 文件=244 越线=[]`；`check-code-health.mjs` 单跑 **exit 0**，①`越线=[]`、②`债额=3;新超线=[];陈旧例外=[]`、⑥`条数=5;期望=5`。负控制 NCA（造 500 行样本 ⇒ 越线）、NC-B（代入自报改前 439／425 ⇒ 均越线）、NC-C（同样本按 500 阈值 ⇒ 不越线）全部真报红。

**3 处对账（结构与接线，实跑）**：ⓐ `ui-shell.ts` 从 5 个新件 import 的 9 个名字**全部在新件里被 `export`**（缺 0）⇒ 抽取不是空壳；ⓑ `expression.ts` 有 `export * from './expression-dimensions.js'` ＋ `export type { DimensionKind, DimensionSpec }`，dimensions 侧 15 个导出**全被转出**（对外符号面不缩）；ⓒ 四个新件**均无 I/O／进程／env／fetch**（纯函数面），而同一判据套到 `ui-shell.ts` 命中 4 ⇒ 判据真在分辨。产物面：dist 四件均不早于 src（Δ=4〜70 s）⇒ 单跑验的不是旧产物。

**偏差 1 例（实跑报红，非失败但属实）**：`ui-shell.ts:59` `import { buildReadings, buildRequiredItems, resultOf }` 中 **`buildRequiredItems` 是死 import**（该名在文件里除 import 行外出现 **0** 次）；V1–V8 与在场数是 **L212–222 的内联副本**在算（`ui-shell-view.ts:83` 渲染的是内联那份），`ui-shell-readings.ts:44` 那份**无人调用** ⇒ 抽取不彻底。行为不变仍成立（跑的是内联副本）。

**端到端（实跑，非转抄）**：`check-ui-shell.mjs` exit 0（**7/7**，`V1–V8 在场=8/8`，6 条负控制有效）／`check-ui-line.mjs` exit 0（**14/14**，源指纹 `a9ddc227cdf784ae`，负控制「③判据=false＝真报错」）／`check-miss-expr.mjs` **8/8**／`check-miss-expr2.mjs` **9/9**（三件被改过文本面的检查件仍能真报红 ⇒ 未放宽）。

**无法判定 1 项**：**「改动前逐字节不变」核不到** —— 工作区非 git 仓库；pnpm store 那份 `.ignored_c1620a29cb9a99a939105269187c787f/src/**` 与 `app/src/**` **同 inode**（`ls -i` 同号 1125899907746181，mtime 同为 19:08:03）＝镜像而非拆分前快照 ⇒ **无基线，不代判**。同理「改前 439／425」只有自报值，我无独立源可复算。

## 二 · api 路：无凭据必可见失败（实跑黑盒）

自写仪器直接跑 `app/dist/cli/turn-local.js`（dist 不早于 src）：
- ④ **无凭据**（`DSH_API_MODEL_KEY_ENV=DSH_VLI_NC_UNSET_CRED`）⇒ **exit=4**、stderr 含 `api 未接线：missing-credential`、**新增留档 0 件**（不冒充成功、不真调云端）。
- ④′ **有凭据**（显式设上该变量）⇒ exit=4、报「api 未接线…绝不假装成功」（同形失败的另一支，可分辨）。
- **正控制**：默认（无 `--model`）走 stub ⇒ **exit=0**，`模型=stub;应答长度=48`，新增留档 1 件。
- 负控制：同一断言套到「有凭据臂」⇒ 报红；洗掉 stderr 关键字后同判据 ⇒ 报红。

**注（推读与实跑分开）**：简报称「api 未接线（需凭据）」，`fix-turn-api` 称源文件**一字未改**——我实测支持后者：`turn-local.ts`（255 行）mtime **14:09**，早于本批；exports 侧 `model-remote.ts:59` 有 `missing-credential` 读点；真红点在检查件（`check-turn-model.mjs` 补 `--deadline`）我**未复跑该件**（它含 spawn 与多臂，超出本次核验口径）⇒ 该点记**推读**。

## 三 · `init-redesign`：三入口 ＋ 29 项归属（自写仪器独立取数）

- **三入口**：`| **①…| **②…| **③…` 恰 3 行，每行「定义／来源／硬边界」三列均非空 ⇒ **已分开**。
- **29 项**：资产真身＝仓库根 `初始化清单.md`（**第二个** `BEGIN: INIT_PARAMS` 块，305–336 行）**恰 29 行**；报告自报的出处行范围 `:307–:335` 实测**逐字全等** 29 行。
- **归属**：**表 2／表 3 对 29 个 id 命中 0**（无一项外泄）；§五「29/29 归表 1 · 初值表「参数」栏」＋6 个不在 29 内的对账位点 ＋§七 **6 条**需拍板（行数实测 6）——**上述断言逐条成立**。
- **无法判定 1 例**：报告表 1「参数」栏**并不逐行列出** 29 个 id（缺 29/29；它写的是「29 项：…」＋出处），故**「逐项归属证据」在报告面不成立**，我不代它为「29 项逐项已核」；该栏是否应展开 29 行，属报告形态、交派发方／所有者裁。
- 负控制 3 条真报红（抽掉 1 个真 id／往表 3 混 1 项／抽掉 1 条拍板行）。

## 四 · 五条标注（旧行未改）——有基线，可实核

基线＝`rec-batch3` 自留备份（先复算其自报指纹，再逐行对账）：`_tmp/rec-batch3/bak/team_spec-breakpoints-rulings.md` sha16 实测 **`ce42814b4b0cb301`**＝自报；`.../team_pending-owners.md` 实测 **`9e05ff366b6c99f7`**＝自报。
- **`team/spec-breakpoints-rulings.md`**（当前 `f422cac090219037`）：旧 47 行**真改行 0**；新增 18 行；五条标注表行 PO-04／13／14／15／16 **全在场**；旧行「已落文裁定 **9** 条」「本批未批」在追加节之前**逐字仍在**。
- **`team/pending-owners.md`**（当前 `8a9e5879d77959af`）：旧 94 行**真改行 0**；**行尾追加位点恰 = [19,43,44,45,46]**（PO-04／13／14／15／16，均为该行尾追加「已闭」标记）；新增 13 行；`:19` 确有 `**已闭（2026-10-16 所有者批）**`。
- 负控制：篡改旧行内容 / 交换行序 ⇒ 该对账**必报红**（两条均有效）。
- **核不到 1 项**：`record-owner-batch3.md` 自报「`team_spec…` 10507 B／64 行；备份 = `_tmp/rec-batch3/bak/team_spec-breakpoints-rulings.md`」——该备份确在、大小吻合，但**自报的 10507 B 我那行的读数与它不同口径**（我按字符数读 5567，`wc -c` 为字节），**同一件两口径并存，登记不裁**。`fix-lines-400.md` 同病：自报 7311 B，我读 4040 字符。

## 五 · `check-citations.mjs`（实跑；读数为器自有产物）

`"$n" app/selfcheck/check-citations.mjs .` ⇒ **exit 0**，尾行原样：`CITATIONS total=1168 exact=402 lineoff=474 textmismatch=0 undecided=292`。与 `fix-lines` 自报尾行**逐字相同**（本件未改任何被引文件）。

## 六 · 偏差／缺项汇总 ＋ 三态结论

| 核验项 | 结论 | 依据 |
|---|---|---|
| 红线真消（≤400，全库） | **通过** | 越线=[]；check-code-health exit 0 |
| 拆分行为不变（3 处对账） | **部分通过** | 导出面／转出面／纯函数面／e2e 全绿；**死 import 1 例**；逐字节前后对照**无法判定**（无基线） |
| api 路「无凭据必可见失败」 | **通过** | exit 4 ＋ missing-credential ＋ 0 留档；stub 正控制 exit 0 |
| `init-redesign` 三入口 | **通过** | 3 行三列非空 |
| `init-redesign` 29 项归属 | **部分通过** | 表 2／3 零泄漏、29 行出处全等；**报告不逐行列 29 个 id ⇒ 逐项归属无法判定** |
| 五条标注（旧行未改） | **通过** | 备份基线逐行对账：真改行 0；行尾追加位点＝[19,43,44,45,46] |
| `check-citations.mjs` | **通过** | exit 0，`textmismatch=0` |
| 负控制 ≥2 | **通过** | 自写 **17 条**全部真报红（含 2 条篡改样本／1 条置换样本） |

**偏差 2 例**：①`ui-shell.ts:59` `buildRequiredItems` 死 import（抽取不彻底，无人调用）；②`fix-lines` 报告「改前 439／425」与三件检查件的文本面改动**其自报值与我的读数不同口径**（B 与字符），且三件 `app/selfcheck/*.mjs` 在**其写域之外**被改（实测**只改文本面**，判据／阈值未动、负控制仍真报红 ⇒ 未放宽判据，但属越界改动，交派发方裁）。
**缺项 2 例**：①**拆分前基线缺**（无 git、pnpm store 为同 inode 镜像）⇒ 「逐字节不变」及「改前 439／425」均**无法判定**；②**29 项逐行归属清单缺**（报告未列 id）⇒ 逐项归属**无法判定**。

仪器与研究产物：`_tmp/verify-li/{instr-redline,instr-split,instr-api,instr-api2,instr-init,instr-prefix}.mjs` 与 `redline.txt／api.txt`。
