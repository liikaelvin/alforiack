# impl-miss-diary2 —— 未见 211 · 日记（第二组）：落三条结构实现

> 单号：`miss-diary2`｜写域：`app/src/core/diary/**`、`app/selfcheck/check-miss-diary2.mjs`、本件、`_tmp/miss-diary2/**`
> 口径：只落**结构**，**不动数值**；取值未载处**留桩／明拒**，不发明默认值；**不新增写入口**（纯函数、无路由、无写盘）。
> 本件自陈：**只报「改了什么／跑了什么／未决项」**，不下「无损失／无影响／等价」一类断言（那属核验方）。
> 与历批不重复：第一组（`impl-miss-diary.md`）落 D1 划掉／D2 重开／D3 批注；本组三条是**另外三条**。

## 1 · 选取（3 条，均自「未见 211」且**不需新取值**）

| # | 资产条款（行号＋原样句） | 本轮动什么 |
|---|---|---|
| D4 | `日记系统.md:33`「所以"一天"的边界由**墙上时刻**决定,不由"她什么时候写"决定。」（同件 L30 时基行） | **补**：`dayKeyAtWallCut()` —— 把既有 `dayKey()` 的 `splitHour` **显式转发**为对外口径；**切点时刻未载** ⇒ 省略即抛 |
| D5 | `日记系统.md:248`「\| **隐藏备份(副本)** \| 独立的加密存储 \| 每篇落盘时,**只追加、不参与推演** \| §4.1 / §10 \|」＋`:266`「**每篇日记落盘时,同步追加一份隐藏备份**(§十)。」＋`:267`「备份**只追加、不可改、加密**,且**不参与任何推演**。」＋`§10:611/614` | **补**：`appendBackupEntry()` —— 同日**不得追加第二次**（只追加/不可改）；载体键名逐字对 L611「她的正文、批注、划掉」 |
| D6 | `日记系统.md:693`「\| **查阅**备份 \| **只有管理员** \| 全部都在;**而她已经在飞升时停了** \|」＋`:707`「↑ 本行已过期（2026-10-15 所有者裁定：管理员对日记备份**只能看(扫墓)、不能写**；本行系**旧设计残留**，不得作依据）」 | **补**：`backupReadVerdict()`（只有飞升者可读）＋`backupWriteVerdict()`（三类主体**都不可写**，未载即拒） |

**为什么是这三条**：都不需要**新取值** —— 切点时刻由调用方给（资产未载 ⇒ 明拒）、备份只追加由「同日不得第二份」判、
查阅权逐字来自 L693/L707。**「巩固窗口」不在本侧**：资产里唯一的「巩固」出口是 `日记系统.md:525`「喂给记忆系统作为**巩固信号**」
（阈值＝`参数清单.md` #56–#58）⇒ 属记忆侧，本单**不落、不取值**。

## 2 · 改前 → 改后（逐条＋依据）

「改前」＝`git` 未动过的 `app/src/core/diary/library.ts`（204 行）；本单**只在文件尾追加**（现 315 行），
行 1–33 只加了一段文件头注（不改任何既有语句）。

- **D4**｜`app/src/core/diary/library.ts:228` `export function dayKeyAtWallCut(epochSeconds, offsetHours, hour)`
  - `:229–231` `hour` **不可省略**／非有限 ⇒ **抛**（原样句「墙上切点时刻未载 ⇒ 必须由调用方／夹具显式声明,本文件不设默认值」）；
    `:233` 转发既有 `dayKey(epochSeconds, offsetHours, hour)`（**既有 `dayKey` 一字未改**）。
  - 依据（逐字）：`日记系统.md:33`；**反向依据**＝同件 `:716–719` 的 2026-10-16 裁定把 L30／L33 的**旧默认值**判为「不得作依据」⇒ 本件**不写 4**。
- **D5**｜`:245` `interface DiaryBackupEntry`（`date` ＋ `content:{text,annotations,struck}`）｜`:260` `interface DiaryBackupAppend`
  - `:270` `export function appendBackupEntry(backup, entry)`；`:271–273` **同日已在备份里 ⇒ 抛**（只追加、不可改）；
    `:274–277` 返回**新数组**并带上 `appendedDate`（**入参数组不动**）。
  - 依据（逐字）：`日记系统.md:248`／`:266`／`:267`／`§10:611`（同一份内容的只追加副本）／`§10:614`（只追加,不可改）。
- **D6**｜`:292` `interface DiaryBackupReadVerdict`｜`:298` `export function backupReadVerdict(actor)`
  - `:299–301` `飞升者` ⇒ `allowed: true`（L693「查阅备份｜只有管理员」＋L707「只能看(扫墓)」）；
    `:302–306` 其余 ⇒ `allowed: false`＋`not-admin`（L272「正常模式下无人」／L615「正常模式可读吗＝否——加密」）。
  - `:309` `export function backupWriteVerdict(actor)`：**三类主体一律 `allowed:false`**，码 `write-clause-undefined`
    （理由：写备份的**既有条款**只有 L273「谁写＝**系统**」这一条事实，**不是**可求值的写权条款 ⇒ 未载即拒，不发明写权）。
  - 桶导出（追加式）：`app/src/core/diary/index.ts:10–12`（`appendBackupEntry`／`backupReadVerdict`／`backupWriteVerdict`）、
    `:18`（`dayKeyAtWallCut`）、`:2–4`（三条 `BACKUP_*` 出处常量）。
- **没做的事**：未改任何既有导出（`writePresentDay`／`trigger24h`／`inferGaps`／`backfill`／`dayKey`／`daysBetween`／
  `strikeEntry`／`reopenEntry`／`annotateEntry`／`diarySummary` 逐字未动）；**未改 `types/memory.ts`**（本组载体类型只放本目录私有）；
  **未新增任何路由／写入口**。

## 3 · 自检与负控制（`app/selfcheck/check-miss-diary2.mjs`，180 行）

- **被测对象＝源文件**：`import()` 直接读 `app/src/core/diary/library.ts`；变异体走 **data: URL**（`typescript` 去类型后 base64），
  ⇒ 本件**零 spawn、零写盘**（因此 `check-all` **不跳过**它，会把它算进闸门）。
- **判据 9 条**：D4a 同一时刻两个墙上切点切出不同的一天；D4b 省略切点**真报错**；
  D5a 追加一份且正文原样、入参不动；D5b 同日第二次追加**真报错**；D6a 只有飞升者可读、她／用户明拒；D6b 三类主体都不可写；
  负控制①D4 守卫删除后⇒变静默；负控制②D5 守卫删除后⇒变静默；负控制③D6 判据删除后⇒管理员读变明拒。
- **负控制 ≥2**：本件 3 条，**全部在变异体上真变了结果**（见 §4 读数），不是「跑一遍正控」。

## 4 · 证据（命令 · 退出码 · 尾巴）

1. **本单主检**：`node.exe app/selfcheck/check-miss-diary2.mjs` ⇒ **exit 0**
   ```
   PASS D4a …⇒ 2024-11-19 ≠ 2024-11-18      PASS D5b 同一天追加第二次 ⇒ **真报错**
   PASS D4b 不给切点时刻 ⇒ **真报错**        PASS 负控制② … ⇒ 静默通过
   PASS 负控制① … ⇒ 静默通过                 PASS D6a 飞升者=admin-sweep-allowed；她=not-admin；用户=not-admin
   PASS D5a 条数=1；正文原样                  PASS D6b write-clause-undefined×3
                                            PASS 负控制③ 变异体 ⇒ allowed=false
   [check-miss-diary2] 源码指纹 sha256_16=ca864c2151f96024     failed=0
   ```
2. **类型闸**：`node.exe node_modules/typescript/bin/tsc -p tsconfig.build.json --noEmit`（cwd=`app/`）⇒ **exit 0**（无输出）。
3. **总闸（只读面）**：`node.exe app/selfcheck/check-all.mjs` ⇒ **exit 1**，**唯一失败件＝`check-dist-sync.mjs`**；
   ```
   [check-all] {"total":80,"passed":63,"failed":1,"skipped":16,"exit":1,
                "failures":[{"file":"check-dist-sync.mjs","code":1,"error":""}]}
   ```
   该项单独跑的读数（**与本单无关**，属初始化侧并行件）：
   ```
   [dist-sync] 源 .ts=190;dist .js=187
   [dist-sync] **缺失 .js**(3):core/init/core-memory-empty.js, core/init/first-utterance.js, core/init/world-seed.js
   [dist-sync] FAIL —— 一一对应=false
   ```
   时序事实（只报事实，不作因果断言）：`app/src/core/init/*.ts` 三个文件 **16:05** 落，`app/dist/core/init/` 最新产物 **15:56**；
   本单**未跑构建**（跑构建会写 `app/dist/**`，越出本单写域）。

## 5 · 未决项（不猜）

- **D4**：墙上切点**时刻本身**资产未载（`日记系统.md:716–719` 裁定把旧默认值判为不得作依据）⇒ 只留「调用方声明」这一个入口，
  **不给默认值**；要 4 点必须由规格／夹具显式声明。
- **D5**：备份的**加密与钥匙隔离**（`§10.2`）是存储实现面，本文件不落（本单只落「只追加」这一条结构）。
- **D6**：**「写备份的既有条款」未载**（L273 只记「谁写＝系统」这一事实）⇒ `backupWriteVerdict` 一律 fail-closed，**未发明写权判据**。
- **D6**：`日记系统.md:706`「管理员 → 日记备份 ｜ 允许,但后果为终止」已被 `:707` 标注为**旧设计残留、不得作依据** ⇒ 本件不据此落任何分支。
- **「巩固窗口」**：不在日记侧（唯一出口 `日记系统.md:525` → 记忆系统；阈值 `参数清单.md` #56–#58）⇒ 本单**未落**。
