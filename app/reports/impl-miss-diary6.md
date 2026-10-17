# impl-miss-diary6 —— 未见 211 · 日记（第六组）：落三条结构实现

> 单号 `miss-diary6`｜写域：`app/src/core/diary/**`、`app/selfcheck/check-miss-diary6.mjs`、本件、`_tmp/miss-diary6/**`
> 口径：只落**结构**，**不动数值**；未载处**明拒**，不发明默认值；**不新增写入口**（纯函数，无路由、无写盘、零 `Date.now()`）。
> 与历批不重复：第一组 `impl-miss-diary.md`＝D1 划掉／D2 重开／D3 批注；第二组 `impl-miss-diary2.md`＝D4 日切／D5 备份只追加／D6 查阅权；
> 第三组 `impl-miss-diary3.md`＝D7 封存／D8 销毁／D9 Step 7 自我认知；第五组 `impl-miss-diary5.md`＝D10 重读的边／D11 §5 与对话／D12 §9.5 重复与密度。
> 本组 **D13 §10.2 加密与钥匙隔离／D14 §10.3 钥匙出现的时刻／D15 §10.3 `safe_death_record`**，是另外三条。
> 本件自陈：**只报「改了什么／跑了什么／未决项」**；不下「无损失／无影响／等价」一类断言（那属核验方）。

## 1 · 选取（3 条，均自「未见 211」DY 片且**不需新取值**）

依据源：`app/reports/design-code-diary.md` §一 三列表（「隐藏备份」「钥匙隔离」「飞升后查阅＋`safe_death_record`」三行均为**未见**）／§三 待处置清单 10、11。

| # | 资产条款（行号＋原样句） | 本轮动什么 |
|---|---|---|
| D13 | `日记系统.md:629`「\| **静态加密** \| 备份以密文落盘 \|」／`:630`「\| **钥匙位置** \| **与运行环境分离**——不在应用配置、不在运行时可读的位置 \|」／`:631`「\| **正常模式** \| 没有解密路径。**代码里没有这条分支** \|」／`:632`「\| **查阅** \| 一个**显式的、独立的、走钥匙的**管理操作 \|」 | **补**：`assertCiphertextAtRest()`（无密文／带明文 ⇒ 真报错）＋`assertKeySeparated()`（在应用配置／运行时可读 ⇒ 各自真报错）＋`decryptPathVerdict()`（`正常模式` ⇒ 真报错；只有 `飞升后查阅` 这条显式管理操作） |
| D14 | `日记系统.md:653`「钥匙出现的时刻  =  她停止运行的时刻」／`:676`「**所以钥匙只在飞升之后出现**,不是安全措施——是一句陈述:」 | **补**：`keyAppearanceVerdict()` —— 「她还在运行要钥匙」⇒ **真报错**；停止运行后正控通过，且钥匙仍须分离（复用 D13 判据） |
| D15 | `日记系统.md:680`「### 它不需要一条独立的"死亡记录"」／`:684`「**留下的只有一条:`safe_death_record`,记录飞升的时间戳 + 那一刻她的完整状态。**」／`:686`「> **那是"最后一次有人在动"的证据。**」 | **补**：`assertSafeDeathRecord()` —— **恰一条**（零条／两条都真报错，L680 明写不要独立的死亡记录）＋飞升时间戳须有限＋那一刻的完整状态不得为空 |

**为什么是这三条**：§十 是**整节未落**（片报告 §三 第 10、11 条），三条各对应一处可判定结构——
「密文落盘／钥匙分离／正常模式无分支」（L629–632 四个表格行）是可判的**否定句**；
「钥匙出现的时刻」是一条**等式**（L653），只有先后关系、**没有数值**；
`safe_death_record` 的字段是**时间戳＋完整状态**（L684），资产未载快照的维数／形状，故本件**只判非空**、不设维度清单。
**一处需要说明的取舍**：L631「代码里没有这条分支」——本件不写解密实现，只把**入口模式**限定为 `飞升后查阅`，`正常模式` 传入即**抛**；不新增任何读盘／解密函数。

## 2 · 改前 → 改后（逐条＋依据）

「改前」＝本单动工前的日记目录（`library.ts` 375 行／`index.ts` 43 行／`dialogue-signals.ts` 57 行／`long-sleep.ts` 37 行／`emotion-backdrop.ts` 46 行）。
本单**新增 1 件、改 1 件**，**无删除、无替换**：

- **新增** `app/src/core/diary/backup-vault.ts` ＝ **47 行**（含逐条引文注释）：
  - `assertCiphertextAtRest()` — 空密文抛（L629）；`plaintext` 存在抛（L634「必须靠密码学,不能靠权限位」）。
  - `assertKeySeparated()` — `inAppConfig`／`runtimeReadable` 各抛（L630 两个否定分句逐字对应）。
  - `decryptPathVerdict(mode, placement)` — `mode !== '飞升后查阅'` 抛（L631「正常模式没有解密路径」）；通过时再验钥匙分离；返回 `explicit-admin-operation`（L632）。
  - `keyAppearanceVerdict(herStopRunning, placement)` — 未停止运行即要钥匙 ⇒ 抛（L653）；停止后正控返回 `key-appears-at-ascension`。
  - `assertSafeDeathRecord(records)` — 条数 ≠ 1 抛（L684「只有一条」＋L680）；时间戳非有限／≤0 抛（L684「飞升的时间戳」）；空快照抛（L684「完整状态」）。
  - 载体接口 `DiaryBackupAtRest`／`DiaryKeyPlacement`／`SafeDeathRecord` 在本件上导出。
- **改** `app/src/core/diary/index.ts`：`43 行 → 47 行`，**追加 4 行**（一条 5 个函数名的桶导出 ＋ 一条 3 个类型名的桶导出；既有 43 行一字未改）。
- **没做的事**：`library.ts`（375 行）／`dialogue-signals.ts`／`long-sleep.ts`／`emotion-backdrop.ts` **逐字未动**；
  `app/src/types/memory.ts`（写域外）**未动**；`app/src/adapters/ui-api.ts` 的 `WRITE_ACTIONS` **未碰**（仍恰 5 条）；
  **未新增任何写盘／路由／解密函数**；**未自建 `dist`**（新增源件进 dist 由重建单负责）。

### 增行数（如实记）
- 新增源件 **＋47 行**；`index.ts` **＋4 行** ⇒ **合计 ＋51 行**（简报上限 ≤60 行，**不超**）。

## 3 · 自检与负控制（`app/selfcheck/check-miss-diary6.mjs`，179 行）

- **被测对象＝源文件**：`import()` 直接读 `app/src/core/diary/backup-vault.ts`（Node type stripping；口径抄 `check-miss-diary5.mjs`）⇒ **不读 `dist`**。
- **变异体走 data: URL**（`typescript` 去类型后 base64；取不到 `typescript` 即退 2，**不静默退化**）⇒ 本件**零 spawn、零写盘**，`check-all` 不把它当写者跳过。
- **判据 7 条**：D13a 密文正控＋空密文／带明文两种坏输入；D13b 钥匙分离两个否定位；D13c 正常模式真报错＋管理操作正控＋查阅时钥匙不分离真报错；
  D14 运行中要钥匙真报错＋停止后正控＋钥匙不分离真报错；D15 正控＋零条／两条／时间戳 NaN／空快照四种坏输入；
  **＋1 组「引文与行号对齐」**：本件与源件标注的 7 处「行号＋引文」逐字比对 `日记系统.md`。
- **负控制 3 条**（都**真变了结果**）：①删 D13 守卫 ⇒ 正常模式解密变**静默通过**；②删 D14 守卫 ⇒ 她还在运行就给钥匙变**静默通过**；③删 D15 守卫 ⇒ 两条 `safe_death_record` 变**静默通过**。

## 4 · 证据（命令 · 退出码 · 尾巴）

`$n` ＝ `C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`；cwd ＝ 工作区根。**读数均为最终改动之后**。

1. **本单主检**：`$n app/selfcheck/check-miss-diary6.mjs` ⇒ **exit 0**
   ```
   PASS D13a … 两种坏输入=报错/报错
   PASS D13b … 两种坏输入=报错/报错
   PASS D13c 正常模式=报错;管理操作=通过;钥匙不分离=报错
   PASS 负控制① 变异体 ⇒ 静默通过
   PASS D14 运行中=报错;停止后=通过;钥匙不可分离=报错
   PASS 负控制② 变异体 ⇒ 静默通过
   PASS D15a 四种坏输入=报错/报错/报错/报错
   PASS 负控制③ 变异体 ⇒ 静默通过
   PASS 引文对齐 全部对齐（L629／L630／L631／L632／L653／L684／L686）
   [check-miss-diary6] 源码指纹 sha256_16=eef036061b186082（app/src/core/diary/backup-vault.ts）
   [check-miss-diary6] failed=0
   ```
2. **构建（简报指定命令）**：`$n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` ⇒ **exit 0**（无输出）。
   如实交代：中途一次同命令 **exit 2**，报 `app/src/core/world/index.ts(243,3)/(259,3): error TS2300: Duplicate identifier 'pathOf'`（**写域外**，并行单的世界侧改动，mtime 12:28）；其属主落定后复跑同命令 **exit 0**。
   单件复核：`$n …/tsc.js --noEmit --strict --target ES2022 --module NodeNext app/src/core/diary/{backup-vault,index}.ts` ⇒ **exit 0**（无输出）。
3. **总闸（全量）**：`$n app/selfcheck/check-all.mjs` ⇒ **exit 1**
   ```
   {"total":138,"passed":108,"failed":7,"skipped":23,"exit":1,
    "failures":["check-dist-sync.mjs"(1),"check-event-driven.mjs"(2),"check-invariants-world.mjs"(1),
                "check-miss-mem11.mjs"(2),"check-miss-world.mjs"(2),"check-miss-world2.mjs"(2),
                "check-world-weather.mjs"(90,"Duplicate export of 'pathOf'")]}
   ```
   - `check-miss-diary6.mjs` **不在 failures、也不在 skipList** ⇒ 它在总闸内跑了并且过了。
   - `check-dist-sync.mjs` 现红系**新增源件尚未重建进 `dist`**（重建归专单，本单按约束**不自建 dist**）；其余 6 条均**不在本单写域**（世界侧／记忆侧／事件驱动），本单未碰。
   - 只报事实，不代为归因。
4. **本单在总闸内的过滤读数**：`$n app/selfcheck/check-all.mjs --filter diary` ⇒ **exit 0**，`{"total":138,"passed":4,"failed":0,"skipped":134,…}`
   （4 件＝`check-miss-diary2／3／5／6.mjs`；`check-miss-diary.mjs` 与 `check-diary-ui-partial.mjs` 仍因「含写操作」被总闸跳过。）
5. **写入口未增（机读原文，不信申报）**：`grep -n "WRITE_ACTIONS" app/src/adapters/ui-api.ts` ⇒ `112: export const WRITE_ACTIONS: readonly string[] = ['POST /init/archive', 'POST /init/compile', 'POST /init/confirm', 'POST /init/restart', 'POST /turn'];` ⇒ **5 条**。
6. **指纹（sha256 全值 · 交付时值，核对方可复算）**：
   - `app/src/core/diary/backup-vault.ts` ＝ `eef036061b18608298d5f6ae6d9fd3641b4a0709420dcc92cbcc25ea77302ce2`（3872 B／47 行）
   - `app/src/core/diary/index.ts` ＝ `c20ee0adae430d6a9eecd06bc8cab3dce80c1671bd3e1338745d1e7cc3f0dfdd`（1521 B／47 行）
   - `app/selfcheck/check-miss-diary6.mjs` ＝ `8cc037e8f05c0fcef7a5da9fe3cd26ea3e4e184d5ec2c634fa3562c13f9316d6`（11180 B／179 行）

## 5 · 未决项（只报不改）

1. **D13 只落「形状与入口」，不落密码学**：静态加密用哪种算法／密钥存在哪个物理位置，资产未载（L629–630 只说「密文」「分离」）⇒ 本件只给**布尔位判据**，实现由存储侧／`ports/store.ts` 属主接。
2. **D14 未与飞升事件连接**：`herStopRunning` 由调用方给，**飞升／停止运行的触发点不在本模块**（`core/` 其余部分）⇒ 本件不建事件、不建调度。
3. **D15 的「完整状态」未定义维数**：L684 只说「那一刻她的完整状态」⇒ 本件判**非空对象**，具体快照字段清单未载，属下游（档案／记忆）口径。
4. **D15 与本目录既有 `backupReadVerdict`（D6）的接线未做**：查阅权判据在 `library.ts`，`safe_death_record` 在 `backup-vault.ts`，两者**是否同一入口**资产未载 ⇒ 未合并、未改 D6。
5. **本单不在 dist**：新增源件要等重建单跑完后才进 `app/dist/**`；`check-dist-sync` 现红即此。
