# 设计↔代码 覆盖对账 · 功能模块（整件）

- 基准：`功能模块.md`（字节 15168／行 302／含末换行 301 行；sha256_16=`bec6756cc9dd1e06`，`ctx-probe` 口径）。
- 切片＝**整件** L1–L301（§一 L10／§二 L70／§三 L98／§四 L112／§五 L141／§六 L184／§七 L203／§八 L222）。
- 口径：“条款”＝件内含**判据／硬约束／契约字段／枚举定义／状态迁移**的条文。本件是**层规格**（§八 8.5 自述“任何一个插件的实现＝故意留白”），故表按“条款级”切（表一 10 条，表二 9 条）；切片重点＝**模块清单与现役代码目录／插件层级的对应**（见「目录与层级对应」节）。
- 证据等级：表内每行为**查到**（文件＋行号）；整条“未见”已给检索词＋范围＋宽模式复核＋正样本（见检索证据节）。只报不改：未修改任何资产／代码／账本；本件全程未出现凭据类行段。

- 切片重点（本单指派）＝**模块清单与现役代码目录／插件层级的对应**（见「目录与层级对应」节）。

## 对账表（表一 · 层定位、判据、硬约束）

| 条款（`功能模块` 行号） | 代码落点（文件:行） | 三态 |
|---|---|---|
| **#1 总纲“一切皆插件；核心之外没有内建功能”**（L12–L16） | 层级只两极：`app/src/core/**`（核心）＋`app/src/plugins/**`（插件，**全库仅 1 个 `.ts`**＝`plugins/demo-expression/index.ts`）；核心侧对 plugins **0 引用**（见检索证据）；`app/src/adapters/**`（26 件）＝宿主适配、非功能模块 | **部分实现**（“只有一条路”在，但“核心之外一切”＝越界项；插件仅 1 个示例） |
| **#2 “安全不是插件”——安全是核心的一部分**（L27–L32／L49–L51） | 安全在核心内：`app/src/core/safety/`（`rules.ts` `evaluateRules`／`safety/index.ts` L14）＋`core/protection/`（`dimension-wall.ts`／`registry.ts`）；`core/plugin/host.ts` L19 直接 import 次元壁 | **已实现**（以“安全在 core、插件层不导出它”方式成立） |
| **#3 三条轴：装不装＝`核心／功能模块／卸掉`**（L34–L47） | `app/src/types/plugin.ts` L12 `ObservableLayer`（**层**枚举）／L15–22 `PluginManifest`（`id`／`declaredLayer`／`unloadPath`／`note`）＋`observable layers` 运行期白名单 `core/plugin/host.ts` L237 | **部分实现**（“装不装”在；轴的另一取值“核心不属插件”只有拒绝路径，无清单侧声明） |
| **#5 判据二：装卸不改变核心状态含义；只能写自己的域**（L77／L80–L94） | 宿主写路径存在且**写的是核心状态**：`core/plugin/host.ts` L216–221 `writeMemory(...)`、L224–229 `writePresentDay(...)`；声明面**没有 `writes` 字段**（`types/plugin.ts` L15–22），写不写由调用方传的 `memory`／`diary` 决定（`EmissionIntake` L107–110）。**越界与否现由层档位表管**：`core/plugin/layer-capabilities.ts` L32–38（记忆层／日记层＝“可请求写入”） | **部分实现**（“写核心状态”未封；改由层档位＋次元壁＋既有通路把关——与 `spec-funcmod-outline` §3.1 的**所有者裁决**同源，非本件新判断） |
| **#6 判据一（核心连续性不依赖它）＋判据三（必须可选）**（L76／L78） | 判据一有实测：`cli/stage9.ts` L78／L161 空载 `loadCount()===0`＋`selfcheck/check-stage9.mjs`；判据三＝`MountedPlugin.enabled`（`host.ts` L131–136）恒 `true`（L180），**无第二个写入者** | **部分实现**（一的实测在、三的字段在；真开关无） |
| **#7 五条硬约束（§三 L102–L106）** | 一（过 `safe_rules`）：**未见**（宿主 emit 不调 `evaluateRules`，只过 `crossDimensionWall` `host.ts` L188）；二（只写自己域）：见 #5；三（不得进评价／情绪／感情／记忆／日记更新式）：与 #5 同处——记忆／日记写入**已开**；四（不得被察觉）：`core/protection/dimension-wall.ts`（阶段 8）＋`术语表.md` L699 反向引用；五（可卸载且自洽）：`host.ts` L290–306（卸后 `preMountSurfaces.delete` L302）＋`cli/stage9-repeat.ts` L1–24（同进程 ≥2 轮装卸＋负控制） | **部分实现**（一未见；三按裁决读为“走既有通路”；四／五已实现） |
| **#8 挂载契约五项：读什么／写什么／宿主能力／卸载后数据／失效形态**（L114–L122） | 声明面＝`PluginManifest` 四字段（`types/plugin.ts` L15–22）；**五项中无一项成字段**（`host_capability`／`reads`／`writes`／`unmount_policy`／`failure_mode` 在 `app/src` **0 命中**）；“卸载后数据怎么办”有实现语义＝痕迹**只增不删**（`core/shell/trace.ts` L10／L47 `markAbsent` 只置 `present=false`） | **部分实现**（卸载语义在，五项契约未成形） |
| **#9 §4.1 宿主能力三档 `核心／DSH／其他`**（L124–L137） | 架构侧有对照：`系统架构.md` L157“核心与宿主分离”／L184–186“宿主适配层(Adapter)”；代码侧＝`app/src/ports/**`（`clock`／`llm`／`scheduler`／`store`）＋`app/src/adapters/**` 26 件。**`host_capability` 字串全库 0 命中** | **部分实现**（分层在，档位标注未载） |
| **#10 §5.1／5.3 用途判据：接现实；接进来的必须是“事实”不是“判断”**（L148–L180） | 感知层通道在（`core/perception`）；“事实／判断”之分**无对应枚举**：`supplies` 及 `fact`／`notice_material` **0 命中**；`LAYER_REQUEST_KINDS` L25 只有“可能注意到”一格 | **未见**（检索证据见下） |
| **#11 §5.2 两个点名模块：微信挂载／日程模块**（L161–L170） | `app/src` 全层 0 命中（`微信`／`wechat`／`日程`／`日历`／`calendar`）；仅 `cli/stage5.ts` L6／L31／L226 的“日历”＝**测试夹具**里 24h 推进口径，非用户日历接入 | **未见** |

## 对账表（表二 · §八 接口／声明／挂载点）

| 条款（行号） | 代码落点（文件:行） | 三态 |
|---|---|---|
| **#12 §8.1 接口规则“可扩充她能注意到什么，不可扩充她被怎样改变”**＋**允许／禁止两栏**（L227–L244） | 正面有落点：`api-surface.ts` L1–15（插件只见一个门）／`host.ts` L231–232（该面没有既有落地通路 ⇒ **如实报没落地，不私开一条**）／`cli/stage102.ts` L1–18（三种形态＋负控制）。允许栏“读核心状态、写自己的域”：读＝`readLayer`（`api-surface.ts` L31，**非白名单**）＋写＝见 #5；禁止栏“直接写核心状态量”：`host.ts` L216／L224 写记忆库与日记库 | **部分实现**（规则本体已实现；两栏各有一半不齐） |
| **#13 §8.2 `id`／`name`／`version`**（L252–L254） | `id` 在（`types/plugin.ts` L16；`PluginModule.id` `api-surface.ts` L41）；`name`／`version` 在 `PluginManifest` 中**无字段**（L15–22） | **部分实现**（`id` 在，`name`／`version` 未载） |
| **#14 §8.2 三个隐藏必填字段 `host_capability`／`reads`／`supplies`**（L255–L258） | **三条均未见**（0 命中）；现有读面**无白名单**；对应运行期把关＝`layer-capabilities.ts` L53 `capabilityOf`＋`host.ts` L196–209（拒绝码 `not-your-layer`），**粒度是“层的请求种类”，不是“声明的域”**，也无“事实／判断”维度 | **未见**（宿主能力档位／读白名单／事实判定三件全缺） |
| **#15 §8.2 `mount_points`（见 §8.3）**（L259） | **未见**（`mount_points`／`on_step`／`on_turn`／`on_tick`／`on_event` 在 `app/src`／`app/data`／`app/selfcheck` **全 0 命中**）；宿主**无任何挂载点／生命周期钩子**（`PluginHost` L139–152 只有 `mount`／`unmount`／`layerSurface`／`emit`／`listMounted`／`loadCount`） | **未见** |
| **#16 §8.2 `unmount_policy: keep|archive|drop`**（L260） | 语义在、名字未见：痕迹只增不删＋只置 `present=false`（`core/shell/trace.ts` L10／L47）；机检 `app/selfcheck/check-plugin-trace.mjs` L1–10（判据①装载后 `present=true`／②卸载后条目仍在且 `present=false`／③负控制） | **部分实现**（语义已实现，三选一枚举未落） |
| **#17 §8.2 `failure_mode`（它坏掉时核心还能跑）**（L261） | **未见**字段；坏掉时的现有形态＝三条拒绝码＋回滚（`host.ts` L242 `unknown-layer`／L254 `plugin-path-targets-core`／L272 `no-observable-change`，回滚 `transforms.delete` L268）；`cli/stage9-repeat.ts` L183／L188／L193 逐条实测 | **部分实现**（失败处置在，`failure_mode` 声明未载） |
| **#18 §8.3 挂载点四值“跟着核心三个时基”**（L263–L274） | 核心时基在：`core/turn.ts` L68 `runTurn`／`core/phase.ts`·`phase-order.ts`／`ports/scheduler.ts`（`scheduleAt`，自述“依据 `刺激与接口.md` §5.13 时基；世界＝每小时”）；**插件侧与之无任何接线**（同 #15） | **未见**（时基在，挂载点未接） |
| **#19 §8.4 空壳（十行声明模板）**（L276–L289） | 全库无该模板的任何实例；唯一的真插件 `plugins/demo-expression/index.ts` L10–26 **不交声明表**（只交 `id`／`declaredLayer`／`run`） | **未见** |

## 计数

- 表一 10 条：已实现 **1**（#2）；部分实现 **7**（#1、#3、#5、#6、#7、#8、#9）；未见 **2**（#10、#11）。1＋7＋2＝10，闭合。
- 表二 9 条：已实现 **0**；部分实现 **4**（#12、#13、#16、#17）；未见 **5**（#14、#15、#18、#19）＋#14 内含三字段。4＋5＝9，闭合。
- 两表合计 19 条：**已实现 1**／**部分实现 11**／**未见 7**。
- “部分实现”统一含义＝机制／通道／枚举已落，而**本件所指的那个字段名或那条判据不齐**；差在哪逐行写在表内。

## 目录与层级对应（本单指派重点）

| 设计里的“模块清单” | 现役代码目录／插件层级 | 三态 |
|---|---|---|
| 核心（非插件，不可卸）＋功能模块层（宿主） | `app/src/core/**`＋`app/src/ports/**`；宿主＝`app/src/core/plugin/`（`host.ts` 335 行／`api-surface.ts` 46 行／`layer-capabilities.ts` 57 行／`index.ts` 20 行）＋`app/src/types/plugin.ts`（70 行） | **已实现** |
| 插件（“手机上的 App”） | `app/src/plugins/**`＝**1 个目录、1 个 `.ts`**（`demo-expression/index.ts`，只 import `core/plugin/api-surface.js` 一处） | **部分实现**（宿主在，插件生态仅 1 个示例件） |
| 宿主适配层（换宿主只写适配） | `app/src/adapters/**`（26 件）＋`app/src/clients/mobile/**`；DSH 侧另有 `lan-anan-plugin/**`、`harness/**` | **已实现**（但 `host_capability` 档位标注未载，同 #8） |
| §六 候选住户名册（微信／日程／成本显示／模型自选／基线雷达图／感知白名单图形化） | **六个候选无一以“功能模块”形态存在**：雷达图在核心适配层（`app/src/adapters/ui-api.ts` L200 `path:'/init/radar'`、L225 `radarFigure()`）；模型自选落在 CLI 参数（`app/src/cli/turn-local.ts`）；其余 0 命中 | **未见**（雷达图“有功能、无模块形态”） |

## 未见条目的检索证据（宽模式 ＋ 正样本）

- 第一组（本件字段面，范围 `app/src`／`app/data`／`app/selfcheck` 全 `.ts`／`.mjs`／`.json`，`grep -rni`）：`host_capability|hostCapability|notice_material|unmount_policy|failure_mode|supplies|mount_point|on_step|on_tick|on_turn|on_event|reads|writes` ⇒ **0 命中**（`reads`／`writes` 亦 0）。
- 第二组（点名模块，范围 `app/src` 全 `.ts`）：`微信|wechat|日程|日历|calendar|token 消耗|消耗量|模型自选|自选模型` ⇒ 命中 **3 行**，全为 `app/src/cli/stage5.ts` L6／L31／L226 的**测试夹具“日历”**（24h 推进口径），**无一条是用户日历／通道接入** ⇒ 实质 0 命中。
- 第三组（“事实／判断”与档位，范围 `app/src`）：`fact|判断|notice` 命中处均为无关注释；`LAYER_REQUEST_KINDS` 五格词表（`layer-capabilities.ts` L25）**无“事实／判断”维度**。
- 正样本（证明检索口径能命中东西）：同口径 `grep -rniE "插件|plugin" app/src --include=*.ts -l` ⇒ 命中 `ui-api-all.ts`／`ui-api-mobile.ts`／`ui-api.ts`／`cli/stage9.ts`／`cli/stage9-repeat.ts` 等**多文件** ⇒ 有落点的条款确实命中，故上列 0 命中可信。
- 边界复核（跨层 0 引用，范围 `app/src/core`／`adapters`／`types`／`ports`，模式 `plugins`）：`app/src/core/**` **0 命中**；`adapters` 的命中全是字符串字面 `'/plugins'` 路由名（`ui-api.ts` L111 指向 `core/plugin/host.ts` L180 `listMounted()`）⇒ **无 import 边**（§8.1 的两条 0 边在核心侧成立）。

## 缺口性质（一句话，只挂账）

- 最值得注意的一条：**§八 的“声明表”整体不落代码**——`功能模块` §八 给了 10 个必填字段与 4 个挂载点，而 `app/src` 里 **8 个字段名全部 0 命中、4 个挂载点全部 0 命中**；现役插件宿主走的是另一套形状（`declaredLayer`＋`unloadPath`＋层档位 `layer-capabilities.ts`），二者**没有任何映射**，且该形状自述为“**团队构造 · 文档未载**”（`types/plugin.ts` L4／`host.ts` L4）。次之：**§三 约束一（模块每次写入都要过 `safe_rules`）无落点**——宿主 emit 只调 `crossDimensionWall`（`host.ts` L188），`evaluateRules` 在插件路径上 **0 调用**，而墙的类别由**调用方声明**（`host.ts` L93–97）。

## 待处置清单（只挂账，不处置）

| # | 文件 | 行号 | 待处置 |
|---|---|---|---|
| 1 | `app/src/core/plugin/host.ts` | L139–152／L188 | `PluginHost` 无挂载点／生命周期钩子；emit 只过次元壁、**不过 `safe_rules`** ⇒ §三 约束一 无落点 |
| 2 | `app/src/core/plugin/host.ts` | L216–221／L224–229 | 宿主直接 `writeMemory`／`writePresentDay` 写核心状态；声明面没有 `writes` ⇒ §8.2 `writes` 判据无字段可依 |
| 3 | `app/src/types/plugin.ts` | L15–22 | `PluginManifest` 只 4 字段（`id`／`declaredLayer`／`unloadPath`／`note`）⇒ §8.2 的 `name`／`version`／`host_capability`／`reads`／`writes`／`supplies`／`mount_points`／`failure_mode` 全无 |
| 4 | `app/src/core/plugin/layer-capabilities.ts` | L25／L32–38 | 档位粒度＝“层的请求种类”，与 §8.1“自己的域”不是同一把尺 ⇒ 两套边界并存、无映射 |
| 5 | `app/src/adapters/ui-api.ts` | L200／L225 | 基线雷达图以**核心适配层路由**形态存在（非模块）；名册六候选无一有模块形态 ⇒ §六 与 §八 之间无落地 |
| 6 | `app/src/plugins/` | 全目录（1 个 `.ts`） | 唯一真插件 `demo-expression` **不交声明表** ⇒ §8.4 空壳模板无实例 |
| 7 | `app/src/core/plugin/host.ts` | L286–287 | `coreUnchanged` 是**常量 true**（源码自述“由 CLI 前后各算一次并核对”）⇒ §8.2 `failure_mode` 若引用它构成“无证据力”字段（同 `spec-plugin-runtime.md` F6 已裁的**证据禁用项**） |
| 8 | `功能模块.md` | §七 L213–L215 | 件内自述“候选住户名册＝未扫／微信与日程规格＝未建”——**与代码侧一致**（本报告 #11／#15 印证）；**已在册，非本报告新发现** |

## 片段说明
- 本件是整件切片，无未读节；未读取他人报告结论（`team/spec-stage9.md`／`team/spec-plugin-runtime.md`／`team/spec-funcmod-outline.md` 仅作**旁证引用**并标明出处）。可复核：行号取自 `grep -n`／`read` 直读；基准指纹＝`bec6756cc9dd1e06`；代码侧指纹 `host.ts`=`429669463fe02429`／`api-surface.ts`=`34e61db2c5eb09f5`／`types/plugin.ts`=`be2f899d3fc83e1a`／`layer-capabilities.ts`=`ff350656922af81f`。凡“已实现／部分实现”均给文件＋行号，凡“未见”均给检索词＋范围＋宽模式复核＋正样本。
