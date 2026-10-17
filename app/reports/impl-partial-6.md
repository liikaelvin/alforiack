# impl-partial-6 —— C 类「部分实现」第 6 条：`世界系统.md` §八 更新顺序五步

- 单号：`partial-6`；执行：dev-core。骨架先落（`app/src/core/world/update-order.ts` 首版＝类型＋枚举＋空名册 `UPDATE_ORDER = []`），后补判据与行为，末尾跑构建＋自跑。
- 写域：`app/src/core/**`、`app/selfcheck/check-partial-6.mjs`、本件、`_tmp/partial-6/**`。**动了 4 件**：新件 `app/src/core/world/update-order.ts`（**59 行**）、`app/src/core/world/index.ts`（**只在文件尾追加 13 行**导出，既有 334 行一字未改，见下 §二.3 逐字校验）、新件 `app/selfcheck/check-partial-6.mjs`（109 行）、本件；另 `_tmp/partial-6/pre-measure.mjs`＋`pre-measure.txt`（改前实测留痕）、`_tmp/partial-6/index.ts.before`（改前快照）、`_tmp/partial-6/check-out.txt`。写域外一字未改。
- 绑定 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。

## 〇、选条（先查锚再声称）

- **主表锚**：`app/reports/design-code-pending-master.md` **L77** 行内逐字 `L631~L653︱P｜§8 更新顺序五步（世界纯函数 → 感知 Step1–3 → 人格…｜/`（态 `P`＝部分实现；落点栏 `/`＝**app/src 内无代码落点**）。
- **资产锚**（逐字，代码与判据件均可回查）：`世界系统.md` **L631**「# 八、更新顺序」／**L634**「世界系统（纯函数，零 token）：」／**L645**「  Step 1  感知层读世界状态」／**L646**「世界事件序号 > cache_world_cursor  → 新的」／**L647**「按 cache_attention 过滤            → 注意到的」／**L648**「  Step 2  感知层读角色状态（只有两项）」／**L651**「  Step 3  感知层产出：环境描述 + 调制信号 + 时间感知 + 注意到的变化」／**L652**「并写回 cache_world_cursor」／**L653**「  Step 4  人格系统执行更新（评价 → 情绪 → 感情；记忆；日记）」／**L654**「  Step 5  模型推演（读断面）」。
- **主表区间偏差（如实记，不就地改主表）**：主表记 `L631~L653`，而 **Step 5 在 L654**（L653＝Step 4）⇒ 主表区间**漏末行 L654**。改主表属别的单，本单只登记。
- **选条口径（本单自定，非所有者口径）**：态＝部分实现 ∧ 判据＝顺序／归属／读写面（结构）∧ **不需要新的取值**（五步的步数、四个产出、两项读面全部**逐字取自资产**，无一数由本单拟定）∧ 落点在写域内 ∧ 不与前五条重复（`partial-1`＝DD L60~L62 用途三选；`partial-2`＝DL L515~L522 后果四；`partial-3`＝VA L66 六基础值＝I；`partial-4`＝DD L282~L283·L369 到达过并存；`partial-5`＝DD L586~L594 `g(d)` 全层通用）。
- **与既有 `phase-order.ts` 的边界（为什么不重复）**：`app/src/core/phase-order.ts`（改前 186 行、sha16 `…`，本单未动）登记的是 **`team/spec-stage3-appendix.md` §8（源 `刺激与接口` §5.13.0 L1064–1102）的 A–G 七相位**及其三条关系；本单登记的是 **`世界系统` §八 的 Step 1–5**（世界纯函数 → 感知三步 → 人格更新 → 模型推演）。**两者出处不同、粒度不同**，且改前 `app/src` 内「更新顺序」**零命中**（下文 A1）⇒ 本条此前**没有任何可判形态**。

## 一、它原来缺什么（改前实测，不是推定）

留痕：`_tmp/partial-6/pre-measure.mjs` → `_tmp/partial-6/pre-measure.txt`（扫描面＝`app/src` 下 370 件 `.ts`；下述读数改前当场跑出，**exit 0**）。

| # | 实测（改前） | 读数 | 说明 |
|---|---|---|---|
| A1 | `"更新顺序"` | **0 命中** | 「§八 更新顺序」这一档在源件里根本没有 |
| A2 | `"UPDATE_ORDER|UPDATE_STEPS|update-order|UpdateStep"` | **0 命中** | 无任何以五步顺序为名的常量／校验 |
| A3 | `"Step [1-5]"` | 12 命中，**全在别的语境**（`diary/long-sleep.ts:4` 的日记补写 Step 2、`memory/flow-section-authority.ts` 的记忆 §九 Step 1–6、`memory/initial-activation.ts` 的 Step 3） | 有的是「Step」，**没有一处是世界系统 §八 那五步** |
| B3 | `"人格系统执行更新"` | **0 命中** | Step 4 的归属（人格系统）在代码里无登记 |
| B1 | `"cache_world_cursor"` | 18 命中，**全是初值登记**（`core/init/constant-zero-inits.ts` 等） | 有游标这个字段，**没有「Step 3 写回游标」这条边** |
| D1 | `app/dist/core/world/update-order.js` | **不存在** | 改前无产物 |
| E1 | `"WRITE_ACTIONS"` | 28 命中，`ui-api.ts:112` 声明面 **5 条**（改前 baseline） | 本单不动写入口 |

⇒ 缺的是**五步的顺序登记与归属判据**：世界层＝纯函数零 token、感知三步各自读什么写什么（Step 2「只有两项」、Step 3 四产出＋写回）、Step 4 归人格系统、Step 5 归模型。

## 二、改了什么（「补」，非「替换」）

1. **新件** `app/src/core/world/update-order.ts`（**59 行**，≤60）：`UpdateOrderOwner`／`UpdateStep`／`WORLD_LAYER`（`pure`／`zeroToken`，引 L634）／`STEP3_OUTPUTS`（四产出，L651 逐字切项）／`STEP2_READS`（两项，L648「只有两项」）／`UPDATE_STEP_COUNT`（5，L645–L654）／`UPDATE_ORDER`（**恰 5 行**，每行带 `quote` 逐字引文＋`source` 资产行号）／`updateOrderViolations`／`assertUpdateOrder`（不合 ⇒ `throw`）／`freshEvents`（L646：`序号 > 游标 → 新的`）／`noticedEvents`（L647：按 `cache_attention` 过滤；**白名单内容文档未载 ⇒ 空即抛「不代填」**）。
2. **行为面（可机检，不是只有结构）**：Step 1 两段过滤是真函数（`freshEvents`／`noticedEvents` 实跑见 §三 P5）；`assertUpdateOrder` 对真名册**不抛**、对 6 类坏样本**各自真抛**且消息点中该条（NC1–NC7）。
3. **`app/src/core/world/index.ts` 只在文件尾追加 13 行**导出块；既有 334 行**逐字未改**（`head -334` 与改前快照 `_tmp/partial-6/index.ts.before` `diff` 无差异；文件行数 334 → 347）。新件 **零 import**（不新增任何依赖边，`check-code-health` ⑤ `core` 违例 0）。
4. **未取任何数值**：五步＝5、四产出、两项读面均逐字取自资产；`cache_attention` 白名单内容未载 ⇒ 抛；**不补默认值、不外推**。
5. **`tick` 的处置（口径冲突如实登记，不照抄过时句）**：§八 原句块 L642 有一行「每小时 tick 只做一件事：把当前结果写进缓存（可省）」。**tick 已被所有者裁定删除（2026-10-15；见 `core/world/world.ts:68`「事件驱动(2026-10-15 所有者裁定:tick 已删)」、`core/numeric/decay.ts:32` 同注）**，且「tick 是缓存刷新」属**主表另一条**（L75 `L327~L335·L425`）⇒ 本件**不登记 tick、不据此断言**，文件头写明。⇒ 本单的声明与既有实现不矛盾（不重复上一批 D1「陈旧声明」的毛病）。
6. **写入口纪律**：新件内 `node:fs|writeFileSync|mkdirSync|appendFileSync` 命中 **0**；自跑 `check-code-health` ⑥ 实跑 `条数=5;期望=5`；`app/src/adapters/ui-api.ts` 未碰（mtime 仍 `2026-10-16 23:09`，sha16 `a6e4c0cedd793729`）。

## 三、断言与负控制（`app/selfcheck/check-partial-6.mjs`；单进程、零 spawn、只读；被测＝`app/dist/core/world/update-order.js`）

| 判据 | 正样本断言（实跑 PASS） | 负控制（**必须真抛错**且点中该条，实跑 PASS） |
|---|---|---|
| P1 五步名册 | 恰 5 步；次序 `1,2,3,4,5`；归属逐位 `感知层,感知层,感知层,人格系统,模型` | NC6 四步 ⇒ 抛「恰 5 步」 |
| P2 逐行可锚回 | 行号 `L645,L648,L651–L652,L653,L654`；引文非空（长度 8/14/56/28/9） | NC7 缺行号 ⇒ 抛「trace 断开」 |
| P3 读写面 | Step 2 读面恰两项 `感情四维,cache_attention`；Step 3 引文含四产出、写回 `cache_world_cursor`；Step 4/5 `writes=[]`（**不代填**） | NC2 Step 2 多读一项 ⇒ 抛且点「只有两项」；NC3 少「时间感知」⇒ 抛且点 **L651**；NC4 不写回 ⇒ 抛且点「并写回」 |
| P4 真表过校验 | 违例 0 条；`assertUpdateOrder()` 不抛 | NC1 Step 3／4 对调 ⇒ 抛「必须是 Step 3」＋归属错位 |
| P5 行为 | `freshEvents([1,5,9],4)` ⇒ `5,9`；`noticedEvents(3 条,['a','c'])` ⇒ `a,c`；`WORLD_LAYER` `true/true` | NC8 空白名单 ⇒ 抛「不代填」；NC5 世界层带 token ⇒ 抛且点「零 token」 |
| P6 锚可检索 | 主表行含 `L631~L653` ＋ `§8 更新顺序五步`；资产 L631／L645／L654 逐字命中 | — |
| P7 写入口 | `WRITE_ACTIONS` 解析得 **5** 条 | — |
| 反空跑 | NC9 合法样本 `violations=0`（负控制的负控制，防「一律报错」的假阳性） | — |

- 九条负控制的报错文本**各不相同**（各自点中 L651／L652／L634／「只有两项」／「恰 5 步」／「trace 断开」／「不代填」／「必须是 Step 3」），**不是被同一句兜住**。

## 四、命令与退出码（末尾自跑；全部在最终改动**之后**）

| # | 命令 | exit | 末尾读数 |
|---|---|---|---|
| 1 | `$n 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json` | **0** | 无输出；产物 `app/dist/core/world/update-order.js` 57 行／sha16 `7f8b2058aa4b263f` |
| 2 | `$n app/selfcheck/check-partial-6.mjs` | **0** | `[check-partial-6] 26/26 通过` |
| 3 | `$n app/selfcheck/check-code-health.mjs` | **0** | `文件=370；函数=845；写入口=5`；①–⑥ 全 PASS（含「写入口恰 5 条」、`core` 依赖违例 0） |
| 4 | `$n app/selfcheck/check-dist-sync.mjs` | **0** | `源 .ts=370;dist .js=370;.d.ts=370;.js.map=370`；`一一对应=true` |
| 5 | `$n -e "import('./app/dist/core/world/index.js')…assertUpdateOrder()"` | **0** | 桶面导出 8 个新符号；`assert OK` |
| 6 | `$n _tmp/partial-6/pre-measure.mjs` | **0** | 改前读数（§一 表） |

## 五、指纹与未决项

| 件 | 行 | sha16 |
|---|---|---|
| `app/src/core/world/update-order.ts`（新） | 59 | `480dcb605c440f1a` |
| `app/src/core/world/index.ts` | 347（改前 334，**只追加 13**） | `464a0120d8e9512d` |
| `app/selfcheck/check-partial-6.mjs`（新） | 109 | `11780639f010218a` |
| `app/dist/core/world/update-order.js`（自跑 tsc 后） | 57 | `7f8b2058aa4b263f` |

**未决／如实记（不写成已通过）**：
1. **主表区间偏差**：主表 L77 记 `L631~L653`，Step 5 在 **L654** ⇒ 区间漏末行；本单**不改主表**，只登记。
2. **`tick` 一行不实装**：§八 L642 那句属已被裁定删除的时基（2026-10-15），本单登记为「不照抄过时句」，**是否要把 §八 原句块就地改成事件驱动口径，属资产侧裁定**（解释权在所有者）。
3. **选条口径由执行单自定**（R-031／前五单同一待遇）⇒ 待所有者认账；本单不自认「本条即 C 类第 6 条之正确选条」。
4. **总闸（171 项）未跑**：属全量、会重写他人产物，本单只跑上述 6 条定向命令；不声称总闸读数。
5. **未验证项**：`phase-order.ts` 的 A–G 与本件 Step 1–5 的**映射关系**（如 Step 1–3 ↔ 相位 A）文档未载，本单**不建映射、不断言**（避免自造对应关系）。
