# 执行报告 · act-readings.zero 按 act-weights 重建

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-ACT-READINGS-20261206` |
| 派单 | Lead |
| 执行 | Lead（本人，未转派） |
| 日期 | 2026-12-06 |
| 提交 | `4d9b7fb fix(data): act-readings 的 zero.push 按 act-weights 重写，恢复 s5 装载（36 格）` |
| 结论 | **通过**：36 格对齐、49 格 mismatch 0、装载口不抛、s5→s6→s7 produced、门禁 22 步全 PASS、成品已同步 |

---

## 一 · 做了什么

`app/data/act-readings.json` 的 `acts[*].zero.push` 逐位重写为 `app/data/act-weights.json` 的 `acts[act][dim]`。

- 只改数字，36 格：`露`／`给`／`要`／`挡`／`攻`／`退` × `d_joy`／`d_sadness`／`d_disgust`／`d_fear`／`d_anger`／`d_relief`
- 未动：`name`、`intent`、`basis`、`_meta`、`_formula`、`_source`、`_polarity`、`_neutral`、`_acts`、`_acceptanceNote`、`_implicature`，以及 `surprise` 七格与 `平` 行全 0
- 键序、1 空格缩进、末尾换行保持原样（做法：读 JSON → 改值 → `JSON.stringify(obj, null, 1) + '\n'`；先验证过「不修改任何值时往返输出与原文件逐字节相同」，才用它落盘）

改动面：`app/data/act-readings.json | 72 ++++---`，1 file changed, 36 insertions(+), 36 deletions(-)。

---

## 二 · 验收证据（原始输出）

### A1 49 格逐位相等

```
A1: acts=7 cells=49 mismatch=0
```

### A2 装载口通过（工作区根）

```
A2: loadActData OK; rows=7 matrix=loaded
```

成品根另装一次：

```
product loadActData OK rows=7
```

### A3 链路跑通（自备探针：`runPipeline`，`actDelta:true` + `actData` 注入）

```
PASS A3 s5 status=produced
PASS A3 s6 status=produced
PASS A3 s7 status=produced
A3 s5 act=要 actPush={"d_joy":-0.0211,"d_sadness":-0.015,"d_disgust":0.0145,"d_fear":0.07499094400000002,"d_anger":0.23207533200000008,"d_relief":-0.0245,"surprise":0.020025}
A3 s7 keys=classId,current,impact,step,skipped,resting,impulseLeg
A3 PASS
```

（`actPush.d_joy = -0.0211` 正是新的端点值，证明新数字进了推动量，不是另算一份。）

### A4 门禁全绿

```
GATE-FAST PASS（60.6s；22 步）
```

22 步逐行均 PASS（tsc --noEmit、check-deps 7/7、check-layers、check-prompt-layers、check-prompt-layers-wire、check-stable-identity、check-memory-tamper、check-prompt-log-v2、check-charter-contract 69/0、check-charter-memory-write 76/0、check-charter-tidy-maintain 96/0、check-charter-recall 50/0、check-charter-integration 56/0、check-charter-yellows 36/0、check-charter-three-chains 63/0、check-charter-expectation-e2e 56/0、check-expectation-continuation 28/0、check-clock-sources、check-persist-gateway、check-model-tools、check-llm-tools、check-persist-staging）。

### A5 成品同步

```
[build-product] 完成：product/ 已是当前 dist＋data＋ui＋prompts 的镜像。
--- cmp (source vs product) ---
SAME
```

### A6 改动面干净

```
commit 4d9b7fb52d60ae3d9686df55c2ea4f3341ac99ca
Author: Lead <lead@local>

    fix(data): act-readings 的 zero.push 按 act-weights 重写，恢复 s5 装载（36 格）

 app/data/act-readings.json | 72 +++++++++++++++++++++++-----------------------
 1 file changed, 36 insertions(+), 36 deletions(-)
```

`git show HEAD -- app/data/act-readings.json` 逐行核：36 处删、36 处增全部是 `"d_xxx": 数字,` 形式的数字行。

---

## 三 · 反作弊自查（B1–B5）

| # | 判据 | 结论 | 证据 |
|---|---|---|---|
| B1 | `act-weights.json` 一字未改 | 通过 | `git diff --stat app/data/act-weights.json` ⇒ 0 行 |
| B2 | `act-matrix.json` 一字未改 | 通过 | 同上路径并入同一条命令 ⇒ 0 行 |
| B3 | `act-feel.ts`／`act-data.ts` 装载校验未放宽 | 通过 | 同上（`app/src/core/act-feel.ts`、`app/src/core/init/act-data.ts` 一并核）⇒ 0 行 |
| B4 | `product/**` 无手改痕迹 | 通过 | 只跑 `build-product.mjs`；`cmp` 得 `SAME`；`git status` 无 product 条目（product 已被 ignore，内容由脚本生成） |
| B5 | 36 格之外无顺带改动 | 通过 | `git diff --stat b508f50 HEAD` ⇒ 只有 `app/data/act-readings.json`；diff 逐行只有数字行 |

---

## 四 · 六条边界执行情况

1. 未改 `act-weights.json` — 对，见 B1。
2. 未改 `act-matrix.json` — 对，见 B2。
3. 未手改 `product/**` — 对，仅 `build-product.mjs`，见 A5/B4。
4. 未顺手重估 `_implicature`、`basis`、`name` 或任何 weights 数字 — 对，diff 只有 36 个数字行。
5. 未放宽 `act-feel.ts:472 assertActReadings` 的校验 — 对，见 B3。
6. 除这 36 格外没有别的装载错误 — 对：`loadActData` 一次装载七件（含可选 matrix）全过，无第二个抛点。

---

## 五 · 遗留 / 需注意

1. **工作区仍有一个不相关未提交改动**：`app/data/source-lines.json`，diff 只有 `generatedAt` 时间戳（`build-product` 的生成物）。进仓前它就是 M 状态；按「只提交 act-readings」的边界，未提交、也未回滚。
2. **环境无 `node` 在 PATH**：门禁、构建、探针均用 bundled node（`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`，v24.21.0）执行。
3. **仓根 `package.json` 是 0 字节**：在仓根用 `node -e`／`node -p` 会 `ERR_INVALID_PACKAGE_CONFIG`（脚本文件放在 `app/` 下不受影响）。复验时避开仓根 `-e`。
4. **数值变大是设计值**：旧读法表是新基线的约 0.1418 倍，修好后端点回到 weights 原值。若有人拿旧缩放读数对照，按设计更新仪器，不许反向改 weights。
5. **残余风险（照单不打折）**：`act-weights.json` 每次重定基线会再次与读法表脱钩，建议另开一单在 `gate-fast` 加一步纯 JSON 比对把这对表钉死；本单未做，未改门禁口径与 22 步计数。

---

## 六 · 回滚

```bash
git checkout 4d9b7fb^ -- app/data/act-readings.json
node app/scripts/build-product.mjs
```

（回滚后装载口会重新抛错，仅用于撤销失误。）
