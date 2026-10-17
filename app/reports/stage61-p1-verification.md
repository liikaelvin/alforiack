# 独立验收：task-61 的 P1（术语对齐落地）· verifier

**范围**：`task-65` —— 三项替换、选择器权威选项名、集中声明、两条"不许做"、两条负控制。**白名单**：`app/**`、`team/terminology-alignment.md`、`team/dev-brief.md`、`team/write-log.md`。**P3（10 项自拟 id）不在本轮**。
**证据强度声明（按 Lead 限定）**：我核的是「**二手转录件是否自洽 ＋ 其结论是否被如实落地**」；**资产原文到底怎么写，我看不到 ⇒ 那一部分报「无法判定」**，不得用推测补。**最终权威性走所有者抽验**（尚未安排）。两条结论**证据强度差一档**，故分列。
**R-020**：Node v24.21.0；`app/node_modules` mtime 09:28:05（未触碰）。**R-009**：脚本先断条数（`GUARD triggers=4 条`）。

**1 · 三项替换 — 通过**：集中映射**只一处** `chain.ts` 的 `BLOCK_TERMS={"address_terms":"称呼词表","notice_whitelist":"抓取白名单"}`＋`blockTerm()`（未知名原样返回）；产出 findings 走 `必需区块缺失:${blockTerm(id)}`。内部标识符按 L-63 保留、**未逐个打标注**。
**2 · 选择器＝权威选项名 — 通过**：夹具 `state-a.json` `称呼="默认"`（旧序号已去）；`app/src` 全量扫描 `addressForm|称呼: 1|2|3` **0 处**；`ADDRESS_FORM_CHOICES=['默认','直呼','防御式']`、`parseSelector` 只收这三者。**产品路径负控制**：把夹具改回 `"称呼":1` ⇒ CLI **exit 4**，逐字报「…只能取 默认 / 直呼 / 防御式(收到 1;序号形式已废除 —— 值必须自带含义)」。
**3 · 集中声明 — 通过**：留档 `teamInventedFields`（**231 字符**）含**十个**字段名（`retrievalThreshold`…`modelCallCount` 逐个核过），源头 `core/provenance.ts` 标「**集中声明（只此一处）**」＋`INJECTION_FORM_VERSION='injection-form-v2(…v1 为序号 1|2|3,已废除)'`。
**4 · 未逐个标注 — 通过（无形式主义）**：全 `app/src` 含「团队自造」者**仅 2 个文件** = `core/provenance.ts`（声明本体，4 处同段）＋`types/memory.ts`（**指针**「集中声明…只声明一次」）⇒ **没有**给 29+ 内部标识符逐项贴标签。
**5 · 判定逻辑未改 — 通过**：`core/diary/library.ts`＝`144049da99c3a3c3…f7830de6e`、`core/memory/library.ts`＝`dd84f08ea1831511…5d8f3863` —— 与 `write-log` task-57／task-63 批次清单**一字不差**。
**6 · C 段影响已写明 — 通过**：留档 `injectionFormVersion` 逐字含「既有 C 段证据**仍有效**（效应来自五个连续量与键名）」「注入文本形态已变 ⇒ 将来的对照**必须用新形态重跑并重新登记**」。
**负控制（两条，均实测有效）**：A 旧序号形态 ⇒ 我的判定判「不合规」，且**产品 CLI 直接 exit 4**（双路径都拦得住）；B 抽掉集中声明 ⇒ 判定报「缺声明」。
**回归**：`check-{time-contract,stage1-loop,injection-form,compile-determinism,compile-chain,stage3,stage3b,stage4,stage5}.mjs` ＋ `import-graph` ＋ `convert-standard-sample` **全 exit 0**；新留档 `55F3B258D492919F…`（**5401 字节**，两独立进程相同；旧 `b05df8cb…`＝4706 字节 ⇒ 变化来自选择器改形＋新字段）。
**二手件交叉核对（能核的部分）**：`terminology-alignment.md` §3 给「防御式／直呼／默认」并标出处**文件＋章节＋行号**（`人格分类 #21`／`定义层 §4.6（L646）`／`施工决策 §13.2（L559）`），格式合规、与 §4 第 5／6 行（`变量关系表 §三`）**内部自洽**；§5 处置与 dev-core 落地一致（P1 已做；**P2「`zeroTokenScope`／`ZERO_TOKEN_SCOPE` 统一一个自造名」仍列待做**——不在本轮范围）。
**无法判定**：① **资产原文是否如该转录件所写**（资产不可读 ⇒ 不判）；② 其余两项（P2／P3）本轮**未做**，其完成度**不属本轮判定**。
