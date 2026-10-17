# impl-po9-po10 —— 落 PO-09／PO-10（表达六维基线维名 ＋ `self_concept` 上限；`定义层` 0.5 行标）

**任务**：run「落 8 条已批默认（PO-09/10/17/18/19/20/21）」之 `impl-po910`｜**写域**：`app/data/init-*.json`／`app/src/core/init/**`／`定义层.md`／本报告／`app/selfcheck/check-po9-po10.mjs`／`_tmp/impl-po910/**`
**口径**：所有者 2026-10-16 已批，取值**照抄**批件；本单不另立数、不动其它数值。以下凡「新落」＝新增，**不是替换**。

## 一 · 落了哪几项

| 项 | 落点 | 动作（补｜替换） |
|---|---|---|
| **PO-09** 六维基线维名＝**句长／动作密度／比喻温度／自我暴露／主动性／称呼方式** | `app/data/init-expression-baseline-names.json`（新件 18 行）＋ `app/src/core/init/expression-baseline-names.mjs`（新件 57 行） | **新落**（全库原无维名列）：`app/reports/spec-init-27values.md` L24「| 17 | 话长话短 |」、`app/reports/spec-init-27values.md` L29「| 22 | 表达基线第六维 |」、`app/reports/spec-init-27values.md` L60「第 17–22 项表达六维基线」、`初始化清单.md` L348「**不许出现第二套命名**」 |
| **PO-09** `self_concept` 上限＝**8** | 同两件（`selfConcept.maxEntries`） | **新落**（原为「必须所有者」）：`app/reports/spec-init-27values.md` L35「**形状已定，条数上限不给数**」；`参数清单.md` L379「**设上限**——不设就失去区分度」 |
| **PO-10** `0.5＝中立点`（**非门槛**） | `定义层.md` **末尾**新增行标（L762 空行＋L763–L765，块内自陈「只新增行」） | **纯新增行**（以上正文一字未改：改前 761 行 sha256[0:16]=`d8c3673d0d78446d`，改后 `head -761` 复算同值） |

**内部名映射**（照抄既有登记，本单不造）：上表六名逐位对上该件的第 17–22 项；内部名 `exp_baseline_1`…`exp_baseline_6` 与 `self_concept` 一字未改。

## 二 · 验证（命令 ＋ 读数，均在最终改动之后跑）

| 命令 | 退出码 | 读数（尾） |
|---|---|---|
| `"$n" app/selfcheck/check-po9-po10.mjs` | 0 | `判据A 件=句长／动作密度／比喻温度／自我暴露／主动性／称呼方式｜批=…`／`判据B 件=8｜批=8`／`判据C 行标命中=1｜只新增行标记=true`／`负控制 N1 缺一行=真报错 N2 维名对调=真报错 N3 重名=真报错 N4 上限改 9=真报错`／`读数 断言=3 负控制=4 failed=0` |
| `"$n" _tmp/impl-po910/nc-file.mjs`（**文件级**负控制） | 0 | `原数据抛错=false（须 false）｜坏数据抛错=true（须 true）｜信息=第 6 行维名不符：件=称呼 批=称呼方式` |
| `"$n" app/selfcheck/check-all.mjs` | 0 | `{"total":103,"passed":85,"failed":0,"skipped":18,"exit":0,"failures":[]}` |
| `"$n" 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json` | 0 | 无输出（`tsconfig.build.json` 只含 `src/**/*.ts`，本单未改任何 `.ts`） |
| `"$n" app/selfcheck/check-citations.mjs` | 0 | `CITATIONS total=1113 exact=350 lineoff=472 textmismatch=0 undecided=291`；本报告名下 8 条引用**全部「逐字命中」**、本件不出现在问题表 |

- **断言可报错**：`check-po9-po10.mjs` 的 4 条负控制逐条验「真抛」；另有一条**文件级**负控制（把数据件改坏后 `validateBaselineNames` 真报错，正常数据上不报错）——两处都对得上。
- **引用逐字**：本报告引文按 `文件:行「原文」` 写法；**最终改动之后**复跑 `check-citations.mjs`，本件名下条目全部判定「逐字命中」（该器只写自己的 `app/reports/citation-audit.md`，不改任何被检文件）。

## 三 · 未决项（只登记，不自行处置）

1. **维名与渲染侧不一致（跨单口径差）**：批件维名第 5／6 维是**主动性／称呼方式**，而渲染侧唯一来源 `app/src/core/expression.ts` L88「`{ index: 5, name: '主动', kind: 'scalar',`」、L89「`{ index: 6, name: '称呼', kind: 'selector',`」仍是**主动／称呼**；`app/src/core/expression.ts` 不在本单写域，本单**一字未改**。
2. **三处自检钉着旧名**：`app/selfcheck/check-injection-form.mjs` L47「`{ index: 5, name: '主动', kind: 'scalar' },`」、同件 L48；`app/selfcheck/check-miss-expr.mjs` L95；`app/selfcheck/check-connect.mjs` L57（按 `6 称呼=` 断言断面形态）。⇒ 谁把渲染侧改成批件名，须先与这三处一并收口；本单不做此判断。
3. **PO-10 的 0.5 语义面只落「行标」**：`定义层.md` L721「**0.5 = 中点**」与 `定义层.md` L729「**零点的语义不同**」这两行正文一字未改（改后行号不变），本单只在其后新增一行标；正文与行标是否需要合并由后续收口单裁。
4. `_tmp/impl-po910/` 内有本单读数件与 `corrupt-names.json`（负控制产物）；`app/reports/citation-audit.md` 被 `check-citations.mjs` 按既有行为重写（本单只跑该器，未手工改它）。
