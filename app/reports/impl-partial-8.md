# impl-partial-8 —— C 类「部分实现」第 8 条：`功能模块.md` §8.3 挂载点四值

- 单号：`partial-8`；执行：dev-core。
- **顺序照本批硬要求**：① 先落**判据清单**（写代码之前冻结）→ `_tmp/partial-8/criteria-frozen.md`（21 行，sha16 `d54cd9ccaf0e50e8`）；② 再落骨架（`app/src/core/plugin/mount-points.ts` 首版＝类型＋一个常量＋空名册 `[]`＋空违例函数）；③ 再补行为与负控制；④ 末尾构建＋自跑清单。
- 写域：`app/src/core/**`、`app/selfcheck/check-partial-8.mjs`、本件、`_tmp/partial-8/**`。**动了 3 件**：新件 `app/src/core/plugin/mount-points.ts`（**60 行**）、`app/src/core/plugin/index.ts`（**只在文件尾追加 10 行**导出，20 → 30 行）、新件 `app/selfcheck/check-partial-8.mjs`（114 行）、本件；另 `_tmp/partial-8/pre-measure.mjs`／`pre-measure.txt`（改前实测留痕）、`criteria-frozen.md`、`fingerprint.mjs`。写域外一字未改（`app/dist/**` 只由 tsc 生成）。
- 捆绑 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。

## 〇、选条（先查锚再声称）

- **主表锚**：`app/reports/design-code-pending-master.md` 行内逐字 `L263~L274︱N｜§8.3 挂载点四值“跟着核心三个时基”｜/`（态 `N`＝未见，落点 `/`＝无代码落点）。
- **资产锚**（逐字）：`功能模块.md` **L263**「## 8.3 挂载点(它在哪些时机被叫)」／**L265**「**核心已有的时基是三个**(见[刺激与接口](刺激与接口.md) §5.13),所以挂载点跟着它们走:」／**L269–L272** 表四行／**L274**「> ⚠️ **带状态的更新不得锚定在 `on_step` 上** —— 这是[理论总纲](理论总纲.md) 已经立过的跨模块不变式。」
- **选条口径（本单自定，非所有者口径）**：态＝未见 ∧ 判据＝挂载点个数／名称／时机列／`on_step` 的「不推荐」／L274 不变式（结构＋行为）∧ **不需要新的取值**（个数＝表四行、时基个数＝「三个」逐字）∧ 落点在写域内 ∧ **不与前七条重复**（`partial-1`＝DD L60~L62 用途三选；`partial-2`＝DL L515~L522 后果四；`partial-3`＝VA L66 六基础值＝I；`partial-4`＝DD L282~L283·L369 到达过并存；`partial-5`＝DD L586~L594 `g(d)` 全层通用；`partial-6`＝WS L631~L653 §八 更新顺序五步；`partial-7`＝WS L540~L546 §6.3 时间感知三层）。
- **与既有件 `core/plugin/shell-template.ts` 的边界（为什么不重复）**：那件落的是 **§8.4 空壳十行模板**（L279–L288），其 `mount_points` 枚举取自 **L286 那一行**＝`on_turn,on_tick,on_event` **三值**；本件落的是 **§8.3 挂载点表**（L269–L272）**四值**，带着「时机／适合干什么」两列与 `on_step`＝**不推荐**、以及 L274 不变式。**出处不同（L286 与 L269–L272）、判据不同**（模板枚举 vs 四值名册＋步上不变式）。本件**未改** `shell-template.ts` 一字。
- **两处「三 vs 四」的张力（如实记，不就地裁定）**：§8.3 四值（含 `on_step`）与 §8.4 空壳模板列三值（不含 `on_step`）并存；本件按 §8.3 登记四值，**不判哪个为准**、不改 §8.4 件。
- **`core/plugin/index.ts` 既有断言与资产冲突（如实记，不就地改）**：该件文件头写「★ **结构＝团队构造 · 文档未载**(…②挂载点与生命周期)」，而资产 `功能模块.md` §8.2／§8.3／§8.4（L250–L288）**已载**声明十字段与挂载点。改该文件头属别的单的裁定权，本单只追加导出、**不动既有 20 行**，并在此登记该张力。

## 一、改前实测（不是推定）

留痕：`_tmp/partial-8/pre-measure.mjs` → `_tmp/partial-8/pre-measure.txt`（扫描面＝`app/src` 下 **372 件** `.ts`；exit 0）：

| 键 | 改前读数 |
|---|---|
| `"on_step"` | **0 命中** |
| `"on_turn"` / `"on_tick"` / `"on_event"` | 各 **1 命中**（同一件 `app/src/core/plugin/shell-template.ts` 的三值枚举） |
| `"MOUNT_POINTS"` | **0 命中** |
| `"8.3 挂载点"` | **0 命中** |
| `"mount-points"` | **0 命中** |
| `app/dist/core/plugin/mount-points.js` | **不存在** |

⇒ `on_step` 与四值名册此前**没有任何代码落点**；只有 §8.4 模板里的三值枚举（见 §〇 边界）。

## 二、判据清单（写代码前冻结；每条给验证命令）

原样见 `_tmp/partial-8/criteria-frozen.md`。汇总：

| # | 判据 | 验证命令 |
|---|---|---|
| J1 | 挂载点**恰 4**、名称逐字同序 `on_step/on_turn/on_tick/on_event` | `$n app/selfcheck/check-partial-8.mjs`（`P1`） |
| J2 | 每行 `quote` 与资产 L269／L270／L271／L272 **整行全等**；`source` 互异有序 | 同上（`P2`） |
| J3 | 资产 L263 节标题、L265「核心已有的时基是三个」逐字命中；`CORE_TIME_BASE_COUNT === 3` | 同上（`P3`） |
| J4 | 时机列逐字（四次机）；`on_step` 的 `fit` 含「不推荐」 | 同上（`P4`／`NC5`） |
| J5 | 行为：`mountPointByPoint` 四值各命中；表外抛；重复抛 | 同上（`P5`／`NC6`／`NC7`） |
| J6 | 不变式：L274 整行引文全等；带状态更新挂 `on_step` ⇒ 抛且点 `on_step`；空表 ⇒ 不抛 | 同上（`P6`／`NC8`／`NC9`） |
| J7 | 写入口仍**恰 5 条** | 同上（`P8`） |
| J8 | 负控制 ≥2（本单 8 条）**全部真抛**且报错文本互不相同 | 同上（`NC1`–`NC8`） |
| J9 | 构建 exit 0；dist 与源一一对应 | `$n 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json`；`$n app/selfcheck/check-dist-sync.mjs` |

**清单外追加 1 条（如实记，不算原判据）**：`P9` 插件桶可达——`core/plugin/index.js` 导出 7 个值符号（第 8 个 `MountPoint` 是类型，运行时不可见）。原因：新增模块必须能从桶面取到，否则是死件。

## 三、改了什么（「补」，非「替换」）

1. **新件** `app/src/core/plugin/mount-points.ts`（**60 行**）：`MountPoint`（interface）／`CORE_TIME_BASE_COUNT = 3`（＝资产 L265「三个」逐字）／`NO_STATE_ON_STEP_QUOTE`（L274 逐字）／`MOUNT_POINTS`（恰 4 行，每行 `point`＋`when`＋`fit`＋**整行连续** `quote`＋`source`）／`mountPointViolations`／`assertMountPoints`／`mountPointByPoint`（四值命中；表外抛、重复抛）／`assertNoStatefulStepAnchor`（L274）。
2. **行为面（可机检，不是只有结构）**：`mountPointByPoint` 实跑四值各自命中（P5）；`mountPointViolations` 对真表 0 条、对 6 类坏样本各自报**不同**文本（NC1–NC5、NC9）；`assertNoStatefulStepAnchor` 对「带状态挂 on_step」真抛、对空表与「on_step 无状态更新」不抛（P6／NC8）。
3. **`app/src/core/plugin/index.ts` 只在文件尾追加 10 行**导出块；既有 **20 行一行未动**（文件行数 20 → 30）。新件**零 import**（不新增依赖边；`check-code-health` ⑤ `core` 违例 0）。
4. **`quote` 全部是「整行连续原文」**：`P2` 把每行 `quote` 与资产 L269–L272 **整行 trim 后比较全等**；违例函数另判「行内管道符必须恰 4 个」（NC3 用 L269＋'；'＋L270 拼接构造坏样本，真抛）。
5. **未取任何数值**：挂载点个数＝表四行；时基个数＝资产「三个」逐字；时机／适合两列**逐字**取表，不补默认值、不另定阈值。
6. **写入口纪律**：新件内 `node:fs|writeFileSync|mkdirSync|appendFileSync` 命中 **0**；自跑 `check-code-health` ⑥ 实跑 `条数=5;期望=5`；`app/src/adapters/ui-api.ts` 未碰。

## 四、断言与负控制（`app/selfcheck/check-partial-8.mjs`；单进程、零 spawn、只读；被测＝`app/dist/core/plugin/mount-points.js`）

自跑 **33/33 通过，exit 0**。

| 判据 | 正样本断言 | 负控制（必须真抛错且点中该条） |
|---|---|---|
| P1 名册 | 恰 4 值；名称逐字同序；资产 L263 逐字 | NC1 砍成三项 ⇒ 抛「恰 4 项」；NC2 次序对调 ⇒ 抛「名称或次序」 |
| P2 引文 | 四行 `quote` 与资产 L269–L272 **整行全等**；`source`＝L269..L272 | NC3 拼接引文 ⇒ 抛「引文跨行」；NC4 `source='L999'` ⇒ 抛「trace 断开」 |
| P3 锚回 | L265 逐字含「核心已有的时基是三个」；`CORE_TIME_BASE_COUNT === 3`；主表行可检索 | — |
| P4 时机 | 四时机逐字且各被资产行包含；`on_step.fit` 含「不推荐」 | NC5 去掉「不推荐」⇒ 抛「必须含「不推荐」」 |
| P5 行为 | 四值 `mountPointByPoint` 各命中 | NC6 表外点 ⇒ 抛「没有挂载点」；NC7 重复 ⇒ 抛「重复登记」 |
| P6 不变式 | L274 整行全等；空表不抛；`on_step` 无状态更新不抛 | NC8 带状态挂 on_step ⇒ 抛「不得锚定在 on_step」 |
| P7 真表 | 违例 0；`assertMountPoints()` 不抛 | 反空跑 NC9：合法克隆违例 0（防「一律报错」假阳性） |
| P8 写入口 | `WRITE_ACTIONS` 解析得 **5** | — |
| P9 桶面 | 插件桶导出 7 个值符号 | — |

- 八条负控制报错文本 **8/8 互不相同**（脚本自行打印 `负控制报错文本种类=8/8`）。

## 五、命令与退出码（末尾自跑；全部在最终改动**之后**）

| # | 命令 | exit | 末尾读数 |
|---|---|---|---|
| 1 | `$n 'app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js' -p app/tsconfig.build.json` | **0** | 无输出；产物 `app/dist/core/plugin/mount-points.js` 61 行／sha16 `cc2315272e9c2649` |
| 2 | `$n app/selfcheck/check-partial-8.mjs` | **0** | `[check-partial-8] 负控制报错文本种类=8/8`；`[check-partial-8] 33/33 通过` |
| 3 | `$n app/selfcheck/check-code-health.mjs` | **0** | `文件=373；函数=853；写入口=5`；①–⑥ 全 PASS |
| 4 | `$n app/selfcheck/check-dist-sync.mjs` | **0** | `源 .ts=373;dist .js=373;.d.ts=373;.js.map=373`；`一一对应=true` |
| 5 | `$n _tmp/partial-8/pre-measure.mjs` | **0** | 改前读数（§一 表） |

## 六、指纹与未决项

| 件 | 行 | sha16 |
|---|---|---|
| `_tmp/partial-8/criteria-frozen.md`（判据清单，代码前冻结） | 21 | `d54cd9ccaf0e50e8` |
| `app/src/core/plugin/mount-points.ts`（新） | 60 | `bde6021f4f4a85c3` |
| `app/src/core/plugin/index.ts`（20 → 30，**只追加 10**） | 30 | `506da60ce5a00e09` |
| `app/selfcheck/check-partial-8.mjs`（新） | 114 | `c4bdfdb0cd89609b` |
| `app/dist/core/plugin/mount-points.js`（自跑 tsc 后） | 61 | `cc2315272e9c2649` |

**未决／如实记（不写成已通过）**：
1. **`on_step` 三 vs 四**：§8.3 四值（含 `on_step`）与 §8.4 空壳模板（L286）三值并存；本单只登记 §8.3，**不裁定**。
2. **`core/plugin/index.ts` 文件头「挂载点与生命周期…文档未载」与资产 §8.2／§8.3 冲突**：本单只追加导出、不改既有断言，登记待所有者裁定。
3. **P9 是清单外追加**（写清单时未列），已在此单列，不与 J1–J9 混算。
4. **未做「破坏 dist 再自跑」的可证伪实验**：`app/dist/**` 不在本单写域（避免与并行单抢产物），故未临时改 dist 制造失败样本；本单的可证伪性只由 8 条内存负控制承担。**不声称「检查器不会空跑」已被真实产物层证明。**
5. **选条口径由执行单自定**（与前七单同一待遇）⇒ 待所有者认账；本单不自认「本条即 C 类第 8 条之正确选条」。
6. **总闸（173 项）未跑**：属全量、会重写他人产物，本单只跑上述 5 条定向命令；不声称总闸读数。
7. **文件计数在并行中会变**：改前实测读到 372 件 `.ts`，末尾 `check-code-health`／`check-dist-sync` 读到 373 件——差 1 件来自**并行单新增文件**，本单不对该差值表态。
