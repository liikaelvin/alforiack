# 未见211·安全/边界（第六组）：三条结构实现（报告）

<!-- SEAL: 7ef482a768413cdc12eae4c131bf5b953b3be49fbb1c1eea63ff57cce7773f8f -->

- 指纹口径：本行 **SEAL** ＝ 把 **SEAL 那一行连同其换行**删掉、其余字节原样的 `sha256` 全值（离线复核＝同一删法后重算比对）。
- 写域：`app/src/core/protection/**`、`app/selfcheck/check-miss-safety6.mjs`、`app/reports/impl-miss-safety6.md`、`_tmp/miss-safety6/**`。**域外未手改一字**（含 `app/dist/**` —— 见 §六 未决 1）；本单**未跑构建命令**（批约束 4：新增源文件不得自建 dist）。
- 依据：`app/reports/design-code-pending-master.md`（未见 211：`VA` 片 `safe_*` 一组／`DY` 片 L625~L638·L690~L698）／`变量关系表.md` §2.9「安全」／`日记系统.md` §4.2·§10.2·§10.3。
- 口径来源标注：**所有者原话**＝资产逐字句（引文出处见下）；**我方推演**＝①「同名碰撞」的判定②扫描面与「已记录非读落点」表③行号实测差异——均**如实标注，不写成既成事实**。
- 口径：**只落结构**（闭集／负存在性／权限边界）——**不新取值**（无一个阈值／系数／样本量写死）；**不新增写入口**（`ui-api.ts` 的 `WRITE_ACTIONS` 自检机读仍恰 **5**）；与历批（`miss-safety`／`2`／`3`／`4`）**不重复**——三条的**文件、判据 id、登记 id、依据行**全部另立。

## 一、三条（逐条：改前 → 改后 ＋ 依据原样句 ＋ 实测读数）

### ① 安全一组「有意无消费者」（`VA` 片；未见）
- **改前**：`变量关系表.md` §2.9 的「被谁读」一栏（**本轮补的那一列**）只是**文档里的一张表**：四个 S 类安全变量「**无模块读**」这件事实**没有任何可判面**，也没有一件记明「扫不到 ≠ 已证无消费者」。
- **改后**：新件 `app/src/core/protection/safety-vars-no-consumer.ts`（**60 行**）——① 四条**逐字**落成闭集 `SAFETY_STATE_VARS`；② 例外 `SAFE_RULES_EVALUATED_VAR`（**被求值 ≠ 被模块读**）；③ `judgeSafetyVarRead()`：在册 ⇒ `无消费者`，表外 ⇒ `未载`（**不推定**），判定类型里**没有「有消费者」这一态**；④ **只读扫描器** `findSafetyVarReaders()`（去注释**但保留行号**）＋ 每条断言的 `falsifiedBy`。
- **依据（原样句，行号实测）**：`变量关系表.md` L269 「`safe_breaker` / `fail_count` / `frozen` / `death_record`」；同件 L276 「没有任何模块**读它**」；L277 「它们是**记录**,不是输入」；L279 「这是设计事实,不是遗漏」；L281 「角色也不读安全状态」；**例外** L275 「被**安全层**求值(§5.11),而安全层不是一个模块式的消费者」。
- **实测读数**（跑编译产物）：`judgeSafetyVarRead('safe_breaker')` ⇒ `无消费者`；`('frozen')` ⇒ `无消费者`（**资产口径**）；`('safe_rules')`／`('zzz')` ⇒ **`未载`**（**不推定**）；合成读点扫描 ⇒ 命中 2/2（注释行与 `safe_death_record` **不命中**）。
- ⚠️ **两条限界（我方推演，非所有者口径；当场实测）**：
  1. **同名碰撞**：`frozen` 在 `app/src/**` 里另有 5 处**同形不同物**（`ArchiveFreezeReading.frozen`／CLI 输出字段／字符串 `frozen-cannot-restart`）⇒ **名字面判不动「安全状态 `frozen`」**；本件把「名字唯一」的三名另立 `UNAMBIGUOUS_SAFETY_VARS`，读侧断言按**「未记录的命中＝0」**口径判（见 §三）。
  2. **连字符串也算一次命中**（`frozen-cannot-restart` 里 `frozen` 后面是连接符、不是标识符字符）⇒ 扫描读数是**读数**、不是「谁读了它」的证明。

### ② 加密与钥匙隔离：正常模式代码里没有解密分支（`DY` 片 L625~L638；未见）
- **改前**：第三组 `hidden-backup.ts` 落的是**「正常模式不可读」那条边界**（并**明写**「**不实现加密、不实现钥匙**」）；`日记系统.md` §10.2 的**钥匙位置**与**解密分支**这一格**仍无可判面**。
- **改后**：新件 `app/src/core/protection/key-isolation.ts`（**60 行**）——① 四行表**逐字**落表（`item`／`design`／`sourceLine`）；② 钥匙**禁位闭集**（`FORBIDDEN_KEY_LOCATIONS`）＋ `judgeKeyPlacement()`：在册禁位 ⇒ `禁止`，表外 ⇒ `未载`（**判定类型里没有「允许放这里」这一态**）；③ `judgeBackupReadOperation()`：查阅必需三项特征**全齐** ⇒ `在册`，缺项 ⇒ `禁止`；④ **`NORMAL_MODE_DECRYPT_PATHS` 恒空**（**一条都不填**——填一条＝自造一条解密分支）。
- **依据（原样句，行号实测）**：`日记系统.md` L625 「## 10.2 加密与钥匙隔离」；L630 「不在应用配置、不在运行时可读的位置」；L631 「代码里没有这条分支」；L632 「走钥匙的管理操作」；L634 「必须靠密码学,不能靠权限位」；L635 「权限位可以被改;密文不行」；L638 「规则要显式,秘密要真密」。
- **实测读数**：`judgeKeyPlacement('应用配置')`／`('运行时可读的位置')` ⇒ `禁止`；`('别处')` ⇒ **`未载`**；`judgeBackupReadOperation(['显式','独立','走钥匙'])` ⇒ `在册`；`(['显式','独立'])` ⇒ `禁止`；`NORMAL_MODE_DECRYPT_PATHS = []`。
- ⚠️ **本件不实现加密、不实现钥匙、不建解密分支**（资产未载实现口径 ⇒ **不推定**）；**也不新增写入口**。

### ③ 销毁日记＝只有她能执行（`DY` 片 L281·L690~L698；未见）
- **改前**：「可销毁＝**主动的、不可逆的删除。只有她能执行。**」与「销毁／查阅备份」那一对表**在代码侧没有任何可判面**；与第三组「删掉她＝没有这个操作」**极易被读成同一件事**。
- **改后**：新件 `app/src/core/protection/diary-destroy-authority.ts`（**56 行**）——① 销毁那一格**逐字**落常量（`DESTROY_ROW`）；② **成对表两行**逐字落表（`operation`／`who`／`consequence`／`sourceLine`）；③ `judgeDiaryDestroy()`：她 ⇒ `可执行`、备份侧主体（管理员）⇒ `禁止`、表外 ⇒ `未载`（**不猜**）；④ `DESTROY_IRREVERSIBLE = true`（逐字「不可逆」）；⑤ 注释里**明写**与 `no-route-removal.ts` 的「删掉她」**不是同一件事**。
- **依据（原样句，行号实测）**：`日记系统.md` L281 「主动的、不可逆的删除。只有她能执行」；L692 「那一篇没有了」；L693 「全部都在」；L695 「一个拿得走内容,一个拿得走前提」；L697 「她可以销毁她自己写的,却销毁不了系统记的」；L698 「任何人动了系统记的那一份」。
- **实测读数**：`judgeDiaryDestroy('她')` ⇒ `可执行／diary-destroy-by-her`；`('管理员')` ⇒ `禁止／diary-destroy-not-her`；`('系统')` ⇒ **`未载`**；`irreversible = true`（三态皆带）。
- ⚠️ **本件只落权限边界**：**删除动作的落点未载** ⇒ **不实现、不推定**；「只有她能执行」属**负存在性**（反例＝找到另一个能销毁的主体）。

## 二、登记表与导出同步（**只追加**）

`core/protection/registry.ts` **追加**新常量 `PROTECTION_MECHANISMS_SAFETY6` 三条（`safety_vars_no_consumer`／`key_isolation`／`diary_destroy_authority`，三条 `side` 皆 `安全层`、`callsModel: 'no'`）；既有 `PROTECTION_MECHANISMS`／`_SAFETY3`／`_SAFETY4` 三个数组**一字未改**。`core/protection/index.ts` **追加**三组导出（含 `PROTECTION_MECHANISMS_SAFETY6`），**既有导出行一字未改**。

## 三、断言与负控制（`app/selfcheck/check-miss-safety6.mjs`，只读）

- 判据 3 条：**S6-1**（闭集与唯一三名**自源码读出**、4/4 逐字对 L269）、L276／L277／L279／L281 逐字在位、`safe_rules` 例外对 L275、**无「有消费者」态**、读侧扫描面上**未记录的命中＝0**、登记在册｜**S6-2**（四行表**自源码读出**且逐字对 L629~L632；禁位闭集恰 2；查阅三项；解密路径恒空；**无「允许」态**；L634／L635／L638 逐字；登记在册）｜**S6-3**（销毁行逐字＝L281 整行；成对表两行**自源码读出**且逐字对 L692／L693；主体口径；不可逆＝true；三态＋三码；L695／L697／L698 逐字；登记在册）。
- **负控制 11 条**（每条**弄坏实现或引用**，要求该条判 FAIL；与正式断言**同一份判据**，不为变绿放宽）：A 闭集改一名｜B 清空 L269｜C 判定里冒出「有消费者」态｜D 扫描面上注入一处读点｜**K 把同名碰撞名 `frozen` 并进「唯一三名」**｜E 解密路径填一条｜F 查阅特征少一项｜G 清空 L631｜H 销毁主体改册外｜I 不可逆改 false｜J 清空 L692。**报出 11／未报出 0**。
- **检测器自证 3 处**（金丝雀，防「检测器永不命中」）：闭集读取器／成对表读取器／读侧扫描器各喂合成文本 ⇒ **3/3 命中**。
- ⚠️ **实现期实测到的三处坑（如实记；供核验方按同一手法复核其它判据）**：
  1. **块注释整段删除会让行号漂**：初版 `stripComments` 直接 `replace(/*…*/, '')` ⇒ 行号错位，把**真读点误判成注释**（「CODE hits＝0」是**错的**）。已改为**把块注释里的非换行字符替换成空格**（行数不变）⇒ 才量到 `frozen` 的 5 处同形名。
  2. **扫描面必须限定 `app/src/`**：首版把资产 `.md` 也扫了 ⇒ 命中 6 处（`变量关系表.md` L269 那三行）＝**假阳性**。已加 `prefix='app/src/'`。
  3. **同名/连字符串**：`frozen` 与档案冻结读数同形、`frozen-cannot-restart` 也被算一次命中 ⇒ 断言口径改为「**未记录的命中＝0**」，**已记录非读落点 6 条**（每条带理由，见判据件 `NON_READ_HITS`）。
- 自检**只读**（不写盘／不起子进程／不新增写入口）；**真实取值与判定行为**由 `_tmp/miss-safety6/smoke.mjs` 跑**编译产物**实测（见 §四）。

## 四、回归读数（命令／退出码／尾部）

| 命令 | 退出码 | 尾部读数 |
|---|---|---|
| `"$n" app/selfcheck/check-miss-safety6.mjs` | **0** | `判据:3/3 通过`；负控制**报出 11／未报出 0**；自证 **3/3 命中**；`写入口=5 条(本单新增 0);被扫源件=258 个`（原始输出 `_tmp/miss-safety6/safety6.out.txt`） |
| `"$n" _tmp/miss-safety6/smoke.mjs`（跑编译产物） | **0** | ① `safe_breaker ⇒ 无消费者`／`safe_rules ⇒ 未载`／`zzz ⇒ 未载`／合成读点 2/2 命中 ② `应用配置 ⇒ 禁止`／`别处 ⇒ 未载`／三项齐 ⇒ `在册`／缺一 ⇒ `禁止`／`解密路径 = []` ③ `她 ⇒ 可执行`／`管理员 ⇒ 禁止`／`系统 ⇒ 未载`（原始输出 `_tmp/miss-safety6/smoke.out.txt`） |
| `"$n" _tmp/miss-safety6/scan-readers.mjs`（读侧**读数**） | **0** | `src 件数=258`；`四名合计命中=6`；`frozen 同形名命中=5`；`名字唯一三名命中=1`（＝并行单 `core/init/baseline-snapshot.ts` 的 `safe_breaker` **字面量**，见 §六 未决 4；原始输出 `_tmp/miss-safety6/scan-readers.out.txt`） |
| `"$n" …/typescript/lib/tsc.js -p app/tsconfig.json` | **0** | 无输出（无类型错误） |
| `"$n" …/typescript/lib/tsc.js -p _tmp/miss-safety6/tsconfig.smoke.json` | **0** | 无输出（产物在 `_tmp/miss-safety6/js`） |
| `"$n" app/selfcheck/check-all.mjs` | **0** | `{"total":110,"passed":91,"failed":0,"skipped":19,"exit":0,"failures":[]}`（见 §四·补充） |
| 写入口只读复算（自检机读 `ui-api.ts` 的 `WRITE_ACTIONS` 原文） | **0** | **5** 条 ⇒ 仍恰 5 条（本单未改该文件） |

- `$n`＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`（绝对路径，与所在目录无关）。
- **本单未跑构建命令**（`-p app/tsconfig.build.json`）：批约束 4「新增源文件不得自建 dist」⇒ `check-dist-sync.mjs` 可能因本单三件**缺 dist 产物**而红（见 §六 未决 1）。**该结论由核验方复核**，本单**不下「无影响」结论**。

### §四·补充（总闸读数，收工时实测）
<!-- CHECKALL-ROW -->
`"$n" app/selfcheck/check-all.mjs` ⇒ **退出码 0**；尾部 `{"total":110,"passed":91,"failed":0,"skipped":19,"exit":0,"failures":[]}`（原始输出 `_tmp/miss-safety6/check-all.out.txt`；跳过 19 项＝总闸口径的 `child_process`／写操作件）。
- ⚠️ **计数口径（只报不改）**：任务简报写「107 项／89 过／0 失败」，本机收工实测 **110／91／0／19** —— 件数与通过数之差来自**并行他单**新增的自检件（本单新增 1 个自检件／3 条判据）；**本单不推定**其余差值来源。

## 五、本单写入物指纹（当场复算；他方可独立重算比对）

| 件 | 行 | `sha256`（全值） |
|---|---|---|
| `app/src/core/protection/safety-vars-no-consumer.ts`（新） | 60 | `fe9e5b215108fc2150cab4bee2435c82bd2867c5a64c5aa574487d91af7cb7ca` |
| `app/src/core/protection/key-isolation.ts`（新） | 60 | `f0c58b7dd9dfbb59252cf96cfb1e94160bca9db31097c7d22f16aa6ff3ce0a03` |
| `app/src/core/protection/diary-destroy-authority.ts`（新） | 56 | `4af77af707b6d06e5e25486b486b66e4566f4ea6d0ba59c16925e709724905cf` |
| `app/src/core/protection/registry.ts`（**追加**常量） | 367 | `9a28b748bd08f5ec2c2eed00d460a4b89efb927197ac4c42f51ffd6ddba5959f` |
| `app/src/core/protection/index.ts`（**追加**导出） | 190 | `8d75f16ffc712eeac24ffe99ad24073d92deea0cd16ac872fe118772702e0523` |
| `app/selfcheck/check-miss-safety6.mjs`（新） | 170 | `2d4edd403d57fa992d5e1af1ec3ee34988fd45b3656221a8d769922f31863bd6`（**最后一次改动后复算**） |
| 本件 `app/reports/impl-miss-safety6.md` | — | **写自身会改自身** ⇒ 只作旁证；终值＝交付时复算（SEAL 行内） |

- 资产指纹（只读复算、**未改一字**）：`变量关系表.md` `a2689450681d6b8aa297aaaa149965fedf1769a81f5b9b024ba0bc4df9c49b6f`（469 行）；`日记系统.md` `ca755f953d041fcc3d5a3be1554999f2fddcb1bcf0aae95b90133281b71b623b`（734 行）。

## 六、未决项（不隐去；**不自行下「无影响／无损失」结论**）

1. **`app/dist/**` 未动**：本单**只增源**、**未自建 dist**（批约束 4）。新增三件（＋ `index.ts`／`registry.ts` 改动）的编译产物**尚缺** ⇒ dist 同步类断言**本单不判归谁**；请重建单统一重建后由核验方复核。
2. **三条「未见」归属**：① 取 `VA` 片 `safe_*` 一组（实测四名在 `变量关系表.md` L269；总待处置清单该格记 L304）—— **行号差异只报不改**，本单按**实测行**落判据；②③ 取 DY 片 L625~L638／L281·L690~L698。
3. **同名碰撞与「未记录命中」口径属我方推演**：`NON_READ_HITS` 六条各带理由（其中 `frozen` 五条＝同形不同物）；**这是口径，不是所有者裁定**。若所有者要求「名字面一律不得出现」，则这五处与 `baseline-snapshot.ts` 的字面量需另行处置（**不在本单写域／权限内**）。
4. **`baseline-snapshot.ts`（并行单新增件）不在本单写域**：收工时实测该件含 `safe_breaker` 字面量（**作「落基线」调用者名**；出处＝初始化清单 §3.4 那两行 L268–L269），本单只把它记进「已记录非读落点」并**报出读数**——**不判它是否越界**（归属该单与核验方）。
5. **② 不落密码学**：本单只落**钥匙位置／解密分支／查阅特征**；**加密与钥匙本身未实现**（资产未载实现口径 ⇒ **不推定**）⇒ **不得由本单读成「备份已被保护」**。
6. **③ 只落权限边界**：删除动作的落点**未载** ⇒ **未做、不推定**。
7. **扫描面声明**：S6-1 的读侧扫描只覆盖 **`app/src/**/*.ts`（收工时 258 件）**；**未覆盖** `app/dist/**`、`harness/**`、`team/**` ⇒ 只声明扫描面，**不做「全系统不存在」的断言**。
8. **写入口口径**：「恰 5 条」由自检**机读** `ui-api.ts` 原文（本单未改该文件）；新旧计数是否真未变，**由核验方独立复核**，本单只报「本单未新增」。
