# task-reg-runS —— 入账本轮＋刷新债务表（档案官）

状态：已完成（骨架先落盘、后填；定稿于最终改动之后）。

## 一、范围与三步
- 写域：`team/theory-ledger.md`、`team/write-log.md`、`team/INDEX.md`、`app/reports/debt-ledger.md`、`app/reports/task-reg-runS.md`、`_tmp/reg-runS/**`。owner-return-brief 本单未动（任务未列）。
- 被入账件均系他单产出：只登记指针与指纹、不搬正文、不改其文件一字。
- 时钟 `date` 实测 `Sat Oct 17 13:20:19 2026`；三步：读盘（台账末号 `T-426`：7835 行／write-log 末号 `B-460`：786 行）→ 写入 → 回读复算；五件改前备份先落 `_tmp/reg-runS/bak/**`。

## 二、登记指针（本单当场复算；证据等级＝查到）
| 件 | 字节 | 行 | sha256 前 16 |
|---|---|---|---|
| `impl-miss-init15.md`／`check-miss-init15.mjs` | 10283／13561 | 125／203 | `31983ee985499cee`／`75c77ff0450b1d2b` |
| `impl-miss-mem16.md`／`check-miss-mem16.mjs` | 13552／6774 | 117／60 | `3c5a0216a28fc0e7`／`a14b075e639d5e95` |
| `impl-miss-world17.md`／`check-miss-world17.mjs` | 8470／7534 | 101／125 | `d564e745704b5d9b`／`4ece212a5f364f6d` |
| `impl-miss-safety14.md`／`check-miss-safety14.mjs` | 13568／12962 | 79／135 | `0ca5151d825b5628`／`6595b8c6663e0e98` |
| `impl-partial-2.md`／`check-partial-2.mjs` | 7839／5289 | 68／74 | `c4826ca080110b8f`／`1145960325e0f607` |
| `rebuild-gate20.md` | 3164 | 33 | `b385e129d5aa2e2f`（与前置交接逐位一致） |

- 四组＋C 类第 2 条**均无独立核验件** ⇒ 不加「通过」结论；逐件断言数／负控制数＝**未载**（未逐件读断言行，避免通读）。

## 三、债务表刷新（`app/reports/debt-ledger.md` 只追加 §14，标题落 395 行）
- 未核实现件 **0 份**／账面 **599 条**／未判通过 **28 份**（单列、不并入 599）／本轮新增债务 **0 条**、实质变化 **0 条**。
- 未见四组 4 份＋C 类第 2 条 1 份**不按债务计**，另单列「未经独立复核／待所有者认账」。
- `cmp -n 39123`（改前长度）⇒ `PREFIX-INTACT=YES`。

## 四、INDEX §2 幂等（`team/tools/ledger-index.mjs` 三步，均 `exit 0`）
| 步 | 末行 |
|---|---|
| `--check` | `CHECK only（未写盘）；写盘后段内容会变化` |
| 写盘 | `WROTE team/INDEX.md bytes=198012` |
| `--check` | `CHECK only（未写盘）；写盘后段内容不变（已幂等）` |
- 读数三次一致：`ledgerHeadings=594 rows=594`（T 组 **424**）、`BLOCK lines=647 chars=53888`。
- 只替换 `LEDGER-INDEX:BEGIN/END`（163／809 行）标记间整段；标记前头部与标记后尾部 `cmp` 逐字节相同（`HEAD_IDENTICAL`／`TAIL_IDENTICAL`）。

## 五、本单自跑读数（非转抄，均在最终改动之后）
- `node app/selfcheck/check-ts-refs.mjs`（无参数直跑）⇒ `exit 0`，末行 `读数：引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0`。
- `app/src/adapters/ui-api.ts`:112 `WRITE_ACTIONS` 内 `'POST …'` 实读 **5** 条 ⇒ **无新增写入口**。
- `test -s app/reports/task-reg-runS.md` ⇒ `ARTIFACT_OK`、`exit 0`。
- 未跑总闸（`check-all` 会重写 `citation-audit.md`，非本单写域）；总闸读数一律**转登** `rebuild-gate20`（`162／139／0／23 exit=0`；证据等级＝**未载我方复跑**）。

## 六、边界与残留（照登，不代裁）
- 边界：只入账、只追加；未改被登记件一字；未改 `app/src/**`／`app/verify/**`／`app/selfcheck/**`／`app/data/**`／`app/dist/**`；未自建 `dist`；未改 `app/src/**` ⇒ 无构建义务；未碰他单写域；**未命中凭据类内容**。
- 残留：① 未见四组无独立核验件、接线层未闭、逐件断言数未载；② C 类第 2 条选条口径由执行单自定（`R-031`）待所有者认账；③ 总闸 `+5／+5` 增量归属未核；④ **跳过 23 项 ≠ 通过**；⑤ 未判通过 28 份、C 组 12 件逐件三态、行动表 23 行、未处置 15 行（本方减法推演）本轮全部未变、照登、由所有者裁；⑥ 待所有者条目仍全部未拍；⑦ 账本一改行号即漂，引用前复算指纹与行号。
