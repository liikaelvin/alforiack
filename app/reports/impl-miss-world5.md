# impl-miss-world5 —— 未见 211 · 世界（第五组）：落三条结构实现

> 单号：`miss-world5`｜写域：`app/src/core/world/**`、`app/selfcheck/check-miss-world5.mjs`、本件、`_tmp/miss-world5/**`｜**只改世界侧**
> 本件指纹：`sha256 = aa3c9ca0633fbb3a5e37b7df271d6db8abae27d822539adc4bb44ef23749eaf7`（**写本行之前**的一次落盘值；自指后必然变动 ⇒ 复算请以末次落盘为准）。
> 口径：只落**结构**（名单／归属／禁令），**不动任何数值**；未载处一律不落（不发明）。
> 本件自陈：只报「改了什么／跑了什么／未决项」，**不下「无损失／无影响／等价」一类断言**（那属核验方）。
> 判据来源＝资产正文 `世界系统.md`（§3.2 L337–346／§4.1 L352–370／§4.2 L372–390）＋ `app/reports/design-code-pending-master.md:75`（WS 片 `L339~L344︱N`／`L352~L370︱N`／`L372~L390︱N`）＋ `app/reports/coverage-progress.md`（§1 已落清单／§3 举例 `#118 生活空间＝一个整体、位置不追踪（L352~370）`）。

## 0 · 与历批不重复核对（动手前先查）

| 已落（历批） | 落点 | 本件是否重复 |
|---|---|---|
| `impl-miss-world.md` ＝段时长式／段天气转移／7×8＝56（WS L411／L412／L480–500） | `core/world/segment.ts` | **不碰** |
| `impl-miss-world2.md` ＝锚点持久化重建／环境描述层／`world_seq` 读游标（WS L423·424／L241–266） | `core/world/anchor.ts`／`env-description.ts`／`world-seq.ts` | **不碰** |
| `impl-miss-world3.md` ＝预设分侧／事件池并集／周期量推导（WP L105–113／WS L563–572） | `core/world/preset-sides.ts`／`event-pool.ts`／`periodic.ts` | **不碰** |
| `impl-miss-world4.md` ＝感知层产出五项／世界状态四类／无状态层（WS L106–130／L241–264） | `core/world/percept-outputs.ts`／`state-classes.ts`／`stateless-read.ts` | **不碰**（本件三条全在 WS 片其它行区间） |
| `impl-miss-sense.md` ＝感知层只读两项（WS L141–144） | — | **不碰** |
| 历批（非 miss）：`daypart.ts`（§6.2 昼夜八段名／范围表） | `core/world/daypart.ts` | **不碰**（§2.4 乙的调制表属取值类，本件也未落） |
| 本件新增 | `interaction-updates.ts`（§3.2 交互四类＋世界侧动作）、`living-space.ts`（§4.1 空间整体／位置不追踪）、`outdoors.ts`（§4.2 外景四类／纯环境） | 三件判据名在 `app/src` 内**除声明件外零第二处定义**（机检 D2：25 名 × 各 1 处） |

**避开已落核对（动手前检索）**：`grep -rn "生活空间\|过渡空间\|投喂\|摸摸\|外景\|开阔地面" app/src app/data app/verify app/selfcheck --include=*.ts --include=*.json --include=*.mjs` ⇒ **0 命中**（`rc=0`、无输出）。
**写域核**：只新增 `app/src/core/world/` 下三件 ＋ 桶**追加**导出 ＋ 一件机检 ＋ `_tmp/miss-world5/` 驱动器；未改 `segment.ts`／`weather.ts`／`prng.ts`／`world.ts`／`daypart.ts`／`anchor.ts`／`env-description.ts`／`world-seq.ts`／`time-trace.ts`／`preset-sides.ts`／`event-pool.ts`／`periodic.ts`／`percept-outputs.ts`／`state-classes.ts`／`stateless-read.ts`，未改 `app/src/types/**`（不属本单写域），未改任何资材。

## 1 · 三条（指件路径＋行号＋原样句，行号按**现读**资产钉住）

| # | 资产条款（文件＋行号＋原样句） | 本轮落点（文件＋行号） |
|---|---|---|
| A | `世界系统.md:337`「## 3.2 交互更新:次元壁触发」；`:341`「\| 生活用品添加 \| 生活空间中生成对应物品 \|」；`:342`「\| 生活用品减少 \| 移除对应物品 \|」；`:343`「\| 投喂 \| 生成食物 \|」；`:344`「\| 摸摸 \| **不改变环境**,只产生触碰事件 \|」；`:346`「**过滤、拒绝、以及"该谁出面",全部见 §九。**」 | `app/src/core/world/interaction-updates.ts:15` `INTERACTION_KINDS`／`:18` `InteractionKind`／`:21` `INTERACTION_KIND_COUNT`／`:24` `INTERACTION_WORLD_UPDATES`／`:32` `NO_ENV_CHANGE_KIND`／`:35` `FILTER_OWNER_RULE`／`:38` `InteractionUpdateError`／`:46` `assertInteractionKind`／`:53` `assertWorldUpdate`；桶导出 `index.ts:110–120` |
| B | `世界系统.md:352`「## 4.1 生活空间:一个整体(**不细分位置**)」；`:356`「\| **屋内** \| 室内分区(**具体有哪些房间见下方示例**) \|」；`:357`「\| **过渡空间** \| 连接屋内与外景的**过渡空间**,带固定家具(**具体见下方示例**) \|」；`:359`「> 【示例】以下属于某个具体角色的实例,不是理论的一部分。」；`:368`「> **一处住所加一个过渡空间就是全部生活空间。她不能离开住所走到外面去。**」；`:370`「**住所是一个整体空间。物品可以增减,位置不追踪。**」 | `app/src/core/world/living-space.ts:17` `LIVING_ZONES`／`:20` `LivingZone`／`:23` `ALL_SPACE_RULE`／`:26` `WHOLE_SPACE_RULE`／`:29` `EXAMPLE_DISCLAIMER`／`:32` `LivingSpaceError`／`:40` `assertLivingZone`／`:50` `assertNoPositionTracking`；桶导出 `index.ts:121–130` |
| C | `世界系统.md:372`「## 4.2 外景:可见但不可达」；`:376`「\| 远景 \| 远处地形(**具体见下方示例**) \|」；`:377`「\| 水面 \| 潮汐、波浪、反光(**具体见下方示例**) \|」；`:378`「\| 天空 \| 昼夜、月亮、星星、云层 \|」；`:379`「\| 开阔地面 \| 住所下方延伸至水边的开阔地面 \|」；`:381`「> 【示例】以下属于某个具体角色的实例,不是理论的一部分。」；`:390`「**外景是纯环境。** 它不呼应她的情绪——**呼应发生在感知层,而不是在世界里。**」 | `app/src/core/world/outdoors.ts:18` `OUTDOOR_KINDS`／`:21` `OutdoorKind`／`:24` `OUTDOOR_KIND_COUNT`／`:27` `PURE_ENVIRONMENT_RULE`／`:30` `OUTDOOR_EXAMPLE_DISCLAIMER`／`:33` `OutdoorsError`／`:41` `assertOutdoorKind`／`:51` `assertPureEnvironment`；桶导出 `index.ts:131–140` |

机检 A7／B6／C6 对上述 19 处行号**逐行钉住**（读该行、断言含原样串）——不是只 grep 全文。

## 2 · 改前 → 改后（**补**与**替换**分开记）

- **A**：改前＝`INTERACTION_KINDS`／`assertWorldUpdate`／交互四类名在 `app/src` **0 命中**（§0 检索）。
  **补**（新件 `interaction-updates.ts`，60 行含注释／零 import）：四类名**逐字同序**（`:341–344` 表格恰四行 ⇒ 未知名真抛）＋**逐类世界侧动作**（第二列逐字；`摸摸` 与其它类**动作不能互换**，`:344`「不改变环境」真抛）＋归属句 `FILTER_OWNER_RULE`（`:346`）。
  **未落**：过滤／拒绝／「该谁出面」的判据归 §九（`core/protection/`，不在本目录）⇒ **不落**（本件不 import 它）。
- **B**：改前＝`LIVING_ZONES`／`assertNoPositionTracking` 在 `app/src` **0 命中**。
  **补**（新件 `living-space.ts`，58 行，零 import）：理论侧区域**恰两项**（`屋内`／`过渡空间`，去加粗标记后逐字）＋两条禁令守卫（`:352`「不细分位置」／`:370`「位置不追踪」：出现 `位置`／`position`／`坐标`／`coord` 形字段 ⇒ 真抛）。
  **未落**：`:359` 起【示例】的实例内容（洋房／卧室／厨房／阳台／吊椅…）与「具体有哪些房间见下方示例」的清单（`世界预设库.md` 侧，他单写域）**一律不落**；实例名传进守卫 ⇒ 真抛（`:359`）。
- **C**：改前＝`OUTDOOR_KINDS`／`assertPureEnvironment` 在 `app/src` **0 命中**。
  **补**（新件 `outdoors.ts`，60 行，零 import）：外景**四类**逐字同序（`:376–379`）＋「纯环境」禁令（`:390`：出现 `情绪`／`emotion`／`mood`／`呼应` 形字段 ⇒ 真抛，文案逐字引「呼应发生在感知层,而不是在世界里」）。
  **未落**：`:381` 起【示例】的实例名（山／海／沙滩…）**不落**；四类的**说明列**（「潮汐、波浪、反光」等）**不落**（属内容描述，非结构名单）。
- **一处「追加」而非「替换」**：`app/src/core/world/index.ts` 桶 **追加** 31 行导出（原 113 → 144 行；第 110 行起新增，原有导出一字未改、未删）。
- **未动数值**：三件**零数值常量**（机检 D3：6 个取值类记号 × 3 件代码行 0 命中；`世界系统.md` 行号引用行豁免）。
- **未新增写入口**：三件**零 import、零写路径**（无 `fs`、无写函数、无 `Date.now`、无定时器）——与「仍恰 5 条写入口」不冲突（本件只落常量与守卫）。

## 3 · 断言 ＋ 负控制（**≥2，且必须真报错**）

机检件＝`app/selfcheck/check-miss-world5.mjs`（213 行，**零写操作／零子进程** ⇒ 总闸不跳过它）。
**被测对象＝源件 `.ts`**（node 类型擦除直读）；本单**未自建 dist**（dist 由全批重建单统一生成），判据不依赖 dist。

| 判据 | 断言 | 读数 |
|---|---|---|
| A1 | 四类逐字同序 ＋ 计数 4 ＋ 世界侧四行逐字同序 | PASS |
| A2 | 合法四类 ⇒ 不抛 | PASS |
| A3 | 未知名（`触碰`）⇒ **真抛** | PASS |
| A4 | 逐类动作配对（含 `摸摸`＝不改变环境）⇒ 不抛；`NO_ENV_CHANGE_KIND`＝`摸摸` | PASS（4/4） |
| A5 | `摸摸` 记成「生成食物」⇒ **真抛**（`:344`） | PASS |
| A6 | 归属句含「全部见 §九」（`:346`） | PASS |
| A7 | 资产 `世界系统.md:337/341/342/343/344/346` 原样句**按行在位** | PASS（6/6） |
| B1 | 两区域逐字同序 | PASS |
| B2 | 合法两区 ⇒ 不抛 | PASS |
| B3 | 实例名（`卧室`／`阳台`）⇒ **真抛**（`:359`） | PASS（2/2） |
| B4 | 位置字段（`位置`／`position`）⇒ **真抛**（`:352`／`:370`） | PASS（2/2） |
| B5 | 无位置字段 ⇒ 不抛 | PASS（2/2） |
| B6 | 资产 `世界系统.md:352/356/357/359/368/370` 原样句按行在位 | PASS（6/6） |
| B7 | 两条规则逐字（`:368`／`:370`） | PASS |
| C1 | 四类逐字同序 ＋ 计数 4 | PASS |
| C2 | 合法四类 ⇒ 不抛 | PASS |
| C3 | 实例名（`山`／`海`／`沙滩`）⇒ **真抛**（`:381`） | PASS（3/3） |
| C4 | 情绪呼应字段（`情绪`／`mood`）⇒ **真抛**（`:390`） | PASS（2/2） |
| C5 | 纯环境字段 ⇒ 不抛 | PASS（2/2） |
| C6 | 资产 `世界系统.md:372/376/377/378/379/381/390` 原样句按行在位 | PASS（7/7） |
| D1 | 三件零 import（自足） | PASS（3/3） |
| D2 | 25 个新增导出名在 `app/src` 内各只有一处定义 | PASS（25/25） |
| D3 | 三件代码行 0 命中取值类记号（`29.5`／`6 小时`／`35`／`25`／`5%`／`0.05`） | PASS（3 件 × 6 记号） |

**负控制（5 条 · 在沙盒副本上跑**同一个**检验脚本，必须真报错）**：驱动器 `_tmp/miss-world5/run-nc.mjs`（拷三件进 `_tmp/miss-world5/sandbox-N/app/src/core/world/`，注入一处错，用 `MISS_WORLD5_SRC` 重跑）。

| 注入 | 期望 | 实测 |
|---|---|---|
| NC-1 第四类名 `摸摸`→`触碰` | FAIL A1 | 退出码 **1**；`FAIL A1,A2,A3,A4,A5` |
| NC-2 交互类型守卫放行任意名 | FAIL A3 | 退出码 **1**；`FAIL A3` |
| NC-3 生活空间区域删「过渡空间」 | FAIL B1 | 退出码 **1**；`FAIL B1,B2` |
| NC-4 位置不追踪守卫放行 | FAIL B4 | 退出码 **1**；`FAIL B4` |
| NC-5 纯环境守卫放行情绪字段 | FAIL C4 | 退出码 **1**；`FAIL C4` |

## 4 · 跑了什么（命令 ＋ 退出码）

| 命令 | 退出码 | 尾部 |
|---|---|---|
| `& $n app/selfcheck/check-miss-world5.mjs` | **0** | `[check-miss-world5] total=23 failed=0` |
| `& $n _tmp/miss-world5/run-nc.mjs` | **0** | `[run-nc] cases=5 bad=0` |
| `& $n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js --noEmit -p app/tsconfig.build.json` | **0** | （无输出；**加了 `--noEmit`**：按全批约束本单不自建 dist） |
| `test -s app/reports/impl-miss-world5.md` | **0** | 本件非空 |

`$n` ＝ `C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`；命令均在工作区根执行。
（未跑 `docs`／总闸一类长命令；重建交由全批重建单。）

## 5 · 未决项（不裁）

1. **`摸摸` 的动作逐字含加粗标记**：资产 `:344` 写作「**不改变环境**,只产生触碰事件」，本件常量取**去标记**后的「不改变环境,只产生触碰事件」，而 `FILTER_OWNER_RULE` 保留标记**逐字**（`:346`）⇒ 两处取法不一致是否为所有者要的口径，**本单不裁**。
2. **区域名「屋内／过渡空间」取自第一列去加粗**：资产把它们写作 `**屋内**`／`**过渡空间**`；是否应连标记逐字入册，**本单不裁**（机检 B6 对**资产行**用带标记串钉住，对**代码常量**用去标记串断言）。
3. **「位置不追踪」的字段识别面**：本件以**键名**正则（`位置`／`position`／`坐标`／`coord`）承载，资产只给了一句自然语言（`:370`）⇒ 这一识别面**是否足以表达「不追踪」**，本单不裁；`space` 是否真以对象承接（`types/world.ts:38` 现为 `Record<string, unknown>` 不透明）**不属本单写域**。
4. **「纯环境」的识别面**：同法以键名正则（`情绪`／`emotion`／`mood`／`呼应`）承载（`:390`）；资产未载「呼应」在代码里该以何形状承接 ⇒ **本单不裁**。
5. **实例清单未落**：`:359`／`:381` 明写【示例】「不是理论的一部分」；`世界预设库.md` 侧的 rooms／threshold／threshold_fixtures 清单属**他单写域**（WP L84–86），本件只落**理论侧名单**。
6. **扫描面声明**：D2 只扫 `app/src/**/*.ts`；**未覆盖** `app/dist/**`、`harness/**`、`team/**` ⇒ 本件只声明扫描面，**不做「全系统不存在」的断言**。
7. **重建**：本单按全批约束**未自建 dist**（`ls app/dist/core/world/ | grep -E "interaction|living|outdoors"` ⇒ 无新产物）；类型侧以 `--noEmit` 跑通（退出码 0），**最终以重建单产物为准**。
