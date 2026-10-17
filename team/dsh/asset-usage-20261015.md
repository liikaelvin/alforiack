# 五根柱子的用法索引（理论／定义／术语／变量矩阵／代码）

> 用途：**要用资产时先去哪一份、走到哪一段**。这是「指针层」；不是摘要——只放文件路径／行号段／一句话用途，**不含正文**。
> 上游机器件（不重复、不改动）：目录件 `team/dsh/asset-catalog-20261015.md`（401 行／46732 字节／sha256-16 `540b131d98a94cf9`）＋明细 `team/tools/asset-catalog-detail-20261015.md`（5459 行／324328 字节／`bb5fe1eab5496b53`）；代码图 `team/dsh/code-map-20261015.md`（328 行／39378 字节／`e0092e0fad617b53`）＋明细 `team/tools/code-map-detail-20261015.md`（531 行／51497 字节／`48135ba752c27806`）。
> - 总口径：入册 175 份资产 · 52181 行 · 标题 3730 条 · 表格 1366 张；`app/src/**/*.ts` 134 个模块 · 15028 行；检查件 112 件。
> 本件＝用法说明＋指针；**行号全部来自上面两份机器件，并已落到源文件抽查**（见附录 A）。
> 记号：`L_a–L_b` ＝ 第 a 行到第 b 行（b 为下一节标题的前一行）；`…–end` ＝ 到文件末。抽查结果见附录 A。

## 1 · 理论：人怎么决定／情绪感情怎么变／记忆与日记怎么长／世界与感知怎么进来

### 1.1 总入口与效力顺序（先看这一格，再决定读哪份）

| 要回答的问题 | 主文件 | 行号段 | 看它能回答什么问题 |
|---|---|---|---|
| 总入口：效力顺序／冲突听谁的／改动程序 | `team/theory-usage-charter.md` | L15–L55（效力层级与冲突顺序）· L56–L74（用前必做三件事）· L75–L96（改动程序） | 用哪一份、冲突时按什么顺序；未答前不要拿两份理论互相印证 |
| 全局地图 | `理论总纲.md` | L26–L84 起源 · L85–L127 定盘星 · L128–L179 连续性 | 项目的立论与"为什么是这套设计" |
| 什么方向已经被否掉（不要重提） | `理论总纲.md` | L665–L708 第七章（已被否定的方向） | 提新方案前的负向清单 |
| 主张怎么被推翻 | `理论总纲.md` | L1049–L1173 第九章（准入标准／三类断言／跨模块不变式） | 写验收判据时的口径来源 |
| 还没解决的是什么 | `理论总纲.md` | L1174–end 第十章 · 结语 | 会不会撞到已知空洞 |

### 1.2 人怎么决定（评价 → 情绪 → 选择）

| 指针 | 行号段 | 看它能回答什么问题 |
|---|---|---|
| `理论总纲.md` | L180–L278 第四章（剥离与量化：代码／模型分工、死档案量化成基线、核心矛盾） | 哪部分归代码、哪部分归模型 |
| `量化层设计.md` | L44–L232（第一段：死档案→基线）· L303–L377（核心矛盾的量化）· L416–L438（第三段：合成与钳制） | 人设怎么变成数值 |
| `变量定义.md` | L49–L332 一、评价六维 `appr_` · L290–L332 六维如何产生情绪（总表） | 评价六维各自问什么、怎么合成情绪 |
| `刺激与接口.md` | L182–L229 刺激 → 落点总表 · L230–L359 逐类展开 | 一个外界刺激最后落在哪个变量上 |
| `施工决策.md` | L523–L637 十三、三次注入对照实验（注入「表达六维」有效、注入「情绪」无效） | 决定"该注入什么"的实验依据 |

### 1.3 情绪与感情怎么变

| 指针 | 行号段 | 看它能回答什么问题 |
|---|---|---|
| `感情更新机制.md` | L37–L109 基本原理 · L110–L208 滑动窗口（看形态不看瞬时） · L209–L318 两类更新（漂移／冲击） | 感情值为什么慢、冲击为什么快 |
| 同上 | L319–L361 完整拉动对应表 · L525–L633 情感基础值 · L634–end 相对论机制 | 哪个输入拉动哪个感情量；为什么会回稳 |
| `变量定义.md` | L333–L836 情绪十维 · L500–L511 容易混的三对 · L512–L542 演化 | 十维的成对／独立性、撤掉输入后往哪走 |
| `变量定义.md` | L837–L1186 四、感情层 `aff_`（4.1–4.6，含四量互链） | 亲密／承诺／渴望／信任各自怎么更新、彼此怎么牵 |
| `派生量与动力学.md` | L68–L181 VAD 合成 · L182–L242 依恋安全的派生 · L243–L381 关系阶段判定 | 派生量怎么算、关系阶段是不是状态 |
| `派生量与动力学.md` | L405–L563 衰减 · L564–L633 惯性 · L634–L702 冲击敏感度 · L703–end 完整更新式 | 动力学三件事的归属与更新式 |
| `参数清单.md` | L94–L115 情绪层 · L116–L128 派生量 · L145–L231 感情层 · L232–L268 动力学 | 这些量在参数表里的编号与状态 |

### 1.4 记忆与日记怎么长

| 指针 | 行号段 | 看它能回答什么问题 |
|---|---|---|
| `记忆系统.md` | L115–L247 定位／分类（四类）／存储形态 · L248–L390 检索（ACT-R）／遗忘（双路径）／巩固 · L391–L516 注入／对接／完整流程 · L517–L690 九·五 成长值（含"实际底色"定义） | 记忆是什么、怎么被想起／忘掉／变牢、长期经历怎么回头改人格 |
| `日记系统.md` | L57–L259 与记忆的根本区别／书写机制（触发／补写／条目结构／三态） · L260–L341 存储与遗忘／与对话的关系 · L589–end 隐藏备份与「不可查验性」 | 日记和记忆不是一回事、一天怎么被写下、会不会衰减、为什么不可查验 |
| `三部分架构.md` | L12–L174 三部分定义（档案／长期记忆／缓存意识场） · L227–L338 长期记忆的按需读取 · L358–L496 三处跨部分的东西 | 记忆在整体架构里的位置；跨部分归属有争议时查这里 |
| `变量列表.md` | L252–L279 记忆 `mem_` · L280–L290 自我认知 `self_` | 记忆与自我认知有哪些标识符 |

### 1.5 世界与感知怎么进来

| 指针 | 行号段 | 看它能回答什么问题 |
|---|---|---|
| `世界系统.md` | L5–L82 系统定位（与世界完全分开、更新与读取是两件事） | 世界是不是角色的一部分 |
| 同上 | L83–L309 二、感知层（抓什么／只读角色两项／天气与时段调制／调倾向不调值） | 外界怎么变成她的输入 |
| 同上 | L310–L348 更新机制（每小时 tick ＋ 交互触发） | 世界什么时候推进、什么时候只是刷新 |
| 同上 | L393–L555 天气与时间模型 · L556–L627 事件流 · L628–L655 更新顺序 | 天气／昼夜／事件谁先谁后 |
| 同上 | L656–end 九、次元壁（用户连接角色世界的唯一通道；两个过滤器／三种结果／拒绝形态） | 用户能怎么插手世界、被挡时发生什么 |
| `刺激与接口.md` | L19–L181 谁是「外界」／六种落点／四条禁令／写权限表 | 外界的边界与权限 |
| `刺激与接口.md` | L362–L1292 五、模块接口清单 · L1012–L1262 5.13 时基（步／轮／tick） | 逐模块读写接口；时间口径不统一时对账 |
| `世界标签库.md` · `世界预设库.md` | 标签库 L10–L292（自然环境／人文环境／十六种组合）· 预设库 L9–L142（两组标签的乘积与正交切分） | 世界预设的取值来源、为什么不是"几个预设" |
| `变量列表.md` | L201–L218 世界 `world_` · L219–L233 感知层 `percept_` | 世界与感知的标识符归属 |

**一句话提醒**：世界／感知块里"数值该是多少"不在这些文件里——去 §4 的 `参数清单.md` §九／§十。

## 2 · 定义：关键名词的定义都在哪

| 要找的定义 | 指针 | 行号段 | 备注 |
|---|---|---|---|
| 定义模板（一个名词的定义**必须**填哪几项） | `定义层.md` | L52–L168（§二 定义模板；L110 模板项表＝模具一共几项） | 写新定义前先照这模具 |
| 「表现」槽位到底指什么（曾被重载三次） | `定义层.md` | L169–L245（含 L217 重载说明） | 与术语表的"表现"栏同读 |
| 同名／近义／层级混淆的冲突清单 | `定义层.md` | L246–L280（§三 冲突清单；问题一～三） | 撞名时先查这里 |
| 逐变量的完整定义（六维／十维／表达六维／感情四量） | `变量定义.md` | L27–L48 上下游与时基 · L49–L332 评价 · L333–L836 情绪 · L837–end 感情 | 这是**逐变量定义的权威件** |
| 定义层的实例写法 ＋ 取值范围 | `定义层.md` | L281–L704（§四 实例：依恋组）· L705–L742（暂不固定）＋ `team/spec-value-layer.md` | 新定义照它写；区间不在定义层，在规格件 |
| 变量的类／产生／依赖（这是"定义"还是"矩阵"的分界） | `变量关系表.md` | L13–L25（五类，按"谁产生它"分） | 想定义"谁写它"来这里 |
| 常量与动力学参数的定义 | `派生量与动力学.md` | L12–L67（派生量禁令与三个正当用途）· L382–L404（先把已定的挑出来） | 派生量不可写这条是硬约束 |
| 权威标识符（哪个 id 是权威写法、哪些是自拟） | `team/id-authority.md` | L5–L19（29 项权威 id）· L26–L33（自拟 id 归属）· L34–end（未载项不得推定） | 命名拿不准时最后一站 |
| 术语层的硬约束（派生量不可写／每个变量都要有表现） | `术语表.md` | L772–L795（§三） | 这是"定义完整性"的机检依据 |
| 产品／架构级名词 | `系统架构.md` | L47–L156 三类组件 · L157–L388 核心与宿主分离、AI 职责边界 | 分清"核心"与"宿主" |

> 「同一名词在多份文件里都有定义时以谁为准」本件不判——属 `team/terminology-alignment.md` 的口径，见 §3。

## 3 · 术语：术语表怎么用，哪些口径不一致需要同读

**怎么用 `术语表.md`（823 行 / 36 标题 / 29 表）**

| 步骤 | 指针 | 行号段 |
|---|---|---|
| 1 先读命名规则（前缀＝层，五个层前缀以外还有一组不入链的） | `术语表.md` | L13–L94（1.1 格式 · 1.2 五层结构 · 1.2.1 不入链前缀 · 1.3 派生量标注 · 1.4 两轴独立） |
| 2 设计术语 ＋ 按层查完整表 | `术语表.md` | L95–L125（设计术语）· L126–L771（L128 评价 · L158 情绪 · L199 感情 · L235 关系阶段 · L260 表达 · L282 观测量 · L309 缓存 · L329 世界 · L359 感知 · L390 窗口 · L422 自我认知 · L456 安全 · L538 动力学 · L567 记忆 · L586 合成 · L595 上下文 · L638 开发者 · L732 管理员） |
| 3 硬约束 ＋ 9 个新登标识符 | `术语表.md` | L772–L795（可机检的两条）· L796–end（初始接入 9 个新登 id） |

**必须与术语表同读的三份（口径不一致的高发区）**

| 同读件 | 为什么必须同读 | 行号段 |
|---|---|---|
| `team/terminology-alignment.md` 术语与命名权威对齐 | 逐项列「团队自造在用名 → 术语表／定义层里的权威写法」，并给必须替换清单（按优先级） | L9–L14（结构与规模）· L29–L48（命名对齐表）· L49–L59（必须替换清单）· L60–end（立规建议） |
| `定义层.md` §三 冲突清单 | 同名／近义／层级三类混淆逐条点名 | L246–L280 |
| `team/id-authority.md` | 哪些 id 有出处（23 项）、自拟 id 归属、未载项不得推定 | L5–L19 · L26–end |

**已登记的团队口径冲突（读之前先知道它在）**

| 冲突 | 登记在哪 | 行号段 |
|---|---|---|
| `stimulus`／`stim_` 用法：团队自造 vs `术语表` L2 的 `emo_*` 约定 | `team/terminology-alignment.md` · `team/id-authority.md` | terminology-alignment L29–L59 · id-authority L20–L25 |
| 跨文档口径冲突总表（优先级最高，因为它们会互相打架） | `模块审计待处置.md` | L10–L21（§一）· L22–L36（§二：`刺激与接口` 里还没登记的边）· L37–L83（§三／§四／§五） |
| 「人格 vs 状态／升不升」的两套定义混用 | `人格分类.md` | L14–L156（§一 两套定义；L62–L79 参数没有升／降） |
| 「29 / 32」计数口径 | `施工决策.md` | L717–L785（§十五，已结） |

## 4 · 变量矩阵：四份各自管什么，矩阵类表格在第几行段

**分工（一句话）**

| 件 | 行/字节 | 管什么 | 给谁用 |
|---|---:|---|---|
| `变量关系表.md` | 466 / 28294 | **谁产生、依赖谁、被谁读** | 判环、判"谁写它"、查注入面 |
| `变量定义.md` | 1186 / 47419 | **逐变量的定义、更新与驱动** | 想知道某个量怎么算、被什么拉动 |
| `参数清单.md` | 1080 / 57278 | **参数编号／量／类／状态**（29 项出厂值在此） | 想知道"这一项定了没有、编号是多少" |
| `派生量与动力学.md` | 745 / 28764 | **派生量的合成与更新式** | 想在代码里落公式 |

**矩阵类表格的行段（表头行号已实测）**

| 要的矩阵 | 指针 | 行号段（表头行） |
|---|---|---|
| 五类的"谁能写／初始化管吗" | `变量关系表.md` | L11–L25（表头 L13） |
| 逐类的「变量／类／产生／依赖／被读」 | `变量关系表.md` | L26–L297（表头：L32 评价 · L52 情绪 · L65 感情 · L81 表达 · L152 窗口 · L158 依恋与动力学 · L200 感知与世界 · L228 缓存／记忆／自我 · L266 安全） |
| 观测量八个 ＋ 初始接入最小独立集 | `变量关系表.md` | L290–L297（表头 L292）· L298–L404（表头 L317／L394） |
| 机器可查的四类检查（关系表能不能被机检） | `变量关系表.md` | L405–L420（表头 L409） |
| 评价六维总表（情绪 ← 六维） | `变量定义.md` | L290–L332（表头 L294） |
| 感情层驱动汇总（六列） | `变量定义.md` | L1121–L1147（表头 L1123） |
| 逐变量「输入 → 效果」小表 | `变量定义.md` | 表头 L110／L613／L647／L678／L712／L759／L912／L955／L1005／L1060 |
| 参数清单逐节「#／项／量／类／状态」 | `参数清单.md` | L80–L416（表头 L84／L98／L107／L118／L131／L149／L162／L213／L224／L234／L271／L295／L324／L337／L348／L364／L376／L387） |
| 按类 / 按状态汇总（数量口径） | `参数清单.md` | L417–L568（表头 L421 按类 · L475 按状态 · L494 口径 · L507 分歧） |
| 那 9 项的形状（已定） | `参数清单.md` | L597–L1064（表头 L647 定下的形状 · L804 判据） |
| 动力学参数怎么定值 | `参数清单.md` | L936–L981（表头 L947 · L957） |
| VAD 合成（十维零点／(P,N) 基底／唤醒与支配） | `派生量与动力学.md` | L68–L181（表头 L74／L108／L144／L163） |
| 依恋安全派生（两形式／四象限） | `派生量与动力学.md` | L182–L242（表头 L188／L195） |
| 关系阶段判定（三次跃迁） | `派生量与动力学.md` | L243–L381（表头 L292／L311／L349） |
| 衰减／惯性／冲击 | `派生量与动力学.md` | L405–L702（表头 L415／L446／L456／L473／L494／L526／L572／L591／L598／L613／L640／L662／L669） |
| 出厂默认值（四类 × 29 项） | `team/values-proposal-q005-attach.md` | L1–L42 |
| 29 项逐项字段面（编号／名称／组／值域／依据） | `team/spec-param-29.md` · `team/spec-param-basis.md` | spec-param-29 L1–L90 · spec-param-basis L1–L114 |
| 值域出处（只要位置） | `team/value-range-refs.md` | L1–L18 |

**对账纪律**：`变量定义.md` L87–L48 与 `参数清单.md` L12–L79（怎么读／上下游与时基）互相对账；`派生量与动力学.md` L384–L404 已列"哪些已被别处定"，**不要重复定**。

## 5 · 代码：要改某个能力时先看哪个模块／哪个入口／跑哪几个检查

索引件＝`team/dsh/code-map-20261015.md`（328 行；§1 模块表 · §2 入口 · §3 检查清单 112 件 · §4 旧代码区）；全量符号清单在明细件 `team/tools/code-map-detail-20261015.md`（531 行）——**按符号名查，不要整份读**。

**入口层（先认这三处）**

| 要什么 | 指针 |
|---|---|
| CLI 主入口 | `app/src/cli/main.ts`（236 行，`app/src/cli/` 共 21 个 .ts 入口；code-map L170／L174–L195） |
| 自检总闸／独立核验 | `app/selfcheck/check-all.mjs`（117 行；跳过含 spawn／含写操作者——code-map L196）· `app/verify/*.mjs` 逐个单跑（**总闸件未载**；code-map L197） |
| 构建链 | `app/tsconfig.build.json` L7 `outDir=dist` · L8 `rootDir=src`；编译产物 `app/dist/**/*.js` 133 个（入口 `app/dist/cli/main.js`） |

**按能力找模块（能力 → 模块 → 入口 → 检查）**

| 要改的能力 | 先看（app/src/core 内，`cli/` 与 `adapters/` 为 `app/src/` 直属） | 对应入口／跑什么 |
|---|---|---|
| 一轮的编排／相位顺序 | `turn.ts` · `phase-order.ts` · `phase.ts` · `state.ts` · `time.ts` | `cli/main.ts` · `cli/connect.ts`；`check-stage1-loop.mjs` · `verify/check-stage1-*.mjs` |
| 评价六维／ASEM 偏置 | `numeric/bias.ts` · `numeric/approved-config.ts` · `adapters/approved-values.ts` | `check-stage3.mjs` · `check-stage3b.mjs` · `verify/check-stage3.mjs` |
| 情绪／VAD／派生量 | `numeric/vad.ts` · `numeric/compose.ts` · `expression.ts` | `check-stage3.mjs` · `verify/check-b5-b6.mjs` |
| 动力学（衰减／惯性／冲击） | `numeric/decay.ts` · `numeric/dynamics.ts` · `numeric/regression.ts` | `check-stage3.mjs` · `verify/check-stage3.mjs` |
| 八步／阶段结构 | `numeric/eight-steps.ts` · `numeric/structure.ts` · `numeric/rounding.ts` | `check-stage3.mjs` · `selfcheck/tolerance.mjs`（容差唯一处） |
| 依恋组（焦虑／回避双通道） | `numeric/compose.ts` · `compile/attachment.ts` · `connect/offset.ts` | `check-stage35.mjs` · `verify/check-attachment-shape.mjs` |
| 编译链（档案 → 产出） | `compile/chain.ts` · `compile/compare.ts` · `compile/fingerprint.ts` · `compile/scope.ts` · `compile/stability.ts` · `compile/param-ranges.ts` | `cli/compile.ts`；`check-compile-chain.mjs` · `check-compile-determinism.mjs` · `verify/check-stage2-*.mjs` |
| 抽取（真实档案进） | `cli/extract-real.ts` · `id-authority.ts` · `provenance.ts` | `check-extract-nonempty.mjs` · `verify/check-extract-real.mjs` |
| 接通（编译产出 → 状态 → 注入） | `connect/flow.ts` · `connect/index.ts` · `connect/offset.ts` | `cli/connect.ts`；`check-connect.mjs` · `verify/check-stage92.mjs` |
| 注入（每轮给模型的那一包） | `injection.ts` · `shell/presentation.ts` · `shell/trace.ts` | `check-injection-form.mjs` · `verify/check-static.mjs` |
| 记忆（写入／检索／巩固） | `memory/library.ts` · `memory/activation.ts` · `memory/index.ts` | `check-stage5.mjs` · `verify/check-stage5.mjs` · `verify/check-stage5-undue.mjs` |
| 日记 | `diary/library.ts` · `diary/index.ts` | `check-stage5.mjs` · `verify/check-stage5.mjs` |
| 世界（种子／天气／tick） | `world/world.ts` · `world/prng.ts` · `world/weather.ts` · `adapters/world-store.ts` · `adapters/world-persist.ts` · `adapters/ui-api-world.ts` | `cli/world.ts`；`check-stage4.mjs` · `check-init-world.mjs` · `verify/check-stage4.mjs` |
| 感知层 | `perception/perceive.ts` · `perception/index.ts` | `check-stage4.mjs` · `verify/check-stage4.mjs` |
| 次元壁（插件产出过墙） | `protection/dimension-wall.ts` · `protection/registry.ts` · `protection/index.ts` | `check-wall-emission.mjs` · `verify/check-stage101.mjs` |
| 安全层（fail-closed 规则） | `safety/rules.ts` · `safety/index.ts` | `check-stage8.mjs` · `verify/check-stage82.mjs` |
| 管理员／开发者层（飞升） | `authority/ascension.ts` · `authority/permissions.ts` · `authority/index.ts` | `check-stage8.mjs` · `verify/check-stage8*.mjs` |
| 插件（装卸／权限／痕迹） | `plugin/host.ts` · `plugin/layer-capabilities.ts` · `plugin/api-surface.ts` · `plugins/demo-expression/index.ts` | `cli/stage9.ts` · `cli/stage9-repeat.ts`；`check-stage9.mjs` · `check-stage9-repeat.mjs` · `check-plugin-trace.mjs` · `check-layer-capabilities.mjs` |
| 模型接线（熔断乙／本地／远端） | `model/wiring.ts` · `model/sources.ts` · `adapters/model-local-endpoint.ts` · `adapters/model-remote.ts` · `adapters/model-local-recorded.ts` · `fuse.ts` | `check-stage6.mjs` · `check-turn-model.mjs` · `cli/probe-local.ts`；`verify/check-stage6*.mjs` · `verify/check-runtime.mjs` |
| UI／本机服务／手机端 | `adapters/ui-api.ts` · `adapters/ui-api-self.ts` · `adapters/ui-api-all.ts` · `adapters/ui-api-mobile.ts` · `adapters/ui-api-pair.ts` · `adapters/local-service.ts` · `clients/mobile/*` | `cli/ui-shell.ts` · `cli/mobile-client-smoke.ts`；`check-ui-shell.mjs` · `check-local-service.mjs` · `check-lan-binding.mjs` · `verify/check-ui-spec.mjs`（规格 `team/spec-ui.md`，其 **§3 冻结文本本批不碰**） |
| 端口契约（core 与 adapter 的界） | `ports/llm.ts` · `ports/clock.ts` · `ports/scheduler.ts` · `ports/store.ts` · `ports/index.ts` | `verify/check-runtime.mjs` · `check-time-contract.mjs` |
| 类型面（先看类型再改实现） | `types/**`（`evidence.ts` 241 行 · `memory.ts` 151 · `compile.ts` 115 · `world.ts` 109 …） | — |

**跑检查的取舍**：112 件检查里含写操作 14 件、含 spawn 9 件、两者都无 91 件（code-map L317）。**默认只跑"两样都无"的那 91 件**；要写盘或 spawn 的先看清 `code-map-20261015.md` §3 的"写/spawn"列（它逐件标了 `writeFileSync@L…` / `child_process@L…`）。

## 附录 A · 抽查记录（本件每条指针的自核方式）

- 抽查方法（脚本跑在系统临时目录，**不在工作区落任何临时件**）：逐条读**源文件**该行，命中判据＝该行是标题行（`#`／`##`／`###`／`####`）。代码指针另用 `grep -n` 按**符号名**核，判据＝该行是 `export function <符号名>`。
- 结果：**80 条源文件标题抽查，命中 80，未命中 0**；另 **10 条代码符号名抽查，命中 10／10**。合计 90 条，全部命中。
- 抽样明细（15 条；箭头右边是**源文件那一行**的开头，不是本件抄来的正文）：
  `理论总纲.md:180`→`# 第四章 · 剥离与量化`；`理论总纲.md:1049`→`# 第九章 · 怎么验证,怎么被推翻`；`定义层.md:52`→`# 二、定义模板`；`定义层.md:110`→`### ★ 模板项表 —— **模具一共几项**…`；`定义层.md:246`→`# 三、冲突清单:先把会混淆的地方找出来`；`术语表.md:126`→`# 二、完整术语表`；`术语表.md:772`→`# 三、两条由术语层带出来的硬约束`；`变量关系表.md:26`→`# 二、关系表`；`变量关系表.md:405`→`# 四、四类**机器可查**的检查`；`变量定义.md:837`→`# 四、感情层 aff_`；`参数清单.md:597`→`# 十七、那 9 项的形状(**已定**)与新增的一项`；`派生量与动力学.md:703`→`# 九、完整更新式`；`感情更新机制.md:634`→`# 十、相对论机制`；`三部分架构.md:227`→`# 四、长期记忆的按需读取`；`app/src/core/numeric/eight-steps.ts:186`→`export async function runEightSteps(`。
- 未核项（**本件未逐条复核、取用前请自行抽查**）：① `team/values-proposal-q005-attach.md` L1–L42、`team/value-range-refs.md`／`spec-param-29.md`／`spec-param-basis.md` 的内部行段——只核了文件级行数（19／91／115）。② §4／§5 表内「表头 L…」只抽核了 `变量关系表.md` L13／L32／L52／L65／L81／L152／L292／L317／L394／L409、`变量定义.md` L87、`参数清单.md` L421，其余表头行号未逐条核。③ §5 各"检查件"的具体行数未逐件复核（只有 code-map §3 的机器读数）。
- 口径边界：本件**没有**修改任何既有文件；不改 `app/**` 代码本体；不碰 `team/spec-ui.md` §3 冻结文本；不做账本登记。

## 附录 B · 怎么用才不爆上下文（三条）

1. **先查本索引，再按行段取**：定位顺序＝本索引（哪份／哪一段）→ 机器件（`asset-catalog` 挑文件／`code-map` 挑模块）→ 明细件（只在要"全量标题／全量符号"且已定位时）→ 才到源文件那一段。不要打开整份资产。
2. **单文件占比超 25% 就先定位**：大件＝`team/theory-ledger.md` 913 KB · `team/write-log.md` 710 KB · `team/INDEX.md` 138 KB · `错题本.md` 127 KB · `刺激与接口.md` 64 KB · `参数清单.md`／`人格分类.md` 各 57 KB——**一份都不整读**；按本索引取段，一次一段，先落结论再取下一段。
3. **读法固定**：`asset-search.mjs heads <file>` 看标题／`section <file> <heading>` 取节；一次回复不并列读两份以上大件；脚本可读大文件，但**脚本输出只许是元数据**（标题／行号／计数／指纹），正文不许回灌进上下文或产出件。
