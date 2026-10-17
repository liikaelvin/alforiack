# 独立核验：盲区三清（暂存区 12 件／总闸枚举／duty-table 生效）

判据（动手前冻结，逐字取自派单，未加试、未换词表、未改样本量）：
1. **暂存区**：`/tmp` 在 Git-Bash 映射到 `C:\Users\lenovo\AppData\Local\Temp`。核 `C:\Users\lenovo\AppData\Local\Temp\_orphan-stash-1052` **存在**、内含文件数＝**12**、逐件字节与 sha256 前 16 与该报告 §3.2 表一致；再核 `app/dist/adapters/ui-api-{read,write,types,shared}.{js,d.ts,js.map}` **12/12 均不在盘上**。
2. **顺带自查**：该报告 §3.4 说 `check-dist-sync` 现读 134/134/134/134；当场复跑一次，若现读数不同以当场读数为准并写明差因。
3. **总闸盲区口径**：`app/selfcheck` 共 **38** 件 `.mjs`；按 `check-all.mjs` 自身两条正则（`child_process|spawnSync|spawn\(` 与 `writeFileSync|writeRecordFile|mkdirSync|rmSync|unlinkSync|appendFileSync|copyFileSync`）静态扫，命中数与该报告打的 **10 件（含自身）／盲区 9 件**是否一致；`check-stage1-loop.mjs`／`check-time-contract.mjs` 里的 `spawn` 字样是否**只在注释**、是否 import `node:child_process`（命中就算报告错）。
4. **duty-table 生效核**：`C:\Users\lenovo\.dsh\storages\swarm\duty-table.json` 当前 `architect.maxTokens`＝**16000**？`verifier.maxTokens`＝**12288**？其余 7 角色是否未被改动（逐角色列 maxTokens）；`override.enabled` 是否仍为 `false`；文件是否可被 JSON 解析。生效需宿主重启：核宿主进程链最早 node 的启动时刻是否**晚于**该文件 `updatedAt` 对应时刻；「文件已改」与「运行时是否已采用」分开两条结论，后者取不到证据就写「无法判定」。

## 0 · 被核对象与指纹（取数时点 2026-10-14 22:26）
- `app/reports/task-blindspot-clean.md`：19888 B／`ctx-probe` 行＝**202**／sha256_16＝**`b54e8b3fb5cd22ef`**／mtime 2026-10-14 22:12。22:26 复读同值（核验全程未改动该件）。
- 被验方给的三个指纹（19888 B／202 行／`b54e8b3fb5cd22ef`）与我的读数**三同**。
- 仪器（自写，未引用被验方脚本）：`_tmp/task-verify-blindspot/{scan.mjs,negctl.mjs,cmp-roles.mjs,agg.mjs}`。捆绑 node `v24.21.0`。

## 1 · 判据 1：暂存区 12 件 ＋ dist 12 缺席 ⇒ **通过**
- 映射实测：`cygpath -w /tmp` ⇒ `C:\Users\lenovo\AppData\Local\Temp`（与判据同）。暂存区真实路径＝`C:\Users\lenovo\AppData\Local\Temp\_orphan-stash-1052`：**存在**，内含文件数＝**12**（`ls | wc -l`）。
- 逐件复算（`stat -c %s` ＋ `sha256sum | cut -c1-16`，时点 22:24）：与报告 §3.2 表 **12/12 全同**。

| # | 文件 | 我的字节 | 报告字节 | 我的 sha256_16 | 报告 sha256_16 | 判 |
|---|---|---|---|---|---|---|
| 1 | ui-api-read.js | 7109 | 7109 | e44e2cac82fb7c52 | e44e2cac82fb7c52 | 同 |
| 2 | ui-api-read.d.ts | 1167 | 1167 | 5368d961869527f1 | 5368d961869527f1 | 同 |
| 3 | ui-api-read.js.map | 3779 | 3779 | ba77dee68dc9c557 | ba77dee68dc9c557 | 同 |
| 4 | ui-api-write.js | 8691 | 8691 | 98042b222eb81ce6 | 98042b222eb81ce6 | 同 |
| 5 | ui-api-write.d.ts | 1601 | 1601 | 57d388a3fdba0fe4 | 57d388a3fdba0fe4 | 同 |
| 6 | ui-api-write.js.map | 5701 | 5701 | 69a7f1cdac49fb05 | 69a7f1cdac49fb05 | 同 |
| 7 | ui-api-types.js | 991 | 991 | 85002e64f2eb4738 | 85002e64f2eb4738 | 同 |
| 8 | ui-api-types.d.ts | 3939 | 3939 | b7773753006d7cb8 | b7773753006d7cb8 | 同 |
| 9 | ui-api-types.js.map | 148 | 148 | 62525b3a2e6c76b7 | 62525b3a2e6c76b7 | 同 |
| 10 | ui-api-shared.js | 4584 | 4584 | 9c14ec4caae9b79c | 9c14ec4caae9b79c | 同 |
| 11 | ui-api-shared.d.ts | 2667 | 2667 | 146eca18469b413e | 146eca18469b413e | 同 |
| 12 | ui-api-shared.js.map | 2897 | 2897 | db034086411ececf | db034086411ececf | 同 |

- `app/dist/adapters/ui-api-{read,write,types,shared}.{js,d.ts,js.map}` 逐个 `test -e`：**12/12 absent**（无用例存在）。同目录近名者 `ui-api-all/-mobile/-pair/-self/-world/-world-types/.` 在位，属不同基名。
- 附核（超出判据、仅记）：`app/src/adapters/` 亦无 `ui-api-{read,write,types,shared}.ts`，与报告 §3.3 一致。
- 判据 1 三态：**通过**。

## 2 · 判据 2：`check-dist-sync` 当场复跑 ⇒ **通过（读数与 §3.4 相同，无差因）**
- 命令：`<node> app/selfcheck/check-dist-sync.mjs`（时点 22:24，exit=0）。
- 原样行：`[dist-sync] 源 .ts=134;dist .js=134;.d.ts=134;.js.map=134` ＋ `[dist-sync] PASS —— 一一对应=true`。
- 与 §3.4「134/134/134/134」**同**，故无需以当场读数替换；亦与「12 件孤儿不在 dist」自洽（134 是当前盘上口径，不含那 12 件）。

## 3 · 判据 3：总闸枚举 38／10／9 与两件注释误命中 ⇒ **通过（报告不误）**
- `.mjs` 计数（`ls app/selfcheck/*.mjs | wc -l`）＝**38**；目录内非 `.mjs` 另有 `check-init-world.mjs.bak`／`check-param-ranges.mjs.bak`／`fixtures/`／`lib/`（不计入）。
- 我自写扫描器按 `check-all.mjs` **L62／L66 两条正则原文**（逐字抄自该件，非被验方脚本）静态扫 38 件：命中 **10 件（含 `check-all.mjs` 自身）⇒ 盲区 9 件**，与报告所打数字**一致**。
- 命中名单（逐名）：`check-all`／`check-apk-build`／`check-code-health`／`check-init-world`／`check-stage3b`／`check-stage4`／`check-turn-model`／`convert-standard-sample`／`extract-real-model-record`／`import-graph`。去掉自身＝9 件盲区，与报告 §1.3 名单逐名一致。
- **`check-stage1-loop.mjs`／`check-time-contract.mjs` 专项**（判据说「命中就算报告错」）：
  - `spawn` 字样**只在注释**：`check-stage1-loop.mjs:11`（`* 硬约束:单进程、**不 spawn 子进程**…`）、`check-time-contract.mjs:6`、`check-time-contract.mjs:31`（`// 动态 import…(单进程,不 spawn)`）。
  - 两件 `grep -n "child_process"` ⇒ **0 命中**（无 `import 'node:child_process'`）；`spawnSync`／`spawn(` 调用亦 **0**；写操作符号 **0**。
  - ⇒ 按冻结判据「只在注释＋不 import」成立，**报告此处不误**（该两件被更宽口径（字面 `child_process|spawn`）误命中，正是报告 §1.2 的自陈差因）。
- 负控制（真报错）与正控制：自造样本目录 `_tmp/task-verify-blindspot/nc-dirty`（2 件，含 `spawn("cmd")` 与 `writeFileSync`）⇒ 扫描器 `VERDICT=RED`、命中 2/2；`nc-clean`（2 件，仅注释里的「不 spawn」与纯读操作）⇒ `VERDICT=GREEN`、命中 0/2。⇒ 本检查既会红也会绿，判定有效。
- 附核报告 §1.2 中间口径：字面 `child_process|spawn` 扫 ⇒ **6 件**（与报告 (a) 同）；写操作字面扫 ⇒ **8 件**（与报告 (b) 同）。

## 4 · 判据 4：duty-table 生效核
被核件：`C:\Users\lenovo\.dsh\storages\swarm\duty-table.json`，sha256_16＝**`45cd07a889245c2b`**（时点 22:21:15 与 22:26 两次复读同值），mtime＝2026-10-14 22:21:15，`JSON.parse` ⇒ **OK**。

| 角色 | 当前 maxTokens | 与改前基线（备份件）比 | 桶 |
|---|---|---|---|
| architect | **16000** | DIFF（8000→16000） | 16000 |
| verifier | **12288** | DIFF（9216→12288） | 12288 |
| archivist | 12288 | SAME | 12288 |
| reviewer | 9216 | SAME | 9216 |
| expert | 9216 | SAME | 9216 |
| integrator | 8000 | SAME | 8000 |
| wordsmith | 4096 | SAME | 4096 |
| dev-core | 16000 | SAME | 16000 |
| builder | 16000 | SAME | 16000 |

- `override` ＝ `{"enabled":false,"at":1791967896797,"setBy":"dashboard"}` ⇒ **`enabled` 仍为 `false`**（与基线逐字符同）。
- **「其余 7 角色未被改动」的独立基线**：`duty-table.json.bak-20261014-210322`（sha256_16＝`d6cce39ae8f87754`，其 `updatedAt`＝1791967896812，与 events 里 task-apply 自陈备份指纹 `D6CCE39A…` 互证），我自写比较器逐角色比 ⇒ **仅 architect／verifier 两处 DIFF，其余 7 角色 SAME**。⇒ 该条**通过**（有改前基线，非自证）。
- **「文件已改」结论**：**通过**（实读 9 角色值 + `override.enabled=false` + JSON 可解析 + 相对改前备份仅两处差异）。
- **「运行时是否已采用」结论（与上条分开）**：
  - `updatedAt`＝1791987675941 ms ⇒ 我独立换算＝**2026-10-14 22:21:15**（与 mtime 一致；换算非引用报告）。
  - 宿主进程链（自查祖先，时点 22:26）：`explorer.exe 4620 (11:45:47)` ← **`DeepSeek Harness.exe 25180` 启动 2026-10-14 22:21:54.891** ← `18060`（desktop-host，22:21:55.555）← … ← 本会话 shell。全机 `DeepSeek Harness.exe`／`node.exe` 进程枚举**仅此一个宿主实例**，无更早宿主存活。
  - ⇒ 按冻结判据（宿主链最早进程启动时刻晚于 `updatedAt`）**成立**：22:21:54.891 ＞ 22:21:15.941（差 39.0 s）⇒ **运行时侧「重启已发生」= 部分通过（间接证据成立）**。
  - **直接观测（「运行中角色实际生效的 maxTokens」）＝无法判定**：运行面无读数接口——`C:\Users\lenovo\.dsh\storages\swarm\events.jsonl` 中 `"maxTokens"` 出现 **0** 次，`runtime.json` 亦无该键；我未取得「某角色实例实际拿到 16000／12288」的当场证据。故不把「重启时刻晚于改动」写成「生效已实测」。
- 判据 4 三态：**部分通过**（文件侧通过；运行时侧仅间接证据成立，直接生效读数无法判定）。

## 5 · 与报告不符之处 / 无法复算之处（照实记，不替它修词）
1. **§1.2 第 43 行「(c) (a)∪(b) 去重 ⇒ 11 件」计数少 1**：我实测 (a) 字面扫＝6 件、(b) 写操作字面扫＝8 件，并集＝**12 件**（两名重复项 `check-all`／`check-init-world` 被重复扣除）。报告同句随后写「(c)∪{`check-all` 自身} 恰为 L39 的 12 件」得到的是正确数 12，因此**最终 10 件／9 盲区结论不受影响**，但该中间计数为**算术错误**。
2. **§3.2 第 155 行「12 件内容 sha256 清单的 sha256＝`985b28df628f6793…`」无法复算**：我用 11 种常见拼装格式（按名/按序、`name hash`／`hash name`／`name|hash`／`name:hash`／仅名／仅哈希、含与不含尾换行、逗号连接）均未得该值（`_tmp/task-verify-blindspot/agg.mjs`）。报告**未给出该值的拼装格式** ⇒ 记「**无法判定**」，**不计为数值错误**。同句「文件名排序列表的 sha256＝`ce7538201610b5fb…`」我复算**完全一致**。
3. 其余逐条（§3.1 路径与 12 件、§3.2 逐件字节／指纹、§3.3 dist 缺席、§3.4 134/134/134/134、§1.3 名单与 10/9、§1.2 两件注释误命中）与我的独立读数**一致**，未发现其他不符。
4. 我**未核**报告 §2（`check-turn-model --model local` 真跑）与 §0 窗口观察——不属本单 4 条判据范围，**不写成通过**。

## 6 · 三态汇总
| 判据 | 三态 | 依据（一句话） |
|---|---|---|
| 1 暂存区 12 件＋dist 12 缺席 | **通过** | 目录在位、12 件逐件字节与 sha256_16 与 §3.2 全同；dist 12/12 不在盘上 |
| 2 `check-dist-sync` 当场复跑 | **通过** | 当场 134/134/134/134＋PASS，exit 0，与 §3.4 同，无差因 |
| 3 总闸 38／10／9＋两件注释误命中 | **通过** | 自写扫描器复算 10 件（含自身）／9 盲区；两件 `spawn` 仅在注释且 0 处 import `node:child_process`；负控制红／正控制绿 |
| 4 duty-table 文件侧 | **通过** | 9 角色值实读；`override.enabled=false`；JSON 可解析；相对改前备份仅 architect／verifier 两处改动，其余 7 角色 SAME |
| 4 duty-table 运行时侧 | **部分通过** | 宿主链最早进程 22:21:54.891 晚于 `updatedAt` 22:21:15.941（＋39.0 s）且无更早宿主存活＝间接证据成立；直接生效读数**无法判定**（运行面无 `maxTokens` 读数） |
| **总** | **部分通过** | 4 条判据实质结论全数复现；差异仅 §1.2 中间计数 11→12（不影响结论）与 §3.2 汇总哈希不可复算（无法判定） |

## 7 · 证据命令清单（均自跑；退出码＝0，除注明）
- `cygpath -w /tmp` ⇒ `C:\Users\lenovo\AppData\Local\Temp`；`ls | wc -l` ⇒ 12；`stat -c %s` ＋ `sha256sum | cut -c1-16` 逐件（12 行，见 §1 表）。
- dist 12 名逐个 `test -e` ⇒ **12/12 absent**（无用例存在）。
- `<node> app/selfcheck/check-dist-sync.mjs` ⇒ exit 0，两行读数（134/134/134/134＋PASS）。
- `ls app/selfcheck/*.mjs | wc -l` ⇒ 38；`<node> _tmp/task-verify-blindspot/scan.mjs` ⇒ `TOTAL_MJS=38 HIT1_COUNT=4 HIT2_COUNT=8 UNION_COUNT=10 BLINDSPOT=9`。
- `grep -n "child_process" app/selfcheck/check-stage1-loop.mjs app/selfcheck/check-time-contract.mjs` ⇒ **无命中（exit 1）**。
- `<node> _tmp/task-verify-blindspot/negctl.mjs _tmp/task-verify-blindspot/nc-dirty` ⇒ `VERDICT=RED`；`… nc-clean` ⇒ `VERDICT=GREEN`（两支均 exit 0）。
- `<node> _tmp/task-verify-blindspot/cmp-roles.mjs <duty-table.json> <bak-20261014-210322>` ⇒ `ROLE_DIFFS=2`（architect／verifier），exit 0。
- `sha256sum …/duty-table.json | cut -c1-16` ⇒ `45cd07a889245c2b`；PowerShell 祖先链 ⇒ 最早宿主 22:21:54.891。
- `<node> team/tools/ctx-probe.mjs app/reports/task-blindspot-clean.md` ⇒ `字节=19888 | 行=202 | sha256_16=b54e8b3fb5cd22ef`。

## 8 · 边界声明
- **只核不写**：未修改／未移动／未删除任何被核件——`app/reports/task-blindspot-clean.md`（22:26 复读仍 `b54e8b3fb5cd22ef`）、`duty-table.json`、`team/**`、`app/src/**`、`app/selfcheck/**` 全未改动。
- 写入仅限本单写域：`app/reports/task-verify-blindspot-independent.md` 与 `_tmp/task-verify-blindspot/**`。
- 「推读」与「实跑」分开标注：§4 运行时侧为**推读**（按冻结判据的时刻比较，已标注）；其余读数均为**实跑**。
- 未核范围（不写成通过）：报告 §2（`check-turn-model --model local` 真跑）与 §0 窗口观察，不属本单 4 条判据。
