# task-reg-runR —— 入账本轮＋刷新债务表（run `run-mvbxt15p-lfh4`）

- 单号：`reg-runR`｜角色：档案官｜**只入账、只追加、只登记指针、不搬正文**｜依据 `R-007`＋`R-012`＋`R-014`＋`R-015`＋`R-031`｜**未命中凭据类内容**。
- 时钟：本会话 `date` 实测＝`Sat Oct 17 13:14:06 2026`。
- 范围：`team/theory-ledger.md`（`T-426`）／`team/write-log.md`（`B-460`）／`app/reports/debt-ledger.md`（§13）／`team/INDEX.md`（§2 机器段）；改前备份 `_tmp/reg-runR/bak/**`。

## 一、本轮被入账件（当场复算 `stat -c%s`／`wc -l`／`sha256sum` 前 16 位）

| 件 | 字节／行／sha16 |
|---|---|
| `app/reports/rebuild-gate19.md` | 2896／33／`70db5f6a566e0872`（与前置申报逐位一致） |
| `impl-miss-init14.md` ＋ `check-miss-init14.mjs` | 9799／119／`5af8dfd98f46c5f0` ＋ 12321／193／`4cd0753d1d8df714` |
| `impl-miss-mem15.md` ＋ `check-miss-mem15.mjs` | 12646／107／`e971dc606ca8eb44` ＋ 6614／60／`03efbb4977efbb6c` |
| `impl-miss-world16.md` ＋ `check-miss-world16.mjs` | 6768／99／`e8c6d60e8f046367` ＋ 7477／124／`579e0a97ab9ed534` |
| `impl-miss-safety13.md` ＋ `check-miss-safety13.mjs` | 12508／76／`272e2ebb523ba802` ＋ 12451／131／`d003da46dbaacc4b` |
| `impl-partial-1.md` ＋ `check-partial-1.mjs` | 7559／66／`6f5dc3ddf0e4a63c` ＋ 4603／67／`c747c70fd42cbb61` |

结论（转登，本单未复跑其检件）：重建第十九道 `tsc` 退出 0；总闸 `total=157 passed=134 failed=0 skipped=23 exit=0`；八件单跑全 `exit 0`。未见四组与 C 类首条**无独立核验件 ⇒ 不下通过结论**。

## 二、本单自跑读数（均在最终改动之后）

| 命令 | 退出码 | 末行 |
|---|---|---|
| `"$n" app/selfcheck/check-ts-refs.mjs`（无参数直跑） | **0** | `读数：引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0` |
| `"$n" team/tools/ledger-index.mjs --check`（前置） | **0** | `CHECK only（未写盘）`；`ledgerHeadings=593 rows=593`（T 组 423） |
| `"$n" team/tools/ledger-index.mjs`（写盘） | **0** | `WROTE team/INDEX.md bytes=197692` |
| `"$n" team/tools/ledger-index.mjs --check`（后置） | **0** | `CHECK only（未写盘）；写盘后段内容不变（已幂等）` |
| `test -s app/reports/task-reg-runR.md` | **0** | `ARTIFACT_OK` |

- 写入口只读复算：`app/src/adapters/ui-api.ts`:112 `WRITE_ACTIONS` 内 `'POST …'` 实读 **5** 条（`/init/archive`／`/init/compile`／`/init/confirm`／`/init/restart`／`/turn`）⇒ **仍恰 5、未新增写入口**。
- `INDEX` 标记外新旧逐行比对：`MARKER_OUTSIDE_IDENTICAL`（只替换 `<!-- LEDGER-INDEX:BEGIN/END -->` 之间整段）。
- 前缀完整性（`cmp -n` 改前字节数）：台账 `LEDGER_PREFIX_INTACT`／写日志 `WRITELOG_PREFIX_INTACT`／债务表 `DEBT_PREFIX_INTACT`。

## 三、改动（只追加；改前 → 改后 字节／行／sha16）

| 件 | 改前 → 改后 |
|---|---|
| `team/theory-ledger.md` | 1403036／7833／`0497edb2de0bd3e8` → 1410128／7848／`42bd53aca80c8389` |
| `team/write-log.md` | 1082364／785／`e492d6506be206c3` → 1088231／786／`fcc2e46f885d04be` |
| `team/INDEX.md` | 197254／840／`507b1557109ef61b` → 197692／841／`2faf77b62c6a0981` |
| `app/reports/debt-ledger.md` | 36472／357／`40d5869c18cce0ed` → 39123／393／`9304a539946a5f15` |

## 四、债务表新读数（§13）

未核件 **0 份**／账面 **599 条**／未判通过 **28 份**（单列，不并入 599）／本轮**新增债务 0 条**；实质变化 **0 条**。未见四组 4 份＋C 类首条 1 份**不按债务计**，另单列「未经独立复核／待所有者认账」。

## 五、残留（照登，不代裁）

1. 未见四组**无独立核验件**、接线层未闭；C 类首条选条口径由执行单自定（`R-031`）⇒ 待所有者认账。
2. 件内并存不同 `.ts` 件数读数（安全十三 `335`／第十九道 `342`），归属**未载**。
3. **跳过 23 项 ≠ 通过**；未判通过 28 份、C 组 12 件逐件三态、行动表 23 行、未处置 15 行（推演）**本轮全部未变**。
4. 本单**未跑总闸**（会重写 `citation-audit.md`，非本单写域）；未改 `app/src/**` ⇒ 无构建义务。
