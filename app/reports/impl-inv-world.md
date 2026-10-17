# impl-inv-world —— 档B：世界/时间侧机械不变量 → 检查件

> 检查件：`app/selfcheck/check-invariants-world.mjs`（**82 行**〔含文件头注释 9 行 ⇒ 实现体 73 行〕；单进程、只读、**无写盘／无 spawn**）。
> 依据：`app/reports/god-block-invariants-v2.md`「机械可判」档里的**世界侧那些**；条文原文见 v1 `app/reports/god-block-invariants.md`。
> 口径：`team/spec-god-behavior.md`。**口径：违反 ⇒ 只报告不修**（本件一字未改 `app/src/**`）。

## 1 · 覆盖（7 个 INV 编号／10 条判据）

| INV | 判据（本法） | 判法 |
|---|---|---|
| INV-031／042 | 同种子 ＋ 同事件序 ⇒ 两次跑逐字节相同（世界状态＝纯函数，可重放） | 实跑 `runWorld` 两次，`JSON.stringify` 逐字节比 |
| INV-032 | 换种子 ⇒ 产出随种子变（种子真进随机源，不是空真） | 实跑两种子比产出 |
| INV-032 | 同种子流的第 n 项稳定（同进程重复取 5 项逐位相同） | `createPrng` 两条流逐位比 |
| INV-032 | 不许直调运行时随机：world／weather／prng 源件无 `Math.random(` | 源件（去注释后）逐行 grep |
| INV-033 | 天气生成零 token／不调模型：世界层只回显模型计数 ＋ 静态图上世界侧无模型边 | 实跑回显值 ＝ 输入值；依赖图 `worldToModel` 为空 |
| INV-040 | 顺序确定性：产出按到达次序逐位记下（`index` ＝序、条数 ＝ 输入条数） | 实跑产出 `observations[].index` |
| INV-034／035 | 读取边只有一条：只有感知层读世界（除托管侧 cli／adapters 外无人 import `core/world`） | 依赖图全边按 **target 分类**扫（不靠平台分隔符） |
| INV-018 | 状态更新不锚在「步」上：world／weather／prng 无 tick／每小时一格／按步常数 | 源件逐行 grep `TICK_SECONDS\|每小时一格\|按步\|stepIndex` |
| INV-017 | 时间只前进：world／time 不读真实钟、不排定时器、不掷真随机 | 源件逐行 grep（注释先剥，故注释里举反例不算违反） |
| INV-017 | Δt 由两时刻相减得出（160−100＝60 秒；刻度名不参与折算） | 实跑 `elapsedBetweenMarks(turn→step)` |

判法口径：`INV-031／042／032（前两条）／033／040／017（Δt 条）`＝**实跑 dist 里的实现**（有 `check-dist-sync` 管同代，本件不声称同代）；其余＝**静态读源件**。

## 2 · 负控制（弄坏的是**内存里的文本／被测实现**；真文件一字未改，另有「真文件一字未改」自核项）

| 注入 | 注入内容 | 注入生效 | 打红了哪条判据 |
|---|---|---|---|
| A1 | `prng.next`：xorshift 换 `Math.floor(Math.random()*0xffffffff)` | 是 | INV-032 静态条（源件出现 `Math.random(`） |
| A2 | `world.advanceToEvent`：抽数改按 `index` 加偏移 | 是 | INV-040（产出序） |
| A3 | `world` 注入 `const stepIndex = 0;` | 是 | INV-018（按步常数） |
| A4 | `weather.selectWeather`：加「`uniform === 0.5` 就报错」 | 是 | **无（未打红任何判据）—— 如实登记：该注入属「无人触发的偶发分支」，不在任何判据的射程内** |
| A5 | 被测实现换成「产出 `observations` 反转」＋依赖图换空图＋注入旁路边 `core/safety/probe.ts -> ../../world/index.js` | 是 | INV-034／035（旁路消费者，读法用 `core/safety/probe.ts` 的合成边验证过：该边解出 `core/world/index.js`、分类 world、上级分类 role） |

**实测：10 条判据里 3 条被负控制打红**（INV-032 静态条、INV-040 顺序条、INV-018 按步条）——即该三条**能真报错**，不是永远为绿。

## 3 · 读数（本机实测；原样照登）

- 单跑：`<node> app/selfcheck/check-invariants-world.mjs` ⇒ **exit 0**，`判据：10/10 通过；failed=0`。
- 世界被消费于（依赖图全边）：`["cli/world.ts -> core/world/index.js", "core/perception/perceive.ts -> core/world/world.js"]`；**非感知层／非托管侧消费者 ＝ `[]`**。
- 同种子两次跑产出长度 1057／1057，逐字节相同；换种子产出不同。
- 总闸：`<node> app/selfcheck/check-all.mjs` ⇒ **exit 0**，`{"total":46,"passed":35,"failed":0,"skipped":11}`（本件被跑，非跳过；跳过者全是 total 里含 `child_process`／写操作的既有件）。
- 未跑通的判据：**无**（dist 可读 ⇒ 实跑判据全跑）。

## 4 · 未决项与如实登记（**不声称无违反／不影响别处**）

1. **发现真违反几处 ＝ 0 处**（当前 `app/src/core/world/**` ＋ `app/src/core/time.ts` 对上述 10 条判据全过）。这是**本检查在本次读数下未报违反**，不等于「无损失／等价」——那类断言不归实现者。
2. **仍为绿的判据不得当已证**：负控制未打红的那些条（INV-031／042、INV-032 换种子／同种子流、INV-033、INV-017 两条、INV-034／035 的「只有感知层」半条 —— 本轮只验了它的「无旁路消费者」半条）**没有产出真违反的反例**；若要逐条都「能真报错」，需要一个**能注入实现替身**（而非只换源件文本）的夹具——本批未做，如实登记为缺口。
3. **静态条的口径限制**：去注释用的是「`/* */` ＋ 行尾 `//`」的朴素剥法，字符串字面量里的 `//` 会被误剥；且**注释里举反例不算违反**是刻意选择（否则文档写「不许 `Math.random()`」就自我打红）。
4. **INV-033 的判法只到「不调模型」的静态＋回显两层**，没有真去数模型调用次数（那要有模型侧探针）。
5. **INV-034／035 只核 `app/src` 内的静态 import 边**，不含运行时反射／动态拼路径。
6. **本批不写账本**（登记另派单写者）；本件未改 `app/src/**` 一字、未碰他单写域。
7. `app/reports/god-block-invariants-v2.md` 第 2 档计数处（去重后 15）与第 42 行「16 条」文本仍不一致 —— v2 第四节已自行作废该行，本件按**去重后 92／机械 42** 的口径取世界侧条目，不改任何档案。
