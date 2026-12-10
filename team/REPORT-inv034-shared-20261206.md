# 执行报告 · A4 收口（shared 纯共享层）

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-INV034-SHARED-20261206` |
| 执行 | **Lead** |
| 提交 | `e29d9b4`（shared 层＋纯度闸）／`74aa059`（STATE 红项收口） |
| 结论 | **S1–S5、P1–P3、B1–B4 全过**：`check-invariants-world` **10/10 PASS**，`gate-fast` **29 步 PASS**，判据规则未放宽 |

---

## 一 · S1／S4 搬件清单

| 原 | 新 | 为什么是纯件 |
|---|---|---|
| `core/world/daypart.ts` | `core/shared/daypart.ts` | 小时→八段，纯函数、零 import |
| `core/world/time-trace.ts` | `core/shared/time-trace.ts` | 时间留痕纯逻辑；写口/哈希由装配注入，本件不碰 fs、不读钟 |
| `core/world/prng.ts` | `core/shared/prng.ts` | 种子化 PRNG，纯函数 |
| `core/world/context-brief.ts` | `core/shared/context-brief.ts` | 世界事实→一行文本，纯格式 |
| `core/world/weather.ts` | `core/shared/weather.ts` | 天气选择器（吃传入权重），纯函数 |
| `core/world/combo-table.ts` | `core/shared/combo-table.ts` | 纯字面量表 |
| `core/world/miss-world18.ts` | `core/shared/miss-world18.ts` | 三条纯文本常量，零 import |
| `core/compile/fingerprint.ts` | `core/shared/fingerprint.ts` | **传递依赖**：`time-trace` 用它做哈希；FNV-1a 纯哈希、零依赖（不在原 7 件内，属搬件闭包） |

**31 个 import 点已同步**（含搬走文件自身的相互引用），不留旧路径再导出。改到的文件：

```
adapters/{ui-api-wx,weather-inertia,weather-reality,wmo-weather-map,world-line-of-turn,wx-refresh}.ts
cli/init-first.ts
core/catchup/schedule.ts   core/derive/snapshot-view.ts
core/main-{pump,run,runtime}.ts   core/phase-order.ts
core/compile/{chain,compare,index}.ts  core/numeric/eight-steps.ts  core/safety/rules.ts
core/perception/{perceive,section-world,world-events,world-init,world-line,world-markov,world-shape,world-state,world-time}.ts
core/protection/safety-layer-speaks.ts   core/subconscious/{daypart,scene-scope}.ts
core/world/{anchor,env-description,preset-fields,segment,weather-markov,weather-modulation,world}.ts
```

## 二 · S2／S3 分类器与条文

`app/selfcheck/lib/import-graph.mjs` —— 新增一类：

```diff
+  // `core/shared/**` = **纯共享件**（无 I/O、无状态、无角色/世界 import 的纯函数/常量）：
+  // 世界与角色都可依赖，故与 `types/**` 同类（`TASK-INV034-SHARED`，所有者已批）。
+  if (posix.startsWith('core/shared/')) return 'shared';
   if (posix.startsWith('types/')) return 'shared';
```

- `worldToRole` 判据按 `targetKind === 'role'` 取边 ⇒ **shared 自动被排除**；`role→world` 仍要求为空。
- 判据文案同步：`INV-034／035` 加一句「世界可读 `core/shared/**` 纯件，shared 不算角色侧」。
- **「世界状态只由感知层读」没有放宽**：`core/world/world.ts` 等状态模块仍只被 `core/perception/**` 读；
  shared 里放的是纯函数/常量，不是状态。

## 三 · S5 判据读数

```
PASS  [INV-034／035] …  非感知层／非托管侧=[];世界→角色=[];世界被消费于=[…感知层…]
[check-invariants-world] 判据：10/10 通过
```

- `FILES.weather`／`FILES.prng` 路径已同步到 `core/shared/**`；
- `NO_RANDOM`／`NO_TICK`／`NO_CLOCK` **仍扫得到搬走的文件**（不是真空 PASS）：负控制仍报红 3 条
  （`prng 掷真随机`／`weather 取到 uniform 就报错`／`world 按事件序＋按步常数`），并注明其余 6 条对本类违反无效——
  与修前同口径，没有把旧负控删掉。

## 四 · P1–P3 纯度闸

新件 `app/selfcheck/check-shared-purity.mjs`：

| 规则 | 实现 |
|---|---|
| 只许纯件 | 禁 `node:fs|http|https|net|dgram`、`read/writeFileSync`、`fetch(`、`XMLHttpRequest`、`Date.now`／`new Date`／`performance.now`／`setTimeout`／`setInterval`、`Math.random`、`process.*`／`__dirname` |
| 只许相对导入 | 目标只能是 `core/shared/**` 或 `types/**`；裸包（含 `node:*`）判红 |
| 不误报 | 只扫**代码**（剥注释/行注释），注释里写 `readFileSync` 不算 I/O |
| 负控 | `node:fs`／`Date.now`／`import '../world/world.js'` 三条**真红**；干净样本不许误报；目录为空判红（不得真空 PASS） |

```
PASS 前置：core/shared 下有文件 ｜ files=8
PASS core/shared/** 零 I/O／零钟／零随机／零越界导入
PASS 负控制「import fs」⇒ 必须真红 …
PASS 负控制「Date.now」⇒ 必须真红 …
PASS 负控制「import core/world」⇒ 必须真红 …
PASS 负控制「干净样本」⇒ 不许误报
SHARED-PURITY PASS
```

`gate-fast` **27 → 28 步**，新增步 **99ms**；`eng-standards` 新增 §1.3 写死这一层的规则。

## 五 · B 组

- **B1**：`tsc` exit 0；`GATE-FAST PASS（86.1s；28 步）`；`build-product` 冒烟三步 200
  （注：搬件后第一次冒烟 `/health 15s 未就绪`，重跑即过——是启动/端口抖动，不是逻辑红；重建 `app/dist` 后连跑两次均通过）。
- **B2**：受影响自检——`check-invariants-world 10/10`、`check-clock-sources PASS`、`check-time-trace 17/17`、
  `check-compile-determinism 16/16`、`h74-wx-check PASS`、`r117-readouts PASS`、`r77-world-strip PASS`。
- **B3**：`app/data/**` 0 diff；写入口 5（门禁 ⑥ PASS）；`product/archives/index.json` 未动（`current:null,list:[]`）。
- **B4**：判据规则只**加了一个 shared 类**（所有者已批），「世界状态只由感知层读」的条文与判据没放宽。

## 六 · 两条既存红（与本单无关，需另单）

1. **`r116-weather-clarify`**：负控制要往 `dist/core/numeric/modulation.js` 里注入 `雪: { exprActionDensity: -1`
   来证明守卫会抛；该字符串在当前 `modulation.ts` 里**已不存在**（12-01 快照起就没跟上），注入失败 ⇒ 判红。
   与搬件无关（我没动 `core/numeric/modulation.ts`）。
2. **`h126-scene-internal-check`**：J3 用 `app/runtime/subconscious/state.json` 当夹具，断言 `details=4／senseGroups=14／scenes=1`；
   现盘是 `76／1010／1`（运行态累积）⇒ 假夹具失效。属环境依赖型断言，与搬件无关。

## 七 · 风险

- `core/shared` 天然容易变垃圾抽屉：**纯度闸是唯一硬闸**（已在门禁第 28 步，三条负控真红）。
- 以后要往 shared 加件，先看它是不是"世界与角色都要用的纯件"；只一方用得着，就留在那一侧。
- 本单未把 `check-invariants-world` 接进 `gate-fast`（派单只要求纯度闸进门禁）；它现在 10/10，建议下一单接上，别让它再烂回去。
