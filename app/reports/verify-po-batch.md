# 核验报告：8 条默认落实（verify-po）

判据（冻结，开工前逐字抄录任务简报，不得加试/换词表/改样本量）：
「核验：抽 ≥6 条回查；**逐项对账“只动了已批数值”**（多动一处即不通过）；核未新增写入口、断言真报错；自己跑 `check-all`；负控制 ≥2。」
判据基准（逐条照抄「所有者 2026-10-16 已批」）：PO-09 六维基线维名＝句长／动作密度／比喻温度／自我暴露／主动性／称呼方式，`self_concept` 上限＝8；PO-10 `定义层` 的 0.5＝中立点（非门槛）；PO-12 长度预算归提示词工程，团队自定；PO-17 Cap 只降不升（追认）；PO-18 巩固默认＝最低保留 20%／约 3 天后明显下降／曲线缓（写明参数映射）；PO-19 封顶只夹下降量；PO-20 上游冲突三者取最小，τ／s／A_min／span 团队区间；PO-21 拒绝文案换成资产那句（`REFUSAL_ONE_SENTENCE`）。

**结论（三态）：部分通过** —— 抽样 7/7 条的**数值本身**与已批默认逐项相符；「只动了已批数值」对账出 **1 处多动/偏差**（PO-19 默认值未切换）＋ **2 处到位未接线的偏差**（PO-20 区间闸／PO-21 总闸 skip）；写入口与断言真报错两项**通过**；`check-all` 自跑通过（但清单见下）。

---

## 0. 方法与指纹（另写仪器，不引用被验方脚本）

被测件指纹（核验方当场 `sha256sum`，读数与指纹同时引用）：

| 件 | 字节/行 | sha256[0:16] |
|---|---|---|
| `app/reports/record-owner-defaults.md` | 4219 B／43 行 | `7656576ea0609f9f` |
| `app/reports/impl-po9-po10.md` | 5056 B／34 行 | `82737218b0bccfe9` |
| `app/reports/impl-po17-20.md` | 9789 B／77 行 | `3d90faf49ea7a759` |
| `app/reports/impl-po21.md` | 5739 B／66 行 | `bdb51f5642cf8395` |
| `app/data/init-expression-baseline-names.json` | 1021 B | `b65d19a328af6725` |
| `app/data/approved-values-memory.json` | 12427 B | `d49365eab938f4f9` |
| `app/src/core/protection/refusal-visibility.ts` | 7277 B | `ae5c6232f94b5857` |
| `app/src/adapters/ui-api.ts` | — | `a1fe2f1ff525a6af` |
| `定义层.md` 前 761 行（纯新增行不变量） | — | `d8c3673d0d78446d` |

核验方仪器（全部另写，未调用 `app/selfcheck/check-po*.mjs`）：
`_tmp/verify-po/vcheck.mjs`（33 断言＋8 负控制，实跑 `failed=0`）、`_tmp/verify-po/nums.mjs`／`nums2.mjs`（窗口内改动件＋数值字面扫描）、`_tmp/verify-po/nc-cap9.json`／`nc-name.json`（破坏件，**不覆盖原文件**）。
**推读与实跑分列**：下文标「实跑」＝本人当次执行读数；标「推读」＝由源码/文档行直接判读。

---

## 1. 抽样回查（抽 7 条，≥6）

| # | PO | 回查动作（独立复算） | 读数（实跑） | 判 |
|---|---|---|---|---|
| 1 | PO-09 | 读数据件 `baselineDimensions` 六行维名，与派单批件逐字对序；`selfConcept.maxEntries` | `[句长/动作密度/比喻温度/自我暴露/主动性/称呼方式]`；上限 `8`；`exp_baseline_1…6` 对位（`spec-init-27values.md:24–29` 实为第 17–22 项，引「L24–L29」**指行号、不是项号**，对得上） | 通过 |
| 2 | PO-10 | `定义层.md` 末三行＋前缀哈希 | `:763–765` 命中行标「0.5＝中立点（2026-10-16 所有者批）」；前 761 行 sha 与 impl 自陈同值 `d8c3673d0d78446d` ⇒ **纯新增行** | 通过 |
| 3 | PO-17 | `violatesCapMonotonicity` 三例 | 60→20=`false`；20→60=`true`；`null`→60=`false`；三级点值实读 `{普通:100,重要:60,核心:20}` | 通过 |
| 4 | PO-18 | 按式 `F(t)=fMax·(1−(1+t/t*)^(−α))` 独立复算 | `F(259200)=40`（=F_max/2）；保留率下沿 `20.0000207`（渐近）；上界→`80`；η 区间 `[0.1,0.3]`／点 `0.1`；`mapping` 恰三句 | 通过（数值层） |
| 5 | PO-19 | 只夹下降量复算式 ＋ **产品默认**实读 | `effectiveForgetting(…,n=0)` 传 `'decrement'` ⇒ `66.3`（正确）；**不传 ⇒ `20`**（默认仍 `'total'`，仍把 n=0 压到 cap） | **偏差（见 §3-①）** |
| 6 | PO-20 | 四组取最小 ＋ 四区间 | 四例全＝`Math.min`；区间实读 `A_min[0,2]／span[4,12]／τ[1,3]／s[0.5,2]` | 数值通过／接线**偏差（见 §3-②）** |
| 7 | PO-21 | `createRefusalNotice({result:'拒绝'}).userText` ＋ 资产原句 | `用户的消息被世界拒绝了。`；逐字命中 `世界系统.md:841`；非拒绝 ⇒ `''` | 通过（但总闸 skip，见 §3-③） |

**PO-12**：全批窗口内改动件清单（`_tmp/verify-po/nums2.txt`）**不含**任何长度预算件 ⇒ 「未动」与「归提示词工程」一致（**推读**：以窗口外无 `PO-12` 相关字面为证，未做全库长度预算基线比对）。

---

## 2. 前置单自陈回查（不采用其结论，逐项复算）

- `record-owner-defaults.md` **4219 B／43 行／`7656576ea0609f9f`** ⇒ 与自陈**逐项相符**（实跑）。
- `team/pending-owners.md` 行尾 `已闭（2026-10-16 所有者批）` 恰 **7** 行：`:34` PO-09／`:35` PO-10／`:84` PO-17／`:85` PO-18／`:86` PO-19／`:87` PO-20／`:88` PO-21；末行 `:93` 追加计数「**7** 条已闭 ⇒ 待所有者 **21 − 7 ＝ 14**」（实跑）。
- `team/theory-ledger.md`：**`T-401`** 在 `:7433`，文件 **7445** 行，末行为审批状态；自陈的「改后 11786 B／93 行」（`pending-owners`）与实读 `93` 行一致（实跑）。
- ⚠️ 一处自陈**不准**：交接称台账为「`:7433`，末行 `:7445` 审批状态」正确；但 `team/spec-breakpoints-rulings.md` 在窗口内（18:20）**被 rec-defaults 单改过**，不在 impl 单写域声明内 —— 属第 1 单写域，**不判为越域**，仅登记。

---

## 3. 逐项对账「只动了已批数值」（多动一处即不通过）

扫描口径：本批窗口 `2026-10-16 18:19–18:35`，用 **mtime 仪器**列出全部改动件（排除 `dist`／`_tmp`／`.pnpm-store`）：**26 件**（`src` 11／`data` 2／`selfcheck` 3／`reports` 6＋本报告／`team` 3／根 `定义层.md`）；再对 `src|data|selfcheck` 逐行抽数值字面人工逐条核（`_tmp/verify-po/nums2.txt`，253 行）。

**已批数值实读 ≡ 批件（无一被改写）**：`self_concept=8`；六维名六项；`F_max=80`／`t*=259200`／`α=1`；`η∈[0.1,0.3]` 点 `0.1`；`A_min[0,2]`／`span[4,12]`／`τ[1,3]`／`s[0.5,2]`；三级点值 `100/60/20`（承自 `参数清单.md:282` #58，未重写）；PO-21 文案 `用户的消息被世界拒绝了。`。

**多动／偏差登记（3 例）**：

| # | 项 | 事实（实跑/推读） | 判 |
|---|---|---|---|
| ① | **PO-19 默认值未切换（1 处多动/偏差）** | **实跑**：`effectiveForgetting` 不传 `capScope` ⇒ `value=20`（旧字面式 `min(max(0,O−n·ρ),cap)`），传 `'decrement'` ⇒ `66.3`。**推读**：`forgetting.ts:116` `const scope = inputs.capScope ?? 'total'`；批准件自陈 `legacyLiteralKeptFor` 亦承认默认仍是旧式。⇒ 已批默认「封顶只夹下降量」**未成为产品默认**，落的是**可选口径** | **多动/偏差 1 处** |
| ② | PO-20 区间闸「已实现未接线」 | **推读**：`initialActivation`／`requireRetrievalRanges` 在 `app/src` 内**无产品调用方**（仅 `core/memory/index.ts` re-export 与自检件）；而 `app/src/cli/{debug-page:110,mobile-client-smoke:78,stage107:90,ui-shell:112}.ts` 仍写死 `initialActivation:1, retrievalThreshold:0.5, decayExponent:1, usageBoost:1` ⇒ **同一批参数在库里存在两套数值**（已批 `A_min .5／span 8／τ 2／s 1` 对测试字面 `1／0.5`） | 到位未接线**偏差** |
| ③ | PO-21 总闸 skip | **实跑**：`check-all.mjs` `skipList` 含 `check-po21.mjs`（理由「含写操作」） ⇒ PO-21 的机检**不进总闸** | 覆盖**偏差**（非数值） |

**未发现**其它项被顺手改动：`app/data/approved-values-stage3.json`（10-15 19:35）、`app/src/core/{expression.ts,persona/**,world/**}`、`types/memory.ts`、`check-a1-rest.mjs`、`ui-api.ts` 均**不在窗口内改动件清单**（实跑 mtime 仪器）。`library.ts`／`undetermined.ts` 窗口内改过，其数值字面逐条核后全为**出处行号／承自文档的既有值**（`forgetting.ts` 的 `0.58/0.442/0.337/0.25` 与 `记忆系统.md:310–313` 逐字一致）。

⇒ **「多动一处即不通过」判据满足**：**1 处**多动/偏差（①）⇒ **本项判不通过（对账项）**；全批结论据此为**部分通过**。

---

## 4. 写入口 / 断言真报错 / check-all / 负控制

- **写入口未新增**：`app/src/adapters/ui-api.ts` 窗口内**未改动**（sha `a1fe2f1ff525a6af` 与 impl 自陈同值）；`WRITE_ACTIONS` 实读**恰 5 条**；dist 运行时 `WRITE_ACTIONS.length=5`（实跑）。**通过**。
- **断言真报错（核验方负控制，非复用被验方）**：
  - NC-A：把数据件 `maxEntries 8→9` 生成破坏件 `_tmp/verify-po/nc-cap9.json`（sha `9f7e6683b4cec283`）⇒ `validateBaselineNames` **真报错**「self_concept 上限不符：件=9 批=8」；同函数在原文件上**通过**（正样本）。
  - NC-B：把第一维名 `句长→话长话短` ⇒ **真报错**「第 1 行维名不符：件=话长话短 批=句长」。
  - NC-C：PO-21 判据（`userText===资产那句`）在坏样本「仍用旧文案」上**判红**，在真件上**判绿**。
  - `vcheck.mjs` 内 8 条负控制（F_max=90／t*=86400／平均冒充取最小／维名对调／上限 9／反向单调实现／坏曲线／坏聚合）**全判红**。⇒ **负控制 ≥2 且真报错，本检查有效**。
- **`check-all`（自己跑）**：`"$n" app/selfcheck/check-all.mjs` ⇒ **exit 0**，`{"total":104,"passed":86,"failed":0,"skipped":18,"exit":0,"failures":[]}`，耗时 **4.7 s**；skip 清单**含 `check-po21.mjs`**（见 §3-③）。**通过（带保留）**。
- `check-citations`（自跑）：`total=1113 exact=350 lineoff=472 textmismatch=0 undecided=291`、exit 0 —— 与 `rec-defaults` 单自陈的 `1105/342/472/0/291` **不同**（本批其余单落文后 +8 条）。

---

## 5. 证据合约（最终改动之后自跑）

| 命令 | 退出码 | 尾部读数 |
|---|---|---|
| `test -s app/reports/verify-po-batch.md` | **0** | `ARTIFACT_OK`（非空；字节／指纹见 §6 末行） |
| `test -s app/reports/record-owner-defaults.md` | **0** | `ARTIFACT_OK 4219 B / 43 行 / sha256[0:16]=7656576ea0609f9f` |
| `"$n" app/selfcheck/check-citations.mjs .` | **0** | `CITATIONS total=1113 exact=350 lineoff=472 textmismatch=0 undecided=291` |
| `"$n" app/selfcheck/check-all.mjs` | **0** | `{"total":104,"passed":86,"failed":0,"skipped":18,"exit":0,"failures":[]}`（4.7 s；skip 含 `check-po21`） |
| `"$n" _tmp/verify-po/vcheck.mjs` | **0** | `读数 断言=33 负控制=8 failed=0` |

## 6. 交给所有人的三行

① 报告路径＋指纹：`app/reports/verify-po-batch.md`（自指指纹**写死在报告里就会因写入自身而失效** ⇒ 以 `_tmp/verify-po/contract.sh` 的 C1 读数为准：`ARTIFACT_OK 11446 B / 105 行`）。
② 六条结果：PO-09 通过／PO-10 通过／PO-17 通过／PO-18 通过（数值层）／PO-19 **偏差（默认未切换）**／PO-20 数值通过·接线偏差；写入口通过、断言真报错通过、`check-all` 通过（PO-21 被 skip）。
③ 多动/偏差：**多动 1 例**（PO-19 默认 `'total'`）；**到位未接线/覆盖偏差 2 例**（PO-20 区间闸未接产品路径且与 CLI 字面两套数值；PO-21 机检被总闸 skip）；未发现其它项被顺手改动（0 例）。
