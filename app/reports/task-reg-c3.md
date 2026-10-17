# 登记报告：C3 执行批（T-353／B-398／INDEX／现状件 §0）＋ 一条待订正

口径：行数一律 `ctx-probe`（`text.split(/\r?\n/).length`，比 `read` 口径大 1）。本件**只给结论与出处，不搬正文**。
写域＝`team/theory-ledger.md`／`team/write-log.md`／`team/INDEX.md`／`team/dsh/state-snapshot.md`／本件＋`_tmp/reg-c3/**`。
时间＝2026-10-15（本会话 `date` 实测＝`Thu Oct 15 12:07:00 2026`）；run `run-mv90nhlo-zyfw`／单 `reg-c3`。
**未改**：被登记四件（只读）、`app/reports/task-c3-design.md`（只标注）、`app/src/**`、`app/dist/**`、`app/data/**`；**未跑 `app/**` 检查**（纯文档登记）；**未命中凭据类内容**。

## 0 · 一句话

C3 执行批四件已入账（`T-353`／`B-398`／`INDEX` §1 五行 + §2 重建），现状件 §0 已就地补记「末号当场复算」＋「**C3 已定口径**」段，另标一条**待订正**（旧设计件作废）。

## 1 · 被登记四件读数（本单当场复算，`ctx-probe` 口径，一字未改）

| # | 件 | 指纹（sha256 前 16） | 字节 | 行 |
|---|---|---|---|---|
| 1 | `app/reports/task-c3-recon.md` | `7cd4a34bf9f82ee8` | 8426 | 63 |
| 2 | `app/reports/task-c3-harden.md` | `2a360c692a8116ed` | 8183 | **66** |
| 3 | `app/reports/task-c3-impl2.md` | `2fa5087abc23c24c` | 7055 | 57 |
| 4 | `app/reports/task-c3-verify2.md` | `bcdb752b81bc3cba` | 12457 | 75 |

**⚠️ 口径差照实**＝简报列第 2 件为 65 行；本单 `wc -l` 四件＝62／65／56／74（`read`／`wc` 口径，`ctx-probe` 各 ＋1）⇒ **只有第 2 件的简报值与 `wc` 口径重合**，**指纹与简报逐字相符** ⇒ 登记为**口径差、非不一致**。

## 2 · 核验六条三态（照录 `app/reports/task-c3-verify2.md` §0；本单不代裁、不回查被引原文）

① 默认未变＝通过｜② 三值可用＋非法值 exit 2＝通过｜③ API 不假成功＝通过｜④ 本地裸接入仍在＝通过（口径＝自起本机端点）｜⑤ 红线＝通过｜⑥ 抽核自陈＝通过。
**汇总＝通过 6／不通过 0**。**另标两条未核（照实）**＝**(a) 真 `llama-server`＋真 GGUF 的 `--model local` 端到端**（核验件 §8 第 1 条＝无法判定）；**(b) 字面意义的「`--model local` 源码一字未动」**（核验件 §8 第 3 条＝无法判定，**改前原件未落盘**）。
**另照实登记**（不改件）：核验件 §8 第 4 条把 `task-c3-harden.md` §2「CLI 在可达端点上永不返回」判为**仪器假象（应更正）**——**是否成立本单不判**；§8 第 6 条自陈 `app/data/` 被核验过程新增 8 件 `turn-local-*`（**未删，处置不在本单写域**）。

## 3 · 待订正一条（只标注、不改正文）

`app/reports/task-c3-design.md`（`816e1b9faa8177cc`／11112 B／75 行）＝**按错目标写的旧设计件**（其判据原文取「**默认模式下**断言 `isStub=false`」，与已定口径「默认仍 stub」相反）⇒ **已被 `app/reports/task-c3-design-v2.md`（`720d18463db217f5`／10012 B／79 行）取代，不再引用**。**解释权在所有者。**

## 4 · 三本账 ＋ 现状件（改前 → 改后，`ctx-probe` 口径）

| 件 | 改前（备份复算） | 改后（本单复算） | 写法 |
|---|---|---|---|
| `team/theory-ledger.md` | `16ce57a5eff97000`／960486 B／6309 行 | `99f8bac8e73edb2b`／966637 B／6357 行 | 尾部追加 `T-353`（落 **L6310**）；**旧行未改＝`cmp -n 960486` 前缀比对 `PREFIX-INTACT YES`** |
| `team/write-log.md` | `82ec53d586277977`／741991 B／688 行 | `51e98ebc8d5bf1eb`／746398 B／692 行 | 尾部追加 `B-398`（落 **L689**；**编号＝读末号 `B-397` ＋ 1**）；**`cmp -n 741991` ＝ `PREFIX-INTACT YES`** |
| `team/INDEX.md` | `c824fd0a18693c70`／152187 B／736 行 | `525dc1bb01c6a055`／156553 B／742 行 | §1 新增 **5 行**（四件报告 ＋ 本单报告；**指针挂账**）；§2 机器段重建 |
| `team/dsh/state-snapshot.md` | `4943408fd240ea57`／16200 B／117 行 | `2068e06d4a620e72`／17818 B／120 行 | **只动 §0 移位块那一节**；`diff` 旧新＝**新增 3 条、删除 0 行**（旧行一字未删） |

**§1 只增不改证据**＝`diff <备份> <改后> team/INDEX.md` 的「仅 `<` 行」**恰 1 行**，即机器段分组标题 `### T · 过程与查证记录（349）→（350）`（**生成器输出**）；**§1 五行全为 `>` 新增行，无任何旧行被替换**。

## 5 · §2 机器段：`--check` → 写盘 → 再 `--check`（三次读数照录，最终 `exit 0`）

1. **读 1**（`node team/tools/ledger-index.mjs --check`，`exit 0`）：`STAT ledgerHeadings=520 rows=520 noStatus=3 joinedTitles=0 groups=L=61,G=24,R=35,EXP=1,OBS=26,E=1,I=1,T=350,PN=0,K=0,FIX=1,其他=20`＋`BLOCK lines=573 chars=43093`＋「CHECK only（未写盘）；写盘后段内容会变化」。
2. **写盘**（`node team/tools/ledger-index.mjs`，`exit 0`）：同一 `STAT`／`BLOCK`＋`WROTE team/INDEX.md bytes=156553`。
3. **读 3**（再 `--check`，`exit 0`）：同一 `STAT`／`BLOCK`＋「段内容不变（**已幂等**）」。
`T-353` 落机器段 **L676**、状态 `已登记`。

## 6 · 现状件 §0 改了什么（只在此前空行处插入 3 条，旧行一字未删）

1. **末号当场复算**：台账 `T-352`（L6280）→ 本单写入 `T-353`（L6310）；`write-log` 末号 `B-397` → 本单写入 `B-398`；`ledger-index --check` `ledgerHeadings=520 rows=520`（`T=350`）。
2. **「C3 已定口径」段**＝双模（本地／API）并存、CLI `--model local|api|stub`、**默认仍 `stub`**、测试用模型**裸接入不走 DSH**（`team/HANDOVER.md` L138）＋一句「**本批另一单 `c3-e2e-real` 正在补真机 e2e，结论以它为准**」。
3. **待订正一条**＝`task-c3-design.md` 已被 v2 取代 ⇒ **不再引用**。

## 7 · 验证与残留（照实）

- **本件存在性（证据契约命令）**：`test -s app/reports/task-reg-c3.md; echo EXIT=$?` ⇒ 见本单回报（`EXIT=0`）。
- **备份**＝`_tmp/reg-c3/bak/`（四件改前复制，`ctx-probe` 复算与改前读数逐字相符）。
- **读取留痕**：**未整份读任何 >32K 件**；台账／`write-log`／`INDEX.md` 一律 `ctx-probe` ＋ `grep` ＋行段取数。
- **残留（照实）**：① `app/data/` 8 件 `turn-local-*` 处置未定（不在本单写域）；② `main.ts` 只认 `stub` 与 `turn-local.ts` 三值口径是否统一＝**待所有者裁**；③ **真机 e2e 由 `c3-e2e-real` 补**，本单不代结论；④ 本件与三本账的终值均随写入变化（`R-031` 自指）⇒ **以本单回报为准**。
- **产物行数**：本件 ≤80 行（`ctx-probe` 口径见本单回报）。
