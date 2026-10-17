# 核验：未见211 第八批（world4 / mem4 / safety4 / params3）

判据原文（动笔前冻结，逐字引自任务简报）：
> 核验第八批四件：抽 ≥6 条回查（引用逐字为重点）；核未动数值/未新增写入口/断言真报错/不重复；自己跑 `check-all`；负控制 ≥2。

核验者：verifier（独立复核，不采用被验方自检结论；仪器自写，见 `_tmp/verify-miss8/`）。
工作区根：`C:\Users\lenovo\Documents\deepseek-harness\default-workspace`；Node＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`。
被检窗口（mtime 实测）：本批四件的源文件落于 **17:02–17:07**；报告落于 17:05–17:09。

## 0 · 三态结论

**部分通过**。四条主判据（抽样逐字／未动数值／写入口仍 5／断言真报错／不重复／check-all 自跑／负控制）中：
- **通过**：未动数值、未新增写入口、断言真报错（我方负控制 5/5 真报错）、check-all 自跑 93/77/0/16 退出码 0、负控制 5 条（≥2）。
- **部分通过（有偏差）**：引用逐字回查 19 条中 **18 条逐字命中，1 类不逐字**（见 §3 偏差 1）；不重复检查中 **1 例疑似同题重叠**（偏差 4）。
- **无法判定（未核）**：`app/dist/**` 产物内容新旧（只核了名字一一对应）；各桶「只追加未删」无基线可比（工作区非 git 仓库，改用 mtime 旁证）；`check-code-health.mjs` **未跑**（它写 `app/data/code-health.json`，出我写域 ⇒ 写入口计数改用我自解析 `ui-api.ts` 复核）。

## 1 · 被检物与指纹（核验者自算）

| 件 | 我算 sha256 / 16 | 我算字节 | 被验方自称 | 判 |
|---|---|---|---|---|
| `app/reports/impl-miss-world4.md` | `ea014a1bff44177953aaf725476ded9777e6da0aa9bb3484d384d96ed74ccba2` | 12223 | 同值 | 一致 |
| `app/reports/impl-miss-mem4.md` | `bb00fd8b5b23efff…`（全值 `bb00fd8b5b23efff5228cfbe7b3f9999a22de6ec1d18128f3813341060081e7d`） | 13756 | `bb00fd8b5b23efff` | 一致 |
| `app/reports/impl-miss-params3.md` | `16dbba36d865eb3fbc9f2bc21cd7502f5885d316799f52671c8c21bd602dfe19` | 7657 | 7657 B | 一致 |
| `app/reports/impl-miss-safety4.md` | `b5ea4e793345da57a1209dece7adda4b3f953a78318303a070d08c4492d44ec4` | 17509 | SEAL 行 | **SEAL 复算通过**：删 SEAL 行后全文 sha256＝`c005f161cddb0270693ccbe93321d2ddaf1933c8a2790c67c6bd1308278794df`（自称同值） |
| `app/reports/rebuild-gate4.md`（前置单） | SEAL 复算＝`9902c27d20ab063fbcc15fec2a902ce4fc1e7edf96b7c35264b761d2372a30d3`，输入 **2936 B** | 3060 | 同值／2936 B | 一致 |

产物指纹（我方自算，全 16 处与自称一致 ⇒ 0 处指纹不符）：
- world4 三件：`percept-outputs.ts` 84 行 `3b7c5eb33d7549db`／`state-classes.ts` 75 行 `0454c4cbd16240ab`／`stateless-read.ts` 70 行 `bc7cdb551bb2b1b8`；`world/index.ts` 113 行 `2ddebdabfcf24ae0`。
- mem4：`sleep-consolidation.ts` 7366 B `4aa6889191510283`／`proactive-forgetting.ts` 6632 B `60eae308f672a662`／`injection-bridge.ts` 5847 B `70a2351046858684`／`memory/index.ts` 3703 B `7ff1c40ee6ce6225`／`check-miss-mem4.mjs` 19485 B `5a364d53f90af2cd`。
- params3：`param-variable-tables.ts` 111 行 `a341cd0d02de07ef`。
- safety4：`direct-write-prohibitions.ts` 98 行 `6537cf8610083dc1…e9ab80`／`user-write-channel.ts` 108 行 `b623783e41e967a4…f59bd19`／`write-path-coverage.ts` 76 行 `7d35b8d18c032614…4c5d6123`／`protection/index.ts` 149 行 `e951131f2dfd1e91…c29c3a59f`／`protection/registry.ts` 326 行 `73f8f7f15a35312e…48390c`／`check-miss-safety4.mjs` 149 行 `13c57b759d5dcc0a…3953cfa0`（全值比对一致）。

## 2 · 抽样回查（19 条，≥6）：我方仪器 `_tmp/verify-miss8/v-quotes.mjs`（自写；读资产文件那一行，做逐字子串判）

读数：`[v-quotes] 抽 19 条 过=18 不过=1`（原始 `_tmp/verify-miss8/q.log`、`PC-quotes.log`）。
逐字命中（18）：`世界系统.md:107/120/122/241/264`、`记忆系统.md:384/387/388/345/430`、`人格原型库.md:472`、`变量定义.md:1141/818`、`刺激与接口.md:138/140`、`世界系统.md:663/668`、`理论总纲.md:451`。
不命中（1）：`刺激与接口.md:144` —— 报告写「**情绪值** ｜ 次元壁:"情绪不能被直接写入"」，资产该行实为 `| 一 | **情绪值** | 次元壁:"情绪不能被直接写入" |`（见偏差 1）。
说明：报告为保 markdown 表格把 `|` 转义成 `\|`（如 world4 的 L120／L122 引用），我方比较前把两侧 `\|` 归一为 `|`，**不改其它字符**；此归一不掩盖正文差异（偏差 1 即在归一后仍不命中）。

## 3 · 偏差清单（共 5 类；逐条给读数）

1. **引用非逐字（引用类，1 类 4 行）**：`impl-miss-safety4.md` §一① 把 `刺激与接口.md` L144~L147 的四行改写成「目标 ｜ 依据」两列（去掉了 `| 一 |` 序号列、把 `|` 换成全角 `｜`），标题却写「依据（原样句，行号实测）」。内容无语义改动，但**不是逐字**。其余 18 条抽样均逐字。
2. **行数口径差 1（计数类，5 处）**：mem4 §0-2 表的「行数」用 `split('\n').length` 口径，比 `wc -l` 多 1（实测 `sleep-consolidation.ts` 142／自称 143、`proactive-forgetting.ts` 122／123、`injection-bridge.ts` 110／111、`memory/index.ts` 105／106、`check-miss-mem4.mjs` 318／319）。字节数与指纹全部一致 ⇒ 仅是口径差，非内容差。
3. **同名导出重复定义（命名类，1 处）**：`TableViolation` 在 `app/src/core/compile/param-variable-tables.ts:65`（`{where,why,source}`）与既有 `app/src/core/compile/table-invariants.ts:17`（`{id,check,why,source}`）**各定义一次**，形状不同。两件均未进 `core/compile/index.ts` 桶（params3 自称「`index.ts` 未改」）⇒ 无编译冲突（`tsc` 退 0），但同目录同名类型易误引。
4. **疑似与历批同题重叠（重复类，1 处，待所有者裁）**：world4 的 C 条（`世界系统.md:244/255/260/263/264`：游标＝缓存的一部分／感知层唯一的写／存放处＝缓存数据）与 **world2 的 C 条**（`世界系统.md:243/246/248/254`，含 L254「`cache_world_cursor`｜缓存数据(她这一侧)｜感知层读取时更新」，其报告已写「写者＝感知层，存放处＝缓存」）指向同一事实面，仅行号相邻不同、代码落点不同（`world-seq.ts` vs 新件 `stateless-read.ts`）。world4 §0 已声明不碰 `world-seq.ts`（mtime 旁证：本批未改该件）。是否算「与历批不重复」由所有者裁，我不替其定性。
5. **超行数约束（批次约束类，3 件）**：safety4 三件 98／108／76 行 > 派单「≤60 行」，`check-miss-safety4.mjs` 149 行同理；被验方已自陈挂账。属违反派单口径的事实，是否豁免由所有者裁。

## 4 · 未动数值 / 未新增写入口 / 断言真报错 / 不重复（逐项读数）

- **未动数值**：① 10 个新增 `.ts` 去注释后的数值记号全部可追溯到**行号引用／序号／节号（4.6、9.7）／名册基数（9 行、5 项）／下标 0·1**，未见取值类常量（读数见 `facts.log` §D；此项为推读，凭据是记号清单本身）。② 文件级旁证（`find -newermt` 实测）：**17:00 之后** `app/src`＋`app/data` 变动的 15 件＝本批四件自己的 **14 件**（world 3＋桶／memory 3＋桶／protection 3＋桶＋registry／compile 1）＋ `app/data/code-health.json`（17:09，他单跑 `check-code-health` 所写，非本批）；**16:46–16:50 的 7 件**（`core/numeric/**` 4 件、`core/diary/**` 2 件、`core/init/naming-gate.ts`）属**上一批**。⇒ 本批窗口内 `core/numeric/**`、`app/data/*.json` **一件未动**。
- **未新增写入口**：我方自解析 `app/src/adapters/ui-api.ts` 的 `WRITE_ACTIONS` 字面量 ⇒ **恰 5 条**（`POST /init/archive`、`/init/compile`、`/init/confirm`、`/init/restart`、`/turn`）；safety4 机检件自跑也报 `写入口=5 条(本单新增 0)`。
- **断言真报错**：见 §5 负控制（我方自建 5 条全红）+ 正控制 4 件全绿。
- **不重复**：10 个新增源文件名在所有历史 `app/reports/impl-miss-*.md` 中**只在本批四件报告里出现**（机检 grep，0 处历史占用）；资产行号交叉核：mem4（L384/L388/L345/L430）、params3（L472/L1123/L1141/L818）、safety4（L144/L145/L659/L682/L689/L723/L742/L449/L450）在相应历史批报告里**0 命中**；world4 见偏差 4。新增导出名 81 个中**80 个在 `app/src/**/*.ts` 内恰 1 处定义**，1 个重复即偏差 3。

## 5 · 负控制（我方另建仪器/沙盒，≥2）与正控制

脚本 `_tmp/verify-miss8/run-nc.sh`（沙盒副本注入，**不改被检文件本体**）：

| 编号 | 注入 | 期望 | 实测 |
|---|---|---|---|
| NC-A | 沙盒 `世界系统.md` 第 264 行整行换 `BREAK` | 我方抽样仪器必须报 FAIL | **exit=1**，该抽样 FAIL 行数=1 |
| NC-B | 沙盒 `percept-outputs.ts` 把 `percept_denied` 改名 | world4 机检件必须报错 | **exit=1**，`total=27 failed=4` |
| NC-C | 镜像沙盒清空 `刺激与接口.md:140` | safety4 机检件必须报错 | **exit=1**（资产指纹随之变为 `刺激与接口.md=99e13332`） |
| NC-D | 镜像沙盒删掉 `provisional: true` 行（符号表 9→8） | params3 机检件必须报错 | **exit=1**，`断言 3 条失败 1` |
| NC-E | 镜像沙盒清空 `记忆系统.md:388` | mem4 机检件必须报错 | **exit=1**，`FAIL 1 · 未过: A8 引用对齐` |

正控制（同一批命令，真实工作区，**均 exit=0**）：`check-miss-world4.mjs` `total=27 failed=0`；`check-miss-safety4.mjs` `判据 3/3 通过 · 写入口=5`；`check-miss-params3.mjs` `断言 3 条全过；负控制 8 条`；`check-miss-mem4.mjs` `负控制 9/9 过 · 断言 24 条 · FAIL 0`。⇒ 检查有分辨力（注入即红、本体即绿）。

## 6 · check-all 自跑（我方独立跑，非引用被验方读数）

| 命令（cwd＝工作区根） | 退出码 | 尾部（原文） |
|---|---|---|
| `$n app/selfcheck/check-all.mjs` | **0** | `{"total":93,"passed":77,"failed":0,"skipped":16,"exit":0,"failures":[]…}` |
| `$n app/selfcheck/check-dist-sync.mjs` | **0** | `源 .ts=221;dist .js=221;.d.ts=221;.js.map=221`；`PASS —— 一一对应=true` |
| `--filter miss-world4 / miss-mem4 / miss-safety4 / miss-params3`（各一次） | **0** | 各为 `passed:1, failed:0, skipped:92` ⇒ **四件均真被总闸执行，不在 skipList** |

与 `rebuild-gate4.md` 所载 **93／77／0／16、退出码 0、dist 221/221** 逐字相符；skipList 仍为 16 条且**不含**本批四件机检件。

## 7 · 我方证据文件（原始读数）

`_tmp/verify-miss8/q.log`、`facts.log`、`check-all.log`、`dist-sync.log`、`NCA–NCE.log`、`PC-*.log`；仪器 `v-quotes.mjs`、`v-facts.mjs`、`run-nc.sh`。
本件指纹：**自指不可闭合**（回填本行即改本件）⇒ 终值以交付时复算为准，核对方自算。

## 8 · 未决／未核（不写成「通过」）

1. `app/dist/**` 产物**内容**（是否与源同龄）未核 —— 只核了名字一一对应=true。
2. 三个桶（`world/index.ts`、`memory/index.ts`、`protection/index.ts`、`registry.ts`）「只追加未删」**无基线可 diff**（工作区非 git 仓库）⇒ 只用 mtime 证明本批未改其它件，不证明桶内旧导出一字未删。
3. `check-code-health.mjs` 未跑（其写 `app/data/code-health.json`，出我写域）⇒ 写入口「恰 5」只由我方自解析 + safety4 机检件两条独立读数支撑。
4. world4 §2 自称「改前 `app/src` 0 命中」的**改前态**无法回溯（非 git）⇒ 该项只核其**改后**的唯一性（§4 不重复一栏），改前 0 命中属**无法判定**。
