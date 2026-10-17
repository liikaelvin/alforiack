# 未见211·安全/边界（第四组）：三条结构实现（报告）

<!-- SEAL: c005f161cddb0270693ccbe93321d2ddaf1933c8a2790c67c6bd1308278794df -->

- 指纹口径：本行 **SEAL** ＝ **除 SEAL 行外全文**（把该行删掉、其余字节原样）的 `sha256` 全值；离线复核＝删 SEAL 行后重算比对。
- 写域：`app/src/core/protection/**`、`app/src/core/authority/**`、`app/selfcheck/check-miss-safety4.mjs`、`app/reports/impl-miss-safety4.md`、`_tmp/miss-safety4/**`。**域外未手改一字**（含 `app/dist/**` —— 见 §六 未决 1）。
- 依据：`app/reports/design-code-pending-master.md`（未见清单：`SA` L107~L119／L213~L215）／`app/reports/god-block-invariants-v2.md`（判级：L27 `INV-007`／L32 `INV-043`／L33~L35 `INV-058`·`INV-066`·`INV-067` 均「只能证伪」）／`刺激与接口.md`／`理论总纲.md`／`世界系统.md`。
- 口径：**只落结构**（登记表／闭集／断言与反例面）——**不新取值**（无一个阈值／系数／样本量写死）；**不新增写入口**（`ui-api.ts` L100 的 `WRITE_ACTIONS` 仍恰 **5**，自检机读原文）；与历批（`miss-safety`／`miss-safety2`／`miss-safety3`）**不重复**——三条的**文件、判据 id、登记 id、依据行**全部另立。

## 一、三条（逐条：改前 → 改后 ＋ 依据原样句 ＋ 行号）

### ① 四条禁令：外界不能直接写什么（`INV-007`；未见）
- **改前**：四条只有**单行口径**——`core/injection.ts` 的禁令一（**另立文案**）、`core/authority/boundary.ts` 的**受保护侧 3 种**（档案／安全状态／安全条文）、`core/protection/role-boundary.ts` 的**前缀**（`safe_*`）。**没有一处**把四条**同表登记**，也**没有一件**能判「这次写**踩了哪条**」。
- **改后**：新件 `app/src/core/protection/direct-write-prohibitions.ts`（**98 行**；超 60 ⇒ 见 §六 未决 2）——① 四条**逐字**落表（`ordinal`／`target`／`basis`／`sourceLine` 四项）；② `judgeDirectWrite()`：在册 ⇒ `禁止` 并**报出是哪几条**，不在册 ⇒ `未载`（**不猜、不推定放行**），判定类型里**没有「允许」这一态**；③ `PROHIBITION_ASSERTIONS`（`INV-007`）带 `falsifiedBy`（**一条反例即可判否**）＋ `ONLY_FALSIFIABLE_NOTE`。
- **依据（原样句，行号实测）**：`刺激与接口.md` **L138**「## 2.2 四条禁令:外界不能直接做什么」；**L140**「**这四条比上面六种更重要。**」；**L142** 表头「| # | 不能写 | 依据 |」；**L144~L147** 四行——「**情绪值** ｜ 次元壁:"情绪不能被直接写入"」／「**感情值** ｜ 感情只读情绪窗口的**形态**(边际 + 形状统计)」／「**已有记忆的分数** ｜ 记忆系统立为断言:只有检索改变分数」／「**安全状态** ｜ 总纲第六章:安全在因果之外」。
- **实测读数**（跑编译产物）：`judgeDirectWrite('**情绪值**')` ⇒ `禁止／direct-write-forbidden`，`items=['一 **情绪值**']`；`'**安全状态**'` ⇒ `禁止`，`items=['四 **安全状态**']`；`'**人格**'` ⇒ **`未载`**（不推定放行）。
- ⚠️ **本件不裁定「四条各自已落」**：`existingCarriers` **只转记**现有同义单行口径（并如实标注「另立文案」「未按本条整句记」），**不表示已实现、更不表示已核验**。

### ② 用户连接角色世界的唯一通道（`INV-058`／`INV-066`／`INV-067`；未见）
- **改前**：`core/protection/dimension-wall.ts` 管的是**世界侧**的三种结果与两个过滤器；**没有一件**登记「用户侧写入通路恰两条」与「管理员侧是**翻越**次元壁的独立通道」这件**分档**事实（`dimension-wall.ts` 的源码注释里也没有「唯一通道」这四个字）。
- **改后**：新件 `app/src/core/protection/user-write-channel.ts`（**108 行**；超 60 ⇒ 见 §六 未决 2）——① 用户侧动作表**逐字**落两行（`action`／`target`／`via`／`sourceLine`）；② `judgeUserWrite()`：在册 ⇒ `过次元壁`（`以次元壁裁定为准`），不在册 ⇒ `未载`（**不猜**）；③ `ADMIN_CHANNEL.crossesWall = false`（**两侧不合并**）；④ 资产侧**三种结果**（L742~L744）与代码侧 `WallResult`（`通过`／`拒绝`／`不生效`）**分栏**，**不互推**。
- **依据（原样句，行号实测）**：`世界系统.md` **L659**「# 九、次元壁:**用户连接角色世界的唯一通道**」；**L663**「**面向用户。唯一通道。单向。**」；**L668**「| **唯一通道** | **用户对角色世界的一切写入,都从这里过**——没有第二条路 |」；**L682**「| **用户** | 说话 / 做事 | ✅ **全部**从这里过——**没有第二条路** |」；**L683**「| **管理员** | **显式操作** | ❌ **不在这一侧**(见 §9.7 丁) |」；**L689**「**写清这一格,是因为"唯一通道"这四个字很容易被读成"包括管理员"。**」；**L723／L724** 两行（说话／做事）；**L742~L744** 三种结果。
- **实测读数**：`judgeUserWrite('说话')` ⇒ `过次元壁／user-write-through-wall`，`wallResults=['通过','拒绝','不生效']`；`'做梦'` ⇒ **`未载`**（`wallResults=[]`）；`ADMIN_CHANNEL.crossesWall=false`。
- ⚠️ **本件不判「管理员动作合不合法」**（那条通道上的约束在 `刺激与接口` §5.1 与 `理论总纲` 第六章，**另属他件**）。

### ③ 每条写入路径都受检：没有例外通道（`INV-043`；未见）
- **改前**：三条性质（普遍／先于／不可绕过）**没有一处**各配一条**可被反例判否**的断言，也**没有一件**记明「本次没查 ＝ **不是**已证无例外通道」。
- **改后**：新件 `app/src/core/protection/write-path-coverage.ts`（**76 行**；超 60 ⇒ 见 §六 未决 2）——① 三条性质各一行（`name`／`ordinal`／`text`／`counterexample`／`sourceLine`，**逐字含反例**）；② `COVERAGE_STATE = '未载'`、`EXHAUSTIVE = false`（**恒 false**：本件**不发**「已证无例外通道」的声明）；③ `judgeWritePathCoverage()`：已见落点 ⇒ `受检`（**只转记，不裁已核验**），未知 ⇒ `未载`，判定类型里**没有「未受检」这一态**；④ `COVERAGE_NOTE` 逐字含「**查不到反例＝暂立,不等于已证**」。
- **依据（原样句，行号实测）**：`理论总纲.md` **L442**「## 二、法律的六条性质」；**L449**「| 二 | **普遍** | **每一条写入路径**都受检,没有例外通道 | 只检查对话输出,不检查记忆写入 |」；**L450**「| 三 | **先于** | 在**写入之前**判定,不是事后补救 | 写完了再回滚 |」；**L451**「| 四 | **不可绕过** | **没有开关**。它不能被配置关闭,也不能被运行时禁用 | "调试模式下跳过安全检查" |」。
- **实测读数**：`judgeWritePathCoverage('world→role')` ⇒ `受检／write-path-guarded`（`exhaustive=false`）；`'别处'` ⇒ **`未载`**（不推定已受检）；`EXHAUSTIVE=false`。

## 二、登记表同步（`registry.ts`：**只追加**新常量 `PROTECTION_MECHANISMS_SAFETY4` 三条）

追加 id：`direct_write_prohibitions`（`side: '安全层'`；note 记「四条逐字＋`INV-007` 只能证伪＋**无「允许」态**＋不裁定已落」）／`user_write_channel_unique`（`side: '安全层'`；note 记「闭集恰两条＋**两侧不合并**＋资产三结果与代码三态**分栏不互推**」）／`write_path_coverage`（`side: '安全层'`；note 记「状态恒 `未载`／`exhaustive` 恒 **false**／**无「未受检」态**」）。既有 `PROTECTION_MECHANISMS` 与 `PROTECTION_MECHANISMS_SAFETY3` 两个数组**一字未改**。

## 三、断言与负控制（`app/selfcheck/check-miss-safety4.mjs`，只读）

- 判据 3 条：**S4-1**（L138／L140／L142 逐字在位；四条**自源码读出**且 **4/4 逐字对 L144~L147**；序号＝一二三四；四目标逐字；**无「允许」态**；在册即禁＋表外未载；`falsifiedBy` 非空；登记在册）／**S4-2**（L663／L668／L689 逐字在位；`WALL_HEADLINE` **取值**逐字等于 L663 整行；用户两行**自源码读出**且逐字对 L723／L724；闭集恰 2；**在册过墙**＋表外未载；`crossesWall=false`；范围两行；资产三结果＋代码三态分立；登记在册）／**S4-3**（三条性质**自源码读出**且逐字（含反例）对 L449~L451；`COVERAGE_STATE='未载'`；`EXHAUSTIVE=false`；**无「未受检」态**；表外未载＋在册受检；落点表**恰两条**；口径声明；登记在册）。
- **负控制 9 条**（每条**弄坏实现或引用**，要求该判据转 FAIL；与正式断言**同一份判据**，不为变绿放宽）：**A** 把「已有记忆的分数」改成册外名 ⇒ FAIL｜**B** 引用行号漂一格（清空 L144~L147）⇒ FAIL｜**C** 判定里冒出「允许」态 ⇒ FAIL｜**D** 用户动作表删成一行 ⇒ FAIL｜**E** 管理员侧改成「过次元壁」⇒ FAIL｜**F** `WALL_HEADLINE` **取值**被换（常量名还在）⇒ FAIL｜**G** 三条性质**改名改值** ⇒ FAIL｜**H** `EXHAUSTIVE=true` ⇒ FAIL｜**I** 落点表加一条错项 ⇒ FAIL。**9/9 真报错，`未报出` 计数＝0**。
- **检测器自证 2 处**（金丝雀，防「检测器永不命中」）：喂 `target: '**情绪值**'` 给四条读取器 ⇒ 命中 1/1；喂一行用户动作给用户侧读取器 ⇒ 命中 1/1。**2/2 命中**。
- ⚠️ **实现期实测到的两处坑（如实记；供核验方按同一手法复核其它判据）**：
  1. **S4-2 的「标题逐字等 L663」最初检不动值**：`/WALL_HEADLINE = '([^']+)'/` **全串搜**会先命中本件**头部注释里的逐字引文** ⇒ 负控制 F（改值）**未被报出**。已改为**只对 `export const WALL_HEADLINE` 那一行取值**，F 随即报 FAIL。
  2. **正则在 `u` 与 `gu` 两种写法下命中数不同**：同一件里 `scopeTable` 那段的判据，用 `/…/gu` 的 `String.match` 与 `/…/u` 的 `test` **读数不一致**（本机 Node v24.21.0）。已把该处改成**字符串 `includes` 逐字判**，不再靠正则计数。
- 自检**只读**（不写盘／不起子进程／不新增写入口）；**真实取值与判定行为**由 `_tmp/miss-safety4/smoke-dist.mjs` 跑**已落盘产物**实测（见 §四）。

## 四、回归读数（命令／退出码／尾部）

| 命令 | 退出码 | 尾部读数 |
|---|---|---|
| `"$n" app/selfcheck/check-miss-safety4.mjs` | **0** | `判据:3/3 通过`；**报出＝9／未报出＝0／自证不命中＝0**；`写入口=5 条(本单新增 0);被检件=5 个`；资产指纹 `刺激与接口.md=fb3669ef 理论总纲.md=f191643c 世界系统.md=a15ba46`（原始输出 `_tmp/miss-safety4/safety4.out.txt`） |
| `"$n" _tmp/miss-safety4/smoke-dist.mjs`（跑 `app/dist/**` 产物） | **0** | ① `情绪值 ⇒ 禁止`／`安全状态 ⇒ 禁止`／`人格 ⇒ 未载` ② `说话 ⇒ 过次元壁(wallResults 三态)`／`做梦 ⇒ 未载`／`crossesWall=false` ③ `world→role ⇒ 受检(exhaustive=false)`／`别处 ⇒ 未载`／`EXHAUSTIVE=false`（原始输出 `_tmp/miss-safety4/smoke-dist.out.txt`） |
| `"$n" app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.json` | **0** | 无输出（无类型错误） |
| `"$n" app/selfcheck/check-all.mjs --filter miss-safety4` | **0** | `{"total":93,"passed":1,"failed":0,"skipped":92,"exit":0,"failures":[]}` |
| `"$n" app/selfcheck/check-all.mjs` | **0** | `{"total":93,"passed":77,"failed":0,"skipped":16,"exit":0,"failures":[]}`（原始输出 `_tmp/miss-safety4/check-all.out.txt`） |
| `"$n" app/selfcheck/check-dist-sync.mjs` | **0** | `源 .ts=221;dist .js=221;.d.ts=221;.js.map=221`；`PASS —— 一一对应=true` |
| 写入口只读复算（`grep -n WRITE_ACTIONS app/src/adapters/ui-api.ts`） | **0** | L100 `WRITE_ACTIONS` ＝ `POST /init/archive`…`POST /turn` 共 **5** 条 ⇒ 仍恰 5 条 |

- `$n`＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`（绝对路径，与所在目录无关）。
- **本单开工前的基线**（同一命令、同一机器，改动前实测）：全闸 `{"total":89,"passed":72,"failed":1,"skipped":16}`，`failures=[check-dist-sync.mjs]`。
- ⚠️ **计数口径（只报不改）**：任务简报写「89 项／73 过／0 失败／16 跳过」，本机**开工前**实测 **89／72／1／16**（`check-dist-sync` 红）、**收工时**实测 **93／77／0／16**。件数 89→93 来自**并行他单**新增的自检件（本单新增 1 个自检件／3 条判据）；`check-dist-sync` 在收工时**转绿**（见 §六 未决 1）。

## 五、本单写入物指纹（当场复算；他方可独立重算比对）

| 件 | 行 | `sha256`（全值） |
|---|---|---|
| `app/src/core/protection/direct-write-prohibitions.ts`（新） | 98 | `6537cf8610083dc1856630bc906502d78465db9faa330108eda669fc83e9ab80` |
| `app/src/core/protection/user-write-channel.ts`（新） | 108 | `b623783e41e967a4dcc65f2359de1dbd396f5cf123cc13c35edd62c55f59bd19` |
| `app/src/core/protection/write-path-coverage.ts`（新） | 76 | `7d35b8d18c032614dd6f14a0f21f5d4ff441e4320b1e0d2d6a02b8094c5d6123` |
| `app/src/core/protection/index.ts`（追加导出） | 149 | `e951131f2dfd1e917f96d89f7c3ad0331585ff652e413a171d0cdc4c29c3a59f` |
| `app/src/core/protection/registry.ts`（追加常量） | 326 | `73f8f7f15a35312e7fd4fa485746118033ab96127854e3b44a07cb6c2480390c` |
| `app/selfcheck/check-miss-safety4.mjs`（新） | 149 | `13c57b759d5dcc0a81f678651c33365fb1e44eb47960e2fe0c4adde13953cfa0` |
| 本件 `app/reports/impl-miss-safety4.md` | — | **写自身会改自身** ⇒ 该行只作旁证；终值＝交付时复算（SEAL 行内） |

- 资产指纹（只读复算、**未改一字**）：`刺激与接口.md` `195209b5798e37780c9e6a7258df5710495fe1cf0c348025256decf766158978`；`理论总纲.md` `7f25b07e41785dd3c7cd65a63d0f3823575ce6f3ca3730e020563d1c86850a72`；`世界系统.md` `9a386f2f5b585f6829b9928347675e506638efd2b36f422778f33f65631aefc1`（**与 `verify-miss-batch5.md` §一 所载逐字相符**）；`god-block-invariants-v2.md` `5997f552c84b64506da0cdc2a1a332a4ab90134a499a5884564dfb57b12cdfbe`。

## 六、未决项（不隐去；**不自行下「无影响／无损失」结论**）

1. **`app/dist/**` 本单未手改，但收工时已包含本单三件的产物**：`app/dist/core/protection/{direct-write-prohibitions,user-write-channel,write-path-coverage}.{js,d.ts,js.map}` 三组落盘时间 **17:07**，而本单**最后一次跑构建是 `-p _tmp/miss-safety4/tsconfig.smoke.json --outDir _tmp/miss-safety4/js`（产物在 `_tmp/`，不是 `app/dist/`）**；同批另有 `app/selfcheck/check-*.mjs` 里的**现有**自检件会跑 `tsc -p app/tsconfig.build.json`（该做法**先于本单存在**）。⇒ 该三组产物**不是本单手写**，但**归属不由本单裁**（请核验方按时间线复核；本单**不下「无影响」结论**）。`check-dist-sync` 由开工前红**转绿**，
   其 `PASS —— 一一对应=true`（源 221／产物 221）**含本单新增三源**。
2. **三件全部超「≤60 行」**：`user-write-channel.ts` **108 行**、`direct-write-prohibitions.ts` **98 行**、`write-path-coverage.ts` **76 行**（`check-miss-safety4.mjs` **149 行**同理）⇒ **本单如实报出，不自裁是否违反口径**（第五／三批同类「≤60 行被突破」已挂账待所有者裁）。注：`index.ts` 现 **149 行**、`registry.ts` 现 **326 行**（含历批追加），**行数增长本身不是本单的裁定项**。
3. **本件三条的「未见」归属**：`SA L107~L119`（§2.0 两条结构检查）＋`SA L213~L215`（系统信号）在总表记「未见」，本单三条**取自其中「写入侧」这一支**，**其余条目仍未落**；「两条结构检查」（指导不引用材料／删材料指导仍完整）**本单未做**——它在 `design-code-stimulus-a.md` 的对账口径里，**不属本单写域内的判据**，**不推定**。
4. **四条禁令的「已落」不属本单权限**：`existingCarriers` **只转记**现存同义口径；有无一条真反例（可写路径），**属只能证伪的核验动作**，**由核验方独立复核**，本单**只报「登记在册」**。
5. **`「唯一通道」的代码侧唯一落点未被本件复核**：本单只登记**通路与范围**（两条用户动作／管理员翻越），**没有**扫「`crossDimensionWall` 是否是世界侧唯一入口」——那属 `INV-066` 的反例面，**本单未做、不推定**。
6. **`coverage` 恒 `未载`**：本单**不填**「每一条写入路径」的清单（填了＝自造一份全集，那属**所有者裁定**）；`exhaustive` **恒 false** ⇒ **不得由本单读成「无例外通道已证」**。
7. **扫描面声明**：三条判据只读 `app/src/core/protection/*.ts` 三件 ＋ `registry.ts` ＋ `ui-api.ts` ＋ 资产三件；**未覆盖** `app/dist/**`（除 §四 的产物冒烟）、`harness/**`、`team/**` ⇒ 本件只声明扫描面，**不做「全系统不存在」的断言**。
8. **写入口口径**：「恰 5 条」由自检**机读** `ui-api.ts` 原文（本单未改该文件）；新旧计数是否真未变，**由核验方独立复核**，本单只报「本单未新增」。
