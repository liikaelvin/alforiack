# 复验：阶段 9 待回查清单 ＋ 字段名对齐 · verifier · task-93

**范围**：只核两处。**R-020**：Node v24.21.0（未变）。**R-009**：`GUARD pending=4 条；observation 字段=layer,before,after,changed,beforeFnv1a64,afterFnv1a64 ⇒ 有效`。
**命令／退出码**：`app/verify/check-stage93.mjs`（我方独立；FNV-1a 与 sha256 均为**我方自实现**，未复用产品函数）→ **0**（`FAIL 项 = 无`）；`stage9.js` 自跑 → **0**；回归 `check-stage9`(13/13)／`check-dist-sync`／`check-stage8` → **全 0**。

**一 · 待回查清单（四项逐条在场）— 通过**
`pending` 共 **4 条**，点名四项**全在**：`插件最小结构`（待回流）／`挂载点与生命周期`（待回流）／**`空载严格定义`**（待回查：严格定义未载 ⇒ 本轮只给四项读数）／**`核心 id 权威写法`**（待回查：权威写法未载 ⇒ 用路径族近似、**未自造规范**）；四条 `reason` 均非空；**无一条**写成「通过」。

**二 · 字段名与算法名实相符 — 通过**
- `observation` **已改名**：`beforeFnv1a64`／`afterFnv1a64`，**旧名 `*Sha256` 0 残留**；且其值与我方独立算的 FNV-1a 64 **逐位一致**（`fnv1a64:a6f9ca72162aae1d`／`fnv1a64:bca4a2292db6d087`）。
- `restoredSha256`／`preMountSha256` **仍是真 sha256**：与我方独立算的 `sha256(装前文本)` ＝ **`167176431d6bf60941a200d554827bb91d35ebf050c918dfd2f8bf67c3e886d6`** 相等。
- **全留档递归扫描**：名为 `*Sha256` 却存 fnv1a64、或名为 `*Fnv1a64` 却存 sha256 的字段 ⇒ **0 处**；**NC**（嵌套名实不符样本）被同一判据报出 ✓。

**仪器修正（如实记录，属我方问题）**：NC 自检首版未递归（漏 `observation` 内层）⇒ 已改为共用递归判据后复跑通过。
**取样版本（前 16）**：`types/plugin.ts BE2F899D…`、`core/plugin/host.ts F2C69468…`、`cli/stage9.ts EE71BCA1…`、`check-stage9.mjs A825FDC3…`。
