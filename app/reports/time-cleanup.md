# 时间清理（按 2026-10-16 所有者裁定：「全部清干净，不留隐患」）

**口径**（所有者 2026-10-16 逐字）：**所有时间严格与现实同步**。
本轮取证发现：**这八个字在工作区 `*.md` 全库 0 命中 ⇒ 从未落文**（前件 `time-sweep-assets.md` §0 已核）。
本单做两件事：**资产侧只标注**（一字不改，防被当依据）＋ **代码侧按裁定修**（去自造时刻／去数格子／去固定步长）。

## 0. 依据与前件（只读引用，未改其一个字节）

- 资产侧清单：`app/reports/time-sweep-assets.md`（85 行）＝ sha256 `3f73c3c07d3879efdc7f0b55469b44d2fd5603234d9caaa34534f0f9ac068d84` ⇒ 冲突 **128** 行。
- 代码侧清单：`app/reports/time-sweep-code.md`（89 行）＝ sha256 `331c323439cc48bb923c3ffe126b25ab7f536be1bbee27b677e016a5939ee69d` ⇒ 冲突 **8** 处。
- 机读行号表：`_tmp/time-sweep-a/conf_all.txt`（128 行，制表符分隔，原句一字未改）。
- 底本快照（**标注前**的 26 个根 `*.md` 原字节）：`_tmp/time-cleanup/snapshot/**`；哈希见 `_tmp/time-cleanup/baseline.json`。

## 1. 资产侧标注：**129 处冲突行 → 26 个文件各新增一个「标注块」**（只新增行，一字不改）

**为什么是「文件末尾整块」而不是「紧贴冲突行插一行」**：128 处冲突里 **58 处是表格行**（`| … |`）。
在表格中间插一行会把表格**截断（渲染即坏）**，等于改坏资产；而**修改原行**又被「一字不改」禁止
⇒ 唯一不破资产形态的做法＝**文件末尾追加标注块**，块内**每处冲突行恰一行**，并带
`文件 ＋ L行号 ＋ 该行原文前缀` 作为锚点，读者可原路回查。

- 标注行格式（**逐字**）：``- `文件.md` L行号：「该行原文前缀…」与『所有时间严格与现实同步』冲突，不得作依据（2026-10-16 裁定）``
- **条数＝129**：前件清单 **128** ＋ 所有者**已标冲突** 1 处（`记忆系统.md` L639「…成长值的时标 = 核心记忆表的时标 = 年。」
  ＝ brief 逐字「L637『时标 = 年』」；brief 的 L581「重算:tick」对应清单内 L582。行号按**内容**定位，避免版本漂移）。
- **新增行合计 181**（26 块 × (2 行头 ＋ 该文件冲突行数)）。
- ⚠️ 排除误标：`记忆系统.md` L140／L583／L640／L647／L649 含「重算:tick」字样，但它们是**所有者裁定批注行**
  （资产侧扫描判为**无关**；行内已声明该命题不得作依据）⇒ **不标**，否则是把裁定行当冲突行。
- ⚠️ **仅登记 8 条**（不删，`.md` §3）与**废止登记 16 条**（`.md` §4）：因「删掉会丢出处」，本轮沿用前件口径，
  **未动**；若要一并标注，属口径扩张，需所有者点头（见 §5-⑤）。

**「一字未改」怎么证**：标注脚本（`_tmp/time-cleanup/annotate.mjs`）**永远从快照读底本**再写 `正文 ＋ "\n" ＋ 块`
⇒ 结构上不可能改到原行；再由 `check-time-sweep.mjs` 剥掉末尾整块后**逐文件比 sha256**（26/26 相等）。

## 2. 代码侧：**按裁定修 8 处**（逐处 改前 → 改后）

| # | 位点 | 改前（原文） | 改后 | 依据 |
|---|---|---|---|---|
| 1 | `core/turn.ts:81` | `const nextEpochSeconds = last === undefined ? 0 : last.atEpochSeconds + 1;` | 删该行；新增入参 `TurnWindowInput.atEpochSeconds`（**事件入口**给），样本取 `atEpochSeconds: input.atEpochSeconds` | 凭空造时刻（B1：不许把次数当时戳）；无时刻 ⇒ **不传 `window`**、窗口步不跑（本文件既有「不留占位数值」口径） |
| 2 | `core/world/world.ts:110` | `const rng = createPrng(inputs.anchor.seed);`（一条**连续流**） | 删；改为**按段派生**：`createPrngForStep(inputs.anchor.seed, step, 'wx'/'ev')` | `世界系统.md` L410／L415／L420：天气由**时间**决定，不由**调用顺序**决定 |
| 3 | `core/world/world.ts:96` | `const weather = selectWeather(rng.nextFloat(), …)` | `selectWeather(createPrngForStep(seed, step, 'wx').nextFloat(), …)` | 同上（天气子流＝`("wx", k)`） |
| 4 | `core/world/world.ts:113` | `advanceToEvent(index, event, rng, inputs)`（`index`＝事件序号当段序号） | `advanceToEvent(index, event, inputs)`；`const step = event.atEpochSeconds;` | 段序号 k **＝事件自己的真实时刻**（入口给）⇒ 零自走节拍、**零格子宽度**（不复活 `TICK_SECONDS=3600` 那种「1 h 一格」） |
| 5 | `ports/scheduler.ts:27` | `* - **世界** —— 每小时` | `* - **世界** —— **事件边界结算**（★ 不是「每小时」…）` ＋ 新增「**不得接线**」段：`scheduleAt` 调用点＝0；`trigger24h` **不得**接 `scheduleAt` | 自走定时留痕；W11 不得接 |
| 6 | `adapters/ui-api.ts:326` | `deadline: { __kind:'timestamp', epochSeconds: now.epochSeconds + 60 }` | 截止时刻改由**宿主给**：读 `body.deadlineEpochSeconds`，缺失／非正数 ⇒ **抛错**（不发明默认值） | 固定步长 `+60`；`core/turn.ts` L60–66「超时秒数文档未载 ⇒ 不发明默认值」 |
| 7 | `adapters/ui-api.ts.bak:319` | 同上（`.bak` 残件里的同一处 `+60`） | 与 #6 **同改**（防残件被当现行实现抄走） | 同上 |
| 8 | `core/authority/permissions.ts:131` | `input: { … readonly atEpochSeconds: number }` | 改为 `readonly atEpochSeconds: Timestamp`（**不收裸 `number`**）＋ `GateCapability` 同步；新增「**不得早于上次签发时刻**」守卫（`gate-time-went-backwards`） | 闸门时刻原可**凭空声明**（测试传 `0` 也过）；`adapters/fixed-clock.ts` L18–20：裸数字→时刻**只允许**在时钟端口处发生 |

**连带改动（不改就编译不过，全部在写域内 `app/src/**`）**：
- `cli/stage8.ts`（2 处 `withGate`）：`atEpochSeconds: 1759000000` → `timestampFromEpochSeconds(1759000000)`（＋ 新增该 import）。
- `/turn` 的三处调用方须给截止时刻：`cli/ui-shell.ts:184`（本 CLI 自己的固定钟 `NOW`）、
  `adapters/ui-api-mobile.ts:383`（本机墙钟 `Math.floor(Date.now()/1000)`，同页「确认」按钮既有口径）、
  `clients/mobile/client.ts:183`＋接口声明（`turn(text, deadlineEpochSeconds)`）、`cli/mobile-client-smoke.ts:141`（自己固定的 `NOW`）。
- **未新增写入口**：`WRITE_ACTIONS` 仍**恰 5 条**（`check-code-health` ⑥ 与 `check-time-sweep` ⑦ 各自**从源码取数**核过）。
- **红线**：单文件 ≤400 行、单函数 ≤80 行均未破（`cli/ui-shell.ts` 一度被本单推到 401 行 ⇒ **已压回 400**）。

## 3. 断言与负控制（`app/selfcheck/check-time-sweep.mjs`，8 条判据，全机读原文）

1. 报告在场且载明口径；2. **129 处冲突行各有一行标注**（不缺不多，行号不出清单）；
3. 标注块之外**一字未改**（剥块后 sha256 ＝ 底本，26/26）；4. 标注**引文**必须是该行原文的**前缀**（与第 3 条互锁 ⇒ 可自证）；
5. 5 处违规写法在**剔注释后的可求值代码**里已消失（剔注释口径同 `time-sweep-code.md`）；6. 9 处裁定写法在场；
7. 写入口**恰 5 条**（源码取数）；8. **负控制 ≥2（本单 3 条）**：
   ① 抹掉一行标注 ⇒ 覆盖检查必须报缺；② 正文改一个字 ⇒ 底本哈希必须不等；③ 6 条写入口 ⇒ 「恰 5」必须不成立。
   **三条都必须真报错**，任一条不报错 ⇒ 本件判无效（读数见 §4）。

## 4. 回归读数（命令＋退出码）

| 命令 | 时间 | 读数 |
|---|---|---|
| `node app/selfcheck/check-code-health.mjs` | 改动**前** | 6/6 PASS，**failed=0**，exit=0（文件=150；函数=390；写入口=5） |
| `node app/selfcheck/check-all.mjs` | 改动**前** | total=52，passed=39，**failed=0**，skipped=13，exit=0 |
| `node app/node_modules/typescript/bin/tsc -p app/tsconfig.json` | 改动**后** | exit=0（`strict`，无 `any`／无 TODO） |
| `node app/selfcheck/check-code-health.mjs` | 改动**后** | 6/6 PASS，**failed=0**，exit=0（越线=[]；新超线=[]；写入口=5） |
| `node app/selfcheck/check-all.mjs` | 改动**后** | total=53，passed=**40**，**failed=0**，skipped=13，exit=0（＋本单新增的 1 件，故 40＝39＋1） |

> 中途读数（**如实登记**）：`check-all` 一度 `failed=1`，**唯一失败者是本单新增的 `check-time-sweep.mjs`**
> （当时报告还是骨架、未过字节阈值）——**不是**被修代码或资产标注引起的；报告写全后即为 0。
> 资产侧 181 行新增**没有**扰动任何既有检查（`check-datum-consistency`／`check-invariants-probe` 等读根 `*.md` 的件全绿）。

## 5. 待所有者审（**拿不准的、写域外的，一律不擅自处置**）

1. **`app/dist` 未重建（写域外）**：本单只改 `app/src/**`，**没动** `app/dist/**`（不在写域）。
   ⇒ 依赖 `dist` 的**活体**自检仍跑旧码。需要的动作（**由所有者或拥有 `app/dist` 写域者执行**）：
   `node app/node_modules/typescript/bin/tsc -p app/tsconfig.build.json` 后跑 `check-dist-sync.mjs`。
   （`check-dist-sync` 只核「源↔产物一一对应」，本单未增删源文件 ⇒ 它**不会**因此报错；报错风险在**行为**陈旧。）
2. **`core/authority/permissions.ts` 的运行期残留**：类型层已不收裸 `number` 且加「不得回退」守卫，
   但 `app/selfcheck/check-stage8.mjs:286` 传裸 `0` 且要求**放行**（该件**不在本单写域**）
   ⇒ 运行期对「形状不完整的 Timestamp」**仍放行**（不打断既有判据）。要彻底封口须改那个 .mjs，**请所有者裁**。
3. **段序号 `k` 的口径**：本单取 `k ＝ 事件自己的真实时刻（epoch 秒，入口给）`——**零格子宽度、零发明常数**。
   但 `世界预设库.md` L134 写「`w₀` 初始天气 ｜ `PRNG(种子, 0, "wx")`」，按字面 k＝**自锚点的段号**（从 0 起），
   与本单取法不同。两者都「由时间决定、与调用顺序无关」，**取哪个是资产口径问题**，本单不擅自定 ⇒ 待裁。
4. **`/turn` 截止时刻的「值」**：服务端已**不再自造** `+60`，改为**必须由宿主给**；写域内三个调用方给的分别是
   固定钟 `NOW`／本机墙钟「现在」（**预算＝0**）。超时秒数**文档未载 ⇒ 本单不发明默认值**；若要求真实预算，
   需所有者给口径或由宿主配置注入（属新增配置项，**本单未加**）。
5. **同类且 sweep 未列的一处**：`app/src/cli/turn-local.ts:192` 有 `deadline: { … epochSeconds: nowSeconds + 120 }`
   ——**同一类固定步长**，但不在前件列的 8 处冲突内。本单**未动**（不擅自扩大战线）；建议并入下一单或由所有者裁。
6. **`.bak` 残件去留**：`app/src/adapters/ui-api.ts.bak` 已与 `ui-api.ts` 同改（隐患＝被当现行实现抄走），
   但「是否**删除**该残件」未在本单授权内（删＝改变文件集合）⇒ 待裁。
7. **资产标注位置**：本单按「表格行占 58/128」选了**文件末尾整块**（理由见 §1）。若所有者要求「紧贴冲突行」，
   需同时裁「允许插坏表格渲染」或「允许改原行」，二者与现有硬约束冲突 ⇒ 待裁。
8. **本文件不自指指纹**：报告内写自身 sha256 会改变该值 ⇒ 指纹只写入交付回执（与前件同做法）。
