# 任务报告：reg-runK 入账本轮＋刷新债务表＋一页

- 任务：`reg-runK`｜run `run-mvbv966m-c74l`｜档案官（唯一旧资产入口与台账维护者）；时钟实测 `Sat Oct 17 12:03:46 2026`。
- 写域：`team/theory-ledger.md`／`team/write-log.md`／`team/INDEX.md`／`app/reports/debt-ledger.md`／`app/reports/owner-return-brief.md`／本件／`_tmp/reg-runK/**`。**写域外一字未改**。
- 口径：**只入账、只追加、只登记指针**；被入账件一字未改（只读复算 `stat -c%s`／`grep -c`／`sha256` 前 16 位）；解释权在所有者，本单只有检索权与建议权。

## 一、改了哪里（逐件，含改前→改后指纹）

| # | 文件 | 改法 | 改前 | 改后 |
|---|---|---|---|---|
| 1 | `team/theory-ledger.md` | **末尾追加整条 `T-419`**（标题落第 **7730** 行）；编号＝读末号 `T-418`＋1；**纯追加、旧行一字未改**（`cmp -n 1353792` ⇒ `PREFIX-INTACT=YES`） | 1353792 B／7729 行／`222875bd2ad57b38` | 1358590 B／7739 行／`2a31859425e01d66` |
| 2 | `team/write-log.md` | 追加本行 **`B-453`**（落第 **779** 行）；编号＝读末号 `B-452`＋1；纯追加（前缀 `PREFIX-INTACT=YES`） | 1038355 B／777 行／`2beefb35fabd08e5` | 1044613 B／779 行／`50bb3d1433b9cc97` |
| 3 | `team/INDEX.md` | §2 机器段三步：`--check`（未写盘）→ 写盘 → `--check`；**只替换 `<!-- LEDGER-INDEX:BEGIN/END -->` 标记间整段**；标记外前段／后段逐字节相同（脚本比对 `HEAD_SAME=true`／`TAIL_SAME=true`） | 194260 B／833 行／`daef0339f5ae13fe` | 194812 B／834 行／`39a64f3700f8f70a` |
| 4 | `app/reports/debt-ledger.md` | §0 增一条「本轮刷新」行（原四行读数保留不改）＋末尾追加 **§6 本轮刷新读数**（6.1 三态合计表／6.2 锚不回／6.3 豁免红 2 件／6.4 纪律） | 4630 B／60 行／`e87f68c8fba40fef` | 9048 B／101 行／`33a6f3dc7f2c7049` |
| 5 | `app/reports/owner-return-brief.md` | **只替换档案官自有块**：页首「本页刷新」行／§一 追加第 **68–73** 件（6 行，标题计数 67→73）／§二 追加 `reg-runK` 批注一段／§三 整块改**本单自跑**读数（原 §三 整段加「上一版」前缀保留） | 48698 B／122 行／`7f3fbcafc7a65766` | 51867 B／134 行／`98a4a5680503d441` |
| 6 | `app/reports/task-reg-runK.md`（新增） | 本件（**先落骨架、后填**） | — | 见文末 |
| 7 | `_tmp/reg-runK/**`（新增） | 五件改前备份 `bak/**`＋自写改页脚本 `edit-brief.mjs`＋读数原文 `check-all.log`／`check-all.post.log`／`check-code-health.log`／`code-health.json` | — | — |

## 二、本单自跑读数（**均在最终改动之后**；非转抄）

1. **总闸**：`node app/selfcheck/check-all.mjs` ⇒ `exit=0`，末行逐字 `[check-all] {"total":129,"passed":108,"failed":0,"skipped":21,"exit":0,"failures":[]…}`（日志 `_tmp/reg-runK/check-all.post.log`）。
2. **`check-code-health`（总闸跳过，须手跑）**：`exit=0`；①`PASS 单文件 ≤ 400 行 — 文件=283;越线=[]`／②`函数=687;债额=3;新超线=[];陈旧例外=[]`／⑥`写入口=5`；负控制 7 条仍全「有效」⇒ **豁免审计 2 件红中的此件已转绿**。
3. **两件历史越线**（`wc -l` 实读）：`app/src/adapters/ui-api-mobile.ts` **372** 行、`app/src/core/protection/registry.ts` **395** 行（原 426／408，红线 400）。
4. **写入口**：`app/src/adapters/ui-api.ts`:112 `WRITE_ACTIONS` 实读 **5** 条 ⇒ **仍恰 5、未新增写入口**。
5. **`team/tools/ledger-index.mjs`**：三步 `--check` → 写盘 → `--check`，**三次 `exit 0`**；末次逐字「写盘后段内容不变（已幂等）」；`STAT ledgerHeadings=586 rows=586`（`T` 组 **416**，含本轮 `T-419`）。
6. **绿中带红（只报不改）**：`team/spec-ui-answers.md`:68 引 `ui-api-mobile.ts`:217 的 `civBox`，**实读该符号在 L216**（本单只读核对两行原文）⇒ `check-ts-refs` 判 **DRIFT 1**（退出码仍 0）；该件不在本单写域，未改。
7. **无副作用**：`app/data/code-health.json` 跑前跑后同指纹 `c8f8df168aa5a6a4`；负控制夹具无残留；**未自建 `dist`**、未改 `app/src/**`／`app/dist/**`／`app/data/**`。

## 三、债务表新读数（登记、不代裁）

- 补核 A–D 覆盖 **49 份** `impl-miss-*`（12＋12＋12＋13，全覆盖）⇒ 三态合计 **通过 21／部分通过 27／不通过 1／无法判定 0**；**未核件 15 → 0 份**、**估增债务 45 → 0 ⇒ 账面 599**；未判通过的 **28 份单列、不并入 599**（是否计债待所有者裁）。
- **锚不回**：C 组报 **5**、实核**成立 3**（C1／C2／C5，全属行号类）；**误判 2**（C3／C4 实测锚上）；另抓**主表侧真缺口 1 处（C4-x）**；需降级「未覆盖」**0 处**。
- **豁免红 2 件**：`check-code-health`／`check-ts-refs`（均在总闸 `skipList` 内）；本轮处置后单跑**均 exit 0**，残留 `check-ts-refs` **DRIFT 1**。
- 证据等级：件数／三态＝**查到**（自三份核验件原文读到）；**C 组逐件态＝未载**（只给整批「部分通过」，按整批登记）；补核 B 自陈「真锚不回 5 处」＝**转登、本单未复核**。

## 四、边界

- 未改被入账件一字（`exempt-audit`／`verify-catchup-a~d`／`catchup-a-fix`／`anchor-triage`／`rebuild-gate13`／`fix-lines2`／`fix-bare-ref`）；未碰他单写域；**未跑**官方 `check-citations.mjs`（其固定重写 `app/reports/citation-audit.md`）；**未命中凭据类内容**（本单所读段落无密钥／令牌／密码行）。

## 五、残留（照登，不代裁）

1. `team/spec-ui-answers.md`:68 的 `217`（应 `216`）**未改**——DRIFT 留在 `check-ts-refs` 读数里，该件写域外。
2. 补核 **C 组 12 件未逐件给三态**，本单按整批「部分通过」登记（逐件态＝未载）。
3. **跳过 21 件 ≠ 通过**；2 件红已转绿但仍留在 `skipList` ⇒ 例行门看不见它们。
4. 补核 A 仍待处置 **6 份**＋`cli` 的 S3 锚 1 处（属报告主人／重建单，本单不入账其修复）。
5. 待所有者条目仍全部未拍（解释权在所有者）；账本一改行号即漂，**引用前复算指纹与行号**。
