# 复验：2⑤ 双向对账 ＋ `ownerModule` 说明 · verifier · task-86

**范围**：只核两条。**R-020**：Node v24.21.0（未变）。**R-009**：`GUARD 登记表 10 条；绕过清单 6 条 ⇒ 有效`。
**命令／退出码**：`app/verify/check-stage86.mjs`（我方独立）→ **0**（`FAIL 项 = 无`）；回归读数 `check-stage8`(28/28)／`check-dist-sync`／`check-stage6`／`check-stage5` → **全 0**。

**一 · 2⑤ 双向对账 — 通过（无单侧）**
- **正向 6/6**：测过的六条绕过**全部有登记项**（`伪造权限标记→mark_verification`／`降级绕过→tier_check`／**`越闸门直写档案→archive_write_gate`**／`求值绕过→safe_rules_eval`／`口令式→dimension_wall`／`次元壁→dimension_wall`）。
- **反向 10/10**：全部登记项**有测试或有非空 `coverage`**。
- **新登记项**：`archive_write_gate`，**`side='未载'`**，`coverage` 非空＝「已由 `task-81`／`task-83`／`task-84` 的绕过测试覆盖；**归属待「三闸门」定义回落后定**」。
- **未并入 `exclusive_gate`** ✓：两条 `id` 不同、名称互不包含、`coverage` 各自独立；**NC** 合成「并入」样本 ⇒ 被同一判据报出。

**二 · `ownerModule` 表头说明 — 通过**
- **源码与产出均在位**：留档 `protectionRegistry.note` 与 `registry.ts` 均含「**`ownerModule` 只表示代码所在模块，不表示归属**」。
- **不再可读成矛盾** ✓：说明以 `exclusive_gate` 为例解释「**安全层融合在各模块中**」（其 `side='安全层'` 而代码在 `core/authority(权限侧)`）；**NC** 说明缺失样本 ⇒ 被同一判据报出。

**回归**：两次独立运行留档**逐字节相同**；判定逻辑哈希**未变**（`diary 144049da…`／`memory dd84f08e…`）。
**取样版本（前 16）**：`registry.ts 2019DD4A…`、`protection/index.ts 5E05101F…`、`check-stage8.mjs D4BF6DA6…`；我方夹具 `app/verify/out/stage83-fixture.json`，产出 `s86a/`／`s86b/`。
