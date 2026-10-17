# task-reg-runC · 入账本轮 ＋ 刷新一页

单号 `reg-runC`｜run `run-mvazl5gy-m77r`｜角色＝档案官（团队唯一旧资产入口与台账维护者）｜2026-10-16 21:2x｜依据 `R-007`＋`R-012`＋`R-014`＋`R-015`＋`R-031`。
本件先落骨架、后填；**只入账、只追加、只登记指针**。

## 1 · 边界（本单做了什么、没做什么）
- 写入仅限本单写域：`team/theory-ledger.md`／`team/write-log.md`／`team/INDEX.md`／`app/reports/owner-return-brief.md`／本件／`_tmp/reg-runC/**`。
- **未改被入账十二件一字**（只读复算 `stat -c%s`／`wc -l`／`sha256sum`）；未改工作区根任何资产正文一字；未改 `app/src/**`／`app/verify/**`／`app/selfcheck/**`／`app/data/**`／`app/dist/**`；**未自建 `dist`**；**未新增写入口**；**未放宽判据**；数值口径＝乙（区间＋依据），本单未引入任何点值；**未命中凭据类行段**。

## 2 · 被入账物（指针与指纹；读数＝本单当场只读复算）
| 件 | 字节 | 行 | `sha256_16` |
|---|---|---|---|
| `app/reports/fix-cover.md` | 4838 | 41 | `da58aec00fad2370` |
| `app/reports/design-sliders.md` | 13717 | 102 | `10a0750525b41ef4` |
| `app/reports/cover-recheck.md` | 6248 | 44 | `800d787b14c623f6` |
| `app/reports/owner-preset-8.md`（读数时点 21:26:04） | 6106 | 54 | `5987fd906d34d3fd` |
| `app/reports/impl-miss-world7.md` | 16593 | 122 | `8c683daee257adbd` |
| `app/reports/impl-miss-mem7.md` | 15577 | 155 | `b989c3c1f4e0834c` |
| `app/reports/impl-miss-safety6.md` | 16351 | 94 | `a5f4153d2023898a` |
| `app/reports/impl-miss-init6.md` | 15375 | 112 | `ac5ecf928f6935e7` |
| `app/selfcheck/check-miss-world7.mjs` | 14941 | 250 | `726ad7f3849dc517` |
| `app/selfcheck/check-miss-mem7.mjs` | 9605 | 111 | `bb4357be421673a8` |
| `app/selfcheck/check-miss-safety6.mjs` | 17599 | 171 | `2d4edd403d57fa99` |
| `app/selfcheck/check-miss-init6.mjs` | 12436 | 205 | `98985fefc81e7124` |

## 3 · 核验（转登 ＋ 本单自算；两前置件指纹与交接自陈逐字相符）
- **覆盖重验＝部分通过**（`cover-recheck.md`，**独立件、不采用被验方自检**）：自抽 **20** 条 **相符 17／相冲 3／无法判定 0**；三处相冲＝#44 归「滑块」不成立 · #40 初始天气 w₀ 归「常量」相冲 · #31 表达六维归「基准」无档可落；`fix-cover` 订正的 20–22／24–27 **独立回查成立**；结构六行全对（14／21／16／4／2／3＝**60**、1..60 恰一次）；官方器 `exit 0`、负控制 3/3 真报错、被检件跑前跑后同指纹 ⇒ **只能判「结构覆盖成立、内容覆盖部分通过」**（`档→数未载`）。
- **重建＝全绿**（`rebuild-gate8.md`，**转登**）：`tsc` **0**／`check-dist-sync` **0**（**257/257/257** 一一对应=true）／`check-code-health` 单跑 **0**（6/6）／`check-turn-model` 单跑 **0**（9/9）／`check-all` **0**（`111／93／0／18`）；**两个易红件在 `skipList` 内故总闸不含它们**。
- **本单自算的独立旁证**：`rebuild-gate8` 的 SEAL **离线复算成立**——删 `SEAL` 整行后输入 **5343** B、sha256＝`94644001c2ba2df55e6edf4ff2f5f4d60bdc9a1043541c8600bdd809ef0cf776`（`_tmp/reg-runC/own-checks.sh` §A，仪器自写、不引用被入账方脚本）。
- **本轮四件（第十一批）无独立核验件**：`verify-miss-batch11.md` **不存在**（本单当场取证）⇒ 引用／数值／写入口三类判据**未经独立复核，本单不下通过结论**。

## 4 · 账本改动
- `team/theory-ledger.md`：**末尾追加 `T-409`**（标题落第 **7550** 行）＝读末号 `T-408`＋1；**纯追加、旧行一字未改**，1277089 B／7548 行 → **1286092 B／7569 行**，`PREFIX-INTACT=YES`。
- `team/write-log.md`：**末尾追加 `B-445`**（第 **765** 行）＝读末号 `B-444`＋1；979392 B／764 行 → **988879 B／765 行**，`PREFIX-INTACT=YES`；**写后回读该行**。
- `team/INDEX.md` §2 机器段：`ledger-index.mjs` 三步 `--check` → 写盘 → `--check`；末次**「段内容不变（已幂等）」、三 `exit` 全 0**；`ledgerHeadings=rows` 575 → **576**；标记外 `pre_intact=true`（96488 B）／`suf_intact=true`（4072 B）、两标记各恰 1；190399 B／823 行 → **190813 B／824 行**。
- `app/reports/owner-return-brief.md`：**只换档案官自有块**——页首「本页刷新」行＋§一「已干完」**新增第 35–38 件**（覆盖相冲订正＋重验／8 条待拍一页／第十一批四组／重建第八道，件数 34→**38**）＋§二新增 `reg-runC` 批注（**8 条待拍指针**）＋§三总闸读数改本单自跑值；16871 B／67 行 → **19817 B／73 行**／`910499afae5a9449`。

## 5 · 本单自跑读数与证据合约
- 总闸：`"$n" app/selfcheck/check-all.mjs` ⇒ `{"total":111,"passed":93,"failed":0,"skipped":18,"exit":0,"failures":[]}`、**exit 0**（与 `rebuild-gate8` 自跑同值）。
- 写入口：`app/src/adapters/ui-api.ts` **L100** `WRITE_ACTIONS` 实读 **5** ⇒ **仍恰 5 条**（该件 24885 B／`a1fe2f1ff525a6af`）。
- 引文：自写仪器逐字回查本单「`文件`:行号＋引文」＝ **`cases=11 fails=0`、exit 0**；**官方 `check-citations.mjs` 本单未跑**——它固定重写 `app/reports/citation-audit.md`（非本单写域），故读数**转登** `cover-recheck` 的镜像根自跑。
- 证据合约（于最终改动之后）：`test -s app/reports/task-reg-runC.md` ⇒ `ARTIFACT_OK`、**exit 0**。

## 6 · 残留（照登，不代裁）
① 三处相冲与「内容覆盖部分通过」只登记、不改 `fix-cover`／`design-sliders` 一字；② 第十一批四件**无独立核验件**（`未载`）；③ 8 条待拍**未并入 PO 序号**、其分母推荐＝**我方推演**；④ `owner-preset-8.md` 由产出方写，**指纹以 21:26:04 读数为准**；⑤ 检件超行数（250／111／171／205）与行数口径（`wc -l` ↔ `split('\n')`）待一次认账；⑥ 总闸**跳过 18 项 ≠ 通过**；⑦ 四件**接线层仍缺**，本单不采信任何「无损失／等价」措辞；⑧ 待所有者条目仍全部未拍（解释权在所有者）；⑨ 账本一改行号即漂，**引用前复算指纹与行号**。

## 7 · 三行回答
① 报告路径＝`app/reports/task-reg-runC.md`（本件不自指指纹；`sha256` 由复核方当场复算）。
② 台账末号＝`T-409`（`team/theory-ledger.md` 第 7566 行）／write-log 末号＝`B-445`（`team/write-log.md` 第 765 行）。
③ `INDEX` §2 幂等：`--check`／写盘／`--check` 三 `exit` 全 0、末次「段内容不变（已幂等）」（576/576）；一页「已干完」块**已刷新**（§一第 35–38 件含**覆盖重验结果**与**8 条待拍指针**＋§二批注＋§三总闸改本单自跑值）。
