# task-reg-inv-impl —— 入账：越界库落地第一批 ＋ Lead 裁定的刷新机制收口

> 档案官（`reg-inv-impl`）｜**只登不改、只追加**｜解释权在所有者。本件为**自指件**，写入即变。

## 1 · 本单做了什么

1. 台账 `team/theory-ledger.md` 末尾**追加整条 `T-375`**（标题落第 **6924** 行；纯追加，旧行一字未改）。
2. `team/write-log.md` 末尾**追加一行 `B-416`**（＝读末号 `B-415` ＋ 1；落第 **728** 行；写后回读）。
3. `team/INDEX.md` §2 机器段三步（`--check` → 写盘 → `--check`）⇒ **幂等**。
4. 本报告件（新增）。

## 2 · 登记件指纹（`ctx-probe` 口径，本单**写前一刻**复算；**未改被登记件一字**）

| 件 | 指纹（sha256_16） | 字节 | 行 |
|---|---|---|---|
| `app/selfcheck/check-invariants-safety.mjs` | `9686e0f9998c37f5` | 9215 | 61 |
| `app/selfcheck/check-invariants-world.mjs` | `ac4f112aba8d81aa` | 10544 | 83 |
| `app/selfcheck/check-invariants-probe.mjs` | `25e76a053f8ead7a` | 8995 | 66 |
| `app/reports/impl-inv-safety.md` | `261a5d4b3d40701b` | 7542 | 65 |
| `app/reports/impl-inv-world.md` | `b51d6ee6d25b73d1` | 6095 | 53 |
| `app/reports/impl-inv-probe.md` | `37f0bc737379eb37` | 5387 | 69 |
| `app/reports/lead-rulings-w3-w11.md` | `21f2341094b8f051` | 2792 | 27 |

- **覆盖（件自陈，查到）**：safety **8 INV**（INV-002／001／003／004／010／011／012／065）；world **7 INV／10 判据**（INV-017／018／031／032／033／034／040）；probe ＝**只能证伪档负存在性穿刺**，三态 **暂立 4／FAIL 4／无法判定 7＝表内 15**，**绝不写成「通过」**。
- **总闸（本单自跑）**：`node app/selfcheck/check-all.mjs` ⇒ `{"total":46,"passed":36,"failed":0,"skipped":10,"exit":0}`、`exit 0`。
- **Lead 裁定要目（照登）**：裁定 **8 位点** —— W3⇒区间 **6–12 小时**／W4＋W9⇒**保留**、事件入口内等待、**不算静默破口**、须写头注／W10⇒**列为待取值**／W11⇒`trigger24h` **不得接 `scheduleAt`**；W5／W6／W7⇒报告口径**两份读法并存、不调和**；留给所有者＝**W8／β 追认／I-07／I-08 升级**（后两项件自陈**未载**）。
- **W1／W12 已由所有者拍定**（W1＝保留＋头注／W12＝C2 收窄）；**证据等级＝未载**（本单未读到所有者逐字原文；位点 `refresh-mechanisms-ruling.md` §3 L108／L119）。

## 3 · 幂等（`team/INDEX.md` §2 机器段）

- 三步：`--check` → 写盘（`WROTE team/INDEX.md bytes=180684`）→ `--check`。
- 末次读数：`STAT ledgerHeadings=542 rows=542 noStatus=3 joinedTitles=0 groups=L=61,G=24,R=35,EXP=1,OBS=26,E=1,I=1,T=372,PN=0,K=0,FIX=1,其他=20` ＋ **「段内容不变（已幂等）」**，三 `exit` 全 `0`。
- `T-375` 已入表（§2 第 **724** 行）。原文：`_tmp/reg-inv-impl/index-read1.out`／`index-write.out`／`index-read2.out`。

## 4 · 两本账读前／读后（`ctx-probe`）

- `team/theory-ledger.md`：改前 `999447e3a25423ed`／1063501 B／6923 行 → 改后 `1d4f63a83ca4c39b`／1067757 B／6936 行；旧行未改证据＝`cmp -n 1063501` 前缀逐字节 **`LEDGER-PREFIX-INTACT=YES`**（备份 `_tmp/reg-inv-impl/bak_ledger.pre-t375`）。
- `team/write-log.md`：改前 `d10e9c76b4bb9bd2`／818997 B／727 行 → 改后 `4718b04159792778`／823631 B／729 行（`B-416` 列号见该件行首号）。

## 5 · 证据合约与边界

- `test -s app/reports/task-reg-inv-impl.md` ⇒ **`ARTIFACT_OK`**、`exit 0`。
- **只登不改**：未改任一被登记件；未改 `app/src/**`／`app/verify/**`／`app/dist/**`／`app/data/**`；未改工作区根任何资产；未碰他单写域；**未命中凭据类行段**。
- **残留**：`lead-rulings-w3-w11.md` 与三份 `impl-inv-*.md` 属**并行单产出** ⇒ 上表为其**写前一刻值**，**以件终值为准、由该单或另单补登**；账本一改行号即漂，引用前复算指纹与行号。
- **权限声明**：本单只有检索权与建议权，**解释权在所有者**。
