# 执行报告 · A4 按 B 收（搬件）——**撞上判据的双向性，停手回报**

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-INV034-MOVE-20261206` |
| 执行 | **Lead** |
| 提交 | **无**（工作树已 `git reset` 复原；判据一字未动） |
| 结论 | **B（搬件）按字面做不到 10/10**：把纯件搬出 `core/world` 后，`非感知层／非托管侧` 确实清空，但**反过来产生 15 条「世界→角色」边**，INV-034／035 仍判红（9/10）。原因见 §二 |

---

## 一 · 我实际做了什么（已全部回滚，留作证据）

按派单 M1，把 5 个纯件（＋2 个传递依赖）搬出 `core/world`：

| 原 | 新 |
|---|---|
| `core/world/daypart.ts` | `core/time/daypart.ts` |
| `core/world/time-trace.ts` | `core/time/time-trace.ts` |
| `core/world/prng.ts`（`weather` 的依赖） | `core/random/prng.ts` |
| `core/world/context-brief.ts` | `core/format/context-brief.ts` |
| `core/world/weather.ts` | `core/format/weather.ts` |
| `core/world/combo-table.ts`（`context-brief` 的依赖） | `core/format/combo-table.ts` |
| `core/world/miss-world18.ts` | `core/protection/miss-world18.ts` |

- **31 个文件的 import 点**已同步重写（含 8 个自检／探针里的 dist 路径）；
- `tsc -p app/tsconfig.build.json` **exit 0**；
- 判据脚本只同步了 `FILES.weather`／`FILES.prng` 的**路径**（规则未动）。

## 二 · 为什么仍然红（关键读数）

```
PASS 部分：非感知层／非托管侧=[]        ← 派单要的那半，确实清了
FAIL 部分：世界→角色=[ "core/world/anchor.ts -> ../format/weather.js",
                     "core/world/env-description.ts -> ../format/weather.js",
                     "core/world/preset-fields.ts -> ../format/weather.js",
                     "core/world/segment.ts -> ../format/weather.js",
                     "core/world/segment.ts -> ../random/prng.js",
                     "core/world/segment.ts -> ../time/daypart.js",
                     "core/world/weather-markov.ts -> ../format/weather.js",
                     "core/world/weather-markov.ts -> ../random/prng.js",
                     "core/world/weather-markov.ts -> ../time/daypart.js",
                     "core/world/weather-modulation.ts -> ../format/weather.js",
                     "core/world/world.ts -> ../format/combo-table.js",
                     "core/world/world.ts -> ../format/weather.js",
                     "core/world/world.ts -> ../protection/miss-world18.js",
                     "core/world/world.ts -> ../random/prng.js",
                     "core/world/world.ts -> ../time/daypart.js" ]
[check-invariants-world] 判据：9/10 通过；failed=1
```

判据本体（`check-invariants-world.mjs:45`）要求**两向都空**：

```js
stran.length === 0            // 角色 → 世界：只有感知层能读
&& graph.worldToRole.length === 0  // 世界 → 角色：世界不许反过来依赖角色代码
&& consumers.some(...)        // 世界必须真的被感知层读
```

而 `lib/import-graph.mjs:classify` 只有五类：`core/world/**`＝world、`core/perception/**`＝perception、
`adapters|cli`＝host、`types/**`＝shared、**其余全部＝role**。
于是 `core/format`／`core/time`／`core/random`／`core/protection` 全被归为 **role**：
世界一旦 import 它们，就是「世界→角色」；世界不 import 它们，`world.ts` 自己就跑不起来。

**这是判据的封闭性要求，不是搬错目录**：只要"一个纯件同时被世界和角色使用"，它放哪都会有一侧被判违规——
除非它放在 `types/**`（shared）里。而把运行时函数塞进 `types/` 属于语义造假，我没有做。

## 三 · 三条可执行路线（请裁一条）

| 路 | 做法 | 代价 | 风险 |
|---|---|---|---|
| **A（建议，真做完 A4）** | **依赖注入进 world**：`world.ts`／`segment.ts`／`weather-markov.ts` 等不再 import 纯件，改由装配层（`adapters`／`perception`）把 `weatherSelect`／`prng`／`daypartOf`／`comboOf`／`miss18` 作为参数传进来；纯件留在 `core/format|time|random|protection`，角色侧从那里取 | `runWorld` 及若干导出的**签名要加参数**；波及 `core/perception/**`、`adapters/**`、`selfcheck` 的调用点；行为可保持不变 | 中高：改的是 world 的公开 API，要逐调用点对拍 |
| B | 纯件搬进 `types/**`（shared），世界与角色都从 `types` 取 | 机械最小，机检能绿 | **语义错**：`types/` 是"共用形状"，放运行时代码；等于绕判据 |
| C | 不搬、维持现状：A4 保持 9/10、记债，不接门禁 | 0 改动 | A4 不闭环（与现在相同） |

我的建议：**选 A 就排一单专门做**（我可以继续，但那是"改 world 公开 API"的批次，不适合和本单混在一起草草交付）；
选 C 就明确把 A4 记成"判据与结构互斥、待设计"。

## 四 · 复原情况

- 工作树已 `git reset --hard HEAD`（无未提交改动）；`app/dist` 已 clean 重建（`rm -rf app/dist && tsc`，避免搬移残留的孤儿产物）。
- 复核：`tsc` exit 0、`check-dist-sync` PASS、`gate-fast` **27 步 PASS**、`check-invariants-world` 回到原读数 9/10（7 条边，与派单 §一 完全一致）。
- 判据规则、基线、`app/data/**`、`product/**` 均未动。
