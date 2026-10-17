# verify-beta-and-record —— β 方向纠正的独立核验＋追认登记（verifier 自写仪器）

**判据（动手前冻结，原文照抄简报）**：①「核 `fix-beta-direction.md` 的改前→改后与报备一致；核**没有编新数量级**；核 L-51 待追认已写明」②「在 `team/theory-ledger.md` **末尾追加** `T-361`：记"β 方向已依源头 L620 扭正；**原 L-51 批准为反向值——已在台账标明待所有者追认**"；附改前→改后与报告指纹」③「回归自己跑一遍 `check-param-ranges`／`check-all`」④「负控制至少 1 例真报错」。
**口径**：本报告所有读数＝verifier 亲自实跑；**「推读」已单列**。被验方脚本一律不引用；仪器自写 `_tmp/verify-beta/independent-check.mjs`。`$n`＝`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`。

## 1 三态结论（逐条对判据）

| 判据 | 结论 | 实跑证据（退出码＋尾行） |
|---|---|---|
| ① 改前→改后一致／未编新数量级／L-51 待追认已写明 | **通过** | `$n _tmp/verify-beta/independent-check.mjs` ⇒ **EXIT=0**，`[verify-beta-independent] 11/11 通过`（V1–V8 正样本＋NCA–NCC 负控制） |
| ② 台账末尾追加 `T-361` 记载 | **部分通过** | 追加已落盘（`cmp` 前缀全等、`^## T-362` 计数=1）；**但 `T-361` 号位已被占用 ⇒ 实占 `T-362`**，见 §4-D1 |
| ③ 自跑 `check-param-ranges`／`check-all` | **部分通过** | `check-param-ranges` **EXIT=0**（九条 9/9；五条负控制全「有效」）；`check-all` **EXIT=1**（`failed 2`，见 §4-D2） |
| ④ 负控制至少 1 例真报错 | **通过** | 见 §3：真闸门 `check-stage3b` 方向判据在反向值上 **FAIL**、退出码 1（42/43）；正样本 43/43、退出码 0 |

## 2 判据①的逐项读数（带指纹）

- **被检产物指纹（核验开始与结束各测一次，未变）**：`app/data/approved-values-stage3.json`＝`298645444583e2cc31f78d6ef6fdb4791667a76e7f357a94b9df29fe25a00e0d`；`app/selfcheck/check-stage3b.mjs`＝`b176199daa585d769c6bf19c9924d6c4301dfce0a54496cabd21cf78671b2d91`；`app/reports/fix-beta-direction.md`＝`d4a50b16d16b5b82475865e9da5e8af588eaa390789e5a998655d70492903b50`（79 行）。
- **改前→改后一致**：改前备份 `_tmp/fix-beta/before/approved-values-stage3.json`（`bb814f6c0d79f7a913b4170fcf1c496f1dde671b6ae9d1300f55d628f965eb8d`）**实测** `beta_emo 0.5`／`beta_aff 0.2`；现件 `app/data/approved-values-stage3.json` **L276** `"value": 0.2,`／**L294** `"value": 0.5,` ⇒ 与报备「0.5→0.2／0.2→0.5」逐值相符（V2／V3 PASS）。
- **没有编新数量级**：两值多重集改前 `[0.2,0.5]`／改后 `[0.2,0.5]`（V4 PASS）；反向负控制「伪造 0.6」被同一判据抓住（NCC 真报错）。
- **L-51 待追认已写明**：两条 `directionFix.priorApprovedValue` ＝ **0.5／0.2**（原值保留，未静默覆盖）；`reason` 逐字＝`原批准值为反向值;本改依源头方向句纠正、待追认`；`_meta.directionFix.approval` 逐字含「**待所有者追认**」（V5／V6 PASS）。两条 `approvalRef` 仍为 `L-51`。
- **未越界改动**：除 `value`／新增 `directionFix` 外，22 条既有字段**逐字未改**（V7 `差异条=[]`）；`values` 条数 22→22（V8）。
- **源头位点（本人复核，非引用）**：`派生量与动力学.md` L610「`g(d) = 1 / (1 + β·d)`」／L617「| 情绪 | **小** | 情绪摆得开——她可以一下子很高兴 |」／L618「| 感情 | **大** | 关系推不动——数周才会动一格 |」／L620「…在参数上就是:`β_emo` 小,`β_aff` 大。」；`参数清单.md` L258／L242「位移刚度 `β_aff`｜感情层,应远大于情绪」；`量化层设计.md` L79「分 `β_emo`(小)/ `β_aff`(大)」。
- **推读（未实测）**：由 L610「β 越大 ⇒ g 越小 ⇒ 越紧」＋L617/L618 得 `β_emo < β_aff` —— 这是**推读**，但被验方已在产物内以可执行判据 `check-stage3b.mjs` L295–L298 落为机检，本人以 §3 的负控制验证该判据非恒真。

## 3 判据④：负控制（真报错）＋正样本

- **真闸门负控制**：把**改前**值装回同一被测结构（`_tmp/verify-beta/nc-root/`，路径与 `app/` 同深度以免相对路径失真；`app/`＝`dist`＋`selfcheck`＋测试所需 data **副本**，未改动任何被检原文）后跑**未改一字的** `check-stage3b.mjs`：`$n _tmp/verify-beta/nc-root/app/selfcheck/check-stage3b.mjs` ⇒ **EXIT=1**，`FAIL  §3 · β 方向依源头方向句:β_emo < β_aff(…)  —  β_emo=0.5;β_aff=0.2`；末行 `[selfcheck-stage3b] 42/43 通过`。
- **正样本（同一闸门、真件）**：`$n app/selfcheck/check-stage3b.mjs` ⇒ **EXIT=0**，`PASS  §3 · β 方向依源头方向句…—  β_emo=0.2;β_aff=0.5`；`[selfcheck-stage3b] 43/43 通过`；`SHA-256(已批准数值)=298645444583e2cc…`（与本人所算一致）。
- **自写仪器负控制**：NCA「改前值 (0.5,0.2) 喂方向判据 ⇒ false」；NCC「伪造新数量级 0.6 ⇒ 多重集判据 false」；NCB 正样本「(0.2,0.5) ⇒ true」。

## 4 发现的差异（不粉饰）

- **D1（编号）**：简报叫追加 `T-361`，但 `T-361` 已被 `worldview-record` 占用（`team/theory-ledger.md` **L6693**，同轮并行任务）⇒ 依台账既有体例（L6576／L6649／L6703「编号照实」）本条实占 **`T-362`**，并在条目内写明。**若所有者要求保留 `T-361`，需与 `worldview-record` 同号共存或由 Lead 重排。**
- **D2（`check-all` 失败项数）**：`fix-beta-direction.md` §5 自报 `failed 1`（仅 `check-world-weather.mjs`）；本人实跑 **`failed 2`**，多出 `check-local-service.mjs`（④「GET /plugins→app/src/core/plugin/host.ts:180(缺 listMounted)」）。两者**均在 β 写域之外**（β 改动只及 `app/data/approved-values-stage3.json` 与一个**被总闸跳过**的写者脚本），故不影响判据①。**多出的一项归因为「本机/当轮环境差异」＝推断，本人只实测到它退出码 1 且与 β 改动无路径关联。**
- **D3（脚注口径）**：`check-all.mjs` 的 `skipList` 含 `check-stage3b.mjs`（理由＝含写操作）⇒ **判据④所依赖的方向判据不在总闸覆盖范围内**，必须单跑；本人已单跑（§3）。

## 5 台账登记（本人写入部分）

- **追加位置**：`team/theory-ledger.md` **末尾**（新 L6707 起），标题行 `## T-362 β 方向纠正入账：β_emo 0.5→0.2／β_aff 0.2→0.5（依源头 L620；**原 L-51 批准值为反向值，已在台账标明待所有者追认**）＋ 独立核验三态（`verify-beta`，2026-10-15）`。
- **写前读数**：`f0bf7ffe382523a424624030a987071abce2e8034ab80755cf174d4e218e46f6`／1008550 B／**6705 行**；**写后读数**：`d1fc646f48452a3c3bb5ac12a909e3e04b1bca7286d3fd69814590d37ada8cbd`／1012856 B／**6719 行**。
- **只追加已证**：`cmp <(head -6705 team/theory-ledger.md) _tmp/verify-beta/ledger-before.md` ⇒ **PREFIX_IDENTICAL**（前 6705 行逐字节未变）；`grep -c '^## T-362'` ⇒ **1**。

## 6 未核／残留风险

1. **未定项未动**：`beta_aff_over_beta_emo_multiplier`（`app/data/numeric-landing-20261015.json` L304／`app/src/core/compile/param-ranges-derived.ts` L280 的 `awaitingOwner`）本次未改，改后比值 2.5 的裁定**核不到**（不在本单判据内）⇒ **无法判定**。
2. **`inertia.beta_aff` 消费点**：本人 `grep` 复核 `app/src`／`app/dist` 命中仅 `approved-config.ts` L140／L183 与 `undetermined.ts` L39 ＝ 与报备一致；**「无其他消费点」在本单为推读（grep 未必穷尽），未逐调用链实测。**
3. **本单未动**：`app/data/**`、`app/src/**`、`app/dist/**`、`app/selfcheck/**`、`app/reports/fix-beta-direction.md` 一字未改（写域＝`team/theory-ledger.md`、本报告、`_tmp/verify-beta/**`）。
