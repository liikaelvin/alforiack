# 第 1 站 · part3-b · 块 10–17 · 第 3 段（对应理论·只对账）

**判据原文（`team/code-annot/README.md` §二 第 3 段，逐字）**：`#### 3 对应理论` ＋表头 `| 理论条（逐字摘） | 出处（文件＋行锚） | 判定 |` ＋`| … | … | 符合 / 偏差 / 无落点 |`

- 块号／行号取 `01-e2e-loop.part1.md`（块 10–17＝`app/scripts/e2e-loop.mjs`:271-502）；本文件**只写第 3 段**，不碰 part1／part2。
- 判定词表（动手前冻结，只用三个）：`符合`＝条文有落点且一致；`偏差`＝有落点但与条文不合、或只落一部分；`无落点`＝本段代码里找不到该条的断言落点。
- 引文核法：`「」`内必须是该出处行内的连续子串；行锚＝在册 1 起行号；落点写在判定列括号内（`e2e-loop.mjs:起-止`）；不做同义改写、不给改法。

| 理论条（逐字摘） | 出处（文件＋行锚） | 判定 |
|---|---|---|
| 块10 「①未拖动⇒阻塞 ②两维缺⇒拒绝 ③种子空⇒有确定随机值 ④界面无“预设/分类”字样」 | team/CLOSED-LOOP.md:9 | 符合（e2e-loop.mjs:289-295 四条 id／name 逐字同名） |
| 块10 「①**可见拒绝**（非静默）②文案＝资产那句 ③她不泄漏细节」 | team/CLOSED-LOOP.md:15 | 符合（e2e-loop.mjs:275-287 三探针 visible／sentence／sealed） |
| 块11 「④第七步确认后冻结」 | team/CLOSED-LOOP.md:10 | 偏差（e2e-loop.mjs:300-302 只验 `/init/restart` 被拒＝frozen-cannot-restart；`/init/archive` 无「确认后」闸门） |
| 块11 「①六组有数据（空组如实标 0）」 | team/CLOSED-LOOP.md:11 | 偏差（e2e-loop.mjs:304-305 仪器只断言「六组在场＋位置未定」，「有数据」不由该仪器判定） |
| 块11 「②派生量不出现“未取值”占位」 | team/CLOSED-LOOP.md:11 | 偏差（e2e-loop.mjs:306-307 口径改为「未登记占位＝0」，登记占位不算红） |
| 块11 「①检索命中上轮记忆 ②激活值因检索而变 ③不出现“凭空知道”」 | team/CLOSED-LOOP.md:13 | 符合（e2e-loop.mjs:319-326） |
| 块12 「④**不再运行**」 | team/CLOSED-LOOP.md:16 | 偏差（e2e-loop.mjs:350-351 只验 `canStillRun` 闸门与可用动作数；回合调度器接线明写不验） |
| 块12 「**一次、一句；不新增写入口**」 | team/spec-trap-margin.md:24 | 无落点（e2e-loop.mjs:352-353 只钳字数上限；「不新增写入口」仅见 349 口径文字，无断言） |
| 块12 「**就这一句**」 | 世界系统.md:841 | 符合（e2e-loop.mjs:279-281 现读资产行并逐字比对 REFUSAL_ONE_SENTENCE） |
| 块12 「**取消＝拒绝（任何一步）**」 | team/spec-admin-ascension.md:97 | 符合（e2e-loop.mjs:344-345 取消＝拒绝；冷却 1800 s 由调用方给） |
| 块13 「三态：通过 / 部分通过 / 不通过 / 无法判定（核不到就写“无法判定”）」 | team/MODULE-AUDIT.md:23 | 符合（e2e-loop.mjs:366-375 定「仪器不可达」＋401-403 记 SKIP·「本断言不可判定」，不当 PASS） |
| 块14 「每环失败必须落**具体断言名**」 | team/CLOSED-LOOP.md:36 | 符合（e2e-loop.mjs:386-413 逐条 id／name／detail＋环级 PASS/FAIL/SKIP） |
| 块15 「**M5**＝`e2e-loop` 脚本 L1–L8 一次跑通」 | team/CLOSED-LOOP.md:24 | 符合（e2e-loop.mjs:429-435 打印 M1／L4／L5／M2／L8／M4 与全绿＝allPass） |
| 块16 「**30 分钟**（＝1800 s）；所有者 **2026-10-15 敲定**」 | team/spec-admin-ascension.md:106 | 符合（e2e-loop.mjs:451-453 夹具拨钟 t0＋1799／t0＋1800，产品件纯函数不拨） |
| 块17 「**只有 `e2e-loop` 全绿才算闭环完成**」 | team/CLOSED-LOOP.md:35 | 符合（e2e-loop.mjs:502 `process.exit(anyFail ? 1 : 0)`） |

> 自核（本人仪器，非被验方脚本）：`_tmp/p3b/check-quotes.mjs` 逐行核「引文∈出处行」＋「行锚在册」；负控制（改坏一字）必须报红。
