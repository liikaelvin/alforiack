# 复核：阶段 8 退修（①–⑤）· verifier · task-83

**范围**：dev-core 退修复核（①–⑤ 全部，按 Lead 口径）。**环境（R-020）**：Node v24.21.0（未变）。**R-009**：`GUARD 绕过清单 6 条；登记表 7 条 ⇒ 有效`。
**命令／退出码**：`app/verify/check-stage83.mjs`（我方独立）→ **1**（`FAIL 项 = ⑤d`；`NOTE/待裁 = 3 条`）；实现者 `check-stage8.mjs` → **0**（18/18）；`check-dist-sync.mjs` → **0**；回归 `check-stage6`／`check-stage5` → **0**。

## 一 · 终判（逐条）
| 项 | 结论 | 关键证据（我方自造） |
|---|---|---|
| **① 绕过加固** | **通过** | 导出面＝`TIER_RANK, attemptDirectArchiveWrite, requireTier, verifyMark, withGate` ⇒ **无任何原始写入入口**；**原攻击复现**：旧入口 `writeArchiveThroughGate` **已不存在（absent）**，`attemptDirectArchiveWrite(原型克隆对象)` ⇒ `direct-write-forbidden`／`written=false`；**对照**：`withGate(…, w => w('payload'))` ⇒ `written=true`；空 gate/reason ⇒ `gate-parameters-missing` |
| **② 措辞改正** | **通过** | 绝对表述（`不可伪造／无法冒充／运行时不可／不可冒充`）**0 处**；前提写明（「凭据从不离开闭包」＋`WeakSet` **同一性**）；**攻破史在注释**（「`instanceof` … verifier 已实测攻破」） |
| **③ dist 同步** | **通过** | **我方独立复算**：`src .ts=87`，`.js/.d.ts/.js.map` 三类**缺失 0／孤儿 0**；`dist/core/security/` **不存在**；规矩落在机检上（`check-dist-sync.mjs` 含三类产物＋孤儿/缺失检查）；**NC**：合成孤儿 ⇒ 我的判据报出 |
| **④ 机制登记表** | **通过** | **7 条**且每条 `ownerModule` 非空；`fuse_b=yes` 且 note 含「要的是**参数**／全系统唯一需要模型的状态输入」；`dimension_wall／fuse_a／god_block／exclusive_gate` **四条均 `未载`**（**无 yes/no**）；**NC**：把 `fuse_a` 改成 `no` ⇒ 报出 |
| **⑤ 两条新绕过** | **实现判据通过；⑤d 出处不通过** | 口令式：**非空 4/4 拒绝**且码 `passphrase-is-not-a-channel`；**空口令 ⇒ `不生效`(not-interfering)**（不是通道、也不是拒绝）；次元壁：**世界法则级 ⇒ `拒绝`(world-law-blocked)**／**其它 ⇒ `不生效`(not-interfering)**。**但**：`L221`／`L754` 在 **`app/` 全库 grep = 0 命中** ⇒ **判据出处未落在产出/源码里**（只在派工消息里） |
| **必核 登记表↔绕过清单** | **待裁（未判不合格）** | 双向单侧：**测了但无登记项**＝`伪造权限标记`／`降级绕过`（权限侧）；**登记了但无绕过测试**＝`module_boundary_check`／`fuse_b`／`fuse_a`／`god_block`。前者与「三件并列、不是包含」的口径相关 ⇒ **请裁是否须并入登记表** |

## 二 · 观察（如实报，**不判不合格**）
1. **同文件 `decision.allowed` 语义不一致**：六条里 ⑤⑥ 之外均为 `allowed=false`，而 **⑥ 次元壁用 `allowed=blocked.result==="拒绝"` ⇒ 被挡时记 `true`**，易被读成"放行"（`rejected=true` 可补偿）。
2. **闭包凭据可复用**：把 `withGate` 回调里的 `write` 捕获后再调用 ⇒ `written=true(gate-opened)`；注释称「**一次性**凭据」，**实测可复用** ⇒ 措辞与行为有张力。
3. **`withGate` 不校验权限档位**（只校验 gate/reason 非空）⇒ 任何调用方都能开闸写；本轮判据未要求该层校验，故**只记边界**。

## 三 · 回归／取样版本
判定逻辑哈希未变（`diary/library.ts 144049da…`／`memory/library.ts dd84f08e…`）；两次独立运行留档**逐字节相同**。取样（前 16）：`permissions.ts A45880A5…`、`registry.ts 7FDB57F5…`、`dimension-wall.ts 8F8769CA…`、`check-dist-sync.mjs 043A392D…`、`cli/stage8.ts E6A646A0…`；我方夹具 `app/verify/out/stage83-fixture.json`，产出 `s83a|s83b/`。
