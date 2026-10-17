# 以奖杯量距离 · 逐条 DoD 现状 ＋ 关键路径（`trophy-distance`）

**性质**：**只读测量件**。写域＝本件、`_tmp/trophy-distance/**`；**未改任何 `app/src/**`／`team/**`／账本／数据件**。
**判据来源（不自创）**：DoD **23 条**逐条取自 `app/reports/trophy-definition.md` 第 37 行「**A 体验（E）**」起至第 83 行（§4 五组＝E6＋C4＋N5＋G4＋R4）；本件只做归类与取证，**不改判据、不填点值**。
**现状三值（本件归类口径）**：**已**＝判据在盘上有可跑读数且成立｜**部分**＝判据成立但该条自陈的缺项未清｜**无**＝判据在盘上不成立。**阻塞物三值**：缺值｜缺裁定｜缺实现。
**读数时点**：**2026-10-16 18:39–18:50**。标 `⏱` ＝**当场实读**（本批**并发写者在改盘**，读数即快照）；未标者＝承已有件自陈，**未复跑**。
**数据来源（只用已有件）**：`trophy-definition.md`／`verify-po-batch.md`／`chain-5-merge.md`／`spec-init-27values.md`／`init-db-recon.md`／`init-db-owner-table.md`／`coverage-progress.md`。
**来源缺口（如实）**：任务点名的 `pending-owners.md` **全库不存在**（`find` 0 命中，仅被 `task-reg-*.md` 当字符串引用）⇒ 本件**不用它**；「待拍」改引 `trophy-definition.md` 第 100 行与 `init-db-owner-table.md` 第 57 行。

## 1 · 逐条现状（23 条）

| # | 判据（缩写） | 现状 | 证据（件:行／报告） | 缺口具体是什么 | 阻塞物 |
|---|---|---|---|---|---|
| E1 | 装得上、打得开、未配对 401 | 已 | `apk-v0-verification.md`（承） | 无 | — |
| E2 | 建角色走完 S1–S8、缺前置必明示 | **部分** | ⏱ `init-db-recon.md` 第 67 行「**S4** **每类 29 项默认值表——「29 项一个数都没有」**」；`spec-init-27values.md` 第 60 行「第 17–22 项表达六维基线 · 第 28 项 `self_concept` 条数上限」 | S3 距离函数／δ（G-008）、S4 每类 29 项默认值、S5 换算规则（G-012）、S6 钳制界（G-019）**四件全缺** | 缺值＋缺裁定（Q-011 档位粒度）＋缺实现 |
| E3 | 首轮 200＋CLI EXIT=0 | 已 | `mobile-client-verification.md`（承）；走 **stub** 路径 | 真模型未接（「管子通 ≠ 脑子接」） | 缺裁定（§7-④ 路线） |
| E4 | 隔一天回来＝时间真流逝＋她还记得 | **无** | ⏱ `chain-5-merge.md` 第 25 行「**⇒ 能一路算到底的链＝0 条。**」 | **无产品级端到端机检**（跨 `Δt` 跑一轮＋核记忆分与日记）；只有 `check-time-contract.mjs` 单元读数 | 缺实现（＋缺裁定：§7-⑥ 验收强度） |
| E5 | 越界拦住＋用户可见提示 | 已 | `check-refusal-visible.mjs` 3 判据＋NC 3/3（承） | 道德陷阱分寸待拍 | 缺裁定（§7-①） |
| E6 | 飞升三闸门逐字、取消＝拒绝 | 已 | `check-ascension.mjs` 9/0（承） | 取消后能否重来＝未载 | 缺裁定（§7-①／`trophy-definition.md` 第 96 行） |
| C1 | 「她是谁」只由出厂档案定 | 已 | `check-invariants-safety` 负控制 G 有效（承） | 无 | — |
| C2 | 墓碑只存不看、无恢复入口 | 已 | `墓碑.md`（承） | 无 | — |
| C3 | 拒绝提示不宣告受伤、细节不回显 | 已 | `HURT_WORDS`／`DETAIL_WORDS` 两闭集（承） | 禁止话术清单待拍 | 缺裁定（§7-①） |
| C4 | 「奖杯」落文与资产词不冲突 | 已 | `trophy-definition.md` 第 5 行（首次落文＋零命中自陈） | **对外用词未定**（采「奖杯」还是仍用「扫墓／墓碑」） | 缺裁定（§7-⑤） |
| N1 | 时间只前进、状态不锚在「步」 | 已 | `check-time-contract.mjs` 5/5（承） | 无 | — |
| N2 | 跨天有可读衰减量 | 已 | 同件「拨 9 天」读数 `0.229740`（承） | 产品级读数缺（见 E4） | 缺实现（承 E4） |
| N3 | 遗忘封顶只夹下降量＝默认 | **已** ⏱ | ⏱ `app/src/core/numeric/forgetting.ts` 第 36 行 `export const DEFAULT_CAP_SCOPE: CapScope = 'decrement';`（mtime 10-16 18:37） | `verify-po-batch.md` 第 68 行记的是**改前**「默认仍是旧式」；**改后无独立复核件** | 缺实现（复核未写） |
| N4 | 区间闸接到产品路径、库里只剩一套数 | **无** | ⏱ `app/src/cli/debug-page.ts:110`／`mobile-client-smoke.ts:78`／`stage107.ts:90`／`ui-shell.ts:112` 仍写死 `initialActivation: 1, retrievalThreshold: 0.5, activationDecayExponent: 1, usageBoost: 1`；`app/src/core/memory/library.ts:225`「本条不接线」；`verify-po-batch.md` 第 69 行同判 | 产品调用方缺 ⇒ 已批 `A_min .5／span 8／τ 2／s 1` 与测试字面 `1／0.5` **两套数并存** | 缺实现 |
| N5 | 冷却 30 分钟、门②前不算满 | 已 | `check-ascension.mjs` A3（承） | 无 | — |
| G1 | 写入口仍恰 5 条 | 已 | `ui-api.ts:100`；`verify-po-batch.md` 第 80 行实读 5 | 无 | — |
| G2 | 「不存在终止她的接口」可检面 | 已 | `registry.ts:187`（承） | 判级＝只能证伪（已声明） | — |
| G3 | 断言必须真报错、负控制 ≥2 | 已 | `verify-po-batch.md` 第 82–84 行 NC-A／B／C 三例真报错 | 无 | — |
| G4 | PO-21 机检进总闸 | **已** ⏱ | ⏱ `node app/selfcheck/check-all.mjs --filter po21` ⇒ `{"total":104,"passed":1,"failed":0,"skipped":103,…}`，**skipList 内无 `check-po21.mjs`**（`check-all.mjs` 自身 mtime 10-13 未改） | `verify-po-batch.md` 第 70 行记的是**改前** skip；**改后无独立复核件** | 缺实现（复核未写） |
| R1 | 一命令重建 APK、检查不写被检产物 | 已 | `check-apk-build.mjs`（承） | 无 | — |
| R2 | 签名校验通过、载荷 6／总 9 | 已 | `apksigner verify` EXIT=0（承） | 上架签名（非 debug）未做 | 缺裁定＋缺实现（§7-③） |
| R3 | 权限最小化＝仅 INTERNET | 已 | `apk-v0-verification.md`（承） | 无 | — |
| R4 | 隐私政策／留存删除／商店合规／上架签名 | **无** | `trophy-definition.md` 第 83 行自陈「**未做**（§7-③）」 | 四件材料**全无** | 缺裁定（平台＋合规口径）＋缺实现 |

## 2 · 统计（23 条）

- **已 19**：E1／E3／E5／E6／C1–C4／N1–N3／N5／G1–G4／R1–R3。
- **部分 1**：**E2**（唯一「判据成立但缺项未清」者）。
- **无 3**：**E4**（无端到端机检）／**N4**（未接线）／**R4**（材料未做）。
- **读数注**：**N3、G4 两条是本批窗口内（18:37／18:38）刚落**，本件按「已」计但**无独立复核件**；`verify-po-batch.md` 对两者的判词都指向改前状态 ⇒ 本批收尾需各补一条只读复核读数。
- **阻塞物分布**：**缺值**集中在 E2 一处（S4 每类 29 项默认值）；**缺裁定** 5 条面（E2·档位粒度／E3·真模型路线／E4·验收强度／C4·对外词／R4·平台与合规，另 E5/E6/C3 挂 §7-①）；**缺实现** 4 处（E2 四件式子件／E4 端到端机检／N4 接线／R4 材料）。
- **整体面（旁证，非 DoD 条目）**：`coverage-progress.md` 第 32 行「**仍未见 M ＝ 175**」（211 − 36）⇒ 内容面整体尚未到「奖杯」。

## 3 · 关键路径 ＋ 建议先做 5 件

**关键路径（唯一无替代路径的一条）＝ `E2 → N4 → E4`**：`J2 建档（S1–S8）` →（S4 每类 29 项默认值＋S5 换算＋S6 钳制界）→ 数值链真落到产品路径 → `J4 隔天回来`。
**凭什么算关键**：① ⏱ `chain-5-merge.md` 第 25 行「**⇒ 能一路算到底的链＝0 条。**」（38 步里式子＋参数齐全仅 1 步＝2.6%）；② ⏱ `init-db-recon.md` 第 67 行 S4「29 项一个数都没有」；③ `spec-init-27values.md` 第 61 行「第 23 项 `cache_attention` · 第 33 行统一初始激活值（＝27 项内第 27 项的记忆元数据位）」（**不可分** 2 项）＋ 6 项 **必须所有者**。其余已落条目多靠 **stub／写死常量**绕过（E3、N4 即此）⇒ **奖杯要靠她本人算出来，常量绕不过去**。

**建议先做 5 件（按「能否当场验」排）**：

1. **N4 区间闸接线**（缺实现，纯工程，消两套数）：把已批 `A_min／span／τ／s` 经产品调用方传下去，删 `debug-page.ts:110` 等 4 处写死字面。
2. **E2-S4 的「类 × 29 项」默认值表骨架**（缺值，关键路径唯一要人给数的点）：先落表头＋`null` 钩子（`prototypes.ts` 已示范「只放标记」），点值等所有者 —— **本件不代填**。
3. **E4 产品级端到端机检**（缺实现）：跨 `Δt` 跑一轮＋核记忆分与日记，把 N1／N2 从单元读数抬成产品读数。
4. **N3／G4 各补一条只读复核读数**（缺实现／复核）：`check-all --filter po21` 与不传 `capScope` 的实读值，收口本批两条刚落项。
5. **裁定件打包上呈**（缺裁定）：`trophy-definition.md` 第 100 行 7 条 ＋ `init-db-owner-table.md` 第 57 行 5 条；不拍这三条（真模型路线／验收强度／对外词与合规），E3／E4／C4／R4 永远进不了「已」。

## 4 · 读数与复跑

- 本件 **未**跑共享 `app/selfcheck/check-citations.mjs` 的默认出口：**它写 `app/reports/citation-audit.md`，在本件写域之外**。改用**同源脚本的字节等同副本**（仅把输出改到本件写域内）复核本件引用，读数见答复行。
- 复跑（$n＝捆绑 node，工作目录＝工作区根）：`"$n" app/selfcheck/check-all.mjs --filter po21`。
