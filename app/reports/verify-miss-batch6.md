# 核验报告 —— 未见211 第六批（world3／mem3／safety3 ＋ fix-cite4）

**判据原文（动手前冻结，逐字照抄任务简报）**：① 抽 **≥6 条**回查（**引用逐字**为重点）② 核未动数值 ③ 未新增写入口（仍恰 5 条）④ 断言真报错（负控制 ≥2）⑤ 自己跑 `check-all` ⑥ 交付物 `app/reports/verify-miss-batch6.md` 存在且非空。

**口径**：不采用被验方自检结论；仪器自写（`_tmp/verify-miss6/instr-*.mjs`，**不引用被验方脚本**）；读数与当时文件指纹同引；**推读与实跑分开标注**。

## 0 · 总判：**部分通过**
① **通过**（抽 20 条，逐字 19/20；**引用偏差 1 例**，见 §2）｜② 通过｜③ 通过｜④ 通过（16 探针＋**变异致死 3/3 真变红**）⑤ 通过（自跑 `check-all` `exit 0`）⑥ 通过（本件）。
**本批另有 1 项交付缺口（不属上述判据，但必须记）**：`fix-cite4` **交付物不存在**（见 §5-1）。

## 1 · 读数（实跑；退出码＋尾部；指纹＝verifier 自算 sha256_16）
| 读什么 | 命令（$n＝捆绑 node 绝对路径） | 退出码 | 读数／指纹 |
|---|---|---|---|
| 总闸（自跑） | `"$n" app/selfcheck/check-all.mjs` | **0** | `{"total":87,"passed":71,"failed":0,"skipped":16,"exit":0,"failures":[]}` |
| 三件机检（自跑） | `"$n" app/selfcheck/check-miss-{world3,mem3,safety3}.mjs` | 0/0/0 | 尾部 `total=23 failed=0`／`断言 全过；负控制 9 条`／`3/3 通过` |
| 三件机检**真被执行** | `"$n" app/selfcheck/check-all.mjs --filter miss-{world3,mem3,safety3}` | 0/0/0 | 各 `{"total":87,"passed":1,"failed":0,"skipped":86}` ⇒ **不在 skipList**（跳过≠通过） |
| 交付物存在 | `test -s app/reports/verify-miss-batch6.md` | 0 | 本件 |
- 被核件指纹（**verifier 自算，与自陈逐字相符 19/19**）：`preset-sides.ts` `7c230a198c78c381`／`event-pool.ts` `f943e0cb3b1e0356`／`periodic.ts` `8d95a8212490542a`／`world/index.ts` `e55d65e2f27ed5ca`／`check-miss-world3.mjs` `b791cf1a64dfd9ab`／`schema.ts` `95cc748e79bf8c67`／`write-pipeline.ts` `d1820175b6666c1c`／`natural-forgetting.ts` `15317cfa0b8125d5`／`memory/index.ts` `3b08cd4d6a51077b`／`check-miss-mem3.mjs` `fe30184e5d2f72c7`／`no-route-removal.ts` `c1e62b94cdd1c2c9`／`hidden-backup.ts` `fe35571d2c89f088`／`death-archive-read-gate.ts` `36fff162eb420e9f`／`protection/index.ts` `e705367ebdefb910`／`protection/registry.ts` `bbb317c064b95ea0`／`check-miss-safety3.mjs` `a2290268e3c6bea3`。
- 资产指纹（**verifier 自算**）：`世界预设库.md` `20f79b7c33edfd8c`（152 行）｜`世界系统.md` `9a386f2f5b585f68`（948 行）｜`日记系统.md` `ca755f953d041fcc`｜`记忆系统.md` `dffd493bc5bf0247`｜`初始化清单.md` `4fa167a70cc8fe93`｜`ui-api.ts` `a1fe2f1ff525a6af`。
- 产物指纹（**verifier 自算**，致死性用）：`dist/core/world/preset-sides.js` `1f95d9c8097596bb`｜`dist/core/protection/no-route-removal.js` `cce0da98c6b481a3`。

## 2 · 抽条回查（判据①；`instr-A-cite.mjs`，判法＝声明原样句须出现在**声明行**上，空白归一）
**实跑**：`$n _tmp/verify-miss6/instr-A-cite.mjs` ⇒ `SUMMARY mode=claims n=20 hit=19 miss=1`、**exit 1**。**负控制真报错**：`--nc` ⇒ `NC1-行号偏1`／`NC2-改字`／`NC3-编造` **3/3 MISS**、`exit 1`（该检查有效）。
| # | 声明 | 资产实际 | 判 |
|---|---|---|---|
| W-A1/A2/B1 | `世界预设库.md:105/118/112` | 三行**逐字在位** | 在位 3/3 |
| W-C1/C2/C3 | `世界系统.md:565/576/567` | **逐字在位** | 在位 3/3 |
| M-A1/A2/B1 | `记忆系统.md:203/227/498` | **逐字在位** | 在位 3/3 |
| M-C1/C2 | `记忆系统.md:319/705` | **逐字在位** | 在位 2/2 |
| S-1a/1b/1c | `世界系统.md:707/712/713` | **逐字在位** | 在位 3/3 |
| S-2a/2b/2c | `日记系统.md:613/615/620` | **逐字在位** | 在位 3/3 |
| S-3a/3b | `日记系统.md:640/684` | **逐字在位** | 在位 2/2 |
| **M-B2** | `记忆系统.md:503`「⚠️ 候选来源有两个**:**对话**,**以及 percept_notice**(**她注意到的世界事件**)**」 | :503 逐字＝`⚠️ 候选来源有两个：对话，以及 percept_notice（她注意到的世界事件）`（**全角**） | **引文改字**（行号对，标点半/全角不符） |
> **引用偏差合计 1 例**（= 上表 M-B2，出自 `impl-miss-mem3.md:48`）。另 19 条**逐字命中**。
> 备注：该条被 `impl-miss-mem3.md` §1-B 自陈为「已按资产原文订正为全角」，但**报告正文仍写半角** ⇒ 自陈与正文不一致；本件按**正文**判。

## 3 · 引用订正（第四批 11 处）的独立复核（`instr-B-cite4.mjs`）
判法：本仪器**自读资产**，核「batch-4 所称真句所在行」是否命中、原声明行是否不命中。**实跑** `SUMMARY pass=9 fail=1`（1＝故意对照条 F10），**负控制** `--nc`（真行号+1）⇒ `订正行号不成立`、`exit 1`。
| 例 | 声明行→本仪器实测真行 | 判 |
|---|---|---|
| `世界系统.md` 243→241／476→477／470→465 | **REAL-HIT 且声明行 DECL-MISS** | **订正行号正确** 3/3 |
| `team/spec-ui.md` 31→97 | 同左（:31 为空行） | 正确 |
| `stage8.ts` 288→289／`初始化清单.md` 188→186／196→197／198→201／`library.ts` 233→232 | 同左 | 订正行号正确 5/5 |
| `日记系统.md:33`「她什么时候**写**」 vs「她什么时候**醒来**」 | 「醒来」REAL-HIT、「写」MISS | **引文改字**（原行号本无错） |
> ⇒ 第四批判据①不通过的 10 条错位（含 4 条 `fix-cite3` 已订正者之外）**行号订正方向全部成立**；但 **`fix-cite4` 未落成交付物**（§5-1）。
> 「位置映射存疑 2 条」（`first-utterance.ts:31/38`）**本件未核到** ⇒ **无法判定**，不写成通过。

## 4 · 三条硬口径 ＋ 断言致死性
- **写入口＝5（通过）**：`instr-C-fp.mjs` 独立正则解析 `ui-api.ts:100` `WRITE_ACTIONS` ⇒ 5 条，与冻结五条**逐字相同=true**；`method:'POST'` 路由注册＝5。
- **数值面（通过）**：`parameters.json` mtime **2026-10-14 21:19**、`approved-values-stage3.json` **10-15 19:35**、`参数清单.md` **10-16 13:52** ⇒ **三件均早于本批窗口（16:2x）**，本批未动其数值；本批三组 9 件新源码「`= 数字`」命中 8 处，**逐条都是 `length === 0`／`<= 0` 一类结构判断**，无新点值常量。
- **断言真报错（通过；负控制 4 条，超 ≥2）**：`instr-D-lethal.mjs` 直测**编译产物** 16 探针。
  - ① **正样本**：`mode=pristine n=16 fail=0`、`exit 0`。
  - ② **NC-1／NC-2／NC-3（变异致死，真变红）**：`_tmp/verify-miss6/make-mut.mjs` 把产物副本挖空后跑**同一探针** ⇒ `mode=MUTATED n=16 fail=3`、`exit 1`：`A3b`（跨侧守卫挖空 ⇒ 不再由跨侧守卫拦下）／`B4`（天空守卫挖空 ⇒ 不再抛）／`C1`（阈值判定反转 ⇒ 返回值变）。
  - ③ **NC-4（仪器自身可红）**：`instr-A-cite.mjs --nc` ⇒ 3/3 MISS、`exit 1`（防「恒绿仪器」）。
  - ④ 变异只在 `_tmp/verify-miss6/mut/**`，**工作区源件与 `app/dist` 一字未动**（`no-route-removal.js` 指纹两次相同 `cce0da98c6b481a3`）。
- **不重复（通过）**：本批 27 个新增导出名在 `app/src/**/*.ts` 内**各恰 1 处定义**（除声明件外零第二处）。

## 5 · 未决／无法判定（不隐去、不代裁）
1. **`fix-cite4` 交付物缺失（最重要）**：`app/reports/fix-citations-miss4.md` **不存在**（`ls` 退出码 2；`find -iname "*cite4*"` 全工作区**0 个交付件**）。但 `_tmp/fix-cite4/{spec.json,dump.mjs,fp.mjs}`（mtime 16:30）在 ⇒ 该单**只开了头**；其 11 处订正清单**未落成交付物**，而派单板记 `completed` ⇒ **核不到交付物，该单判「未交付」**。
2. **报告行数自陈与实读不符（口径不一致）**：指纹**逐字相符**（内容同一），但行数自陈多为 `wc -l`＋1：`no-route-removal.ts` 57→**56**｜`hidden-backup.ts` 89→**89（相符）**｜`death-archive-read-gate.ts` 65→**64**｜`protection/index.ts` 119→**118**｜`registry.ts` 283→**282**｜`check-miss-safety3.mjs` 117→**116**｜`check-miss-mem3.mjs` 187→**186**｜`impl-miss-mem3.md` 119→**120**｜`世界系统.md` 948→**948（相符）**。world3 三件 54/54/60 **自陈与实读一致** ⇒ **同一批内计数口径不一致**，**待所有者裁**（本件实读一律按 `wc -l`）。
3. **引文改字 1 例**（§2 M-B2）：行号对、标点半／全角不符；该条自陈「已订正为全角」但**正文仍半角** ⇒ 自陈与正文不一致。
4. **`instr-C-fp.mjs` 首版解析缺陷（如实记）**：`WRITE_ACTIONS` 首版按首个 `[` 取串 ⇒ 报 `n=0`；改正为按数组字面量解析后为 **5**（与 `method:'POST'` 计数互证）。
5. **`instr-D-lethal.mjs` 首版 4 处探针期望写错（如实记）**：把「返回某值」写成「期望抛」⇒ 假红 5 条；逐条改写后 **16/16 全过**。改正前的误报不采纳。
6. **未核到**：`first-utterance.ts` 位置映射 2 条（§3）；safety3 的页面渲染面；跳过的 16 条自检（**跳过≠通过**）；「≤60 行」口径（`hidden-backup.ts` 89／`death-archive-read-gate.ts` 65 超线，由被核方自陈，**是否违口径本件不裁**）。
**本报告指纹**：由核验方在回答中给出终值（sha256 写进自身会再次改变自身）。
