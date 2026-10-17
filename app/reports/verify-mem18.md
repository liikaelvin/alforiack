# verify-mem18 —— 未见记忆第十八组（miss-mem18）独立核验

判据（**动手前冻结**，逐字引自本任务简报）：核验 miss-mem18：**断言真报错（负控制 ≥2）／锚回主表／未新增写入口／未放宽；三态；不通过写明差在哪**。
工作约束（逐字）：① 先建骨架；② ≤50 行；③ 另写仪器。
角色＝verifier：**不采用被验方自检**；被检件一字未动（只读）；写域＝本文件＋`_tmp/verify-mem18/**`。仪器＝`_tmp/verify-mem18/instr.mjs`（自写，**不 import** 被验方 `check-miss-mem18.mjs`；只 import `app/dist` 产物）。

## 0 · 结论（三态）

| 条 | 断言真报错 | 锚回主表 | 未新增写入口 | 未放宽 | 三态 |
|---|---|---|---|---|---|
| A · §4.3 噪声参数 `s` 两端语义（L277–L279） | 通过（4 拒收分支真抛＋2 合法不抛） | **不通过**（主表 MEM 片 21 条 **零交集**） | 通过（5 条） | 通过 | **部分通过** |
| B · §一·五 内部通路（L143–L148） | 通过（4 拒收分支真抛＋合法不抛） | **不通过**（仅 L145 单行交集，条目主题＝「核心记忆表 ≤5 条」，非本条） | 通过（5 条） | 通过 | **部分通过** |

缺陷 3 处：D1＝A 锚空（`记忆系统.md` L277–L279 不在任何主表 MEM 条目区间内）；D2＝B 单行交集但条目主题不符（不构成锚）；D3＝两件**零消费者**（仅 `core/memory/index.ts:392–395` barrel 导出，`app/src/**` 内 0 处 import/调用 ⇒ 同 `partial-4`「未接线（0 引用）」形态）。
无法判定（如实标）：被验方自陈「首版 15 行追加致 index.ts 406 行 ⇒ check-code-health ① FAIL」与「改前 grep 0 命中」均为**历史态**，本工作区非 git 仓库 ⇒ 我核不到，只核到**现行** 395 行／阈值未动。

## 1 · 断言真报错（我自跑运行期，不跑被验方脚本）
- 仪器 19 条检查 / 1 支（`_tmp/verify-mem18/instr.mjs`，**50 行**／7711 B／sha256_16 `8fd179c6bd80c02f`）；正常模式 `rc=0 checks=19 fails=0`。8 道拒收分支**全部真抛**且断言消息含对应资产行号：A 第三端→`L278`、串端→`不许互换`、混 τ→`L273`、量值已载→`L725`；B 跨模块表→`跨模块的表`、新边→`不得申报成跨模块输入边`、加格子→`总览矩阵不为内部通路加格子`、不登记→`必须登记`。合法载荷（小端/大端、内部通路全套）**不抛**。
- 另核：7 个「原样」常量归一化（剥 markdown/标点/空白）后**逐字落在资产整行** 143/145/147/148/277/278/279（`C1` 未命中=无）。

## 2 · 锚回主表（**不通过**，原文与行号如下）
主表 `app/reports/design-code-pending-master.md`（124 行，sha256_16 `007eb068a557e008`）MEM 片 21 条（P 5／N 16）实文：`L266~L272︱P｜检索概率 sigmoid 公式`、`L280~L290︱N｜四种触发条件…`、`L145·L476~L477·L725~L727︱N｜核心记忆表 ≤5 条`…（无 `§4.3` 节号、无「噪声 s 两端」、无「内部通路」字样）。
- A：L277–L279 与 21 条区间**交集 0**（最近为 L266~L272／L280~L290，均不含 277–279）⇒ 锚不上主表任何一条。
- B：L143–L148 仅与 `L145·…︱N｜核心记忆表 ≤5 条` 交于 **L145 单行**；该条目缺什么＝「核心记忆表 ≤5 条」，B 落的是「归属／边／格子／读登记」⇒ **主题不同，不构成锚**。
- 被验方 `impl-miss-mem18.md:94–96` 自己把「是否算主表一条」列为 **O-A 未决**（交所有者裁）——与本件读数一致；本件按简报判据如实记**不通过**，不替所有者扩口径。

## 3 · 未新增写入口（通过）／未放宽（通过）
- 自解析 `app/src/adapters/ui-api.ts:112` 的 `WRITE_ACTIONS` ⇒ **5 条**（`POST /init/archive|compile|confirm|restart|/turn`）；负控制 `--nc4` 造第 6 条 ⇒ 仪器 `rc=1`（检查有效）。
- 两新源件与产物**零 import／零写调用**（`writeFile|appendFile|mkdir|spawn|execSync|process.env` 命中 0）。
- 未放宽：`check-code-health.mjs` 文件 mtime 2026-10-13（**不在**本单窗口 05:38–05:40Z），`MAX_FILE_LINES = 400`／`WRITE_ACTIONS_EXPECTED = 5` 原文在；我自跑该件 ⇒ 六项全 PASS、`① 越线=[]`／`⑥ 条数=5`（负控制 7 条全「有效」）。`index.ts`＝**395 行 ≤ 400**。本单窗口（05:37:30–05:41:00Z）内 `app/src`＋`app/selfcheck` 共 **5 件**：2 新品＋`memory/index.ts`＋`check-miss-mem18.mjs`（新机检）＋`core/numeric/eight-steps.ts`（属**并行单**，不在本单写域）⇒ **既有检查件/阈值零改动**；`ui-api.ts`（10-16T15:09Z）未被本单碰。

## 4 · 负控制（4 条，全部真报错 rc=1；正控制 rc=0）
| # | 造错方式（只写 `_tmp/verify-mem18/nc/` 副本或内存串） | 红在哪 | rc |
|---|---|---|---|
| NC1 | 删产物里 `magnitudeStated` 守卫 | `R-A4 … NO-THROW` | **1** |
| NC2 | 删产物里 `addsMatrixCell` 守卫 | `R-B3 … NO-THROW` | **1** |
| NC3 | 资产 L279 `更像人`→`更像机器`（内存） | `C1 … 未命中=279` | **1** |
| NC4 | `WRITE_ACTIONS` 追加第 6 条（内存） | `W1 … 条数=6` | **1** |
（仪器首版 H3 断言写成 `writesExpected = 5` 而实文件是 `WRITE_ACTIONS_EXPECTED = 5` ⇒ 假红一次，已改口径后转绿；如实记。）

## 5 · 指纹（全部当场自算：字节／整行数／sha256_16／mtime）
| 文件 | 字节 | 行 | sha256_16 | mtime |
|---|---|---|---|---|
| `app/src/core/memory/retrieval-noise-ends.ts` | 3465 | 60 | `687c239030b36d32` | 05:38:30Z |
| `app/src/core/memory/internal-path-not-cross-edge.ts` | 3764 | 60 | `1ffd81be438b70cf` | 05:38:36Z |
| `app/src/core/memory/index.ts` | 14237 | 395 | `94842379c2e3437c` | 05:39:12Z |
| `app/selfcheck/check-miss-mem18.mjs` | 5028 | 51 | `26e0e22fb85d3c7a` | 05:38:46Z |
| `app/reports/impl-miss-mem18.md` | 10854 | 102 | `0ca22eeb6794091e` | 05:39:49Z |
| `app/dist/core/memory/{retrieval-noise-ends,internal-path-not-cross-edge}.js` | 2928/3238 | 43/47 | `9b98e52dd2b1bc60`/`d58f54ec7664f942` | 05:40:26Z（**晚于**源） |
| `app/src/adapters/ui-api.ts`（未碰） | 24861 | 359 | `a6e4c0cedd793729` | 10-16T15:09Z |
| `app/reports/design-code-pending-master.md`（主表） | 49894 | 124 | `007eb068a557e008` | 04:28Z |
与被验方自陈对照：源件/机检/index 的**字节＋sha256_16 四项全对**（`impl-miss-mem18.md:26–31`）；行数口径一致（60/60/395/51）。

## 6 · 命令与退出码（cwd＝工作区根；`$n`＝`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`）
| # | 命令 | rc | 尾部 |
|---|---|---|---|
| 1 | `$n _tmp/verify-mem18/instr.mjs` | **0** | `"checks": 19, "fails": 0` / `SUMMARY checks=19 fails=0` |
| 2–5 | `…instr.mjs --nc1|--nc2|--nc3|--nc4` | **各 1** | 见 §4（`FAIL-LIST` 各 1 条，命中预期项） |
| 6 | `$n app/selfcheck/check-miss-mem18.mjs`（只记读数，不作判据） | **0** | `断言 5 条 · 负控制 2 条 · FAIL 0 · 全过` |
| 7 | `$n app/selfcheck/check-code-health.mjs` | **0** | `①…越线=[]`；`⑥ 条数=5;期望=5`；负控制 7 条全「有效」 |
| 8 | `$n app/selfcheck/check-all.mjs --filter miss-mem18` | **0** | `{"total":170,"passed":1,"failed":0,"skipped":169,"exit":0}` |
| 9 | `$n app/selfcheck/check-dist-sync.mjs` | **0** | `源 .ts=368;dist .js=368` / `PASS —— 一一对应=true` |

## 7 · 报告指纹
- 台账（仪器 sha／正负控制退出码／全部读数）：`_tmp/verify-mem18/LEDGER.txt`；负控制副本在 `_tmp/verify-mem18/nc/`（仅我写域）。
- 本件路径 `app/reports/verify-mem18.md`。以下为本行写入前的落盘自算值，本行加入后必然变动 ⇒ **以复算为准**（自查不可闭合）：
  复算命令＝`$n -e "const{readFileSync}=require('fs'),{createHash}=require('crypto');const b=readFileSync('app/reports/verify-mem18.md');console.log(b.length+'B '+createHash('sha256').update(b).digest('hex'))"`
