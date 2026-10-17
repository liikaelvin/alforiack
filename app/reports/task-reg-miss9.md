# 入账：未见 211 第九批（`reg-miss9`）

> 档案官自办｜**只入账、只追加**：只登记指针与指纹，**不搬正文、不改被入账件一字**（未改 `app/src/**`／`app/verify/**`／`app/selfcheck/**`／`app/dist/**`／`app/data/**`；未自建 `dist`；未碰他单写域；**未命中凭据类行段**）。
> 工作区根＝`C:\Users\lenovo\Documents\deepseek-harness\default-workspace`；Node＝`C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`（记作 `$n`）。时钟：本会话 `date` 实测 `Fri Oct 16 17:30:52 2026`。
> 三步：读盘（台账末号 `T-397`／本文件末号 `B-438`）→ 落改前备份 → 写入 → 回读。

## 1 · 被入账物（六件，均系他单产出；指纹本单当场复算）

| 件 | 行 | 字节 | `sha256_16`／全文 | 备注 |
|---|---|---|---|---|
| `app/reports/impl-miss-emo4.md` | 62 | 11981 | `7bbf7aa1ec9eb833`／`7bbf7aa1ec9eb8337c0dc4a3eed825c84477e1a2afa0b0ecd5d8619bd9a4b101` | 与核验件 §1 相符 |
| `impl-miss-expr3.md` | 68 | 12757 | `85aa540190e5d591`／`85aa540190e5d591c54cb75773af66a2cea8ba3f4c7c0d98f97ed5c5ff13adc7` | 含 SEAL 行 |
| `impl-miss-diary3.md` | 105 | 11586 | `e43639ba6d7ec203`／`e43639ba6d7ec2038d6d7b0b99a294b665c7c70a9f5cd38a0f9eb1b206d5ca4a` | 与核验件 §1 相符 |
| `impl-miss-cli2.md` | 75 | 9515 | `0e610cce3b6c88cc`／`0e610cce3b6c88cc94e1a41435de2eafdc76eef4daf447115d43842cd0f7fcbc` | 路线板记 `9432` ⇒ **偏差 A**（见 §3） |
| `app/reports/rebuild-gate5.md` | 64 | 4188 | `89802960208198a0`／`89802960208198a0bf0c570ece4c56787b3b41dcb68557bdafd1cb5117ec75c0` | 含 SEAL 行 |
| `app/reports/verify-miss-batch9.md` | 77 | 10609 | `bcc1c67b1b0aa7db`／`bcc1c67b1b0aa7db22be9b0dd09592048b8831ffd00ee21896a6cb6aefcb1a0f` | 与派单自陈逐字相符 |

机检四件（当场复算）：`check-miss-emo4.mjs` 225／14439／`5c5bc59539500f37`；`check-miss-expr3.mjs` 221／12534／`32a88c8c1b5a2e7a`；`check-miss-diary3.mjs` 179／11167／`deb99d3d62d190c4`；`check-miss-cli2.mjs` 125／7254／`ccf302b8328e329a`。**SEAL 自算（自写 `seal-own.mjs`）**：`expr3` ⇒ `19f6544ce5710f…8350f`、输入 12677 B、`MATCH=true`；`gate5` ⇒ `89802960208198a0…75c0`、输入 4188 B。源码落点**转登**核验件 §1（本单未复算源码指纹）：`core/numeric/{attachment-rise-rules,favorability-ban,input-routing}.ts`／`cli/ui-surface-classes.ts`（新件）＋`core/expression.ts`／`types/expression.ts`／`core/diary/{library,index}.ts`／`core/numeric/index.ts`（改行）。

## 2 · 核验结论（转登，不采信被验方自检）

**总判＝通过**（六条主判据全过；2 例引用偏差另列、不影响六条）。通过：抽 6 条回查逐字／未动数值／写入口仍恰 5／断言真报错（负控制 4/4 真报错、正控制 4/4 真过）／不重复／负控制 4 条（≥2）／自跑 `check-all` `exit 0`。
**本单独立复算的旁证（自写仪器 `_tmp/reg-miss9/own-checks.mjs`，`bad=0`／`exit 0`）**：① `ui-api.ts:100` `WRITE_ACTIONS` 恰 **5**（逐条读出五条 `POST`）；② 4 个新源件在 28 份历批 `impl-miss` 报告命中 **0**（排除本批自陈件）；③ 17:18 后 `app/src` 变动**恰 9 件**、`app/data` **0 件**；④ 四个新/改件日期与时钟字面量 **0**；⑤ 引用位点 `定义层.md:430`／`:562`、`日记系统.md:280`、`参数清单.md:560` 逐字在位。**负控制（本单另建 `_tmp/reg-miss9/nc.sh`；沙盒内只损坏被测产物，工作区零改动）**：`NC1` 损坏 `dist/core/numeric/input-routing.js` ⇒ **`exit=2`**（前置加载失败，真报错）；`NC2` 把 `定义层.md:562` 置空 ⇒ **`exit=1`**（`✗ E3g 引用在位`）；`NC3` 置空 `dist/cli/ui-surface-classes.js` ⇒ **`exit=1`**；复原后 `PC5`／`PC6` 均 **`exit=0`**（`34/34 passed`／`failed=0`）⇒ 红由注入引起。

## 3 · 偏差（只登记，本单不代裁、不改被入账件）

- **偏差 A（记数类）**：`impl-miss-cli2.md` 实测 **9515 B**，路线板摘要记 `9432` —— 差 83 B，件内容指纹与件内自陈一致，疑为摘要生成时点的旧读数。
- **偏差 B（**新发现**：核验件文件名归因错，1 处）**：核验件 §2 第 3 行把「`> **熔断期间,注入的表达六维必须等于基线值。**`」（应为`理论总纲.md:631`）的行首文件标注写成了 **`刺激与接口.md:631`**。本单实测：`刺激与接口.md:631` 实为 `> **所以 \`cache_attention\` 有两条独立的夺取路径:**`（不含该串）；`理论总纲.md:631` **逐字含**；`刺激与接口.md:934` 也含同一句（不同句）。⇒ **串是真的、行号在各自文件里也是对的，错的是文件标注**；被验方 `impl-miss-expr3.md` 自身写的正是 `理论总纲.md L631`（一致）。**故 §2「抽样回查 6 条中 5 条逐字」按文件归因应为 4/6，不影响总判与六条判据。**
- **偏差 C（核验件自陈读数本单无法复现，1 处）**：核验件 §1 表把 SEAL 复算写成「输入 4064 B／`MATCH=true`」，而 `impl-miss-expr3.md` 的 SEAL 输入实为 **12677 B**（本单自算 `MATCH=true`）；`rebuild-gate5.md` 的 SEAL 输入为 **4188 B**（文件全文＝SEAL 输入）。核验件仪器 `seal-recompute.mjs` 只认行首 `SEAL = …`，而 `rebuild-gate5.md` 的 SEAL 写在行中（`SEAL = 716d06b5…`）⇒ 该仪器对 gate5 应输出 `NO_SEAL_LINE`。**4064／716d06b5 两个数的来源本单核不到（`未载`）**，不写成通过、也不写成失败。
- **超行数约束（口径类，被验方已自陈）**：`core/expression.ts` 295→424（＋129）／`types/expression.ts` 83→92／检件 221／225／179／125 行，均超派单「≤50／≤60 行」；是否豁免**由所有者裁**，本单不定性。

## 4 · 本单改动（只追加／只替换自有块）

- `team/theory-ledger.md`：**末尾追加 `T-398`**（标题落第 **7375** 行）；编号＝读末号 `T-397`＋1；改前 **1216480** B／**7374** 行 ⇒ 改后 **1225399** B／**7393** 行；`cmp -n 1216480` ⇒ `PREFIX-INTACT=YES`；备份 `_tmp/reg-miss9/bak/theory-ledger.pre-t398`。
- `team/write-log.md`：**追加 `B-439`**（落第 **755** 行）；编号＝读末号 `B-438`＋1；写后回读该行；改前 **940907** B／**755** 行 ⇒ 改后 **950314** B／**756** 行；`PREFIX-INTACT=YES`；备份 `_tmp/reg-miss9/bak/write-log.pre-b439`。
- `team/INDEX.md`：§2 机器段三步 `--check` → 写盘 → `--check`；**末次「段内容不变（已幂等）」，三 `exit` 全 0**；`ledgerHeadings=rows` **565／565**（追加前 564／564）；**只替换 `<!-- LEDGER-INDEX:BEGIN/END -->` 标记间整段**（`BLOCK lines=618 chars=48129`）；备份 `_tmp/reg-miss9/bak/INDEX.pre`。
- `app/reports/owner-return-brief.md`：**只替换档案官自有块**（页首刷新行／§一标题 27→28 ＋ 第 28 行／§三读数）；§二 `SECTION2-INTACT=YES`；**10974** B／**56** 行 ⇒ **11890** B／**57** 行；备份 `_tmp/reg-miss9/bak/owner-return-brief.pre`。
- 新增：本件（空、**先落骨架后填**）＋ `_tmp/reg-miss9/**`（四件备份 `bak/**` ＋ `own-checks.mjs`／`nc.sh`／`seal-own.mjs`／`attrib.mjs` ＋ 各读数 `.log`）。

## 5 · 总闸与写入口（本单自跑，非转抄）

- `$n app/selfcheck/check-all.mjs` ⇒ `{"total":97,"passed":81,"failed":0,"skipped":16,"exit":0,"failures":[]}`、`exit 0`（上一版 `93／77／0／16`；+4 项／+4 过＝本批四件新机检）。
- `$n app/selfcheck/check-dist-sync.mjs` ⇒ `源 .ts=225;dist .js=225;.d.ts=225;.js.map=225`、`PASS —— 一一对应=true`、`exit 0`。
- 写入口（只读复算）：`app/src/adapters/ui-api.ts` L100 `WRITE_ACTIONS` 实读 **5** ⇒ **仍恰 5 条**（该件 mtime 14:19:30，早于本批）。
- 证据合约（最终改动之后）：`test -s app/reports/task-reg-miss9.md` ⇒ `ARTIFACT_OK`、`exit 0`。

## 6 · 残留（照登）

① 偏差 A／B／C 与超行数只登记、不改被入账件（解释权在所有者）；② 「各桶只追加未删」无基线可比（工作区非 git）、`app/dist/**` 产物**内容**新旧、跳过 **16** 条 ⇒ **未核到／无法判定**（**跳过≠通过**）；③ 四件**接线层（消费方／调用点）仍缺**、核验件不下「无损失／等价」结论；④ 四件与核验件的**回溯合规性未扫（`未载`）**；⑤ 待所有者条目仍全部未拍；⑥ 账本一改行号即漂，引用前复算指纹与行号。本件指纹**自指不可闭合**（回填本行即改本件）⇒ 终值以交付时复算为准。
