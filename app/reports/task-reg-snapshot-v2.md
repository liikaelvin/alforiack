# task-reg-snapshot-v2 — 刷现状件移位块（T-347／B-392＋改档与掩码形态）＋ 登记 T-348／B-393／INDEX

- 角色：档案官 archivist（本会话唯一写者）｜2026-10-15（时钟：`date` 实测＝`Wed Oct 14 22:43:28 2026`）
- run＝`run-mv87wzsw-u357`｜taskId＝`reg-snapshot-v2`｜单型＝**登记单（写账本）**
- $n ＝ `C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`
- 口径：**行数＝`ctx-probe`**（`split(/\r?\n/)`，比 `read` 大 1）；**指纹＝sha256 前 16 位**，当场复算；字节＝磁盘实数。
- 备份：`_tmp/reg-snapshot-bak/`（四件**改前**复制）＋ `_tmp/reg-snapshot-bak/state-snapshot.diff`（改前→改后统一差异）。

## 1 · 三态结论

| # | 事项 | 三态 | 依据 |
|---|---|---|---|
| 1 | 现状件 `team/dsh/state-snapshot.md` §0 移位块**原地改写**（末号 `T-346`→`T-347`、`--check 513`→`514`、甲组补句、新增 4 条） | **查到**（改后回读＋`diff` 逐行对照） | §2／§4 |
| 2 | 台账追加 `T-348`（本批回放／`duty-table` 两改／冒烟单 45 条工具／归口 `check-turn-model --local`） | **查到**（落 L6066，回读命中） | §3／§4 |
| 3 | write-log 追加 `B-393`（编号＝读末号 `B-392` ＋ 1） | **查到**（落 L679，回读命中） | §3／§4 |
| 4 | INDEX §1 为 `task-smoke-mask.md` 挂一行（此前无行）；§2 机器段生成器重建，三次读数、末次 exit 0 | **查到**（落 §1 L115／§2 L659） | §3／§4 |
| 5 | `duty-table.json` 额度（architect 16000／verifier 12288）与形态（9 角色 `toolFilter` 全 `deny` 各 10 条） | **查到**（本单当场读盘复算） | §6 |
| 6 | 宿主重启时刻 `2026-10-14 22:37:56` | **未转述→简报给定**（本单**未独立复算**；照写并在此标注） | §6 |
| 7 | 三处上游残留（`numeric-intervals` L78「39」／`remaining-work` L39「12 件」／核验件 §A·§E 条数矛盾） | **仍未改**（只登不改，待授权） | §7 |
| 8 | 12 个孤儿 dist 产物 | **仍未决**（`T-347` 判定＝保留原地） | §7 |

> **解释权在所有者／Lead**；本单只有**检索权与建议权**，对上述任何一条**不作裁定、不代裁**。

## 2 · 现状件 §0 改前→改后逐行对照

**证据**＝`diff -u _tmp/reg-snapshot-bak/state-snapshot.md team/dsh/state-snapshot.md`。**唯一差异块＝`@@ -9,9 +9,12 @@`** ⇒ 除 §0 移位块外**全件其余行字节未动**（含节标题「…**只加不改，旧行一字未删**」那句，原样保留）。

**逐行对照表**（改前行号＝改前文件行号；改后行号＝改后文件行号）：

| 改前 L | 改前（首 40 字） | 改后 L | 改后（首 40 字） | 处置 |
|---|---|---|---|---|
| 8–11 | `## 0 · 移位块（…只加不改，旧行一字未删）`／空行／`**性质**＝状态移位提示…`／空行 | 8–11 | 同左（**一字未改**） | **保留** |
| 12 | `- **§3「在跑／排队」整体过期**：…推进到 `T-346`…L5998…`B-391`…读数 `ledgerHeadings=513 rows=513`。` | 12 | `- **§3「在跑／排队」整体过期**：…推进到 **`T-347`**…L6027…**`B-392`**…读数 **`ledgerHeadings=514 rows=514`**（当场复算…原记 `513`）。` | **原地改写**（原文其余部分逐字保留） |
| 13 | `- **§4 甲组（A 组 7 条）已清空**：…只追加一行状态指针）。` | 13 | 同左 **＋ 行尾追加**「**`T-347` 收口已登记**：A1 独立核验 8 条判据＝**通过 6／部分通过 2／不通过 0**；盲区三清已核；12 个孤儿 dist 产物判定**保留原地**（不删不移）。」 | **行尾补句**（旧句一字未删） |
| 14 | `- **仍在跑**：`run-mv86ags2-5c0a`（4 单＝…）。**该 run 的结论本块未核**（写入时正在跑）。` | 14–17 | **4 条新行**：① 不会变的事实①·角色额度已改并生效；② 不会变的事实②·`toolFilter` 已回归 `deny` 10 条原名形态；③ 实测一句（冒烟单 45 条工具）；④ 仍开的残留（照实·两句） | **整条替换为 4 条**（该 run 的结论已由 `T-347` 登记，见 §5） |
| 15–18 | `- **乙组／丙组计数不变**…`／`- **纪律（写死）**…`／空行／`---` | 18–21 | **同左（一字未改）** | **保留** |

**改后 §0 新增 4 条的原文**（供接手者直接引用；**出处＝本件 §2 与现状件 §0**）：

1. **不会变的事实①·角色额度已改并生效**：architect `maxTokens` **8000→16000**、verifier **9216→12288**（宿主于 **2026-10-14 22:37:56** 重启；落点＝`C:\Users\lenovo\.dsh\storages\swarm\duty-table.json`）。
2. **不会变的事实②·duty 表 `toolFilter` 已回归 `deny` 10 条原名形态**：原因＝`allow` 形态里写的是 agent 平面工具名，被宿主校验器判为未知名、**整表被拒**；全局层工具只有 `notify_wechat`／`send_to_wechat`／`session_control`／`render_ui`／`validate_dsh_ui`／`swarm_*` 这 10 个。
3. **实测一句（重启后冒烟单）**：`run-mv87va9y-3d1b`（archivist）读·写·跑命令三样均在；**该角色开工时可见工具 45 条**（Lead 侧 55 条）。出处＝`app/reports/task-smoke-mask.md`。
4. **仍开的残留（照实 · 两句）**＝① `check-turn-model --model local` 分支已由 `blindspot-clean` 真跑通过但**未进账本**（本单已一并归口 `T-348`）；② **现状件本条尚未含本单之后的任何新单**——末号／指纹一律以当场复算为准。

## 3 · 改前／改后读数（字节／行／`sha256_16`；`ctx-probe` 口径，本单当场复算）

| 件 | 改前 | 改后 | 变化 |
|---|---|---|---|
| `team/theory-ledger.md` | `9732880d20553ee3`／**929145 B**／**6065 行** | `b5529014df5dca61`／**936323 B**／**6116 行** | ＋7178 B／＋51 行（追加 `T-348`，落 L6066） |
| `team/write-log.md` | `2127b349d4c6fdc2`／**718577 B**／**679 行** | `29956988a994d2a4`／**722557 B**／**680 行** | ＋3980 B／＋1 行（追加 `B-393`，落 L679） |
| `team/INDEX.md` | `c361413ea057d297`／**142718 B**／**723 行** | `6d9f79eb826a58ea`／**143902 B**／**725 行** | ＋1184 B／＋2 行（§1 ＋1 行、§2 机器段重建） |
| `team/dsh/state-snapshot.md` | `d4214f4940dcf5fc`／**14074 B**／**113 行** | `d0e8f69f2389593b`／**15120 B**／**116 行** | ＋1046 B／＋3 行（§0 改写） |
| `app/reports/task-reg-snapshot-v2.md` | **不存在（本单新建）** | 见 §4 回读 | 新增 |

**完整 sha256（本单当场 `sha256sum`）**：`team/theory-ledger.md`＝`9732880d20553ee38f56ff616d692b221d31c67b4c420bf7b3f79795c9acd69e` → `b5529014df5dca61…`（**以改后盘上件为准**）；`team/write-log.md`＝`2127b349d4c6fdc23aa2c12874a01c01c8b614ac64edb283cef15d706ca68582` → `29956988a994d2a4…`；`team/INDEX.md`＝`c361413ea057d297ff9ecc80c72e669f40919ae5abca212c8c95a90539166fe4` → `6d9f79eb826a58ea…`；`team/dsh/state-snapshot.md`＝`d4214f4940dcf5fc7c8e4b7e3f53a119c79ddd6a1f08f0b200dc444c644fdb7a` → `d0e8f69f2389593b…`。

## 4 · 回读证据（写后自己那一条，逐条复读）

| 落点 | 回读命令 | 原样读数 |
|---|---|---|
| 台账 `T-348` | `grep -n '^## T-348' team/theory-ledger.md` | `6066:## T-348 登记：本批回放（…`（**命中 1 处**；`--last 2` 末行＝L6115 影响任务行） |
| write-log `B-393` | `grep -c '^\| B-393 \|' team/write-log.md` | **1**；`ctx-probe --last team/write-log.md 1` ⇒ 末行号 **680**（B-393 在 **L679**） |
| INDEX §1 | `grep -n 'task-smoke-mask' team/INDEX.md` | `115:\| `app/reports/task-smoke-mask.md` \| …`（§1 新增行）＋ `659:`（§2 机器段，同名单行出现两次属预期） |
| INDEX §2 | `grep -n '\| T-34[6-8] \|' team/INDEX.md` | `657:\| T-346 …`／`658:\| T-347 …`／`659:\| T-348 …\| 已登记 \|` |
| 现状件 §0 | `read team/dsh/state-snapshot.md` L8–L21 | 节标题原样；L12 末号 `T-347`；L13 行尾补句在场；L14–L17 四条新行在场 |
| INDEX §2 幂等 | `ledger-index.mjs --check` ×2 | 读 1「写盘后段内容会变化」→ 写盘 `WROTE bytes=143902` → 读 2「段内容不变（已幂等）」，**三次 exit 0** |

## 5 · 登记内容摘要（台账 `T-348` 记了什么）

- **a · 本批回放**：① `run-mv86s7d9-vuou` 三单＝`reg-residuals` **完成**／`blindspot-clean` **完成**（`b54e8b3fb5cd22ef`／19888 B／202 行）／`verify-a1` **连挂三次 `child stopped: max-tokens`** ⇒ 整 run 由所有者中止；② `run-mv873ivp-mbw4` 补写单 `verify-a1-report` **完成**（`9dcb0f64d2845784`／8727 B／52 行）；③ 上述两 run 的回放**已由同批 `T-347` 先登**——本条**照实并存，不合并读数、不代裁**；④ **`check-turn-model --model local` 分支归口**：已由 `blindspot-clean` §② 真跑核为通过，此前未进账本，**本条即为归口**。
- **b · `duty-table` 两次改动**（详见 §6）。
- **c · 冒烟单**：`run-mv87va9y-3d1b`／archivist，**结论＝通过**（读·写·跑命令三样均在、未触发 `deny` 掩码）；**件内自报可见工具 45 条**（Lead 侧 55 条）；出处 `app/reports/task-smoke-mask.md`。
- **d／e**：本单机械活读数（§3）＋边界与残留（§7）。

## 6 · 被登记方读数（本单当场复算；落点 `C:\Users\lenovo\.dsh\storages\swarm\duty-table.json`）

| 件 | 字节／行／指纹 | 关键读数 |
|---|---|---|
| **改前·额度备份** `_tmp/duty-table.bak-20261015-a1reg.json` | **13229 B／266 行／`1f89f2f81d673b29`** | architect **8000**／verifier **9216**；分布 `{"4096":1,"8000":2,"9216":3,"12288":1,"16000":2}`；9 角色 `toolFilter` 键＝**全 `allow`** |
| **改前·形态备份** `_tmp/duty-table.bak-20261015-beforedeny.json` | **13231 B／266 行／`45cd07a889245c2b`** | architect **16000**／verifier **12288**；分布＝改后分布；9 角色键＝**全 `allow`** |
| **现状（live）** | **13006 B／238 行／`fb5a9f5fde32c5c3`** | architect **16000**／verifier **12288**；分布 `{"4096":1,"8000":1,"9216":2,"12288":2,"16000":3}`；**9 角色 `toolFilter` 键＝全 `deny`、各 10 条** |
| `app/reports/task-smoke-mask.md` | **2511 B／31 行／`4a638047455dbd8e`** | 结论＝通过；自报工具 **45** 条 |

- **`deny` 10 条原名（实测）**：`notify_wechat`／`send_to_wechat`／`session_control`／`render_ui`／`validate_dsh_ui`／`swarm_dispatch`／`swarm_complete`／`swarm_interrupt`／`swarm_retry`／`swarm_wait`。
- **两处备份与两次改动的对应关系（照实）**：`a1reg` 备份的分布＝**额度改前**分布、`beforedeny` 备份的分布＝**额度改后**分布 ⇒ 两次改动的时间顺序＝**先额度、后形态回归**。
- **⚠️ 口径差照实**＝`task-smoke-mask` 件内「读」样本复算的是 `state-snapshot.md` **改前**读数（`d4214f4940dcf5fc`／14074 B／113 行）；**本单已改写现状件 §0** ⇒ 该行**自本单起过期**（已在 `INDEX` §1 该行注明）。**不是不一致，是时点差**。
- **未复算项**＝宿主重启时刻 `2026-10-14 22:37:56`（**简报给定**，本单无独立读数 ⇒ 标 **未转述**）。

## 7 · 边界与残留

- **边界（写死）**：**未改 `app/src/**`**；**未碰 `team/spec-ui.md` §3 冻结文本**（`b7efcab8…`）；**未改任何上游件**（`numeric-intervals`／`remaining-work`／`task-verify-a1-independent`／`pending-numbers` 一字未动）；**未整份读任何 >32K 件**（台账 `929K`／write-log `718K`／INDEX `142K` 一律 `--last`／`grep`／offset＋limit）；**未命中凭据类行段**。
- **残留（照实）**：① `numeric-intervals` L78 标题「39」／`remaining-work` L39「12 件」／核验件 §A 表与 §E 段条数矛盾（5/3 vs 6/2）**三处仍在**（只登不改，待所有者／Lead 授权）；② **12 个孤儿 dist 产物仍未决**；③ 现状件 §0 改写后，**该件正文 §1–§6 的读数仍全部过期**（该件纪律：引用前一律当场复算）。

## 8 · 证据命令（本单实跑；退出码 ＋ 尾行）

| 命令 | 退出码 | 尾行（原样） |
|---|---|---|
| `$n team/tools/ctx-probe.mjs team/theory-ledger.md team/write-log.md team/INDEX.md team/dsh/state-snapshot.md`（改前） | 0 | `team/dsh/state-snapshot.md \| 字节=14074 \| 行=113 \| sha256_16=d4214f4940dcf5fc \| token粗估=7037 \| 占32K=21%` |
| `$n team/tools/ledger-index.mjs --check`（读 1，写盘前） | 0 | `CHECK only（未写盘）；写盘后段内容会变化` |
| `$n team/tools/ledger-index.mjs`（写盘） | 0 | `WROTE team/INDEX.md bytes=143902` |
| `$n team/tools/ledger-index.mjs --check`（读 2，幂等） | 0 | `CHECK only（未写盘）；写盘后段内容不变（已幂等）` |
| `grep -n '^## T-348' team/theory-ledger.md` | 0 | `6066:## T-348 登记：本批回放（`run-mv86s7d9-vuou` 三单／…` |
| `grep -c '^\| B-393 \|' team/write-log.md` | 0 | `1` |
| `diff -u <bak>/state-snapshot.md team/dsh/state-snapshot.md` | 1（**有差异＝预期**） | 唯一差异块 `@@ -9,9 +9,12 @@`（**仅 §0**） |
| `test -s app/reports/task-reg-snapshot-v2.md` | 0 | （无输出） |
| `test -s team/dsh/state-snapshot.md` | 0 | （无输出） |
| `$n team/tools/ctx-probe.mjs team/INDEX.md team/theory-ledger.md team/write-log.md team/dsh/state-snapshot.md`（改后） | 0 | `team/dsh/state-snapshot.md \| 字节=15120 \| 行=116 \| sha256_16=d0e8f69f2389593b \| token粗估=7560 \| 占32K=23%` |
