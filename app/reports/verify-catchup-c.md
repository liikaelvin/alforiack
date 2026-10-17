# 核验报告 —— 补核 C（第 25–36 份，共 12 件）

**判据原文（动手前冻结，照抄本批六判据＝batch3 冻结口径；不加试、不换词表、不改样本量）**：
① 不得新增写入口（**仍恰 5 条**）② 断言必须能真报错（**负控制 ≥2**）③ **不动数值** ④ 与**已落的历批不重复** ⑤ 每条给「**文件＋行号＋原样句**」⑥ 交付物 `app/reports/verify-catchup-c.md` 存在且非空。
**答复另要**：锚不回条数、新债条数。
**口径**：不采用被验方自检；仪器自写（`_tmp/catchup-c/instr-*.mjs`），不引用被验方脚本作判据；被检件一字未动（只读）；读数与当时指纹同引；推读与实跑分开标注。
**切片定义（可复现）**：`ls app/reports/impl-miss-*.md | LC_ALL=C sort` 第 **25–36** 条 ＝ `mem4 mem5 mem7 mem8 mem9 params params2 params3 safety safety2 safety3 safety4`（49 份中段）。

## 0 · 总判：**部分通过**（六判据：4 通过 / 2 部分；锚不回 5 处、新债 0 条）

① 通过 ② 通过 ③ **部分通过**（4 个小数无资产出处，是否本轮新增**无法判定**）④ 通过 ⑤ **部分通过**（引文 203/203 逐字在位，但 5 处行号锚不回）⑥ 通过。

## 1 · 读数（实跑；含指纹）

| 读什么 | 命令 | 退出码 | 读数 |
|---|---|---|---|
| 被检 12 件指纹（verifier 自算 sha16） | `sha256sum app/reports/impl-miss-<x>.md` | 0 | mem4 `bb00fd8b5b23efff`／mem5 `085852b3fa93b78d`／mem7 `b989c3c1f4e0834c`／mem8 `71d711059f319787`／mem9 `6841d6808d36086d`／params `e9973faa031585b3`／params2 `b76e295a6a2a2516`／params3 `16dbba36d865eb3f`／safety `9e8dd8f88801b0a8`／safety2 `3cca3c0dacc6a2ef`／safety3 `974258eb08e1668e`／safety4 `b5ea4e793345da57` |
| 12 件各自机检件（本日实跑） | `node app/selfcheck/check-miss-<x>.mjs` | **0 ×12** | mem4「负控制 9/9 过·断言 24 条·FAIL 0」；mem5 8/8·13 条·自指纹 `66794fb11d8f`；params「负控制 5 条全有效·自指纹 `52164804a7ef`」；safety2「写入口=5 条(本单新增 0)」；其余 8 件同形（mem7 6 条／mem8 3 条／mem9 3 条／params3 8 条／safety 105 件／safety3·4 写入口=5） |
| 总闸 | `node app/selfcheck/check-all.mjs` | 0 | `total=129 passed=108 failed=0 skipped=21` |
| dist 同步 | `node app/selfcheck/check-dist-sync.mjs` | 0 | `源 .ts=281;dist .js=281;.d.ts=281;.js.map=281 PASS` |
| 自陈指纹复核（24 处） | `instr-art.mjs` | 0 | 点名路径 186（唯一 128）、缺失 1＝`check-datum-discipline.mjs`（**被验方 L14/L33 明示「未建、写域外」**，非缺陷）；指纹核对 **24/24 相符、0 不符** |

## 2 · 判据逐条

**① 写入口＝5（通过）**：自写 `instr-writes.mjs` 读 `app/src/adapters/ui-api.ts`（sha16 `a6e4c0cedd793729`）去注释后取 `WRITE_ACTIONS`＝5 条 `['POST /init/archive','POST /init/compile','POST /init/confirm','POST /init/restart','POST /turn']`，与冻结五条**逐字相同**；`buildWriteRoutes` 内 `method:'POST'` 亦 5 处。**NC**：样本补到 6 条 ⇒ 仪器 exit 1 真判红。

**② 断言真能报错（通过，2 条有效 + 2 条无效样本如实记）**：沙盒副本（`_tmp/catchup-c/sandbox`，17 MB，`app/{src,dist,data,selfcheck,reports}`＋根资产）基线 5 件全 exit 0。
- **NC-A（有效·真红）**：`app/data/parameters.json` 删 1 行（31→30）⇒ `check-miss-params` **exit 1**：`断言 FAIL 1；负控制 5 条全有效`。
- **NC-C（有效·真红）**：`app/src/adapters/ui-api.ts` 加第 6 条 `POST /debug/leak` ⇒ `check-miss-safety2` **exit 1**：`写入口=6 条`。
- **NC1（无效样本）**：删 `dist/core/memory/sleep-consolidation.js` ⇒ exit **2**＝前置不满足，**按规矩不算红**，该法作废。
- **NC2/NC-D（无效样本）**：改 `dist` 的 `side-write-forbidden` 字样、改资产空行 ⇒ 件仍 exit 0（未命中其判据面），**不计为放宽证据**。

**③ 不动数值（部分通过）**：自写 `instr-num.mjs` 对 30 个被点名新件去注释后抽数值字面量（去 0/1）＝**79 个，75 个在根资产＋team 资产里可溯源**；4 个无出处，全在 `app/src/core/compile/param-ranges.ts:61,65,73,74`（`0.614／0.240／0.122／0.518`），代码注释自陈「外部参照带（我方换算）：ECR-R …」、`人格分类学调研.md:315` 确有 ECR-R 来源 ⇒ 属**外部量表换算值**而非资产值。该件为 params2 触碰的既有件，**本批是否改动无 git 可查 ⇒ 无法判定**（不写成通过、也不写成新债）。

**④ 不重复（通过）**：12 件各自「新件」模块基名在 49 份 `impl-miss-*.md` 中命中数**均为 1**（例：`sleep-consolidation.ts` 1／`bypass-attribution.ts` 1／`user-write-channel.ts` 1）；多份共现的只有容器件 `index.ts`(8/4)｜`registry.ts`(4)｜`ui-api.ts`(15)｜`types/memory.ts`(7)，属「追加导出」而非重复实现。`no-route-removal.ts` 另现于 mem3／safety6 两件，实读为**引用 safety3 的件**，非重复认领。

**⑤ 文件＋行号＋原样句（部分通过）**：`instr-q2.mjs` 全查（不抽样）：12 件 `≥10` 字、非省略号引文 **203 条，203 条在 asset 里逐字存在**（不含 `…` 断引）；**NC 变异**：把每条引文中间一字换成 `＄` ⇒ **64/64 全 MISS**（正样本同时 64/64 HIT）⇒ 该检查有分辨力。行号面见 §3。

**⑥ 交付物（通过）**：本件即交付物，非空（见文末指纹）。

## 3 · 锚不回 / 新债

**锚不回 5 处**（逐条实读原文对照，非仪器推断）：

| # | 件 | 声明 | 实读 |
|---|---|---|---|
| 1 | params L12 | `参数清单.md:728`「**按规矩,真缺口登记下来…**」 | 该句在 **L752**；L728 是表格行「安全型 ｜ 焦虑型」 |
| 2 | params L12 | `人格分类.md:226–233`「三条缺任何一条…」 | 该句在 **L224**（在 226–233 之外） |
| 3 | mem5 L12 | `参数清单.md` L146 处有值 `5` | **L146 是空行**（`5 个数` 在 **L144**） |
| 4 | params3 L12 | `变量定义.md:1123–1140`「**读法**:空白格…」 | 该句在 **L1141**；L1123 是表头「\| 输入 \| 亲密感 …」 |
| 5 | safety2 L21 | `cli/stage8.ts` L288「**待回查**:该形态属…」 | 该句在 **L289**（L288 是 `id: '越闸门直写档案的归属'`） |

> 另 1 条「`check-datum-discipline.mjs` 不存在」实读后**撤回**：params2 L14/L33 明示该件写域外、**未建**，属自陈未交付而非锚不回。仪器曾另报 6 条、逐条实读后**判为仪器误报**（不据此判被验方）：`safety` L17/L29 三连引文配对被 `L507–L507` 与裸 `L485` 重复捕获、真相为 **HIT**（仅全角「｜」对半角 `|`）；`safety2` L27/L52 的 `team/spec-refusal-visibility.md` §7 L51 写法未被旧正则认出；`safety2` L61 报告自身已写明 L114／L116 两处，正确；`safety3` L13 报告**已自陈「原写 L762~L774 系错位」**并给出 L707；`mem5` L57 引的是 MEM 片标签非资产句；`params` L13「**无对应机检**」引自 design 报告 L31 而非资产。

**新债 0 条**：总闸 `failed=0`、12 件机检全绿、写入口仍 5、dist 一一对应 281/281、24 处自陈指纹全符。**附风险 2 条**（不判新债）：①`check-all` 项数由历批 73/77 涨到 **129**（并行写者增件，非本 12 件）；②上表 4 个外部换算小数**是否本轮新增无法判定**。

## 4 · 仪器终态与自身局限

`instr-cite`（配对）=0｜`instr-q2`（引文全查+行号落点）=0，NC 变异真红｜`instr-art`（路径/指纹）=0｜`instr-writes`=0，NC=1（真红）｜`instr-num`=0。
局限（已如实计入读数）：配对法对「一行三连引文」「`§7 L51`」等写法会误配，故**所有非 HIT 项均逐条实读复核**后才计数；短标签引文（<8 字）与省略号断引不计入 ⑤ 的逐字判据；沙盒缺 `app/reports/design-code-diary.md` 致 safety3 在沙盒内 exit 2（真树 exit 0，故正样本以真树读数为准）。
**本件指纹**：自指件——终稿 sha256 由核验方在交付回答中给出（写进自身会改变自身）。
