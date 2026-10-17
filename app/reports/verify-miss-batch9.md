# 核验：未见211 第九批（emo4 / expr3 / diary3 / cli2 ＋ rebuild-gate5）

判据原文（动笔前冻结，逐字引自任务简报）：
> 核验第九批四件：抽 ≥6 条回查；核未动数值/未新增写入口/断言真报错/不重复；自己跑 `check-all`；负控制 ≥2。
核验者：verifier（独立复核，不采用被验方结论；仪器自写于 `_tmp/verify-miss9/`，未跑被验方脚本）。
工作区根：`C:\Users\lenovo\Documents\deepseek-harness\default-workspace`；Node＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`（v24.21.0）。
被检窗口（mtime 实测）：源件 17:19:33–17:22:49；报告 17:20:49–17:24:23。

## 0 · 三态结论

**通过（六条主判据全过；2 例「引用与行号不对位」如实列在 §4，不影响六条）**。
- 通过：抽样回查 6 条中 5 条逐字（偏差 B 那条不计）；未动数值；写入口仍恰 5；断言真报错（我方负控制 4/4 真报错、正控制 4/4 真过）；不重复；`check-all` 自跑 97/81/0/16 退出码 0；负控制 4 条（≥2）。
- 无法判定（未核）：`app/dist/**` 逐字节是否等于当前源（只核了名字一一对应＝225/225/225/225 与产物内字面量与源一致）；各桶「只追加未删」无基线可比（工作区非 git 仓库，只用 mtime 旁证）；`check-all` 跳过的 16 件（跳过≠通过）。

## 1 · 指纹（全部核验者自算）

| 件 | sha256_16 / 全文 | 字节 | 自称 | 判 |
|---|---|---|---|---|
| `impl-miss-emo4.md` | `7bbf7aa1ec9eb833`／`7bbf7aa1ec9eb8337c0dc4a3eed825c84477e1a2afa0b0ecd5d8619bd9a4b101` | 11981 | 同 | 一致 |
| `impl-miss-expr3.md` | `85aa540190e5d591`／`85aa540190e5d591c54cb75773af66a2cea8ba3f4c7c0d98f97ed5c5ff13adc7` | 12757 | SEAL 行形式 | 见下 |
| `impl-miss-diary3.md` | `e43639ba6d7ec203`／`e43639ba6d7ec2038d6d7b0b99a294b665c7c70a9f5cd38a0f9eb1b206d5ca4a` | 11586 | 11586 | 一致 |
| `impl-miss-cli2.md` | `0e610cce3b6c88cc`／`0e610cce3b6c88cc94e1a41435de2eafdc76eef4daf447115d43842cd0f7fcbc` | 9515 | 路线板记 9432 | **偏差 A** |
| `rebuild-gate5.md` | `89802960208198a0`／`89802960208198a0bf0c570ece4c56787b3b41dcb68557bdafd1cb5117ec75c0` | 4188 | 同 | 一致 |
| SEAL 复算（自写 `seal-recompute.mjs`，未用被验方脚本） | 我算 `716d06b5…766ed` | 输入 4064 | 4064 | **MATCH=true** |
件内组件（sha256_16，与四件报告表格逐件比对，**0 处不符**）：
`attachment-rise-rules.ts` `821ab33863751863`(8119) · `favorability-ban.ts` `729a5a36cc867ec5`(6538) · `input-routing.ts` `0c2b228ee6052b5e`(6332) · `numeric/index.ts` `836536a158025201`(9216) · `ui-surface-classes.ts` `57c23389aaf3fd76`(4369) · `diary/library.ts` `9a74133a122242db`(20530) · `diary/index.ts` `eeb4bead4bb47c0f`(1098) · `check-miss-emo4.mjs` `5c5bc59539500f37`(14439) · `check-miss-expr3.mjs` `32a88c8c1b5a2e7a`(12534) · `check-miss-diary3.mjs` `deb99d3d62d190c4`(11167) · `check-miss-cli2.mjs` `ccf302b8328e329a`(7254)。

## 2 · 抽样回查 6 条（我方 `anchors.mjs`／`v-eng.mjs`，读数带指纹；见 §1 表）

| # | 引用位点 | 我算 | 资产该行实测 |
|---|---|---|---|
| 1 | `定义层.md:430` | 逐字命中 | `"用户 对她好"不能当作一个通用的"好感度 +1"开关。` |
| 2 | `定义层.md:562`（自称「**同一件事可能同时属于多类,也可能一类都不属于。**」） | 逐字命中 | `**同一件事可能同时属于多类,也可能一类都不属于。**` |
| 3 | `刺激与接口.md:631` | 逐字命中 | `> **熔断期间,注入的表达六维必须等于基线值。**` |
| 4 | `日记系统.md:280` | 逐字命中（`\|` 归一后） | `... → 标记"封存"(仍在系统中,但不再被主动检索) \|` |
| 5 | `team/spec-ui.md:24` | 逐字命中 | `| U-07 | **插件配置层**：界面上**能装能卸、装了什么看得见**…` |
| 6 | `参数清单.md:560` | 逐字命中（`参数清单.md:354` 那条见 §4 偏差 C） | `| 75 | 日记封存判据 | 阈值没定 |` |
引擎读数（`v-eng.mjs`）：引用单元 29，`STRICT=24 / PREFIX=0 / TAIL=0 / PARAPHRASE=5`；5 条 PARAPHRASE 中 3 条属我方抽样的邻接归因（例：`刺激与接口.md:632` 的引文实际逐字落在 `:631`），**真偏差 2 条**即 §4 的 B、C。
`anchors.mjs`（33 条显式锚）：逐字命中 31，不命中 2（＝偏差 B、C）。

## 3 · 六条判据逐条读数

1. **未动数值**：新增/改动源件里无日期字面量、无取值常量（`grep -E '日期|Date|20[0-9]{2}-'` 于三新件＋`ui-surface-classes.ts` 命中 0）；mtime 旁证：`find app/src -newermt '2026-10-16 17:18'` ⇒ **恰 9 件**（三新件＋`numeric/index.ts`＋`ui-surface-classes.ts`＋`core/expression.ts`＋`types/expression.ts`＋`diary/library.ts`＋`diary/index.ts`），其中无关取值面；`find app/data -newermt …` ⇒ **0 件**（`app/data/*.json` 一件未动）。**（数值类判据为推读，凭据＝上述 grep 与文件清单。）**
2. **未新增写入口**：自解析 `app/src/adapters/ui-api.ts` ⇒ `WRITE_ACTIONS` **恰 5 条**（`POST /init/archive`／`compile`／`confirm`／`restart`／`POST /turn`），该件 mtime **14:19:30**（早于本批）；四个新源件的导出名 35 个中**含写动词子串 0 个**（`InputRouting*`／`INPUT_ROUTING_*` 系「in**put**」误配，经人工复核为非写词）。
3. **断言真报错**：见 §5 **负控制 4/4 真报错（exit=1）＋正控制 4/4 真过（exit=0）**。
4. **不重复**：本批新源件 4 个在 28 份历批 `impl-miss-*.md` 中命中 **0** 份；抽查新增符号 29 个，定义处恰 1 个的 28 个（余 1 为我方正则假阴性，见 §4 偏差 D）；81 个本批引用位点中 2 个曾出现在历批报告（`日记系统.md:199`→diary、`:555`→init3），经读原文判定为**反向引用/自陈排除**，非重复落条。
5. **`check-all` 自跑**：`"$n" app/selfcheck/check-all.mjs` ⇒ **exit 0**，尾行 `{"total":97,"passed":81,"failed":0,"skipped":16,"exit":0,"failures":[]…}`。四件单独 `--filter` 各 **exit 0 / passed 1 / failed 0**。
6. **负控制 ≥2**：见 §5（共 4 条，另加 4 条正控制）。

## 4 · 偏差清单（4 类，逐条给读数；均不改变 §0 三态结论）

- **偏差 A（记数类，1 处）**：`impl-miss-cli2.md` 实测 **9515 B**，路线板摘要记「9432 字节」——差 83 B，**文件内容指纹与件内自陈项一致**（§1 表），疑为路线板摘要生成时点的旧读数。
- **偏差 B（引用与行号不对位，1 处）**：`impl-miss-emo4.md` 首段以「**L247·L555–L571**「9.7 情感底色按情绪类型分流（宣泄／整理／确认）写回情绪」」标注该句为引文；`日记系统.md:247` 实为表格行 `| **情绪(写完的情感底色)** | 情绪 | 每篇之后 | §9.7 |`，`L555` 实为标题 `## 9.7 情感底色:不是二选一`，全句实为报告自撰摘要（资产 `:255` 有「§9.7 说了按情绪类型分流(宣泄 / 整理 / 确认)」）。**语义与资产一致，但非逐字、行号不指向原句**。该条是**排除项**，不影响三条落点。
- **偏差 C（引用与行号不对位，1 处）**：`impl-miss-diary3.md` D7 行把 `参数清单.md:354`「**合取**：长期未重读 **且** 重读时重评为低强度」写作引文；`:354` 实为 `| 75 | 封存判据 | **合取**:长期未重读 **且** **重读那一刻重新评出的**强度为低 | 框架 | ⚠️(形状已定,阈值待定) |`，该原句在 `:654` **逐字存在**（`grep -n '重读时重评为低强度' 参数清单.md` ⇒ `654:`）⇒ 属**行号错位**（354↔654），措辞同一事实，非编造。`diary3` §1 表另引 `:654` **逐字命中**。
- **偏差 D（我方仪器假阴性，1 处，如实记）**：`ROUTE_GROUPS_BY_CLASS` 定义处被测得 0，实因该件以 `const …`（非 `export const`）声明（`ui-surface-classes.ts:32`）——是**我的**正则口径问题，非被检物缺陷。
- **超行数约束（口径类，3 件，被验方已自陈）**：`attachment-rise-rules.ts` 145 行／`expression.ts` ＋129 行／`ui-surface-classes.ts` 67 行／`library.ts` ＋60（＋桶 5）＞派单「≤60 行」；是否豁免**由所有者裁**，我不定性。

## 5 · 负控制（我方另建，≥2）与正控制

沙盒 `_tmp/verify-miss9/sb/**`：四个被检脚本与全部资产输入**逐字节原样**，只把「被测产物」换成损坏副本；工作区文件零改动。
| # | 损坏注入（沙盒内） | 期望 | 实测（exit / 尾读） |
|---|---|---|---|
| NC-1 | `dist/core/numeric/input-routing.js` 删 1 行（9→8 行） | 红 | **exit=1**（emo4 检查抛错中断） |
| NC-2 | `dist/core/expression.js` 读表删「熔断标志」（3→2） | 红 | **exit=1**，`8/9 passed` |
| NC-3 | `src/core/diary/library.ts` 守卫 `actor !== '她'`→`false` | 红 | **exit=1**，`failed=2` |
| NC-4 | `dist/cli/ui-surface-classes.js` 置空（0 B） | 红 | **exit=1**（cli2 前置/导入失败） |
| PC-1..4 | 同四脚本＋原产物 | 绿 | **exit=0**：`34/34`／`9/9`／`failed=0`／`failed=0` |
按判据「负控制必须真报错」：4/4 真报错；损坏复原后复查 **exit=0**（PC-5/6 及 PC-1..4），证明红是注入引起、不是脚本本身坏。另有只跑产物的独立负控制 `nc-guards.mjs`：13 条真抛 + 2 条正控（含越界、非整数索引、去掉守卫、落盘时强度、空陈述表）。**未复算**：`check-all` 跳过的 16 件。

## 6 · 证据（命令 · 退出码 · 尾巴；cwd＝工作区根，`$n` 见首段）

1. `"$n" app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` ⇒ **exit 0**，日志 0 行（零诊断）——与 `rebuild-gate5` 自称一致；`expr3` 报告里的 `TS2308` 现已不存在。
2. `"$n" app/selfcheck/check-dist-sync.mjs` ⇒ **exit 0**：`源 .ts=225;dist .js=225;.d.ts=225;.js.map=225` `PASS —— 一一对应=true`。
3. `"$n" app/selfcheck/check-all.mjs` ⇒ **exit 0**：`{"total":97,"passed":81,"failed":0,"skipped":16,"exit":0,"failures":[]…}`。
4. `"$n" _tmp/verify-miss9/anchors.mjs` ⇒ `[anchors] 共 33 条 逐字命中=31 不命中=2`；`"$n" _tmp/verify-miss9/v-eng.mjs` ⇒ `引用单元=29 STRICT=24 … PARAPHRASE=5`。
5. 证据契约产物：`app/reports/verify-miss-batch9.md`（本件）非空。
6. 仪器与原始读数：`_tmp/verify-miss9/{anchors.mjs,v-eng.mjs,dupcheck.mjs,nc-guards.mjs,seal-recompute.mjs,nc-exit.sh,nc-final.sh}` ＋ `*.log`。
