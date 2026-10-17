# task-reg-runO · 入账本轮＋刷新债务表（`reg-runO`）

**角色**：档案官（团队唯一旧资产入口与台账维护者）｜**只入账、只追加、只登记指针、不搬正文**｜run `run-mvbwqo5a-tw9q`
取数时刻：2026-10-17 12:44:47（本地 `date` 实测 `Sat Oct 17 12:44:47 2026`）

## 一、取数时点与写前指纹（改前，均先备份 `_tmp/reg-runO/bak/**`）

| 文件 | 改前字节 | 改前行数 | 改前 sha256(前16) |
|---|---|---|---|
| `team/theory-ledger.md` | 1380054 | 7787 | `9759dac70e5b887e` |
| `team/write-log.md` | 1062982 | 782 | `2514b6df1687a83a` |
| `team/INDEX.md` | 195954 | 837 | `fe27ee7c4945302c` |
| `app/reports/debt-ledger.md` | 23181 | 230 | `3253e27932468a22` |
| `app/reports/owner-return-brief.md` | 65802 | 171 | `90ed7ee2a1faaf0f` |

读盘：台账末号＝`T-422`（属他单 `reg-runN`）／write-log 末号＝`B-456`；本单新号＝`T-423`、`B-457`（读数＋1，不并号）。

## 二、本轮登记件（本单只读复算 `stat`／`wc -l`／`sha256sum`，未改其一字）

格式＝字节／行／sha256(前16)：`fix-tsref2.md` **1858／28／`511e84ca9324c31c`**；`impl-miss-init11.md` **7455／98／`432122a59a4a1195`**；`impl-miss-mem12.md` **11457／113／`41348cad3318185c`**；`impl-miss-world13.md` **4262／59／`481fc7a1048894f5`**；`impl-miss-safety10.md` **14737／77／`aefe87d4726c90c7`**；`rebuild-gate16.md` **2675／57／`bbd6cbe6b1625132`**。

- `rebuild-gate16.md` 指纹与前置交付申报（2675 B／57 行／`bbd6cbe6b1625132`）**逐位相同**。
- 本轮新源 10 件＋索引纯追加 3 件（指针见台账 `T-423` §④）；四组检件 `check-miss-{init11,mem12,world13,safety10}.mjs`。

## 三、本单自跑读数（均在最终改动之后；非转抄）

1. `check-ts-refs.mjs` ⇒ 末行原文 `读数：引用 9 条｜HIT 2｜DRIFT 0｜FAIL 0｜BARE 5｜AMBIG 2`、`TSREFS_EXIT=0`；DRIFT 行消失、改为 `HIT team/spec-ui-answers.md:68 → app/src/adapters/ui-api-mobile.ts:216「civBox」 — 该行含符号`；只读核对 `sed -n '216p'` ＝`var civBox = document.getElementById('env_civ');` ⇒ **DRIFT 1→0 成立**。
2. `team/tools/ledger-index.mjs` 三步：`--check` ⇒ `CHECK1_EXIT=0`（`ledgerHeadings=589 rows=589`，`T=419`）；写盘 ⇒ `WRITE_EXIT=0`、`WROTE team/INDEX.md bytes=196402`、`ledgerHeadings=590 rows=590`（`T=420`）；再 `--check` ⇒ `CHECK2_EXIT=0`、同 `STAT`、同 `BLOCK lines=643 chars=53065` ⇒ **幂等成立**。
3. `team/INDEX.md` 标记外不变：标记前 163 行 `cmp` 同（`PRE_INTACT=YES`）、标记后 34 行 `diff` 空（`SUF_INTACT=YES`）。
4. 写入口只读复算：`app/src/adapters/ui-api.ts`:112 `WRITE_ACTIONS` 实读 **5**（`POST /init/archive`／`/init/compile`／`/init/confirm`／`/init/restart`／`/turn`）⇒ **仍恰 5 条、无新增写入口**。
5. 证据合约：`test -s app/reports/task-reg-runO.md` ⇒ `ARTIFACT_OK`、`exit 0`。

## 四、修改清单（只入账、只追加）

| 文件 | 改后字节 | 改后行 | 改后 sha256(前16) | 追加内容 |
|---|---|---|---|---|
| `team/theory-ledger.md` | 1388612 | 7803 | `193d97f8d35db695` | 整条 `T-423`（标题落第 **7789** 行）；`cmp -n 1380054` ⇒ `PREFIX-INTACT=YES` |
| `team/write-log.md` | 1069630 | 783 | `b398fa477e893bc6` | 行 `B-457`（写后回读命中 1 次）；前 1062982 字节 sha＝`2514b6df1687a83a`（＝改前） |
| `team/INDEX.md` | 196402 | 838 | `c49f12831573e3cf` | §2 机器段整段重建（标记内），标记外零改动 |
| `app/reports/debt-ledger.md` | 28190 | 274 | `797b3062ecf461e2` | 只追加 §10（`cmp -n 23181` 前缀同） |
| `app/reports/owner-return-brief.md` | 71213 | 189 | `f39907e0f8966095` | 只换档案官自有块：页首刷新行＋§一 第 **86–92** 行（计数 85→92，实读 rows=92 连续）＋§二 批注＋§三 自跑读数，旧段只加「上一版」前缀 |
| `app/reports/task-reg-runO.md` | — | — | 本文件 | 新增（先落骨架、后填） |
| `_tmp/reg-runO/**` | — | — | — | 五件改前备份 `bak/**`＋`ts-refs.log`／`index1-3.log`／`index.pre`／`t423.md`／`b457.md`／`sec10.md` |

## 五、边界与残留

- **边界**：未改六件被登记件一字；未改 `app/src/**`／`app/dist/**`／`app/data/**`／`app/selfcheck/**`／`app/verify/**`（故**无构建义务**）；**未自建 `dist`**；**未跑总闸**（`check-all` 会重写 `app/reports/citation-audit.md`，非本单写域）；未碰他单写域；**未命中凭据类内容**。
- **债务表新读数（`debt-ledger.md` §10）**：未核件 **0 份**｜账面 **599 条**｜未判通过 **28 份**（不通过 1＋部分通过 27，**仍单列**）｜**本轮不新增债务条数**｜**唯一实质变化＝`check-ts-refs` DRIFT 1→0 销账**｜未见四组 4 份**未经独立复核**另单列（不并入 599）。
- **残留（照登，不代裁）**：① 未见四组无独立核验件、接线层未核；② `BARE 5`／`AMBIG 2` 仍在；③ 跳过 **23 项 ≠ 通过**；④ 未判通过 28 份／C 组 12 件逐件三态未载／行动表 23 行未刷／未处置 15 行系推演；⑤ 四组只落结构、数值未取；⑥ 待所有者条目仍全部未拍；⑦ 账本一改行号即漂，引用前复算指纹与行号。
