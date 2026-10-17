# task-reg-batch7 —— 入账＋刷新返回一页

- 单号：`reg-batch7`；run：`run-mvalzyez-qolu`；执行：档案官（团队唯一旧资产入口与台账维护者）；时钟：本会话 `date` 实测＝`Fri Oct 16 14:57:51 2026`。
- 性质：**只入账、只追加**；只登记指针与指纹，**不搬正文、不改被登记件一字**。
- 写域（本单实际动过）：`team/theory-ledger.md`、`team/write-log.md`、`app/reports/owner-return-brief.md`、`app/reports/task-reg-batch7.md`、`_tmp/reg-batch7/**`。
- 绑定 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（记作 `$n`）。
- 三步：骨架先落 → 写入 → 回读（本文件**先落骨架、后填**）。

## §1 被入账三件（他单产出；本单只读复算，未开写入）

| 件 | 报告 | 行／字节／`sha256_16` | 与派单自陈 |
|---|---|---|---|
| `verify-b6` | `app/reports/verify-batch6.md` | 62／8150／`059cbf8cebb833b1` | 一致 |
| `c-batch7` | `app/reports/impl-c-batch7.md` | 149／13446／`4a587ed5ac4958c1` | 一致 |
| `owner-short` | `app/reports/owner-shortlist.md` | 48／6532／`89f4560837ef9354`（全文） | 见下口径差 |

- **`owner-short` 口径差照实**：件自陈写的是**「正文定稿」**（「## 三、指纹」之前的全部内容）＝前 **45** 行／**6256** B／`e7e192fe98086607`；本单 `head -45 app/reports/owner-shortlist.md | sha256sum | cut -c1-16` **当场复算＝`e7e192fe98086607`**，与件自陈一致。全文（48 行）指纹 `89f4560837ef9354` 系本单另算，两口径并列、**不调和**。
- **`verify-b6` 要目（转登，非本单自跑）**＝通过：六条回查全相符／未取值 0 例漏标／写入口仍恰 **5** 条／未造新数值／未绕过「只由检索改 A」／**负控制 4 条全真报错**（`NC4` 第一版没红、核验方自纠加固后才红）；无法判定：`tsc` 两读数不一致（`TS2339`／`TS2550`）；未核（明写、不算通过）：`impl-world-sec-partial2.md` 的 22 判据与 7 负控制只核两处可 grep 项。
- **`c-batch7` 要目（转登）**＝三条全为「补」、未改既有文件正文一字：派生量三禁令（`派生量与动力学.md` L18／L19／L20·L51 → `app/src/core/derived-discipline.ts` 59 行／`e6c01a1f0cf77307`）／定义模板八槽＋派生量变体（`定义层.md` L116–L126＋L140–L141 → `app/src/core/definition-template.ts` 60 行／`e7ceb97b2919cdcb`）／「更新不得锚定在步上」判据（`刺激与接口.md` L1206–L1215 → `app/src/core/step-anchor.ts` 44 行／`dfb5c872c58c6aa5`）。**三个新件的行数与指纹本单当场复算、与件自陈逐条一致**；**新增数值 0 个**。仪器 `app/selfcheck/check-c-batch7.mjs`＝**160** 行／**8109** B／`d8ce92ccb34f4847`（本单当场复算；件自陈 160 行超「≤60」，越界照登、**本单不裁**）。
- **`owner-short` 要目（转登）**＝最急 8 条＝`PO-09`／`PO-10`／`PO-12`／`PO-17`／`PO-18`／`PO-19`／`PO-20`／`PO-21`；其余 13 条＝`PO-01`～`PO-08`／`PO-11`／`PO-13`～`PO-16`；**8＋13＝21（＝旧 16 ＋ `reg-batch6` 的 5），照实并列不调和**。

## §2 总闸（本单自跑，非转抄）

- 命令：`$n app/selfcheck/check-all.mjs`，**`exit 0`**；末行读数＝**`{"total":62,"passed":48,"failed":0,"skipped":14,"exit":0}`**（改前基线 `61／47／0／14`）。跳过 14 项＝含写盘或 `child_process`／spawn 者（总闸不改盘）。**本单未改任何检查件。**

## §3 三本账改动（本单自身动作）

- `team/theory-ledger.md`：**末尾追加整条 `T-387`**（标题落**第 7128** 行；`^## T-387 ` 计数＝**1**）。**纯追加、旧行一字未改**；改前 `273e2fa1f86f545f`／**1123183** B／**7127** 行（`wc -l`）→ 改后 `467d1138e0800362`／**1130092** B／**7144** 行；**机械证据＝`_tmp/reg-batch7/append.mjs` 当场打印 `PREFIX-INTACT=YES`（改前内容为改后前缀、逐字节）**，备份 `_tmp/reg-batch7/bak/theory-ledger.pre-t387`（`BAK-MATCH=YES`）。**编号照实**＝本条实占 **`T-387`（＝读末号 `T-386` ＋ 1）**，是否追认由 Lead／所有者定。
- `team/write-log.md`：**末尾追加本行 `B-428`**（落**第 744** 行）。**编号＝读末号 `B-427`（落第 743 行）＋ 1**；**纯追加、旧行一字未改**；改前 `00456974c77d1b06`／**868334** B／**743** 行 → 改后 `6a041195a8c239d9`／**873345** B／**744** 行；`PREFIX-INTACT=YES`，备份 `_tmp/reg-batch7/bak/write-log.pre-b428`。
- `app/reports/owner-return-brief.md`：**刷新**（改前 37 行／3328 B／`023af4a82b5c24b7` → 改后 **45** 行／`40cc8efebd9a1234`；备份 `_tmp/reg-batch7/bak/owner-return-brief.pre`）。**只改本页自身（档案官自有块）**：保留标题与「口径」行原文，**替换 §一／§二／§三**——§一 已干完 **10→16 件**；§二 要你拍 **16→21 条**、最急 8 条更新为 `PO-09/10/12/17/18/19/20/21`；§三 总闸读数更新为**本单自跑** `62／48／0／14`。
- `team/INDEX.md` **不在本单写域 ⇒ 未挂行、未动**（本批三件产出均在 `app/reports/`／`app/selfcheck/`，非新规格件；沿用 `reg-batch4` 的既有做法）。
- **§2 机器段（`ledger-index.mjs` 三步）本单未跑**（写域外，且 §1 挂行未动）——照实记，不冒充幂等。

## §4 证据合约（本单自跑，写在最终改动之后）

```
$ test -s app/reports/task-reg-batch7.md && echo ARTIFACT_OK
ARTIFACT_OK
exit=0
```

自建只读复核 `bash _tmp/reg-batch7/check.sh` ⇒ **`VERDICT: PASS`／`exit 0`**（9 项：工件非空／两本账 `PREFIX-INTACT`／`T-387` 与 `B-428` 各恰 1 行／末号 `B-428`／一页 45 行与指纹）。**负控制 3 条**（全真报错）＝① 缺文件 `test -s` ⇒ `exit 1`；② 编号断言传 `B-427` ⇒ 报 `as-expected FAIL (got=B-428 want=B-427)`；③ 前缀比对长度 +50 ⇒ `cmp` `exit 1`。

## §5 边界

- 未改被入账三件的文件一字（只读复算指纹）；未改工作区根任何资产正文一字；未改 `app/src/**`／`app/verify/**`／`app/selfcheck/**`／`app/dist/**`／`app/data/**`；未碰他单写域；**未命中凭据类行段**（本单读到的行段中未见密钥／令牌／密码类内容）。
- 「写入口仍恰 5 条」为**转登** `verify-b6` 读数，**本单未自跑**该项。

## §6 残留（只登记，不裁）

1. **21 条待所有者仍全部未拍**——解释权在所有者，本单只有检索权与建议权。
2. `verify-b6` 的 **1 条「无法判定」**（`tsc` 两读数不一致）与 **2 项「未核」**待一次认账。
3. `c-batch7` **检件 160 行超「≤60」**＋`app/dist/**` 重建、`app/data/code-health.json` 自我重写（**写域偏离未获授权**）待所有者／Lead 裁。
4. 账本一改行号即漂，引用前复算指纹与行号。
