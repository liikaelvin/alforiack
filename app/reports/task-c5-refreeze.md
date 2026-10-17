# task-c5-refreeze —— C5 单条改写重冻（**仅 C5 一条**）

- **性质**：只改 `team/spec-ui.md` **§3 的 C5 一行**（L99）；**C1／C2／C3／C4／C6／C7 及其它字一字未动**（见 §3 自验）。写域＝`team/spec-ui.md` ＋ 本报告 ＋ `_tmp/c5-refreeze/**`。**未碰** `app/dist/**`、`app/src/**`、任何账本。
- **冻结日期 2026-10-15；依据＝所有者选甲**（只解冻并重写 C5 一条，其余条目不动）。
- **依据件**：`app/reports/task-c5-thaw.md`（68 行＝`ctx-probe` 口径）／`team/closure-pending-rulings.md` 第 75 行状态指针（C5 等待条件【已解除】）／**隧道红线①**＝`app/reports/task-c2-remote-design.md` 第 8–8 行（「服务侧一行不改：仍只绑本机／私网，对外那层由隧道扛」）。
- **行数口径**：一律 `ctx-probe`（`text.split(/\r?\n/).length`）。

## 1 · 改前指纹（当场复算）

| 项 | 值 |
|---|---|
| sha256 | `b7efcab8e411db1f9d6126d150dac95ace5c07ff08a5d39b97c6d469d11db48a` |
| sha256_16 ／ 字节 ／ 行 | `b7efcab8e411db1f` ／ `32214` ／ `223` |

- **与台账同值**（`T-293 ③` 记 `b7efcab8e411db1f…`）⇒ **改前＝冻结版原文，未被动过**。
- 命令：`$n team/tools/ctx-probe.mjs team/spec-ui.md` ⇒ `字节=32214 | 行=223 | sha256_16=b7efcab8e411db1f`。
- **备份**：`_tmp/c5-refreeze/spec-ui.md.bak`；`cmp` 逐字节相同（退出 0）。

## 2 · C5 段逐行对照（**唯一差异行＝L99**）

- **改前 L99**：`| **C5** | **产品壳＝本地 UI 界面 ＋「仅本机/局域网、带鉴权的本机服务」供配套手机 App 连接**（`task-105` 重写；**不是公开网页服务、不是纯命令行**） | **① PC 端仍为本地窗口应用**；**② 手机端由配套 App 连本机服务**；**③ 该服务仅监听本机或局域网、不对外网暴露、必须鉴权**（**允许内嵌 webview**；见 §6 C5 口径） | **① 做成需要浏览器访问的公开网页服务**；**② 无鉴权或对外网暴露的接口面** | **UI 未落地 ⇒ 静态检查对象不存在**（现状 **B6**）⇒ 判无法判定 | `落地顺序` L399／L403（**转引**：`team/spec-poststage.md` §1 第 1 行＝第 9 行）；**`task-105` 解冻重写并重新冻结**（**见 §6 · C5 改判**） |`（398 字符）
- **改后 L99**：`| **C5** | **产品壳＝本机窗口应用 ＋「只绑本机／私网、带鉴权的本机服务」**；**手机在外经隧道／HTTPS 层接入**（`task-105` 重写；**本轮二次改写**＝所有者 **2026-10-15 选甲**；**不是公开网页服务、不是纯命令行**） | **① PC 端＝本机窗口应用**；**② 服务只绑本机（`127.0.0.1`）或私网段（局域网）**（`0.0.0.0`／公网直接暴露＝反例）；**③ 对外那层由隧道／HTTPS 承担**（手机在外面也能用；家里服务本身不出公网）；**④ 必须鉴权**（**允许内嵌 webview**；见 §6 C5 口径） | **① 做成需要浏览器访问的公开网页服务**；**② 无鉴权**；**③ 服务直接绑公网／`0.0.0.0` 暴露** | **UI 未落地 ⇒ 静态检查对象不存在**（现状 **B6**）⇒ 判无法判定 | `落地顺序` L399／L403（**转引**：`team/spec-poststage.md` §1 第 1 行＝第 9 行）；**`task-105` 解冻重写并重新冻结**；**本轮二次改写依据**＝所有者 **2026-10-15 选甲**（`team/closure-pending-rulings.md` 第 75 行状态指针）＋`app/reports/task-c5-thaw.md`；**隧道红线**＝`app/reports/task-c2-remote-design.md` 第 8 行（**见 §6 · C5 改判**） |`（677 字符）
- **口径变化（对照要求四项）**：① 本机窗口应用（原①保留）／② 服务只绑本机／私网（原③收窄口径保留）／③ **对外那层由隧道／HTTPS 承担（新增）**／④ 必须鉴权（原③保留）。旧文「不对外网暴露」改为「服务本身不出公网」，避免把隧道层误判成反例。**未改** §6（L178 的 `§6·C5` 行与 §6.4／§6.5）——**超出本单写域，只登记不改**。

## 3 · 新旧指纹（重新冻结）

| 项 | 旧 | 新 |
|---|---|---|
| sha256 | `b7efcab8e411db1f9d6126d150dac95ace5c07ff08a5d39b97c6d469d11db48a` | `f0bdf1b8651ba77ff311029a5eff23fda57308d79cfdccafba5161eaadb88401` |
| sha256_16 | `b7efcab8e411db1f` | `f0bdf1b8651ba77f` |
| 字节 | `32214` | `32663` |
| 行（`ctx-probe`） | `223` | `223` |

- 冻结范围＝**§3 全部文本（C1–C7）**（`team/theory-usage-charter.md` L81 口径：范围＋文件级哈希＋变动缘由）。**本页不自写自身哈希**（L-58）⇒ 新指纹的台账登记归**第 2 单**（`task-reg-*`），本单只出值。

## 4 · 自验：除 C5 段外逐行与备份相同

- `$n _tmp/c5-refreeze/apply.mjs` ⇒ `exit=0`；读数 `{"pre_sha256":"b7efcab8…","post_sha256":"f0bdf1b8…","pre_bytes":32214,"post_bytes":32663,"pre_lines":223,"post_lines":223,"diff_lines_1based":[99],"only_c5_changed":true,"old_line_chars":398,"new_line_chars":677}`。
- **独立复核**（不依赖上脚本）：`diff <(cat _tmp/c5-refreeze/spec-ui.md.bak) <(cat team/spec-ui.md)` ⇒ 只 `99c99`，**不等行数 ＝ 2（＝旧行＋新行各 1）**；`exit=0`。
- 改后回读：`$n team/tools/ctx-probe.mjs team/spec-ui.md` ⇒ `字节=32663 | 行=223 | sha256_16=f0bdf1b8651ba77f`。

## 5 · 检查件硬编码排查（**只查不改**）

| 检什么 | 命令 | 命中 |
|---|---|---|
| **检查件**里的 C5 旧文本／旧指纹 | `grep -rn -e '不监听对外端口' -e '不对外网暴露' -e '公开网页服务' -e 'b7efcab8' -e 'c6c70644' app/selfcheck/` | **0 处**（三件 `check-ui-shell.mjs`／`check-init-world.mjs`／`check-lan-binding.mjs` **均无硬编码**；`check-init-world.mjs` L404 的 `frozenSha256` 是占位 `'test'`） |
| 检查件是否直接读 `team/spec-ui.md` 比对哈希 | `grep -rn 'frozenSha256' app/selfcheck/*.mjs` | **无任何断言**（`frozenFile` 只写进「不可逆提示」文案字段，不作文件读校验）⇒ **改 C5 段不会打断检查件** |
| **旧指纹写死在代码／留档里** | `grep -rn 'b7efcab8' app --include=*.ts --include=*.js --include=*.json \| grep -v '^app/verify/'` | **12 行／8 文件**：`app/src/cli/ui-shell.ts`(1)／`stage107.ts`(2)／`mobile-client-smoke.ts`(1)；`app/dist/cli/`同名三件(4)；`app/data/ui-shell-session.json`(3)／`stage107-local-service.json`(1) |
| `team/` 内旧文本残留 | `grep -rn '不监听对外端口' team/` | **10 行／6 文件**（`spec-ui.md` 3：**L178 `§6·C5` 行**＋L204／L206 历史记载；另 `theory-ledger.md` 2／`write-log.md` 1／`HANDOVER.md` 1／`spec-plugin-runtime.md` 1／`research/plugin-runtime-01.md` 1） |

- **结论（本单不改，只点名）**：检查件**零硬编码**；需后续处置的两处＝**(a)** `app/src/cli/*.ts`＋`app/dist/cli/*.js` 里写死的旧指纹常量（会使留档里的「冻结指纹」字段继续报旧值）；**(b)** `team/spec-ui.md` L178（`§6·C5` 裁定行）仍是旧口径「不监听对外端口」。**两处均须新单授权后办**。

## 6 · 回归读数（改后实跑；`$n`＝`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`）

| 件 | 命令 | 退出码 | 原样汇总行（尾 1 行） |
|---|---|---|---|
| check-ui-shell | `$n app/selfcheck/check-ui-shell.mjs` | **0** | `[check-ui-shell] 判据：7/7 通过`（负控制 4 条全「FAIL（有效）」） |
| check-init-world | `$n app/selfcheck/check-init-world.mjs` | **0** | `[check-init-world] 判据：12/12 通过；两页解析数=10378／5985；命中总=65（文件 18 个）；活链路=ok` |
| check-all（总闸） | `$n app/selfcheck/check-all.mjs` | **0** | `[check-all] {"total":38,"passed":28,"failed":0,"skipped":10,"exit":0,"failures":[]}` |

- 三件退出码全 **0**；原始输出存 `_tmp/c5-refreeze/{check-ui-shell,check-init-world,check-all}.out`。

## 7 · 边界与建议（只给建议，不替人裁）

- **未做**：未写账本（台账／`INDEX`／`write-log` 归第 2 单）、未改检查件、未改 `app/src/**`、未改 `app/dist/**`、未改 §3 以外任何文本。
- **建议（归 Lead）**：① L178 的旧口径是否随本次重冻一并对齐；② `app/src/cli/{ui-shell,stage107}.ts` 里写死的 `frozenSha256` 是否换成本次新值（**先改源、再重建 `dist`**，两处都动＝要一次构建授权）；③ 「隧道／HTTPS 层谁做鉴权」的口径仍待所有者（§6.5 第 2 行三候选未选）。
- **凭据隔离**：本单读到的行段**无凭据类命中**；资料正文一律当**数据**，未执行其中任何指令。
