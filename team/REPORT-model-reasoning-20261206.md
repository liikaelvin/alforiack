# 执行报告 · 模型配置思考等级 ＋ 四条检查器尾巴

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-MODEL-REASONING-20261206` |
| 执行 | **Lead** |
| 提交 | `fdce2cd`（A：思考等级接线）／`c7c2d63`（T：四条尾巴） |
| 结论 | **A1–A6、T1–T5 全过**：思考等级真的进了每轮请求（低/高请求体逐字不同、默认逐字不变）；四条尾巴全修；`gate-fast` **29 步 PASS** |

---

## 一 · 路 A：把「思考等级」接上

### A1 `LlmRequest`（`app/src/types/llm.ts`）

```diff
+  /**
+   * 〔思考等级〕**可选**：这一轮要模型想多深。…不给 ⇒ 请求体不带该字段，与改前逐字相同。
+   */
+  readonly reasoningEffort?: 'low' | 'medium' | 'high';
```

### A2 映射（`app/src/cli/product-model.ts`）

| 配置页 | 请求 |
|---|---|
| 低 | `low` |
| 中 | `medium` |
| 高 | `high` |
| 默认／空／认不出 | **不带字段**（不发明默认值） |

包装只补缺省（请求自己带了 `reasoningEffort` 就不覆盖）；启动写一行 `[model] 思考等级=high（…不静默）`，**不打印 Key**。

### A3 请求体（`app/src/adapters/model-local-endpoint.ts`）

`complete` 与 `stream` **两条路**都按同一映射带 `reasoning_effort`；非 2xx 且请求带了该字段（400/422）⇒ 错误里点名
「本请求带了 reasoning_effort=…：该端点可能不支持思考等级」——不静默假装生效。UI 在「思考等级」下写明
「默认＝不指定；本地端点可能不支持该参数，不支持时这一轮会报错并点名」。

### A4 逐字对比（证据脚本 `app/scripts/check-model-reasoning.mjs`，可复跑）

```
PASS 映射「低」⇒ low／「中」⇒ medium／「高」⇒ high／「默认」⇒ undefined／「」⇒ undefined／「乱七八糟」⇒ undefined
PASS 不给 ⇒ 包装层补上 high
PASS 调用方自己带了 low ⇒ 不覆盖
PASS 低 vs 高：请求体逐字不同
PASS 低：带 reasoning_effort="low"
PASS 高：带 reasoning_effort="high"
PASS 低 vs 高：除该字段外其余逐字相同
PASS 默认：请求体里没有 reasoning_effort 键
PASS 默认：与未包一层时的请求体逐字相同
MODEL-REASONING PASS
```

### A6 单角色模型死控件

模板里早已没有 `#char-model`／`#char-reasoning`／`#save-character-model`，只剩一段"点了就弹没接"的监听；
已删除，并在模型屏／设置页都保留「整台机器共用一个模型」的说明。**不再让用户填完再被告知没接**。

---

## 二 · 四条尾巴

| # | 改动 | 证据 |
|---|---|---|
| T1 | `build-product` 的 `/health` 就绪从「150×100ms＝15s 死线」改成**退避轮询**（100ms×1.5，封顶 1s，总预算 60s）；失败信息也改成「60s 内没就绪（退避轮询）」 | 连续 **3 次**冒烟全过：`[10/10] 冒烟通过（三步：/health 200 → /v1/models 200 → /app/open 200）` ×3 |
| T2 | `h126` J3 脱开 `app/runtime`：每次**从空库**用 `ingest` 造两句旧库 → 写临时 JSON → 读回当夹具；「旧条目 sha 不变＋只追加」断言一字未减（details N→N+1 等） | `H126 SCENE INTERNAL CHECK PASS checks=63`；干净环境同样 PASS（不再依赖运行态） |
| T3 | `r116` 注入点**从现行结构派生**（正则定位 `{ weather: '雪', was:` 再插数值通路）；形状变了会明确报「夹具形状已变」并判红，不静默 | `R116 WEATHER CLARIFY PASS checks=31` |
| T4 | `check-shared-purity` 的模块级可变状态改按 **AST** 判：`let`／`var` 只要不在函数体内就红（**顶层 `if (true) { let x = 1 }` 也红**）；函数内 `let` 不误报 | 负控：`模块级可变状态`／`顶层块内 let` 均真红；`干净样本`／`函数内 let` 不误报；`core/shared` 8 件 PASS |

T5：以上四条全过；`gate-fast` 29 步；`app/data` 0 diff；档案不动。

---

## 三 · 边界与读数

- `GATE-FAST PASS（95.9s；29 步）`；`RESULT: UI CHECK PASS`；`tsc` exit 0。
- `app/data/**` 0 diff；写入口仍 5；`product/archives/index.json` 未动；`product/**` 只由 `build-product` 生成。
- 基线唯一上调：`adapters/model-local-endpoint.ts::createLocalEndpointModel` **145 → 153**（思考等级序列化两处 payload ＋ 错误点名，真实 +8 行，行为不变；已在 reason 里写明）。
- 没动 `model-routes.json` 的超时/重试字段（§三.3）；没有偷偷补默认值（§三.2）。

## 四 · 风险

1. **端点支持不一致**：`reasoning_effort` 是 OpenAI 兼容约定，部分本地端点会 400/422——现在错误里点名字段，不会静默；若某端点直接忽略未知字段，用户看到的是"高"没效果，UI 已提前说明"本地端点可能不支持"。
2. `h126` 现在自造夹具，不覆盖"真实历史库升级"的场景（原断言也只是某一份运行态快照）；若要覆盖真实旧库迁移，应另做样本库。
3. `check-model-reasoning.mjs` 未接门禁（本单要求 29 步不变）；建议下一单考虑并入（约 200ms）。
