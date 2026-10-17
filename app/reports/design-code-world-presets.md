# 设计↔代码 覆盖对账 · 世界预设库（整件）

- 基准：`世界预设库.md`（字节 6968／行 152／153 行含末换行；sha256_16=`20f79b7c33edfd8c`，`ctx-probe` 口径）。
- 切片＝**整件** L1–L152（§一 L9／§二 L32／§三 L51／§四 L77／§五 L103／§六 L126／§七 L143）。
- 口径：“条款”＝件内含**枚举定义／定值／映射规则／状态迁移**的条文；本件多数条款的形式是**字段骨架＋8 个枚举名＋组合与种子映射**，故表按“条款级”切（表一 20 条，表二 8 条）。
- 证据等级：表内每行为**查到**（文件＋行号）；整条“未见”已给检索词＋范围＋宽模式复核＋正样本，见「未见条目的检索证据」。只报不改：未修改任何资产／代码／账本。

## 对账表（表一 · 结构与规则）

| 条款（`世界预设库` 行号） | 代码落点（文件:行） | 三态 |
|---|---|---|
| **#1 两组标签乘积＝16 组合，自由度来自乘积**（L15–L22） | `app/src/core/compile/world.ts` L42 `WORLD_COMBO_COUNT=16`／L113–120 `worldCombos()`（注释“只是枚举，不是默认值”）；`app/data/parameters.json` L473–474／L494–496 | **已实现** |
| **#2 自然环境 4 个标签名：海洋性／内陆平原／高纬／山地**（L65–L72） | `compile/world.ts` L24 `WORLD_NATURE_TYPES`；`parameters.json` L472–478（index 30 `env_nature`，`kind=enum`）；`app/src/adapters/ui-api-mobile.ts` L210 同一串字面 | **已实现** |
| **#3 人文环境 4 个标签名：城市／乡镇／孤居／府邸**（L89–L96） | `compile/world.ts` L27 `WORLD_CIV_TYPES`；`parameters.json` L492–497（index 31 `env_civ`）；`ui-api-mobile.ts` L211 | **已实现** |
| **#4 “不允许，只能从库里选”（L5 引原话）** | `compile/world.ts` L92–98 `validateWorld`（取值必须**逐字**落在该维 4 类里，**无默认值**、不兜底）；拒绝码 L104；`app/src/adapters/world-refusal-code.ts` L18 | **已实现** |
| **#5 `nature_id`／`name`：标识符＋给用户看的名字**（L57） | 枚举值名在（#2）；**未见** id 字段（全库无 `nature_id` 字串）。参数 id `env_nature` 是**参数表维度 id**，注释自述“属团队构造·文档未载”（`compile/world.ts` L13–15／L29–30） | **部分实现**（名在，id 未载） |
| **#6 `dwell_id`／`name`**（L83） | 同上，`env_civ`（`compile/world.ts` L32–33） | **部分实现**（名在，id 未载） |
| **#7 自然标签 `climate`＝七维权重向量**（L58；落天气状态机） | `app/src/core/world/weather.ts` L13–16 `WeatherWeight`（`name`＋`weight`，**长度不限**）；L19–34 `selectWeather` 累计权重抽取；`world.ts` L57 用它抽初始天气。**七维之“七”无枚举**：夹具只给 3 类（`app/selfcheck/fixtures/world-window.json` L13–17），七种天气清单**全库未见** | **部分实现**（机制在，七维数与清单未载） |
| **#8 `distant` 远处地形／`water` 水面（可为“无”）／`ground` 开阔地面**（L59–L61；落 `世界系统`§4.2） | `app/src/types/world.ts` L38 `space: Record<string, unknown>`（**不透明**，无字段名）；`app/src/core/world/world.ts` L90 `worldStateFields: SHAPE_STUB`＝“桩 · 形状未转述” | **未见**（三条字段名均 0 命中，检索证据见下） |
| **#9 `season_hint` 起始季节倾向→定 `h₀`**（L62） | **未见**；且**已被登记为缺口**：`team/design-gaps.md` L21 `A-3`「`season_hint` 与起始小时的合成规则未给」 | **未见**（登记在案） |
| **#10 `events_nature` 自然类事件清单**（L63） | 事件通道在：`world.ts` L43 `eventWeights`、L58 逐 tick 抽一个事件、L63 `events: [event]`；但**类别清单仍由夹具给**（`world-window.json` L18–22 三类）。**字段名未见** | **部分实现**（抽取机制在，清单未载） |
| **#11 人文 `rooms` 屋内分区清单（每条＝名字＋一句描述）**（L84） | `world.ts` L33 `space` 不透明；`app/src/adapters/ui-api-world.ts` L47 明写世界两维“**只承载、不参与任何计算**”。`rooms` **0 命中** | **未见** |
| **#12 `threshold` 过渡空间（名字＋一句描述）**（L85） | 同上；`world.ts` L90 `worldStateFields=桩`。`threshold` **0 命中** | **未见** |
| **#13 `threshold_fixtures` 固定家具清单**（L86） | 同上；`threshold_fixtures`**0 命中** | **未见** |
| **#14 `events_civ` 人文类事件清单**（L87） | 同 #10（共用 `eventWeights` 通道，抽法一致：`world.ts` L58） | **部分实现**（通道在，清单未载） |
| **#15 组合＝拼接不是覆盖；步骤一/二（各取自己的字段）**（L105–L110） | 无“取自然侧 6 字段／取人文侧 4 字段”的拼接实现；`world.ts` L34–48 的输入是**扁平表**（`weatherWeights`／`eventWeights`），无两侧标签概念 | **未见** |
| **#16 步骤三 合看过渡空间（`threshold` 最终形态由组合决定）**（L44–L47／L111） | `合看`／`transition`／`过渡空间` 在 `app/src` **0 命中** | **未见** |
| **#17 步骤四 事件池＝`events_nature` ∪ `events_civ`**（L112） | 无并集运算；`world.ts` L58 用**两张彼此独立的表**分别抽（`weatherWeights`／`eventWeights`），无维度归属信息可做 ∪ | **未见** |
| **#18 步骤五 `天空` 不来自任何一组，是世界共通项**（L113） | `天空` 在 `app/src` **0 命中**（唯一相关字面是 `world-window.json` 的“晴／阴／雨”三类天气名） | **未见** |
| **#19 “两组标签都不许给对方那一侧写值”（L116–L122）** | `app/data/worldpreset-lint.json`（703 行；L49 `"ok": 24`，逐条 `verdict`＋`regexWordlist`（如 L295–300 自然侧词表）＋`authority` 逐字引 L119）；**但这是离线对 24 条文本的机检记录**，`app/src` 内**无运行时校验** | **部分实现**（机检在，运行时不设防） |
| **#20 “档案不许推出环境”（L24–L28）** | 档案侧无任何推世界的通道：`compile/world.ts` L19–20 自述“不把世界接进任何计算链”；`ui-api-world.ts` L47 只承载；`team/design-gaps.md` L27 `A-9` 已裁“采信资产” | **已实现**（以“无通道”方式成立） |

## 对账表（表二 · 种子映射 §六）

| 条款（行号） | 代码落点（文件:行） | 三态 |
|---|---|---|
| **#21 同种子＋同标签对 ⇒ 同世界**（L128） | `app/src/core/world/prng.ts` L35–51 `createPrng`（FNV-1a32→xorshift32，全整数、不读时钟）；`world.ts` L68 `runWorld`（纯函数）；`app/src/types/world.ts` L44 `WorldRunRecord` 逐字节留档 | **已实现** |
| **#22 `k₀` ＝常数 0**（L132） | `app/src` 无 `k₀`／`k0` 标识（唯一 `k0` 类命中在 `world.ts` 的 `0x…` 位运算常量外**无**）；世界状态 `time` 只有 `epochSeconds`（`types/world.ts` L37） | **未见** |
| **#23 `h₀` ＝用户起始时刻 ＋ `season_hint` 共同定**（L133） | 起始时刻已落：`world.ts` L39 `initialEpochSeconds`（夹具 L11 `1700000000`）；**`season_hint` 一侧未见**（同 #9，缺口 `A-3`） | **部分实现**（时刻在，季节项未载） |
| **#24 `w₀` ＝`PRNG(种子, 0, "wx")` 在 `climate` 权重下抽**（L134） | 抽法在：`world.ts` L57 `selectWeather(rng.nextFloat(), weatherWeights)`；**签名不匹配**：`createPrng(seed)` 只接**字符串种子**（`prng.ts` L35），**无“步序号 ／流标签”参数**，`"wx"`／`"room"`／`"fix"` **0 命中** | **部分实现**（抽取在，编号流标签未载） |
| **#25 段时长／段天气照 `世界系统` §5.1 原式**（L135） | 本件范围外的对照（`世界系统.md` 属他人切片）；本切片内只见 `world.ts` L20 `TICK_SECONDS=3600`（每小时一格）与 L56–65 `advance`。**“段”概念未见**（逐 tick 抽，无再分段） | **部分实现**（节拍在，“段”式未载） |
| **#26 `PRNG(种子, ·, "room"/"fix"/…)` 从清单里抽具体房间名／家具名／水面名**（L136） | **未见**：无房间清单可抽（#11–#13 均 0 命中），无流标签通道（#24） | **未见** |
| **#27 种子决定“具体值”不决定“形状”**（L138） | `types/world.ts` L6–10 逐条声明未转述字段（锚点七字段名称未载、世界状态字段级形状未载、感知六步未载）；`world.ts` L22–26／L90 一律 `SHAPE_STUB` | **已实现**（以“不发明形状”的方式成立） |
| **#28 §七 自述“不是库，八个标签的具体描述还未写”**（L143–L152） | 描述层内容**改判在 `世界标签库.md`**（`team/INDEX.md` L85 `task-111` 改判；`team/spec-world-presets.md` §8 八类 24 条）；`app/data/parameters.json` index 30／31 的 `values` 仍**只有 4 个类型名、无描述** | **部分实现**（结构层已落，描述层不在本件、且参数表未承载描述） |

## 计数

- 表一 20 条：已实现 **5**（#1、#2、#3、#4、#20）；部分实现 **6**（#5、#6、#7、#10、#14、#19）；未见 **9**（#8、#9、#11、#12、#13、#15、#16、#17、#18）。5＋6＋9＝20，闭合。
- 表二 8 条：已实现 **2**（#21、#27）；部分实现 **3**（#23、#24、#25）；未见 **3**（#22、#26、#28）。2＋3＋3＝8，闭合。
- 两表合计 28 条：**已实现 7**／**部分实现 9**／**未见 12**。
- “部分实现”统一含义＝机制／通道／枚举已落，而**本件所指的那串具体值或那条签名不齐**；差在哪逐行写在表内。

## 未见条目的检索证据（宽模式 ＋ 正样本）

- 检索词（一次宽模式，`grep -rni`，大小写不敏感，范围 `app/src` 全部 `.ts`）：`nature_id|natureid|dwell|threshold_fix|distant|ground|season_hint|seasonhint|events_nature|events_civ|rooms` ⇒ 命中 **4 行**，全部是 `app/selfcheck/fixtures/state-a.json` 路径里 `fixtures` 的子串误配（`app/src/adapters/world-persist.ts` L17、`app/src/cli/mobile-client-smoke.ts` L67、`app/src/cli/turn-local.ts` L178、`app/src/cli/ui-shell.ts` L92）⇒ **实质 0 命中**。
- 第二组检索词：`拼接|事件池|合看|union` ⇒ `app/src` 命中 5 行，均为字符串拼接／无并集运算（`app/src/core/expression.ts` L9、`app/src/types/injection.ts` L59 等），**无 §五 组合语义**。
- 第三组：`天空|远景|水面|开阔地面|潮汐` ⇒ `app/src` 命中 **1 行**：`app/src/core/phase-order.ts` L10（相位 A 行把“潮汐”列为感知层输入）——是**清单式提及**，非字段落点。
- 正样本（证明检索口径能命中东西）：`grep -rn "selectWeather" --include=*.ts app/src` ⇒ 4 行（`core/world/index.ts` L14、`weather.ts` L19、`world.ts` L15／L57–58）⇒ 同一口径下“有落点的条款”确实命中，故上列 0 命中可信。

## 缺口性质（一句话，只挂账）

- 本切片最值得注意的一条：**产品路径根本没接上 `core/world`**——`world.ts` 的天气／事件权重**只能由夹具传入**（L40–43；`world-window.json` 明写“测试输入·非产品数值”），而 `compile/world.ts` 那套标签枚举 **只做必选门与承载、不参与任何计算**（`ui-api-world.ts` L47 自述），两半之间**没有“标签→预设字段→权重”的转换**（§三/§四/§五整段落在代码里没有落点）。

## 待处置清单（只挂账，不处置）

| # | 文件 | 行号 | 待处置 |
|---|---|---|---|
| 1 | `app/src/core/world/world.ts` | L34–48 | 输入表扁平、无两侧标签概念 ⇒ §五 组合（拼接／合看／∪）无落点 |
| 2 | `app/src/core/world/weather.ts` | L13–16／L19 | `climate` 七维无枚举、无清单；“七种天气”全库未见 |
| 3 | `app/src/core/world/prng.ts` | L35 | 无 `(seed, 步, 流标签)` 签名 ⇒ §六 的 `"wx"／"room"／"fix"` 编号流无处可落 |
| 4 | `app/src/types/world.ts` | L36–41 | `space` 不透明 ⇒ `distant／water／ground／rooms／threshold／threshold_fixtures` 六个字段无形状 |
| 5 | `app/src/core/compile/world.ts` | L24／L27／L92–110 | 只有 4＋4 类型名与必选门；无 §三/§四 字段骨架，且 `nature_id／dwell_id` 未见 |
| 6 | `app/data/parameters.json` | L472–497 | index 30／31 只有 `values`＝4 名，无描述、无 §三/§四 其余字段 |
| 7 | `app/data/worldpreset-lint.json` | 全件（703 行） | L119 的“一侧不写另一侧值”只在这份**离线机检记录**里，`app/src` 无运行时校验 |
| 8 | `team/design-gaps.md` | L21（`A-3`） | `season_hint` 与起始小时的合成规则未给 ⇒ §六 `h₀` 缺一半（**已在册，非新发现**） |

## 片段说明

- 本件是整件切片，无未读节；未读取他人报告；未改任何资产／代码／账本，未落任何凭据类内容（本件全程未出现密钥／令牌／口令行段）。
- 报告本身可复核：行号取自 `grep -n`／`sed -n` 直读与 `read` 全文对照；基准指纹＝`20f79b7c33edfd8c`。
