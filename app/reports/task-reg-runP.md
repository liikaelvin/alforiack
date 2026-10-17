# task-reg-runP —— 入账本轮＋刷新债务表

任务：`reg-runP`（run `run-mvbx9pzy-v6ln`）｜档案官｜依据 `R-007`／`R-012`／`R-014`／`R-015`／`R-031`｜**只入账、只追加**｜**未命中凭据类内容**。
写域：`team/theory-ledger.md`、`team/write-log.md`、`team/INDEX.md`、`app/reports/debt-ledger.md`、`app/reports/owner-return-brief.md`、`app/reports/task-reg-runP.md`、`_tmp/reg-runP/**`。

## 一 · 被入账件（只登记指针，未改一字；本单当场复算）

| 件 | 字节 | 行 | sha256 前 16 |
|---|---|---|---|
| `app/reports/fix-bare2.md` | 3002 | 32 | `4155cac07a818c87` |
| `app/reports/impl-miss-init12.md` | 8593 | 114 | `f5be88e6427a9c98` |
| `app/selfcheck/check-miss-init12.mjs` | 11100 | 181 | `77388ec4c537eaee` |
| `app/reports/impl-miss-mem13.md` | 12944 | 123 | `b0562126140721f5` |
| `app/selfcheck/check-miss-mem13.mjs` | 5620 | 49 | `4eece7a5100fd4ca` |
| `app/reports/impl-miss-world14.md` | 6044 | 74 | `ebe41a711442a18d` |
| `app/selfcheck/check-miss-world14.mjs` | 6888 | 112 | `d022230bc814de71` |
| `app/reports/impl-miss-safety11.md` | 13962 | 79 | `7ef58cb0da0c05f3` |
| `app/selfcheck/check-miss-safety11.mjs` | 14874 | 151 | `af9ac75aed50b95f` |
| `app/reports/rebuild-gate17.md` | 2196 | 30 | `59e8b2ccd0f79c0a`（与前置申报逐位一致） |
| `team/spec-ui-answers.md`（被改件） | 12105 | 73 | `45c44d9839bb53ce` |

## 二 · 本单自跑读数（非转抄；均在最终改动之后）

1. **`BARE`／`AMBIG` 归零（查到）**：`"$n" app/selfcheck/check-ts-refs.mjs` ⇒ 末行原文
   `读数：引用 6 条｜HIT 6｜DRIFT 0｜FAIL 0｜BARE 0｜AMBIG 0`、`exit 0`（日志 `_tmp/reg-runP/tsrefs.log`）。
   **简报基线 `BARE 5／AMBIG 2` 与本读数 `0／0` 并存照登**；成因转登 `fix-bare2` 自陈（只改 7 行引用写法、文件仍 73 行、未改 `app/src/**`），**本单未逐处核字面 ⇒ 未载**。
2. **用法注意**：`check-ts-refs.mjs .`（传目录参数）⇒ `Error: EISDIR … readFileSync`、`exit 1`；须**无参数**直跑。属调用口径，非判据变化。
3. **`INDEX` §2 三步幂等**：`--check` ⇒ `exit 0`（`ledgerHeadings` 追加前 590）→ 写盘 `exit 0`（`bytes=196846`、`ledgerHeadings=591 rows=591`、T 组 **421**）→ 再 `--check` ⇒ `exit 0`、末次打印「**段内容不变（已幂等）**」；`BEGIN/END` 标记外**前缀逐字节相同、后缀相同**（`prefixLines=163`）。
4. **写入口只读复算**：`app/src/adapters/ui-api.ts`:**L112** `WRITE_ACTIONS` 内 `'POST …'` 实读 **5** 条 ⇒ **仍恰 5、无新增写入口**。
5. **证据合约**：`test -s app/reports/task-reg-runP.md` ⇒ `ARTIFACT_OK`、`exit 0`。

## 三 · 修改与新增

| 件 | 动作 | 改前（B／行／sha16） | 改后（B／行／sha16） |
|---|---|---|---|
| `team/theory-ledger.md` | 末尾追加 `T-424`（标题落第 **7805** 行） | 1388612／7803／`193d97f8d35db695` | 1395532／7819／`ab05f1c35c665f4d` |
| `team/write-log.md` | 追加本行 `B-458`（落第 **784** 行） | 1069630／783／`b398fa477e893bc6` | 1076233／784／`3a326dfab60de086` |
| `team/INDEX.md` | §2 机器段重建（只替换标记间整段） | 196402／838／`c49f12831573e3cf` | 196846／839／`2be21503f2638c99` |
| `app/reports/debt-ledger.md` | 末尾追加 §11 | 28190／274／`797b3062ecf461e2` | 32608／317／`b27b12cbd1bd713e` |
| `app/reports/owner-return-brief.md` | 只替换档案官自有块（页首刷新行／§一 第 93–96 件＋计数 92→96／§二 批注／§三 整块＋旧段加「上一版」前缀） | 71213／181／`f39907e0f8966095` | 75290／203／`335710731cbd890a` |
| `app/reports/task-reg-runP.md` | **新增**（先落骨架、后填） | — | 见本节 |
| `_tmp/reg-runP/**` | **新增**备份与读数 | — | `bak/**`＋`tsrefs.log`／`idx*.log` |

- 三处追加件均 `cmp -n <改前字节>` 比对改前备份 ⇒ `PREFIX-INTACT=YES`（旧行一字未改）。

## 四 · 边界与残留

**边界**：未改被登记件一字；未改 `app/src/**`／`app/verify/**`／`app/selfcheck/**`／`app/data/**`／`app/dist/**`；**未自建 `dist`**；**未跑总闸**（`check-all.mjs` 会带动官方 `check-citations.mjs` 重写 `app/reports/citation-audit.md`，**非本单写域**）；未改 `app/src/**` ⇒ **无构建义务**；未新增写入口（仍恰 5 条）；未碰他单写域。

**残留（照登，不代裁）**：① 未见四组（初始化十二·记忆十三·世界十四·安全十一）**无独立核验件**、接线层未闭；② `fix-bare2` 七处改写**只由其自陈**；③ 简报基线 `5／2` 与现盘 `0／0` **并存照登**；④ **跳过 23 项 ≠ 通过**；⑤ 未判通过 **28 份**仍单列、补核 C 组 12 件逐件三态**未载**、行动表 23 行未刷；⑥ 四组**只落结构、数值未取**；⑦ 待所有者条目仍全部未拍（解释权在所有者）；⑧ 账本一改行号即漂，**引用前复算指纹与行号**。
