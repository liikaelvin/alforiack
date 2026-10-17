# impl-miss-diary3 —— 未见 211 · 日记（第三组）：落三条结构实现

> 单号 `miss-diary3`｜写域：`app/src/core/diary/**`、`app/selfcheck/check-miss-diary3.mjs`、本件、`_tmp/miss-diary3/**`
> 口径：只落**结构**，**不动数值**；未载处**明拒／留桩**，不发明默认值；**不新增写入口**（纯函数，无路由、无写盘、零 `Date.now()`）。
> 与历批不重复：第一组 `impl-miss-diary.md`＝D1 划掉／D2 重开／D3 批注；第二组 `impl-miss-diary2.md`＝D4 日切／D5 备份只追加／D6 查阅权；
> 本组 D7 封存／D8 销毁／D9 Step 7 自我认知，**是另外三条**。
> 本件自陈：**只报「改了什么／跑了什么／未决项」**；不下「无损失／无影响／等价」一类断言（那属核验方）。

## 1 · 选取（3 条，均自「未见 211」DY 片且**不需新取值**）

依据源：`app/reports/design-code-diary.md` §一 三列表／§三 待处置清单 6·7；主表 `design-code-pending-master.md` L84–86（DY 片 N 12 条）。

| # | 资产条款（行号＋原样句） | 本轮动什么 |
|---|---|---|
| D7 | `日记系统.md:280`「\| **可封存** \| 情感强度降到很低 **且** 长期未被重读 → 标记"封存"(仍在系统中,但不再被主动检索) \|」＋`:284–285`「**两处是同一个合取条件**——"低强度"指的是**重读那一刻重新评出的强度**,不是当初落盘时的强度。」＋`参数清单.md:378`／`:678` #75「**合取**：长期未重读 **且** 重读时重评为低强度」 | **补**：`sealVerdict()`（合取，两项须各自显式给；拿**落盘时**强度来判 ⇒ 真报错）＋`searchableEntries()`（封存≠删：只从检索面摘掉） |
| D8 | `日记系统.md:281`「\| **可销毁** \| **主动的、不可逆的删除。只有她能执行。** \|」＋`:692`「\| **销毁**日记 \| **只有她** \| 那一篇没有了;**她还在** \|」 | **补**：`destroyEntry()`（非「她」真报错；**删除**而非标记〔与 L199「划掉是标记」相反〕；无恢复入口） |
| D9 | `日记系统.md:411`「Step 7 更新自我认知表 `self_concept`（长期记忆第三张表；只有她能改）」＋`:366`「\| **之后** \| **只有她能改**——她是作者 \|」／`:367`「\| **形态** \| 一组**陈述**,每条带一个**确信度** \|」／`:365` 初值行 | **补**：`selfConceptWriteVerdict()`（只有「她」可改）＋`assertSelfConceptStatements()`（陈述＋确信度；空表／空陈述／非有限确信度真报错） |

**为什么是这三条**：都不需要**新取值**——D7 的阈值、D9 的条数上限资产明写「待定／数值待定」⇒ 只落形状、值由调用方给；
D8 的「只有她」在 L281 与 L692 两处逐字写着，是可判定条款。**不取被测文件自己的字面量**。

## 2 · 改前 → 改后（逐条＋依据）

「改前」＝本单动工前的 `app/src/core/diary/library.ts`（315 行）；本组**只在文件尾追加**（现 375 行），**既有 315 行一字未改**。

- **D7**｜`library.ts:324` `export function sealVerdict(conjuncts)`
  - `:325–327` `'strengthAtWrite' in conjuncts` ⇒ **抛**（L285：判据取的是**重读那一刻**的强度，不是当初落盘时的强度）；
  - `:328–330` 两项非布尔 ⇒ **抛**（L280「情感强度降到很低 **且** 长期未被重读」⇒ 未载即拒，不设默认值）；
  - `:331–333` 合取 ⇒ `both-conjuncts`／否则 `not-conjunction`（L280 的箭头只有一个方向）。
  - `:337–339` `searchableEntries(library, sealedDates)`——封存条目**仍在系统中**，只从可检索面摘掉（L280 括注）。
- **D8**｜`:344` `export function destroyEntry(library, date, actor)`
  - `:349–351` `actor !== '她'` ⇒ **抛**（L281「只有她能执行」／L692「销毁日记｜只有她」）；
  - `:352–354` 无此日 ⇒ **抛**（不可逆：没有第二个可销毁的对象，也没有恢复入口）；
  - `:355–357` 返回**去掉该日**的新库（入参数组不动）＋`destroyedDate`。
- **D9**｜`:361` `export function selfConceptWriteVerdict(actor)`：`她`⇒`allowed:true`（`author-only`）；其余⇒`allowed:false`（`not-author`，L366「只有她能改——她是作者」／L365 档案给的是**只读**初值）。
  `:366` `export function assertSelfConceptStatements(rows)`：`:367–369` 空表 ⇒ **抛**；`:370–372` 空陈述、确信度非有限数 ⇒ 各**抛**（L367 形态行）。
- **桶导出（追加式，只加名字）**：`app/src/core/diary/index.ts:18` `assertSelfConceptStatements,`｜`:25` `destroyEntry,`｜`:29` `searchableEntries,`｜`:30` `sealVerdict,`｜`:31` `selfConceptWriteVerdict,`。
  D7／D8／D9 的**载体接口**（`DiarySealConjuncts`／`DiarySealVerdict`／`DiaryDestruction`／`SelfConceptStatement`）
  **只在 `library.ts` 上导出**（与第二组 D5／D6 同款：桶里只转发函数名）——见 §5 未决项 2。
- **没做的事**：`writePresentDay`／`trigger24h`／`inferGaps`／`backfill`／`dayKey`／`dayKeyAtWallCut`／`daysBetween`／`diarySummary`／`strikeEntry`／`reopenEntry`／`annotateEntry`／`appendBackupEntry`／`backupReadVerdict`／`backupWriteVerdict` **逐字未动**；
  `types/memory.ts`（写域外）**未动**；`app/src/adapters/ui-api.ts` 的 `WRITE_ACTIONS` **仍恰 5 条**（本单未碰该文件）；
  **未新增任何 `src` 文件**（故不自建 `dist`；重建归 `rebuild-gate5`）。

### 增行数（如实记）
- `library.ts` ＋**60** 行（315→375）；`index.ts` ＋**5** 行（35→40）⇒ **合计 ＋65 行**。
- ⚠️ **超简报「≤60 行」5 行**：单文件 `library.ts` 恰好 60；差额来自**索引桶的 5 个追加式导出名**（D7–D9 各 1 个函数、D8／D9 各 1 个）。
  本件**未删行、未替换行**。

## 3 · 自检与负控制（`app/selfcheck/check-miss-diary3.mjs`，179 行）

- **被测对象＝源文件**：`import()` 直接读 `app/src/core/diary/library.ts`（Node type stripping；口径抄 `check-miss-diary2.mjs`）⇒ **不读 `dist`**。
- **变异体走 data: URL**（`typescript` 去类型后 base64，`createRequire('typescript')` 取不到即退 2，**不静默退化**）⇒ 本件**零 spawn、零写盘**，
  因此 `check-all` **不把它当写者跳过**（实测：`--filter diary` 跑到 2 件，含本件）。
- **判据 12 条**：D7a 合取正控／D7b 落盘时强度⇒真报错／D7c 缺项⇒真报错／D7d 封存只摘检索面；
  D8a 正控「她」销毁⇒从库里去掉／D8b 用户与飞升者⇒真报错／D8c 二次销毁⇒真报错；
  D9a 只有「她」可改／D9b 陈述＋确信度（1 正控 ＋ 3 种坏输入）；
  **负控制①D7 守卫删除 ⇒ 落盘时强度变静默；②D8 守卫删除 ⇒ 用户销毁变静默；③D9 守卫删除 ⇒ 空表变静默**（三条都**真变了结果**）。

## 4 · 证据（命令 · 退出码 · 尾巴）

`$n` ＝ `C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`；cwd ＝ 工作区根。

1. **本单主检**：`$n app/selfcheck/check-miss-diary3.mjs` ⇒ **exit 0**
   ```
   PASS D7a … 两项都真=both-conjuncts；各缺一项=not-conjunction / not-conjunction
   PASS D7b … 报错（封存判据取的是**重读那一刻重新评出的**强度(L285)⇒ 落盘时的强度不参与）
   PASS D7c … 报错（封存＝合取,两项必须各自显式给(L280…)）    PASS D7d 检索面=2；库本体=3
   PASS 负控制① 变异体 ⇒ 静默通过        PASS D8a 剩=2030-06-02；入参库仍=2 条
   PASS D8b 用户=报错；飞升者=报错       PASS D8c 报错（2030-06-01 不在日记库里…）
   PASS 负控制② 变异体 ⇒ 静默通过        PASS D9a 她=author-only；用户=not-author；飞升者=not-author
   PASS D9b 1 正控通过；三种坏输入=报错/报错/报错   PASS 负控制③ 变异体 ⇒ 静默通过
   [check-miss-diary3] 源码指纹 sha256_16=9a74133a122242db（app/src/core/diary/library.ts）
   [check-miss-diary3] failed=0
   ```
2. **类型闸（全项目）**：`$n app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json --noEmit` ⇒ **exit 0**（无输出）。
3. **总闸（只读面）**：`$n app/selfcheck/check-all.mjs` ⇒ **exit 0**
   ```
   [check-all] {"total":97,"passed":81,"failed":0,"skipped":16,"exit":0,"failures":[]…}
   ```
4. **本单在总闸内的读数**：`$n app/selfcheck/check-all.mjs --filter diary` ⇒ **exit 0**，`{"total":97,"passed":2,"failed":0,…}`
   （2 件＝`check-miss-diary2.mjs` ＋ `check-miss-diary3.mjs`；`check-miss-diary.mjs` 仍因「含写操作」被总闸跳过）。
5. **写入口未增（机读原文，不信申报）**：`grep -n "WRITE_ACTIONS" app/src/adapters/ui-api.ts` ⇒ `100: export const WRITE_ACTIONS … ['POST /init/archive','POST /init/compile','POST /init/confirm','POST /init/restart','POST /turn']` ⇒ **5 条**。
6. **指纹（sha256）**：`library.ts` ＝ `9a74133a122242dbdae6dfc595150ce7a86a3fb12ebf1aece7a0b34492a73eb0`；
   `index.ts` ＝ `eeb4bead4bb47c0fc28a34fa7ab5f51f51809628d6eab3cb2dfc6ec91b6f41dc`；
   `check-miss-diary3.mjs` ＝ `deb99d3d62d190c43fabc7c276c7d95da00a9976b8b7229233d3f3f18445538b`。

### 一处必须如实交代的**跨件瞬时读数**（不作因果断言，只报事实）
本单中途（约 17:20 之后）跑 `tsc -p app/tsconfig.build.json --noEmit` **曾 exit 2**：
```
app/src/core/index.ts(27,1): error TS2308: Module './compile/index.js' has already exported a member named 'AttachmentCoordinateId'. Consider explicitly re-exporting to resolve the ambiguity.
```
事实：`app/src/core/numeric/index.ts`（mtime **17:20**，**不在本单写域**）与 `app/src/core/compile/index.ts` 都导出 `AttachmentCoordinateId`，
而 `core/index.ts:27` 是 `export * from './compile/index.js'`。**收尾复跑同一命令为 exit 0**（该冲突已被其属主消除）。
本单自己的四个文件单独过闸：`tsc --noEmit --strict app/src/core/diary/{library,index,long-sleep,emotion-backdrop}.ts` ⇒ **exit 0**。

## 5 · 未决项（只报不改）

1. **D7 阈值**：`参数清单.md:378` 末列「⚠️(形状已定,阈值待定)」／`:584`「阈值没定」⇒「低强度」的线**未载**，本件只落**合取形状**，值由调用方给。
2. **载体类型的桶可见性**：`DiarySealConjuncts`／`DiarySealVerdict`／`DiaryDestruction`／`SelfConceptStatement` 只在 `library.ts` 导出，
   未进 `index.ts` 桶（为守「≤60 行」）⇒ 若下游要从桶拿类型，须由属主补一行 `export type`（属**格式**问题，不改语义）。
3. **D8 的「不可逆」只落「没有恢复入口」这一面**：资产未载**销毁的落盘形态**（软删／硬删、墓碑记录有没有）⇒ 本件返回**去掉该日的新库**，
   **不写盘、不建墓碑表**；`销毁后备份是否也消失`属 `§十`（L695 明写「她销毁不了系统记的那一份」），**不在本单**。
4. **D9 只落「谁可改／形态校验」**：`self_concept` 的**存储落点**（长期记忆第三张表）与**注入读边**不在本单写域（`core/diary/**`）；
   条数上限（#76）数值未载 ⇒ **不落上限**。
5. **「9.5 重复与密度信号」（L521–529）／「钥匙隔离」（L625–638）／「飞升后查阅＋`safe_death_record`」（L640–698）**：本单**未落**——留待下一批（前者缺可判定的计数口径，后两者属存储侧）。

## 6 · 引文订正（`report-gaps`，2026-10-17）

逐处：错在哪｜真值｜改后（**只改行号，引文文字未动**；`参数清单.md` 未改一字）。

| 处 | 错在哪 | 真值（实读） | 改后 |
|---|---|---|---|
| §1 D7（本件 L15） | `参数清单.md:354`＝`\| 65 \| 全局种子…` 行、不含 #75；`:654` 是**空行** | #75 表行在 **L378**（末列 `⚠️(形状已定,阈值待定)`）；`**合取**：长期未重读 **且** 重读时重评为低强度` 逐字在 **L678**（`\| **75** \| **日记封存** \|` 行） | `:378`／`:678` |
| §5 未决 1（本件 L98） | `:354` 末列不是「⚠️(形状已定,阈值待定)」的原位；`:560` 无「阈值没定」 | L378 该行末列＝`⚠️(形状已定,阈值待定)`；`\| 75 \| 日记封存判据 \| 阈值没定 \|` 在 **L584** | `:378`／`:584` |

- 成因未核（只报不改）：两处旧值与本件动工时的行号不符，是否因 `参数清单.md` 后续加行所致，**本件不下结论**（另见 `spec-datum-discipline` §7「资产加行必重锚」）。

