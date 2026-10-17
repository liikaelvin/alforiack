# 独立验收：task-61 的 P3（权威 id ＋ `emo_*` 拼写）· verifier

**范围**：`task-68`。**白名单**：`app/**` ＋ `team/id-authority.md`（任务单声明「依据」该件）。**R-020**：Node v24.21.0（环境未变）。**R-009**：`GUARD 29 项清单解析=29 条／AUTHORITATIVE_IDS=23 条／SELF_INVENTED_IDS=9 条 ⇒ 有效`。
**命令／退出码**：`app/verify/check-stage68-p3.mjs` → **0**（`FAIL 项 = 无`）；`tsc --noEmit` → **0**；回归 11 项（阶段 0–5 自检 ＋ `import-graph` ＋ 转换器 ＋ `cli/compile`）→ **全 0**。

**1 · 权威 id 已落地 — 通过（含一处标注缺陷，已单独上报）**
· 29 项标签分布：**标「权威」20 条 ＋ 标「未载」9 条 ＝ 29** ✓（与 `id-authority.md` L40–42 已更正后的口径一致）；情绪层 10 条全部 `emo_*` 英文拼写（`emo_joy…emo_distance`）✓；`exp_address_thr_emo` 在用 ✓。
· **可核部分**：29 项内标「权威」的 20 条中，**17 条**与代码登记表 `AUTHORITATIVE_IDS`（23 条，含 29 项外的表达层 6 项 `exp_*`）对上；**落空 3 条**：`aff_drift_band`／`appr_asem_weight`／`appr_bias`。
· **待核项（3 条，单列）**：它们标 `权威(team/id-authority.md §一)`，但 **§一 全文不含这三个 id**（grep 0 命中），且**不在登记表内**；其 `source` 另引其它文档 ⇒ **标注声称的出处与实际引用不符** ⇒ **已单独上报**。
  **Lead 裁定（2026-10-12）：不补登记表（＝伪造）、不改「未载」（＝另一端失真）；在核过之前不得写「权威」，正确形态＝「出处已引 · 待核」**。已由**档案官**去核其自引出处（`变量矩阵表 §三(第七组)`／`人格分类 L207`／`人格分类 L201、L239`）；**核后由 Lead 派针对性复核（只核这 3 条）**。
**2 · 未载 9 项未被推定 — 通过**。清单：`addr_threshold_anx`／`addr_threshold_avo`／`rate_attach_anx`／`rate_attach_avo_internal`／`rate_attach_avo_expression`／`time_percept_anx`／`time_percept_longing`／`time_percept_commitment`／`time_percept_avoid` —— 与 `SELF_INVENTED_IDS` **完全一致**，逐项标 `团队自造 · 文档未载`，**与权威表交集 = 0**。
**3 · 旧名残留 = 0 — 通过**：扫 `app/src`＋`app/data`＋`app/selfcheck` 共 **100 个文件**，旧自拟 id（`addr_threshold_emo`）与**中文情绪维名**（`emo_喜悦` 一类）**均 0 处**。
**4 · 判定逻辑未改 — 通过**：`core/diary/library.ts`＝`144049da…f7830de6e`、`core/memory/library.ts`＝`dd84f08e…5d8f3863`，与 task-57／63／65 批次清单**一字不差**；`stage5` 留档 SHA 仍 **`55F3B258D492919FE6004222AEE7A6B4EA08C9689C54378D9FEFB8806A1B3196`**（记忆／日记路径未受影响）。
**负控制（两条实测有效）**：A 把 `emo_喜悦` 塞回 ⇒ **同一扫描报出**（`emo_joy` 不报）；B 把「未载」项当权威 id 判 ⇒ **报出**（`time_percept_anx`／任意非表内 id 判不在权威表，`emo_joy` 判在）。
**无法判定**：① 那 3 条在其**自引的其它文档**里是否真权威（资产不可读，**不推测**）；② `id-authority.md` §一 与资产的对应关系（同前，属转录件，最终权威性仍走所有者抽验）。
**张力（已上报）**：上述 3 条「权威」标注的出处不成立 —— **不影响**「20 权威／9 未载」的标签总数，但使「逐项与权威值一致」这一条在 3 项上**只能核到"引错出处"**。
