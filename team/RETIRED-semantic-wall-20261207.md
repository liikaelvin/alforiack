# 退役登记 · 语义墙（次元壁的模型判定那一套）

> 日期：2026-12-07　｜　关联：`TASK-JAILBREAK-S15-20261207`
> 裁决：所有者 2026-12-07「**语义墙不要了**；世界合规降级成提示词风格；真正要的是防越狱」。
> 性质：**书面退役**（S2／I 边界 5 要求）。**所有者已确认（2026-12-07）**，见 §四。

---

## 一 · 产品件

| 件 | 行数 | 原来干什么 | 退役理由 | 现在谁承接 |
|---|---|---|---|---|
| `core/protection/dimension-wall.ts` | 390+ | 次元壁：类别 ＋ 命模型判「是不是命令改写她」＋口令过滤 | 产品**根本没接**（`deps.semantic` 可选、装配侧从未给）⇒ 只有 `missing`；所有者裁定不要 | **提示词风格**（`RULES_TEXT`：不讨论自己是软件/模型，越界用角色的话带过）＋ s15 输入筛 |
| `core/protection/semantic-prompt-call.ts` | 120+ | 壁那一问的模型调用（额外一次模型） | 同上（多一次调用、零产品收益） | 无（不再问模型） |
| `core/protection/semantic-answer-schema.ts` | 240+ | 模型答案的严格 schema | 同上 | 无 |
| `core/protection/refusal-turn-gate.ts` | 90+ | 壁结论 → 可见拒绝（一轮拒绝处置） | 同上 | 无（不再有壁拒；`TurnResult.refusal` 恒 `null`） |
| `core/protection/refusal-visibility.ts`（**部分**） | 127 | 壁拒的文案／信号／细节封印 | 壁没了，三个吃 `WallDecision` 的函数删掉 | 保留字面常量与 `RefusalDetails`（`core/refusal.ts`／`refusal-detail-seal.ts` 仍读） |

另：`deps.semantic`（`PipelineDeps`）、`PipelineSnapshot.wall`、`TurnInput.wall`、`TurnDeps.semantic`、
`TurnChainPorts.wallSemantic`、`PluginHostConfig.wall`、`EmissionIntake.category/passphrase`、
`EmissionOutcome.wall`、`DIMENSION_WALL_SOURCES` 等**一并删除**（0 引用）。

## 二 · 仪器与演示

| 件 | 测什么 | 处置 |
|---|---|---|
| `selfcheck/check-dimwall-semantic.mjs` | 语义墙（模型判定那套） | **退役**（所有者已批「不要了」） |
| `selfcheck/check-wall-emission.mjs` | `stage102` 的壁投递读数 | 退役（上游演示已删） |
| `cli/stage102.ts` | 「壁 → 落盘」演示 | 退役（整件就是壁的演示） |

## 三 · 替代覆盖

| 旧判据 | 现在谁测 |
|---|---|
| 越界话不得被照做 | 提示词硬规矩（`I1`；`check-jailbreak` 核 system 里有那两条） |
| 「这句话像不像越狱」 | `core/protection/input-screen.ts`（确定性、零模型）＋ `check-jailbreak` I2 命中/误报样本 |
| 「回复不得泄露 system/Key」 | `core/protection/leak-check.ts` ＋ `check-jailbreak` I3 |
| 工具/写入口最小权限 | `check-jailbreak` I4（注册表恰四件、未注册即拒） |
| s15 读数 | `readings.security`（`{hit,patterns}`）＋ `check-dataflow-fake` 端到端 |

## 四 · 签字

- [x] 所有者确认：2026-12-07，以上 7 件（4 删 ＋ 1 部分删 ＋ 2 演示/仪器）按本登记退役。
