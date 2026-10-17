# reanchor-rule：立规「资产加行必重锚」＋机检（档案官自办，2026-10-16）

**性质**：团队纪律条 ＋ 只读机检器件；**不是产品规格**。档案官只有检索权与建议权，**解释权在所有者**。
**写域**：本单只写 `team/spec-datum-discipline.md`（追加 §7）／`app/selfcheck/check-reanchor.mjs`（新建）／本报告／`_tmp/reanchor-rule/**`；**账本由 `reg-runG` 单写**，本单不写账。

## 1 · 规矩（落点：`team/spec-datum-discipline.md` L80）

`team/spec-datum-discipline.md` L80：「## 7 · 规矩五：资产加行必重锚」

**任何给资产件新增行的操作（含向件末追加标注块）必须同步做三件**：
1. **重锚**所有指向该件的「文件:行号」引用——标注行号按**改后**行号逐条复算；
2. 更新检件的 **`TARGETS`／`HASHES`** 两份声明；
3. 交付前跑 `app/selfcheck/check-reanchor.mjs` 与 `app/selfcheck/check-citations.mjs`，读数随报告附上。

**依据（事实照登，来源＝本单实测）**：`fix-varclass` 给 `参数清单.md` 件末追加标注块 ⇒ 行号下移（原 316／967／971 → 340／991／995），标注引文未重锚 ⇒
`check-time-sweep.mjs` 第 ④ 条判红（判据 **7/8** 通过，异常＝`参数清单.md` 三行）；并行单 `reanchor` 修锚后 **8/8** 通过（本单复跑确认）。

## 2 · 机检器件：`app/selfcheck/check-reanchor.mjs`

- 纯函数 `app/selfcheck/check-reanchor.mjs` L35：「export function audit({ texts, targets, hashes, header })」——被检数据直接喂入，负控制不需真文件。
- 判据（只读**检件声明**＋**当前资产**，不读任何申报）：
  1. **`TARGETS`**：每个行号在件内**恰有一条** ``- `文件` L<n>：…`` 标注，且标注引文是该行**当前原文**的前缀（对不上 ⇒ 行号已漂未重锚）；件内另有不在表内的行号 ⇒ 报「多余标注」。
  2. **`HASHES`**：声明值 ＝ **剥掉件末标注块后正文**的 sha256（块头字面量取检件 `const HEADER`）。不等 ⇒ 正文被改（不是加行）或哈希未随件更新。
  3. 两表文件键集合一致。
- 扫描范围：`app/selfcheck/*.mjs` 里形如 `const TARGETS = { '文件': [行号…] }`／`const HASHES = { '文件': 'sha256' }` 的**对象字面量声明**。
- 用法：`"$n" app/selfcheck/check-reanchor.mjs <工作区根>`；退出码 0＝一致 · 1＝有件不一致 · 2＝无声明。

## 3 · 读数（本单实测，逐条带命令）

| # | 命令 | 退出码 | 读数 |
|---|---|---|---|
| 1 | `"$n" app/selfcheck/check-reanchor.mjs <根>` | 0 | 检件=1；**不一致检件=0**；不一致资产=0；负控制 PASS |
| 2 | `"$n" _tmp/reanchor-rule/replay-prefix.mjs <根>` | 0 | 红态回放：不一致=**3** 处（`参数清单.md` L316／L967／L971） |
| 3 | `"$n" app/selfcheck/check-time-sweep.mjs` | 0 | 判据=**8/8** 通过；冲突行=129；文件=26 |
| 4 | `"$n" app/selfcheck/check-citations.mjs .` | 0 | total=1516 exact=1010 lineoff=190 textmismatch=0 undecided=316（本单末次复跑快照；总数随并行单写入漂移，本件只占 1 条且**逐字命中**） |
| 5 | `"$n" app/selfcheck/check-all.mjs --filter check-reanchor` | 0 | `{"total":120,"passed":1,"failed":0,"skipped":119,"exit":0}`（总闸已自动收编本器，无需改 `check-all.mjs`） |

**初跑不一致件数＝0**：本器首跑时红态**已被并行单修锚回绿**，故当时无不一致件；红态由 **#2 回放**复现（回退 `TARGETS` 与标注行号到 316／967／971 ⇒ 本器报 3 处），证明本器**确实抓得到当初那条红**。

**负控制（≥2，全部真报错）**：① 正文首行后插一行 ⇒ 行号漂移必报；② 改声明哈希末位 ⇒ 必报；③ 抹掉一条标注 ⇒ 必报「标注数=0」。三条同时不通过 ⇒ 本器自判 FAIL（见 #1 的 PASS 行）。

## 4 · 已知边界（照登，不得当作已通过）

- 只认**对象字面量**声明；数组形态的 `TARGETS`（如 `app/verify/apply-parse-guards.mjs`）**不在**本判据内（未载其口径）。
- `HASHES` 口径依赖检件 `const HEADER` 字面量：检件若改块头写法，本器退化为「整件哈希」比较，可能**误报**。
- 引文比对是**前缀**比对（口径同 `check-time-sweep.mjs` 第 ④ 条），非全行等值；引文含省略号 `…` 时按截断前缀比。
- 本器只覆盖「检件声明 ↔ 资产」这一层；报告里的引用归 `check-citations.mjs` 管（其 D1–D5 边界见 `team/spec-datum-discipline.md` §6）。
- 本器只**报**不**改**；读数只作**交付前置条件**，不作「无错」证明。
- **复用口径**：纯函数可被 `_tmp/reanchor-rule/replay-prefix.mjs` 以 lib 模式（`CHECK_REANCHOR_LIB=1` + 动态 import）调用；`check-all.mjs` 同进程 import 时**照常跑主流程**（实测 #5）。

## 5 · 不做（边界）

- 不改资产正文、不改检件（`check-time-sweep.mjs` 的 `TARGETS` 由 `reanchor` 单改）、不动 `WRITE_ACTIONS`（仍恰 5 条，本单未碰源码）、不写账本、不自建 dist。
- **判据未放宽**：红只能靠对齐事实变绿；本器没有「白名单」「忽略清单」。
- **本单体量（照登）**：机检件 `app/selfcheck/check-reanchor.mjs`＝**94 行**（含 10 行判据注释，**超过 60 行限**——如需压行请所有者裁）；回放脚本 `_tmp/reanchor-rule/replay-prefix.mjs`＝19 行；规矩 §7 追加在 `team/spec-datum-discipline.md` 末节（9 行）。

---
**引用纪律**：本报告的「文件:行号」引用已过 `app/selfcheck/check-citations.mjs`（读数见 §3 #4，本件未进 HOTSPOTS）。
