# task-reg-runQ —— 入账本轮 ＋ 刷新债务表 ＋ 债务表含补核逐份状态（档案官自跑）
日期：2026-10-17｜单号 `reg-runQ`｜run `run-mvbxie2b-y2v4`｜角色：档案官（团队唯一旧资产入口与台账维护者）
口径：**只入账、只追加、只登记指针**；被登记件一字未改；证据等级逐条标注（查到／未载／未转述）。

## 一、登记指针（本单当场复算 `stat -c%s`／`wc -l`／`sha256sum` 前 16 位）

| 件 | 字节 | 行 | sha16 |
|---|---|---|---|
| `app/reports/impl-miss-init13.md` | 8887 | 120 | `f489c6e50729c144` |
| `app/selfcheck/check-miss-init13.mjs` | 10866 | 181 | `26ca11f9df0d6a48` |
| `app/reports/impl-miss-safety12.md` | 14261 | 79 | `a02f838e81670014` |
| `app/selfcheck/check-miss-safety12.mjs` | 14177 | 148 | `62a02e0af2639034` |
| `app/reports/impl-miss-diary7.md` | 9698 | 90 | `82f62d92da0a3a8a` |
| `app/selfcheck/check-miss-diary7.mjs` | 8997 | 163 | `1624224c0cb28ed4` |
| `app/reports/impl-miss-mem14.md` | 13197 | 122 | `8c9c8a52b17f7703` |
| `app/selfcheck/check-miss-mem14.mjs` | 5745 | 54 | `fc02fcd459a5b941` |
| `app/reports/impl-miss-world15.md` | 6457 | 88 | `f15941d3f7a92b55` |
| `app/selfcheck/check-miss-world15.mjs` | 7214 | 113 | `d267327ffcabefe0` |
| `app/reports/rebuild-gate18.md` | 2701 | 33 | `d854dd9f612c025e` |

未见五组的自陈读数与第十八道单跑读数**一律转登**（证据等级＝**未载我方复跑**）；五组**均无独立核验件** ⇒ 本单不下通过结论。

## 二、本单自跑读数（均在最终改动之后；证据等级＝查到）

| # | 命令（逐字） | 退出码 | 读数（末行原文摘要） |
|---|---|---|---|
| 1 | `node app/selfcheck/check-ts-refs.mjs` | **0** | `读数：引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0` |
| 2 | `node app/selfcheck/check-source-newer-than-dist.mjs` | **0** | `[src-newer] 源 .ts=332；stale=0；missing=0` ／ `PASS` |
| 3 | `node team/tools/ledger-index.mjs --check`（写盘前） | **0** | `ledgerHeadings=592 rows=592 … T=422` ／ `写盘后段内容会变化` |
| 4 | `node team/tools/ledger-index.mjs`（写盘） | **0** | `WROTE team/INDEX.md bytes=197254` |
| 5 | `node team/tools/ledger-index.mjs --check`（写盘后） | **0** | `写盘后段内容不变（已幂等）` |
| 6 | 写入口只读复算（`ui-api.ts`:112） | — | `WRITE_ACTIONS` 内 `'POST …'` 实读 **5** 条 ⇒ **仍恰 5** |

`check-ts-refs.mjs` **须无参数直跑**；传目录参数会 `EISDIR` 崩（历批已踩，沿用）。

## 三、四件改动 ＋ 一件新增（改前均备份 `_tmp/reg-runQ/bak/**`）

| 件 | 动作 | 改前（字节／行／sha16） | 改后 |
|---|---|---|---|
| `team/theory-ledger.md` | 追加 `T-425`（标题落第 7821 行） | 1395532／7819／`ab05f1c35c665f4d` | 1403036／7833／`0497edb2de0bd3e8`（`cmp -n 1395532` ⇒ `PREFIX-INTACT=YES`） |
| `team/write-log.md` | 追加 `B-459` | 1076233／784／`3a326dfab60de086` | 1082364／785／`e492d6506be206c3`（`PREFIX-INTACT=YES`） |
| `team/INDEX.md` | §2 机器段重建（三步全 0，末次「段内容不变（已幂等）」） | 196846／839／`2be21503f2638c99` | 197254／840／`507b1557109ef61b` |
| `app/reports/debt-ledger.md` | 追加 §12 | 32608／317／`b27b12cbd1bd713e` | 36472／357／`40d5869c18cce0ed`（`PREFIX-INTACT=YES`） |
| `app/reports/owner-return-brief.md` | 只替换档案官自有块（页首刷新行／§一 97–99／§二 批注／§三 本轮读数） | 75290／203／`335710731cbd890a` | 79529／215／`a34501435a2cac57` |

## 四、边界与残留（照登，不代裁）

- **边界**：未改被登记件一字；未改 `app/src/**`／`app/dist/**`／`app/data/**`／`app/selfcheck/**`；**未自建 `dist`**；**未跑总闸**（会重写 `citation-audit.md`，非本单写域）；未改源 ⇒ **无构建义务**；**未命中凭据类内容**。
- **残留**：① 未见五组无独立核验件、接线层未闭；② 五组件内并存多处中途读数，归属未判（未载）；③ 跳过 23 项 ≠ 通过；④ 未判通过 28 份单列、C 组 12 件逐件态未载、行动表 23 行未刷；⑤ 待所有者条目仍全部未拍。
- **证据合约**：`test -s app/reports/task-reg-runQ.md` ⇒ `ARTIFACT_OK`、`exit 0`（最终写入后自跑）。
