# 核验报告 —— 未见211 第五批（miss-sense／miss-expr2／miss-debug＋订正单 fix-cite3）
**判据原文（动手前冻结，逐字照抄任务简报）**：① 抽 **≥6 条**回查 ② 核**未动数值** ③ **未新增写入口**（仍恰 5 条）④ **断言真报错**（负控制 **≥2**）⑤ **引用逐字对齐**（行号指向的必须是原句所在行；空行／别句一律判错）⑥ 自己跑 `check-all` ⑦ 交付物 `app/reports/verify-miss-batch5.md` 存在且非空。
**口径**：不采用被验方自检结论；仪器自写（`_tmp/verify-miss5/instr-*.mjs`），**不引用被验方脚本**；读数与当时文件指纹同引；**推读与实跑分开标注**。

## 0 · 总判：**通过**（含 3 例偏差／存疑，见 §5）
① 通过（33 条声明：**29 在位**；另 4 条是**订正单的原错行号负控制**，指空行／别句正是应然）｜② 通过｜③ 通过｜④ 通过（5 条独立变异**全部真变红**＋被验方 10 条负控制）｜⑤ **通过**（订正后 4/4 逐字命中；本批三条未见项出处 29/29 在位；仅 1 例指向段落起点、1 例经核为**被验方订正行为本身**）｜⑥ 通过（`84 / 68 / 0 / 16`，exit 0）｜⑦ 通过。

## 1 · 读数（实跑；退出码＋尾部；指纹＝verifier 自算 `_tmp/verify-miss5/instr-hash.mjs`）
| 读什么 | 命令（`$n`＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`） | 退出码 | 读数／指纹 |
|---|---|---|---|
| 总闸（自跑） | `"$n" app/selfcheck/check-all.mjs` | **0** | `{"total":84,"passed":68,"failed":0,"skipped":16,"exit":0,"failures":[]}`（原始输出 `_tmp/verify-miss5/check-all.out.txt`） |
| 三件机检（自跑） | `"$n" app/selfcheck/check-miss-{sense,expr2,debug}.mjs` | 0/0/0 | `8/8 passed`｜`9/9 passed`｜`4/4 passed；负控制有效 3/3`（原输出 `real-*.out`） |
| dist 同步（自跑） | `"$n" app/selfcheck/check-dist-sync.mjs` | **0** | `PASS —— 一一对应=true`（第四批遗留红件已消） |
| SEAL 独立复算 | `"$n" _tmp/verify-miss5/instr-seal.mjs` | 0 | `impl-miss-expr2.md` SEAL 口径＝**整行删除**，`MATCH_B=true`（`74d444b2…71c3`）；口径「置空保留行」＝`ac330f83…`≠自陈 ⇒ **口径如实**，本单不记偏差 |
| 交付物存在 | `test -s app/reports/verify-miss-batch5.md` | 0 | 本件 |
- 被验报告指纹（**verifier 自算，与自陈逐字相符**）：`impl-miss-sense.md` `ee35acfe6a97d19e`／8793B（64 位前 16 位符）｜`impl-miss-expr2.md` `33d5bedd324736d0`／10878B（SEAL 另证）｜`impl-miss-debug.md` `6eebe0195c37d5ec`／4800B（自陈仅给 sha256 前缀，逐字相符）。
- 源件指纹（**verifier 自算，三条自陈全符**）：`perceive/character-reads.ts` `7d16e7f3346f7a29`｜`manifestation.ts` `26c2ce0d85087fc9`｜`perceive/index.ts` `660b30967a66115a`｜`check-miss-sense.mjs` `f476e395bfbc7e5f`｜`ui-api-debug.ts` `19c0ef9a23f4a651…873aed`｜`ui-api-debug-dict.ts` `79f0aaf17302debc…e40774db`｜`check-miss-debug.mjs` `9bf7914630aa4593…a2672660`。
- 资产指纹（行号判定基准，mtime 均早于本批 16:21）：`世界系统.md` `9a386f2f5b585f68`（与 batch-3/4 所记**逐字相同**）｜`定义层.md` `d8c3673d0d78446d`｜`变量关系表.md` `a2689450681d6b8a`｜`人格分类.md` `d6a3b484d8f6acfa`｜`变量定义.md` `6306c477104fe450`。

## 2 · 抽条回查（33 条 ≫ 6；仪器 `instr-cite.mjs`，归一化 `**`／`>`／表格竖线／空白后逐字匹配）
| 组 | 条数 | 结果 |
|---|---|---|
| miss-sense 出处（`世界系统.md:137/143/144`；`定义层.md:217/223/224/225/231/743/747`） | 10 | **全在位 10/10**（`:137/143/144/217/223/224/225/231/743/747` 逐字命中） |
| miss-debug 字典出处（`ui-api-debug-dict.ts:17/23/47/109/110/111`） | 6 | **全在位 6/6** |
| 订正单 fix-cite3（改后引用 `世界系统.md:241/477/465`、`team/spec-ui.md:97`） | 4 | **全在位 4/4**；同 4 条的**原错行号**（`243/476/470/31`）实跑**全判红**（`▼`／`>`／多云表行／空行） |
| 本批另抽（`变量关系表.md:83/89/446/447/450`、`变量定义.md:578/580`、`人格分类.md:202`、`spec-expression-derivation.md:33`、`qa-expr-framework-rounds.md:69`、`世界系统.md:106`） | 13 | **全在位 13/13**（`instr-cite` 一次跑 `hit=13 bad=4`，4 条 bad 即上面 4 条负控制） |
> 合计 **33 条声明：29 在位、4 条判红＝订正单所依据的原错行号**。`ui-api-debug-records.ts:88/106`（`recordFields`／`prompt` 项）与 `memory/activation.ts:13–14/20–22/39`、`structure.ts:52`、`library.ts:20/86`、`file-inputs.ts:138/139–141/143`、`eight-steps.ts:24/167` **逐行实读全部对行**。

## 3 · 三条硬口径（仪器＋负控制；**原件一字未动**）
- **写入口＝5（通过）**：`instr-writes.mjs` 独立正则解析 ⇒ `["POST /init/archive","POST /init/compile","POST /init/confirm","POST /init/restart","POST /turn"]`，条数 **5**（＝冻结五条逐字相同）；`buildWriteRoutes` 内 `method:'POST'` 注册 **5**；本批 7 个新／改件 grep `writeFile|createServer|app.post|spawn(` **0 命中**。**负控制**：见 §4 变异 M3/M4（引用面破坏即红），另 `instr-mut2.mjs` 在**锚点不命中**时 exit **3** 且明写「变异打空，判仪器无效」——不当绿用。
- **数值（通过）**：`parameters.json` `4c1cacb9c29a67ce`／`approved-values-stage3.json` `298645444583e2cc`／`ui-api.ts` `a1fe2f1ff525a6af` 三件指纹与 **batch-4 所记逐字相同**；mtime 分别为 10-14 21:19／10-15 19:35／10-16 14:19，**均早于本批 16:21**；`参数清单.md` 13:52、`param-ranges.ts` 10-14 21:53 亦未触。批内新字面量仅结构量（`7 行`／`3 行`／`18 项`／1-based 位点／`slice(0,16)`），且 `recordFields` 摊平 **18 项**、`prompt` 第 **12** 项（verifier 逐项数出）＝被验方声明。
- **不重复（通过）**：`check-all` 84 项里本批三件各自被收编；三条主题（只读面两类／判据表三行／§六验收；基线 `D`/`I`、驱动源表、驱动表不进上下文；调试页引用校准三键）在 batch-1～4 核验件中无同名项。

## 4 · 断言致死性（负控制 ≥2；**镜像沙箱** `_tmp/verify-miss5/mirror/`，原件未动）
`instr-mutate.mjs`／`instr-mut2.mjs`：镜像基线 **3/3 exit 0**；逐条变异 ⇒ **M1** `character-reads.ts` 改坏 `attention-focus` ⇒ `check-miss-sense` **exit 1**（`7/8`）｜**M2** `expression.ts` `'I'→'X'` ⇒ `check-miss-expr2` **exit 1**（`7/9`）｜**M3** 字典 `L139–L141` 订正串改坏 ⇒ `check-miss-debug` **exit 1**（`3/4`）｜**M4** `recordFields` 里 `'prompt'` 键名改坏 ⇒ **exit 1**（`3/4`）｜**M5** sense 机检自身把 `137` 改成 `136` ⇒ **exit 1**（`7/8`）。**5/5 真变红**；每条变异后从原镜像还原，复跑 **5/5 回 exit 0**。被验方另有 10 条自报负控制（sense 4／expr2 6／debug 3），实跑读数与其自陈一致。

## 5 · 偏差／未决（不隐去；含**经核为被验方订正行为**一项）
1. **订正单把源报告排除在写域外**（`fix-citations-miss3.md` §「写域说明」）：`impl-miss-world2.md`／`impl-miss-cli.md` **仍写字号错的引用**（`世界系统.md:243/476/470`、`team/spec-ui.md:31`）。订正**只落在订正单**，源报告保留原样 ⇒ 「引用逐字」在**本批报告面**成立，在**历批源报告面仍是旧行号**。**是否要把行号回填进源报告由所有者裁**，本单不判。
2. **1 例指向段落起点（`人格分类.md:202`）**：`impl-miss-expr2.md` §一-⑤写「`人格分类.md` **L202** 同一行内「②**表达基线**——句长基线与动作密度基线由**唤醒静息值**(由十维静息值算出)定」」——该句**确在 L202 行内**（L202 是一整段、含 `<br>` 多句），**属「行内定位」不是错位**；但 L202 的条目标题是「十维静息值」，指向**段落起点**而非该句所在位置 ⇒ 记为**存疑（精度）**，不记错位。
3. **行数约束「≤60 行」在本批被突破（只报不改）**：`core/expression.ts` **295 行**、`check-miss-expr2.mjs` **229 行**、`check-miss-sense.mjs` **163 行**（verifier 自数）。被验方 `impl-miss-expr2.md` §口径已如实自陈超出并声明**由核验方判**口径。我按字面读 ⇒ **本批不合该约束**；但简报同时要求「一条一单、每条带出处＋判据＋负控制」，两者存在张力，**归属与口径由所有者裁**，不因此判其他判据不通过。
4. **计数与简报不符（只报不改、不推定归属）**：简报写现状 `77 项／61 过／0 失败／16 跳过`；本机实跑 **84／68／0／16 exit 0**。三单各自报告里的中途读数（84/67/1，失败件 `check-miss-sense.mjs` 曾是 47 字节骨架）说明存在**并行在途**；本单**不作因果归属**。
5. **本轮核不到的**：`ui-api-debug.ts` 的**页面渲染面**（HTML 结构、620+ 数据行、只读标覆盖）我用的是被验方路线（`check-debug-page.mjs`）**未自跑**，故**不判**该面；本报告只核**源码面＋机检面＋引用面**。
**本报告指纹**：写自身会改自身 ⇒ 终值在回答中给出（sha256_16）。
