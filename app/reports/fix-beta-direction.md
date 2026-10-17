# fix-beta-direction —— β 方向纠正（β_emo < β_aff）

写域内改动：`app/data/approved-values-stage3.json`、`app/selfcheck/check-stage3b.mjs`。本报告只陈述**改了什么、测了什么**，不下「无影响／等价」一类断言。

## 1 源头式子与方向句（逐字）

| # | 位置 | 原样句 |
|---|---|---|
| S1 | `派生量与动力学.md` L610（代码块内） | `g(d) = 1 / (1 + β·d)` |
| S2 | `派生量与动力学.md` L617 | `\| 情绪 \| **小** \| 情绪摆得开——她可以一下子很高兴 \|` |
| S3 | `派生量与动力学.md` L618 | `\| 感情 \| **大** \| 关系推不动——数周才会动一格 \|` |
| S4 | `派生量与动力学.md` L620 | `> **"她情绪化,但有分量"这句话,在参数上就是:\`β_emo\` 小,\`β_aff\` 大。**` |
| S5 | `参数清单.md` L241 | `\| 47 \| **位移刚度 \`β_emo\`** \| 情绪层 \| 框架 \| ⚠️ \|` |
| S6 | `参数清单.md` L242 | `\| 48 \| **位移刚度 \`β_aff\`** \| 感情层,应远大于情绪 \| 框架 \| ⚠️ \|` |
| S7 | `量化层设计.md` L79（本次定点复核该行） | `\| 位移刚度系数 \| \`dyn_stiffness\` (\`β\`) \| **给定输入时**多难推动;\`g(d)=1/(1+βd)\`。分 \`β_emo\`(小)/ \`β_aff\`(大) \|` |

**方向推导（只用 S1＋S2/S3＋S4，不外推）**：S1 下 β 越大 ⇒ `g` 越小 ⇒ 位移越紧（越推不动）；情绪「摆得开」＝松、感情「推不动」＝紧，S4/S6 明写 `β_emo` 小、`β_aff` 大 ⇒ **须 `β_emo < β_aff`**。

## 2 现行值与批准痕（改前）

| 登记 id | 改前位置 | 原样句 | 批准痕 |
|---|---|---|---|
| `inertia.beta_emo` | `approved-values-stage3.json` L268（单位 L269 `"每轮"`） | `      "value": 0.5,` | `"approvalRef": "L-51"`（L265）／`"approvalDate": "2026-10-12"`／`tier ③` |
| `inertia.beta_aff` | `approved-values-stage3.json` L280（单位 L281 `"每轮"`） | `      "value": 0.2,` | 同上（L277） |

改前 `β_emo 0.5 > β_aff 0.2` ＝ 与 S2–S4／S6 **反向**。另：`beta_aff` 条目自带的（改前 L282）`"note": "同上;感情比情绪更慢"` 与其自身的 0.2 **方向相反**；该注文与源头方向句一致，本次未动。

## 3 代码里哪里读这两个值

| # | 位置 | 原样句 |
|---|---|---|
| C1 | `app/src/core/numeric/approved-config.ts` L139–L140 | `  const betaEmo = scalar('inertia.beta_emo');` ／ `  const betaAff = scalar('inertia.beta_aff');`（值取自 JSON，代码不硬写数） |
| C2 | `app/src/core/numeric/approved-config.ts` L182–L183 | `      betaEmo: betaEmo ?? 0,` ／ `      betaAff: betaAff ?? 0,`（聚合成 `Stage3ApprovedConfig`） |
| C3 | `app/src/core/numeric/dynamics.ts` L35–L36 | `export function softConstraint(displacement: number, beta: number): number {` ／ `  return 1 / (1 + beta * displacement);`（用**传入**的 β，形状直连 S1） |
| C4 | `app/src/core/numeric/dynamics.ts` L50–L51 | `  if (typeof beta !== 'number' \|\| !Number.isFinite(beta)) {` ／ `    return undetermined<number>('inertia.beta_emo');`（β 缺 ⇒ 未定，不填默认值） |
| C5 | `app/selfcheck/check-stage3b.mjs` L275／**L277（改前）** | `  const beta = config.status === 'resolved' ? config.value.betaEmo : null;` ／ `  const expected = 1 / (1 + 0.5 * 0.5);`（⚠️ **硬写 β=0.5**，改向会失真） |

`app/src/**` 与 `dist/**` 内**无** β 的数值硬写（grep 命中仅 id 字符串与读取语句）。**实测：`inertia.beta_aff` 在 `app/src/**` 里除 C1／C2 外无消费点**（全文命中＝`undetermined.ts` L39、`approved-config.ts` L140）——现状陈述，不是影响判定。

## 4 改了什么

**4.1 数据 `app/data/approved-values-stage3.json`**
- **只换向、不新增数量级**：`inertia.beta_emo: 0.5 → 0.2`（改后该值在 L276）／`inertia.beta_aff: 0.2 → 0.5`（改后 L294）；两条 value 多重集改前/改后同为 `[0.2, 0.5]`。
- **不静默覆盖 L-51**：每条**新增** `directionFix` 对象 ＝ `{priorApprovedValue, changedOn:"2026-10-15", basis(带行号出处), reason}`，`reason` 逐字 `原批准值为反向值;本改依源头方向句纠正、待追认`。
- `_meta` **新增** `directionFix` 键（只增键、未改既有键）：原 L-51(2026-10-12) 批准的是反向值，本改依源头方向句纠正、**待所有者追认**，原值保留在各条 `priorApprovedValue`。
- 既有字段（`tier`/`approvalDate`/`approvalRef`/`proposal`/`proposalSection`/`unit`/`note`）一字未改；条数仍 22、id 序列不变。

**4.2 最小必要件 `app/selfcheck/check-stage3b.mjs`**
- §3 期望值不再硬写 β：`1/(1+0.5*0.5)` → `beta === null ? Number.NaN : 1 / (1 + beta * d)`（`d = 0.5` 是位移，不是 β）；`M.softConstraint(0.5, 0.5)` → `M.softConstraint(d, beta)`；文案 `β=0.5` → 实测 β。算式仍由检查器自带（不调产品函数求期望）。
- **新增 1 条方向判据**（依 S2–S4／S6，非自创方向）：`§3 · β 方向依源头方向句:β_emo < β_aff(派生量与动力学 L615–L620;参数清单 L241–L242)`。结论数 42 → 43。

## 5 回归读数（逐件：命令＋退出码）

`$n` ＝ `C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`

| 命令 | 退出码 | 尾行 |
|---|---|---|
| `$n app/selfcheck/check-param-ranges.mjs` | **0** | `[check-param-ranges] 九条：9/9 通过（… band=26／gap=3／enum=2／合计=31／derived=18／pending=5 非零断言已过；…）` |
| `$n app/selfcheck/check-code-health.mjs` | **0** | `PASS ⑥ 写入口恰 5 条  —  条数=5;期望=5;清单=["POST /init/archive","POST /init/compile","POST /init/confirm","POST /init/restart","POST /turn"]` |
| `$n app/selfcheck/check-all.mjs` | **1** | `[check-all] {"total":40,"passed":29,"failed":1,"skipped":10,"exit":1,"failures":[{"file":"check-world-weather.mjs","code":1,"error":""}],…}` |
| `$n app/selfcheck/check-dist-sync.mjs`（未动 dist，仍跑） | **0** | `[dist-sync] 源 .ts=139;dist .js=139;.d.ts=139;.js.map=139` ／ `[dist-sync] PASS —— 一一对应=true` |
| `$n app/selfcheck/check-stage3b.mjs`（本次改动的直接闸门） | **0** | `PASS  §3 · β 方向依源头方向句:β_emo < β_aff…  —  β_emo=0.2;β_aff=0.5` ／ `[selfcheck-stage3b] 43/43 通过` |
| `$n _tmp/fix-beta/nc-direction.mjs`（独立复核＋负控制） | **0** | `[nc-direction] 7/7 通过` |

- `check-all` 退出码 1 的**唯一失败项**是 `check-world-weather.mjs`（P7 资产对账，世界侧）；**本次改动之前**同一命令的基线读数相同（total 40／passed 29／failed 1／同一文件）⇒ 属既有失败，不在本任务写域内，本次未动。
- `check-stage3b` 自带指纹：`SHA-256(已批准数值)=298645444583e2cc31f78d6ef6fdb4791667a76e7f357a94b9df29fe25a00e0d`。
- 负控制：用改前备份件跑**同一**方向判据 ⇒ **false**（`β_emo=0.5;β_aff=0.2`）⇒ 判据不是恒真。

## 6 未决项／风险

1. **L-51 追认未回**：两条 `approvalRef` 仍指 `L-51`（原批准值为反向值）；本次是「依源头方向句纠正、待追认」，**不是**已获批准的状态改动。若所有者判「方向句错、批准值对」⇒ 回退 `_tmp/fix-beta/before/` 的两个值。
2. **未定项未动**：`app/data/numeric-landing-20261015.json` L304 ／ `app/src/core/compile/param-ranges-derived.ts` L280 的 `beta_aff_over_beta_emo_multiplier`（`awaitingOwner`：β_aff 至少大几倍／β 量纲口径）本次未改；改后登记值给出比值 0.5/0.2，该比值**未获裁定**。
3. `inertia.beta_aff` 无消费点（见 §3）；`unit` 仍为 `"每轮"`（tick 口径属另一单）。
4. `app/verify/**`、`team/**`、根目录正典件均在写域外，未动。

## 7 备份／脚本（写域内）

- `_tmp/fix-beta/before/approved-values-stage3.json`（sha256 `bb814f6c…f965eb8d`）／`_tmp/fix-beta/before/check-stage3b.mjs`（`d8afce15…0aa8cd9`）
- `_tmp/fix-beta/nc-direction.mjs`（独立复核＋负控制）／`_tmp/fix-beta/check-stage3b.after.txt`（改后全量输出）
