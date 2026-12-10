# 执行报告 · 检查器卫生（A4 后的三条残留）

| 项 | 内容 |
|---|---|
| 任务号 | `TASK-CHECKER-HYGIENE-20261206` |
| 执行 | **Lead** |
| 提交 | `04910e9`（H）／`aa9dbbc`（P＋R）／`d6137e9`（文档计数） |
| 结论 | **H1–H3、P1–P3、R1–R3、B1–B3 全过**：INV-034 现在有自己的 **3/3 真负控**、`check-invariants-world` 进了门禁（**29 步**）、shared 纯度补了可变状态规则、r116／h126 两条既存红修好（**PASS 31／62 项**） |

---

## 一 · H：INV-034 负控与门禁

### H1 三条真负控（同一判据 `evaluate()`，注的是依赖图）

| 负控 | 注入 | 结果 |
|---|---|---|
| 角色→世界 | `core/memory/inject.ts -> ../world/world.js` | **红（有效）** |
| 世界→角色 | `worldToRole = ['core/world/world.ts -> ../memory/inject.js']` | **红（有效）** |
| 世界没有感知层消费者 | 过滤掉全部 `core/perception/**` 的边 | **红（有效）** |

```
[check-invariants-world] INV-034 负控「角色→世界（core/memory/inject.ts → ../world/world.js）」⇒ 红（有效）
[check-invariants-world] INV-034 负控「世界→角色（core/world/world.ts → ../memory/inject.js）」⇒ 红（有效）
[check-invariants-world] INV-034 负控「世界没有任何感知层消费者」⇒ 红（有效）
[check-invariants-world] INV-034 负控汇总：3/3 真红
```

为什么以前没有：**通用负控只改"静态件文本"和"实跑件"**（改 `prng`／`weather`／`world` 源码），改不到**依赖图**，
而 INV-034 的判据只读依赖图 ⇒ 它永远是"没报红"。这次补的是**按图注入**，三条各自打中判据的一个合取项；
任一条不红 ⇒ `check-invariants-world` 退出码非 0。**旧负控一条没删**（"没报红 6 项"的清单照旧输出，只是不再拿它当 INV-034 的证明）。

### H2／H3 门禁

```
PASS check-invariants-world（603ms）｜[check-invariants-world] INV-034 负控汇总：3/3 真红
GATE-FAST PASS（82.3s；29 步）
```

28 → **29 步**，新增步 603ms（<5s）；`gate-fast` 头注与相关文档计数已同步。`10/10` 仍成立。

---

## 二 · P：shared 纯度补强

**新规则**（`check-shared-purity.mjs`，`eng-standards` §1.3 同步）：

> `core/shared/**` 不许**模块级 `let`／`var`**、不许**可变导出**（`export let`／`export var`）。
> 判据＝顶格（无缩进）的 `let|var` 声明；函数体内的 `let` 不算。

```
PASS 负控制「模块级可变状态」⇒ 必须真红 ｜ 命中「模块级可变状态（顶格 let／var）」
PASS 负控制「干净样本」⇒ 不许误报
PASS 负控制「函数内 let」⇒ 不算模块级可变状态
PASS core/shared/** 零 I/O／零钟／零随机／零越界导入 ｜ files=8
SHARED-PURITY PASS
```

`core/shared` 8 件原样通过；四条旧负控（fs／Date.now／import world／干净样本）一条没删。

---

## 三 · R：两个既存红

### R1 `r116-weather-clarify` —— **修好，未退役**

旧注入点 `雪: { exprActionDensity: -1` 在 12-01 的 #54「天气整表废止」后**已不存在**（现在雪那一行是废止留档
`{ weather: '雪', was: … }`）。判据对象改成**现行结构**：往废止留档行塞数值通路 `baselineArousal` ⇒
`assertWeatherAbolished` 必抛并点名 `#54`。

```
R116 WEATHER CLARIFY PASS checks=31
```

### R2 `h126-scene-internal-check` —— **修好，改成稳定期望**

原 J3 拿 `app/runtime/subconscious/state.json` 当夹具并钉死 `details=4／senseGroups=14／scenes=1`；
运行态一长（现盘 76／1010／1）就恒红。改成**以夹具自身为基准**的稳定期望：

- 夹具可用性：`details≥1／senseGroups≥1／scenes≥1`（非空旧库才谈"旧库兼容"）；
- 旧条目：`details`／`senseGroups` 的 sha256 **逐字不变**（比的是夹具现值，不是魔法数）；
- 追加：`details N→N+1`、`senseGroups M→M+K`、`scenes S→S+1`、首云 id 沿用夹具现值；
- 产品态文件 sha256 前后相同（`app/runtime` 只读）。

```
H126 SCENE INTERNAL CHECK PASS checks=62
```

R3：没有把断言放宽到恒真——"旧条目 sha 不变 + 只追加一条 + 产品态只读" 三条都还在，只是去掉了与运行态快照绑死的数字。

---

## 四 · B 组

- **B1**：`GATE-FAST PASS（82.3s；29 步）`；`build-product` 冒烟三步 200。
  **注意**：冒烟在本轮出现过两次 `15s 内 /health 没就绪`，**重跑即过**（同日早些时候也出现过一次、重跑过）。
  这是启动抖动（机器负载/端口），不是逻辑红——失败时服务日志没有业务异常。建议另单把
  `build-product` 的就绪等待从固定 15s 改成就绪轮询/更宽超时，别让门禁随机红。
- **B2**：`app/data/**` 0 diff；写入口 5；档案未动；`core/shared` 8 件行为未改（只加检查规则）。
- **B3**：没有为变绿删检查——r116／h126 都是**换夹具/换稳定期望**，断言面一条没减（r116 31 项、h126 62 项）。

## 五 · 风险与建议

1. **冒烟抖动**（见上）是现在唯一会"随机红"的东西，建议另单修 `build-product` 的就绪等待。
2. `h126` 需要一个**非空旧库**当夹具；产品态为空时它会红（并明确报"夹具是可用的旧库"）。若要彻底脱开运行态，
   下一单可以造一份受控 JSON 夹具。
3. `r116` 的注入依赖废止留档的字符串形状（`{ weather: '雪', was:`）；改这一行文案要同步。
4. `check-invariants-world` 已进门禁（29 步），A4 不会再烂回去。
