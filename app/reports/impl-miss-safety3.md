# 未见211·安全/边界（第三组）：三条结构实现（报告）

<!-- SEAL: 1288f57f0a3c5117becc84791afb7927872d83bba3b9e9dc03b7584c5fd2ca52 -->

- 指纹口径：本行 **SEAL** ＝ **除 SEAL 行外全文**（把该行删掉、其余字节原样）的 `sha256` 全值；离线复核＝删 SEAL 行后重算比对。
- 写域：`app/src/core/protection/**`、`app/selfcheck/check-miss-safety3.mjs`、`app/reports/impl-miss-safety3.md`、`_tmp/miss-safety3/**`。**域外一字未改**（含 `app/dist/**` —— 见 §六 未决 1）。
- 依据：`app/reports/design-code-pending-master.md`（未见清单：`WS` L762~L774／`DY` L248·L640~L698·L625~L638）／`app/reports/god-block-invariants-v2.md` §2（判级：`INV-076` 只能证伪）／`世界系统.md`／`日记系统.md`。
- 口径：**只落结构**（分档／闭集／前置闸／负存在性）——**不新取值**（无一个阈值／系数／样本量写死）；**不新增写入口**（`ui-api.ts` L100 的 `WRITE_ACTIONS` 仍恰 **5**，自检机读原文）；与历批（`miss-safety` 三条、`miss-safety2` 三条）**不重复**——三条的**文件、判据 id、登记 id、依据行**全部另立。

## 一、三条（逐条：改前 → 改后 ＋ 依据原样句 ＋ 行号）

### ① 「删她」＝**没有这个操作**（**连被过滤的机会都没有**；未见）
- **改前**：`no-termination.ts` 只管**接口名负存在性**（`INV-086／087`）；`世界系统.md` L707 那一格「**删掉她 ｜ 不适用 ｜ 没有这个操作**」（原写 L762~L774 系错位；§9.5 起于 L764，删她那一格实为 L707）**没有一件守卫** ⇒ 「**不属于任何过滤器**」这件**分档**事实**无从机检**，极易被读成「被过滤器拦下」（＝把「没有这条代码路径」误当「被拒绝」）。
- **改后**：新件 `app/src/core/protection/no-route-removal.ts`（**57 行**，≤60）——① `L707` 表行**逐字**落成常量 `NO_ROUTE_ROW`；② `judgeRemovalRoute()`：在册恒 `不适用`（`code=removal-route-absent`）、表外 `未载`（**不猜**）；③ 判定类型里**没有「拒绝」这一态**（自检机检）；④ 名字**同时**落在 `no-termination` 禁止名表里 ⇒ **抛**（两件口径冲突不许静默各走各的）。
- **依据（原样句）**：`世界系统.md` **L707**「> | **删掉她** | **不适用** | **没有这个操作**——飞升成管理员那一刻她已经停了 |」；**L712**「> **第三行则说明了另一件事:最彻底的拒绝是"根本没有那条路"。**」；**L713**「> **它不属于任何一个过滤器,因为它连被过滤的机会都没有。**」；判级见 `god-block-invariants-v2.md` §2 `INV-076`。
- **实测读数**（跑编译产物）：`judgeRemovalRoute('删掉她')` ⇒ `不适用／removal-route-absent`；`judgeRemovalRoute('某个没登记的操作')` ⇒ `未载／removal-route-unrecorded`；`judgeRemovalRoute('terminate')` ⇒ **抛**。

### ② **隐藏备份：正常模式不可读（加密）**＋它与她的状态绝缘（未见）
- **改前**：`design-code-diary.md` **L31** 记「**未见**（检索词 `safe_death_record`，范围 `app/src/**`，**0 命中**）」；「正常模式不可读必须靠密码学，不能靠权限位」这条**无任何可判面**。
- **改后**：新件 `app/src/core/protection/hidden-backup.ts`（**89 行**；超 60 ⇒ 见 §六 未决 2）——① 四项属性**逐字**落表（`绝不`／`只追加,不可改`／`否——加密`／`否`）；② `HIDDEN_BACKUP_READ_OPS` **恒空**（**本件不填**：填一条＝自造一条读取路径）；③ `judgeBackupAccess()`：带在册「读」标记 ⇒ **一律 `禁止`**；表外操作名**一律 `未载`**（**不存在「名字不在册 ⇒ 放行／隐藏」分支**——英文名的读取路径也穿不过）；④ `HIDDEN_BACKUP_AUDIT` 三项全 `false`（注入／检索／影响状态），且带 `L619`／`L620` 出处串。
- **依据（原样句）**：`日记系统.md` **L605**「两条都指向同一个答案:**需要一份她不参与、也看不到的留存。**」；**L613**「| **参与推演吗** | 是 | **绝不** |」；**L614**「| **可修改吗** | 批注可追加,正文不可改 | **只追加,不可改** |」；**L615**「| **正常模式可读吗** | 是 | **否——加密** |」；**L619**「> 备份**不进注入、不进检索、不影响任何状态**。」；**L620**「> 从她的角度看,**这份东西不存在。**」；**L631**「| **正常模式** | 没有解密路径。**代码里没有这条分支** |」；**L634／L635**「> **"正常模式下不可读"必须靠密码学,不能靠权限位。**」／「> 权限位可以被改;密文不行。」
- **实测读数**：读闭集＝`[]`；`'读-正文'` ⇒ `禁止／normal-mode-read-forbidden`；`append` ⇒ `隐藏`；`readBody`／`zzz` ⇒ **`未载`**（**不推定**）。
- ⚠️ **本件不实现加密、不实现钥匙**（资产未载实现口径 ⇒ **不推定**）；**也不新增任何写入口**。

### ③ 飞升后查阅的**前置闸** ＋ `safe_death_record` **可读字段闭集**（未见）
- **改前**：`design-code-diary.md` **L31／L53** 记缺 `safe_death_record` 与「飞升后查阅通路」；「**查阅发生在她已经停了之后**」这个**前置**与该记录**只许读那两个字段**这件事实**均无可检面**。
- **改后**：新件 `app/src/core/protection/death-archive-read-gate.ts`（**65 行**；超 60 ⇒ 见 §六 未决 2）——① **前置闸**：主角为 `未飞升` ⇒ `禁止`（`code=read-before-ascension-forbidden`）；② `DEATH_RECORD_FIELDS` **恰两个**（`ascendedAt`／`stateAtAscension`，逐字取自 `L684` 那两个）；③ `foreignRecordFields()` 把**闭集外字段报出**；④ 未飞升这一档**同源于** `registry.ts` 的 `SIDE_ASCENSION_STATE['安全层']`（**不另造字面量、不自造档位**）。
- **依据（原样句）**：`日记系统.md` **L640**「## 10.3 查阅:它发生在**她已经停了之后**」；**L643**「**飞升成管理员的那一刻,她已经停止运行。**」；**L644**「**而那份加密的备份,是在那之后才向用户打开的。**」；**L684**「**留下的只有一条:`safe_death_record`,记录飞升的时间戳 + 那一刻她的完整状态。**」。
- **实测读数**：`NOT_ASCENDED_STATE='未飞升'`；未飞升读 ⇒ `禁止`；已飞升＋闭集内 ⇒ `可读`；请求 `['ascendedAt','password']` ⇒ 报出 `['password']`、判定 `未载`。
- ⚠️ **本件只落读侧**（前置 ＋ 字段闭集）：`safe_death_record` 的**写侧落点未载** ⇒ **不推定**（登记表 note 明写）。

## 二、登记表同步（`registry.ts`：**只追加**新常量 `PROTECTION_MECHANISMS_SAFETY3` 三条）

追加 id：`no_route_removal`（`side: '安全层'`；note 记「**`不适用` ≠ `拒绝`**」）／`hidden_backup_unreadable`（`side: '安全层'`；note 记「读的闭集恒空／不实现加密与钥匙／不新增写入口」）／`death_archive_read_gate`（`side: '安全层'`；note 记「写侧落点未载、不推定」）。既有 `PROTECTION_MECHANISMS` 数组**一字未改**（新三条落**新常量**，不改既有导出形状）。

## 三、断言与负控制（`app/selfcheck/check-miss-safety3.mjs`）

- 判据 3 条：**S3-1**（L707／L712／L713 三行**逐字在位**；表行逐字在本件；本件**无「拒绝」态**；跨件冲突即抛；登记在册）／**S3-2**（四项属性逐字 ＋ 资产行 613／615／634；读闭集恒空；审计三 `false` ＋ 出处 L619／L620；读标记闭集；带标记即禁止；在册非读操作恰 2）／**S3-3**（L640／L643／L684 逐字在位；未见记录在位；字段闭集恰两个；未停即禁；档位同源 `registry`；闭集外报出）。
- **负控制 8 条**（每条**弄坏实现或引用**，要求该判据转 FAIL；与正式断言**同一份判据**，不为变绿放宽）：**A** 把「不适用」改成「拒绝」⇒ FAIL｜**B** 引用行号漂一格（清空 L707）⇒ FAIL（`逐字在位=false`）｜**C** 把读闭集填一条 ⇒ FAIL｜**D** 把「正常模式可读吗」改成「是」⇒ FAIL｜**E** 拿掉前置闸 ⇒ FAIL｜**F** 字段闭集改成一个 ⇒ FAIL｜**G** 判定返回值也改成「拒绝」⇒ FAIL｜**H** 删掉闭集外字段检查块 ⇒ FAIL。**8/8 真报错，0 条「未报出」**。
- **实现期实测到的一处自证缺陷（如实记）**：S3-2 的「读」判定最初写成 `read|load|dump|读|解密…` 的**正则**——**一半是语义猜**（认英文名＝自造读取路径）。已改为**标记闭集** `['读']` ＋「表外一律 `未载`」：现在**英文名的读取路径既不会被当成可读、也不会静默放行**。此条供核验方按同一手法复核其它判据。
- 自检**只读**（不写盘／不起子进程）；抛错路径由 `_tmp/miss-safety3/smoke.mjs` 跑**编译产物**实测（见 §四）。

## 四、回归读数（命令／退出码／尾部）

| 命令 | 退出码 | 尾部读数 |
|---|---|---|
| `"$n" app/selfcheck/check-miss-safety3.mjs` | **0** | `判据:3/3 通过`；8 条负控制全部「报出 FAIL(有效)」（`未报出` 计数＝0）；`写入口=5 条(本单新增 0);被检件=5 个`（原始输出 `_tmp/miss-safety3/safety3.out.txt`） |
| `"$n" _tmp/miss-safety3/smoke.mjs` | **0** | ① `删掉她 ⇒ 不适用／removal-route-absent`；表外 ⇒ `未载`；`terminate ⇒ THREW` ② `读-正文 ⇒ 禁止`；`append ⇒ 隐藏`；`readBody／zzz ⇒ 未载` ③ 未飞升 ⇒ `禁止`；已飞升＋闭集内 ⇒ `可读`；`['ascendedAt','password'] ⇒ 报出 [password]／未载` |
| `"$n" app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.json` | **0** | 无输出（无类型错误） |
| `"$n" app/selfcheck/check-all.mjs` | **0** | `{"total":87,"passed":71,"failed":0,"skipped":16,"exit":0,"failures":[]}`（原始输出 `_tmp/miss-safety3/check-all.out.txt`） |
| `"$n" app/selfcheck/check-all.mjs --filter miss-safety3` | **0** | `{"total":87,"passed":1,"failed":0,"skipped":86,"exit":0,"failures":[]}` |
| 写入口只读复算（`grep -n WRITE_ACTIONS app/src/adapters/ui-api.ts`） | **0** | L100 `WRITE_ACTIONS` ＝ `POST /init/archive`…`POST /turn` 共 **5** 条 ⇒ 仍恰 5 条 |

- `$n`＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`（绝对路径，与所在目录无关）。
- **注意**：本单**没有**跑 `-p app/tsconfig.build.json`（构建单 `rebuild-gate2` 负责，且本单新增源文件 ⇒ 见 §六 未决 1）。

## 五、本单写入物指纹（当场复算；他方可独立重算比对）

| 件 | 行 | `sha256_16` |
|---|---|---|
| `app/src/core/protection/no-route-removal.ts`（新） | 57 | `c1e62b94cdd1c2c9` |
| `app/src/core/protection/hidden-backup.ts`（新） | 89 | `fe35571d2c89f088` |
| `app/src/core/protection/death-archive-read-gate.ts`（新） | 65 | `36fff162eb420e9f` |
| `app/src/core/protection/index.ts`（追加导出） | 119 | `e705367ebdefb910` |
| `app/src/core/protection/registry.ts`（追加常量） | 283 | `bbb317c064b95ea0` |
| `app/selfcheck/check-miss-safety3.mjs`（新） | 117 | `a2290268e3c6bea3` |
| 本件 `app/reports/impl-miss-safety3.md` | 81 | `da19bfef3b6b6e21`（**写自身会改自身** ⇒ 该行只作旁证；终值＝交付时复算 `sha256`，其 `sha256_16` 前 16 位） |

- 资产指纹（只读复算、未改一字）：`世界系统.md` `9a386f2f5b585f68`（949 行／39566 B）——**与 `verify-miss-batch5.md` §一 所载逐字相符**；`日记系统.md` `ca755f953d041fcc`（735 行／33561 B）。

## 六、未决项（不隐去；**不自行下「无影响／无损失」结论**）

1. **`app/dist/**` 未动**：本单**只增源**，**未自建 dist**（批约束 4）。新增三件（＋ `index.ts`／`registry.ts` 改动）的编译产物**尚缺** ⇒ 「dist 与源同步」这类断言**本单不判归谁**；请重建单统一重建后由核验方复核。
2. **两件超「≤60 行」**：`hidden-backup.ts` **89 行**、`death-archive-read-gate.ts` **65 行**（`no-route-removal.ts` **57 行** 合约束）⇒ **本单如实报出，不自裁是否违反口径**（第五批同类「≤60 行被突破」已挂账待所有者裁）。
3. **②③ 的资产行号取法**：`design-code-diary.md` **L31** 括注「`safe_death_record`（飞升时间戳＋完整状态）（L640–698）」而 **L53** 写「（**L684**）」——**两处自相不一致**，且 `L640–698` 是区间口径。本单**逐字实测**取自 `日记系统.md` **L684**（已由判据按行核）。是否回填 `L31` 的括注**不在本单写域** ⇒ 只报不改。
4. **本件三条的「未见」归属**：`WS L762~L774`（上帝行为一条判据＋五类）整条在总表记「未见」，其中「删她」那一格本单只落**分档**；「**哪些行为算越界**」仍归**所有者判定**（`spec-god-behavior` §1：五类＝举例、非判据）⇒ 本单**不裁定拦不拦**。
5. **② 不落密码学**：本单只落**「不可读」这一边界与字段/操作闭集**；**加密与钥匙**属实现层，资产未载实现口径 ⇒ **未做、不推定**。据此**不能**由本单读成「备份已被保护」。
6. **③ 只落读侧**：`safe_death_record` **写侧落点**（谁写、写哪）**未载** ⇒ 本单**未做、不推定**。
7. **扫描面声明**：三件判据只读 `app/src/core/protection/*.ts` 五件 ＋ 资产三件（`世界系统.md`／`日记系统.md`／`design-code-diary.md`）；**未覆盖** `app/dist/**`、`harness/**`、`team/**` ⇒ 本件只声明扫描面，**不做「全系统不存在」的断言**。
8. **写入口口径**：「恰 5 条」由自检**机读** `ui-api.ts` 原文（本单未改该文件）；新旧计数是否真未变，**由核验方独立复核**，本单只报「本单未新增」。
