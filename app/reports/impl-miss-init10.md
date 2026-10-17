# impl-miss-init10 —— 未见211 · 初始化/人格（第十组）：落三条结构实现

> 单号 miss-init10｜写域：app/src/core/init/**、app/selfcheck/check-miss-init10.mjs、本件、_tmp/miss-init10/**｜**只改初始化侧**。
> 口径：只落**名／形状／必填**，**不动数值**；凡数字逐字取自资产行，不新增、不派生。
> 本件自陈：只报「改了什么／跑了什么／未决项」，**不下**「无损失／无影响／等价」一类断言。
> 绑定 Node＝C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe（记 $n）。本工作区**不是 git 仓库**。

## 0 · 交付物与指纹（sha256 前 16 位；行数＝按换行切）

| 文件 | 字节 | 行 | sha256_16 |
|---|---|---|---|
| app/src/core/init/param-block-parse.ts（新） | 4066 | 65 | 9fecdc9e37078e1d |
| app/src/core/init/param-block-sentinel-pick.ts（新） | 3604 | 58 | 58b5a62f08ebc95e |
| app/src/core/init/param-id-registry-state.ts（新） | 4667 | 71 | 1a8f0f23b05f3fdd |
| app/selfcheck/check-miss-init10.mjs（新） | 14898 | 211 | 598e745494c879ab |

- **只新增、未改既有件**：`core/init/` 下 **19 件**既有件一字未动（该目录现 22 件＝19＋本单 3 件新件）；未触 `core/persona/**`、`core/diary/**`、`core/world/**`、`adapters/**`、`data/**`、根 `*.md`（均在写域之外）。
- **未新增写入口**：`check-code-health` 自打「⑥ 写入口恰 5 条 — 条数=5;期望=5」PASS；本单机检件另自打 W1 写入口=5 条。
- 构建已跑（§4-3）；`dist/core/init/` 三件产物由该次构建生成（`check-source-newer-than-dist` ⇒ stale=0／missing=0）。

## 1 · 选条口径与「与历批不重复」核对（先查后写）

- 依据件（只读）：对账格 `design-code-pending-master.md` 的 IL 行（明细表 L88／L89），波4 切片 `design-code-init-list.md`（L33–L45），资产 `初始化清单.md`（§5.5.1 L284–L295／§5.5.3 L338–L346）。
- 选条口径（**本单自定，非所有者口径**）：态＝对账格该行标 **N**（未见）或 **P**（部分）但切片明记其「无落点」的那一半 ∧ 不需要新取值 ∧ 落点在本单写域 ∧ 与历批（init 1–9、world 2／7／8／12、mem、diary、safety 各批）不重复。
- 不重复核对：miss-init（PL／PRA）／miss-init2（IL 78／190~202／151）／miss-init3（IL 340·348）／miss-init4（IL 386~392）／miss-init6（IL 95／127／131·266~271）／miss-init7（IL 82~84）／miss-init8（IL 80／218／222~223）／miss-init9（IL 35–52／161–171／297–303）⇒ **本单三条都不在其中**。
- **状态如实**：`L284~L295` 与 `L294~L295` 在对账格上是 **N**（真「未见」）；`L338·L346` 是 **P**，本件只落其「无登记面」那一半，**不把这一条计入「未见 211」**（§5-1）。

## 2 · 逐条：改前 → 改后 ＋ 依据

**条目 1｜§5.5.1「定界符与解析规则」（实现人 parse 该块）：五条规则的形状**（补 core/init/param-block-parse.ts）

- 依据（原样句）：`初始化清单.md` L284「### 定界符(实现人照此解析)」；L286「**块以这两个哨兵开头/结尾,各占一整行;块内是 TSV(制表符分隔),`#` 开头的行为注释:**」；L289「<!-- BEGIN: INIT_PARAMS (29 rows, TSV, #-comments) -->」；L290「<!-- END: INIT_PARAMS -->」；L293「**⇒ 解析规则**:取两哨兵**之间**的内容 · 跳过空行与 `#` 开头的行 · **按 `\t` 切 5 列** · **行数必须为 29** · **第 2 列为标识符,它必须唯一**。」
- 改前：切片 L36 记「全仓 `BEGIN: INIT_PARAMS` **0 命中** ⇒ **无解析器、无 29 行校验、无唯一性校验**」；对账格该格落点栏空（`｜/`）。
- 改后：`PARAM_BLOCK_BEGIN`／`PARAM_BLOCK_END`（两哨兵逐字）／`PARAM_BLOCK_COLUMN_COUNT=5`／`PARAM_BLOCK_ROW_COUNT=29`／`PARAM_BLOCK_COMMENT_PREFIX='#'`／`PARAM_BLOCK_COLUMN_SEPARATOR='\t'`＋`innerLinesBetweenSentinels()`（取两哨兵之间的内容）＋`parseParamBlock()`（跳空行与 `#` 行／切 5 列／行数 29／第 2 列唯一且非空），四条判据**各自真抛**。
- 未取值：不落任何一行的取值；**不读文件、不落盘、不新增写入口**；29 与 5 逐字取自 L289／L293。

**条目 2｜§5.5.1「哨兵出现两次 ⇒ 取最后一对」的消歧规则**（补 core/init/param-block-sentinel-pick.ts）

- 依据（原样句）：L294「**⚠️ 哨兵在本文件里出现两次** —— 一次是上面这段说明(示例),一次是下面那张真表。」；L295「**⇒ 请取**最后一对**(或取"内含恰好 29 行数据的那一对")。** 这是不得已:任何"说明哨兵写法"的文字本身都会含哨兵。」
- 改前：切片 L37 记「**未见**：无解析器 ⇒ 该消歧规则无人执行；资产侧确有两对（`grep -n INIT_PARAMS`：L289／L290／L305／L336）」。
- 改后：`SENTINEL_PAIR_COUNT_IN_ASSET=2`（L294 原话「出现两次」）＋`assertSentinelPairCount()`（非数组／不是两对／行号倒挂各真抛）＋`chooseLastPair()`（L295 首选口径；空配对真抛）＋`chooseSinglePairByRowCount()`（L295 括号内替代口径；命中零对或不止一对各真抛）。
- 未取值：29 行上限**不在此另存**，由调用方传入（两件各存一份同一数字会自成漂移源）；本件不 import 任何模块。

**条目 3｜§5.5.3「第 2 列填了 16 行／剩 13 行待补登」的登记态**（补 core/init/param-id-registry-state.ts）

- 依据（原样句）：L338「## 5.5.3 第 2 列现在**填了 16 行**,剩 13 行是 `(待补登)`」；L345「| **① 已在 `术语表.md` 查得到** | **16** | ✅ **原样用,出处写在块内第 5 列**(感情基础值 6 · 情绪静息值 10) |」；L346「| **② 查不到** | **13** | ⚠️ `(待补登)` —— **待补进 `术语表.md`**(称呼阈值 3 · 依恋机制 4 · 调制 5 · 漂移分维 1) |」。
- 改前：对账格 L89 该条落点栏空（`｜/`）；`app/src` 内无「登记态」结构。
- 改后：`ID_REGISTRY_FILLED_COUNT=16`／`ID_REGISTRY_PENDING_COUNT=13`／`ID_REGISTRY_AUTHORITY='术语表.md'`／两侧分组（① 6+10／② 3+4+5+1）＋`assertIdRegistryTotals()`（两和须分别等于 16／13）＋`assertIdRegistryGroups()`（逐组名、条数、顺序），各**真抛**。
- 未取值：数字全部逐字取自 L338／L345／L346；**不裁**「16／13 vs 块内 29 行全有标识符」谁对（§5-2）。

## 3 · 断言 ＋ 负控制（必须真报错）＋ 引用逐字面

$n app/selfcheck/check-miss-init10.mjs ⇒ **exit 0**，末行 `[check-miss-init10] failed=0（断言 21 条负控制真报错）`；读数：`B2 真表行=29；首=aff_intimacy；末=aff_drift_band`；`Q1 引用逐字面命中 10/10`；`W1 写入口= 5 条`。

| 组 | 负控制（**21 条全部真报错**，摘录） |
|---|---|
| A（解析五规则） | 第一对（示例）哨兵之间为空表／无 BEGIN／28 行／30 行／某行只切出 4 列／第 2 列重复／第 2 列为空／输入非数组 |
| B（哨兵取最后一对） | 只有一对／有三对／行号倒挂／空配对取最后一对／按行数命中零对／按行数命中两对 |
| C（16／13 登记态） | ① 之和改成 15／② 之和改成 12／② 少一组／组名换成「动力学」／组序被换／组条数非正整数 |
| Q（比对器本身） | 改字引文（L294 两次→三次）**必须不命中** |
| W（写入口） | 只读复算 WRITE_ACTIONS＝5 条 |

**外部否证（对机检器本身）**：$n app/selfcheck/check-miss-init10.mjs --nc ⇒ **exit 0**，末行 `挖空后静默数=8（期望 8）` —— 八处判据在源码文本变异体上各挖一处后，对应负控制**从「真报错」变成「静默通过」**，故每条判据承重。

## 4 · 自验（命令 · 退出码 · 读数；均在最后一次改动之后）

1. $n app/selfcheck/check-miss-init10.mjs ⇒ **exit 0**（failed=0；21 条负控制真报错；引用 10/10；写入口 5）。
2. $n app/selfcheck/check-miss-init10.mjs --nc ⇒ **exit 0**（挖空后静默数=8，期望 8）。
3. $n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json ⇒ **exit 0**（无输出，3s；`dist/core/init/` 三件 .js／.d.ts／.map 已生成）。
4. $n app/selfcheck/check-all.mjs --filter miss-init10 ⇒ **exit 0**，读数 `{"total":139,"passed":1,"failed":0,"skipped":138,"exit":0,"failures":[]}` ⇒ 本件被总闸**执行**（未进 skipList）。
5. $n app/selfcheck/check-code-health.mjs ⇒ **exit 0**，①–⑥ 六项全 PASS（① 文件=301;越线=[]；⑥ 条数=5;期望=5）。
6. $n app/selfcheck/check-source-newer-than-dist.mjs ⇒ **exit 0**，源 .ts=301；stale=0；missing=0。
7. **官方引用审计器**（只跑对照根 `_tmp/miss-init10/cite-root`，避免写共享件 `app/reports/citation-audit.md`）：$n app/selfcheck/check-citations.mjs _tmp/miss-init10/cite-root ⇒ **exit 0**，读数 `CITATIONS total=1 exact=1 lineoff=0 textmismatch=0 undecided=0`＋`HOTSPOTS (none)`（本件多数引文写成「L289」＋引文，未带被引文件名，故审计器只认下 1 条；那 1 条 exact）。

## 5 · 未决项（留给所有者／核验方）

1. **选条基线**：三条中两条在对账格上是 **N**、一条是 **P**；对那条 P（`L338·L346`）本件只落「无登记面」那一半，**不把它计入「未见 211」**。
2. **16／13 与块内实际是否相符未裁**：切片 L41 记「L307–L335 **29 行全有标识符**，`grep -n 待补登` 只命中 L338／L346 两处散文」——本件只登记 L338／L345／L346 三处原话，**不判**「待补登」是否已补、不改参数块（资产在写域外）。
3. **解析器的接线未做**：本件只落规则与校验（纯函数，不读文件）；把资产块真正接进编译链（`core/compile/**`）不在本单写域，是另一件事。
4. **两件共用的 29 未合并**：条目 2 的「内含恰好 29 行」以调用方传参表达，未与 `PARAM_BLOCK_ROW_COUNT` 合并成单一常量来源；机检件已断言两者取值一致，但结构上仍是两处。
5. **--nc 只覆盖判据承重，不覆盖语义正确**：挖空实验证明八条判据会红，不证明所选资产行就是所有者想要的那三条。
