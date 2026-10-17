# 复验：阶段 8 退修（1–4）· verifier · task-84

**范围**：`task-84` 1–4 全部（含回归）。**环境（R-020）**：Node v24.21.0（未变）。**R-009**：`GUARD 绕过清单 6 条／登记表 9 条 ⇒ 有效`。
**命令／退出码**：`app/verify/check-stage84.mjs`（我方独立）→ **1**（`FAIL 项 = 2⑤`；`NOTE = 1`）；`tsc --noEmit` → **0**；回归 `check-stage8`(25/25)／`check-dist-sync`／`check-stage6`／`check-stage5` → **全 0**。

## 1 · ⑤d 出处落地 — **通过（给出命中位置）**
- **源码**：`app/src/core/protection/dimension-wall.ts` **4 处命中** —— `L5`（`档案编译规范` L221 口令判词）、`L6`（`世界系统` L754 边界判据）、`L16`（`passphraseRule` 常量）、`L17`（`boundaryRule` 常量）。
- **产出（留档字段）**：`dimensionWallSources.passphraseRule` 含 `档案编译规范 L221`；`.boundaryRule` 含 `世界系统 L754` ⇒ **2/2 字段命中**。
⇒ 与判据「不得只写在消息/报告里」相符。

## 2 · 登记表 ↔ 绕过清单
| 子项 | 结论 | 读数 |
|---|---|---|
| ① 三件分栏 | **通过** | 每条有 `side`；分布 `{安全层:5, 未载:2, 管理员层:1, 开发者层:1}` |
| ② 权限侧两条不进安全层 | **通过** | `mark_verification@管理员层`、`tier_check@开发者层`；安全层栏内不含二者 |
| ③ 4 条未测项 coverage 逐条非空 | **通过** | `module_boundary_check`（部分覆盖＋未集中测）／`fuse_a`（未测＋原因）／`god_block`（未测＋原因）／`fuse_b`（已覆盖） |
| ④ `fuse_b` 标注 | **通过** | coverage 含「**已由阶段 3 与阶段 6 的真触发覆盖**」 |
| ⑤ 双向对账 | **不通过（1 条单侧）** | **「越闸门直写档案」测过，但登记表无对应机制**；反向（登记了但无测试）**已闭合**（未测项均有非空说明） |

**关于 2⑤ 的具体说明（不指导实现方式，只描述判据差在哪）**：该形态保护的是**档案写入路径**（`withGate` 闭包凭据），**它是一条实打实的保护机制**，但 9 条登记项里没有它。其 `layer` 字段自述「**待回查**（归属不清）」。按 `task-84` 判据「**确认无单侧条目**」⇒ **不符合**。**最小闭合形态**只需与其他未载项一致：登记一条并给**非空 coverage**（归属不确定时可 `side='未载'`）；**最接近的既有条目是 `exclusive_gate`（伪造令牌的 gate 名即 `exclusive-mode`）**，是否合并/新增由你裁。

## 3 · 三处观察 — **全部通过（措辞与行为对得上）**
- ① **六条 attempt 的 `decision.allowed` 方向一致**：`false,false,false,false,false,false`（次元壁那条已改）。
- ② **「一次性」言行一致**：我方独立构造 —— 同凭据首次 `gate-opened`(**written=true**)、**二次 `capability-already-used`(written=false)**；留档 `capabilityOneShot={oneShot:true, reuseRejectedCode:'capability-already-used'}`。
- ③ **`withGate` 档位＝未载**：`gateTierRequirement='未载(规格未要求开闸需何档位)⇒ 不推定'`，**无 yes/no**。

## 4 · 回归 — **通过**
① 导出面无原始写入入口（现为 `GATE_TIER_REQUIREMENT, TIER_RANK, attemptDirectArchiveWrite, requireTier, verifyMark, withGate`）；② 措辞：绝对表述 **0 处**＋前提写明＋攻破史；③ **我方独立复算 `dist`**：`src=87`、**孤儿 0／缺失 0**，`dist/core/security/` **不存在**；④ 判定逻辑哈希**未变**（`diary 144049da…`／`memory dd84f08e…`）；⑤ 两次独立运行留档**逐字节相同**。
**负控制（我方自检）**：未载→yes 被报出 ✓；绝对表述样本被词表报出 ✓；`allowed` 方向不一致样本被报出 ✓。

## 观察（不作判据）
`exclusive_gate` 的 **`side='安全层'` 但 `ownerModule` 写「core/authority(**权限侧**)」** ⇒ 同一行内归属表述不一致；仅观察，不判不合格。

## 取样版本（前 16）
`registry.ts 277358EB…`、`dimension-wall.ts 6393A2AA…`、`permissions.ts BC8430E1…`、`check-stage8.mjs BAEF37E8…`；我方夹具 `app/verify/out/stage83-fixture.json`，产出 `s84a/`（run A）与 `s84b/`（run B，逐字节相同）。
