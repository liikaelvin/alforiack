# 实现：墓碑只读面（扫墓）＋「告别」接口占位（`impl-tomb`）

**本单只改墓碑侧**；**不新增写入口**（写入口仍恰 5 条）；「留一句告别」**并入既有的「管理员动作」入口**，不新开路径。

**本件指纹**：本报告**不自带自身哈希**（自指：把哈希写进本文件即改哈希 ⇒ 恒不可自证）。
本单**代码指纹**（三个交付件，`sha256` 前 16 位）：

| 件 | bytes | sha256(前16) |
|---|---|---|
| `app/src/core/authority/tomb.ts` | 5475 | `aec3faa7a7768bcb` |
| `app/selfcheck/check-tomb.mjs` | 8817 | `af132aebf025a0bc` |
| `app/src/core/authority/index.ts` | 3587 | `7b80b6cde9deafa1` |

（三者均为写定后现盘读数。`app/reports/impl-tomb.md` 的**现盘读数**不在本文件里：见 `_tmp/impl-tomb/report-fingerprint.txt` —— 本文件一改，自身哈希即变，**写进来必然自相矛盾**。）

## 一 · 交付件

| # | 件 | 性质 | 说明 |
|---|---|---|---|
| 1 | `app/src/core/authority/tomb.ts` | **新增** | 只读面（**恰两槽**：日记备份｜那具身体）＋「告别」占位 |
| 2 | `app/src/core/authority/index.ts` | **补**（尾部追加 3 行导出） | 既有导出一行未动；**不是替换** |
| 3 | `app/selfcheck/check-tomb.mjs` | **新增** | 机检 6 判据 ＋ 负控制 2 条 |
| 4 | `app/reports/impl-tomb.md` | **新增** | 本件 |

**未动**：`ascension-flow.ts`（他单写域）、`app/dist/**`（rebuild-gate 写域）、`ui-api.ts`（写入口表一字未动）。

## 二 · 逐字依据（文件＋行号＋原样句）

| # | 出处 | 原样句 | 落到哪 |
|---|---|---|---|
| 1 | `墓碑.md` L18 | `\| **谁读它** \| **只有扫墓的人(用户)** —— **没有任何模块读它** \|` | 面**只读**、无模块读回 |
| 2 | `墓碑.md` L19 | `\| **能不能改** \| **不能** —— 「**改变不就是奸尸?**」 \|` | 出参一律 `Object.freeze`（判据 T3） |
| 3 | `墓碑.md` L27 | `> **唯一读它的是人**(扫墓)。**系统自己一眼都不看。**` | 只给人（调用方）取，不进任何计算 |
| 4 | `刺激与接口.md` L437 | `> **设计者原话**:「**哪来的管理员层?管理员一旦启用就只能干一件事:扫墓。**」` | 面外名字一律拒（判据 T1／T2） |
| 5 | `刺激与接口.md` L474 | `> 现在剩下的只有**管理员动作** —— 而它与角色内的话**不在同一侧**。` | 「告别」占位 `targetEntry: '管理员动作'` |
| 6 | `刺激与接口.md` L481 | `\| **二 · 扫墓** \| **之后的一切** —— 事无巨细都可以查验,**而一个字都写不进去** \|` | `写日记备份` 等写名**逐名拒** |
| 7 | `刺激与接口.md` L500 | `\| 解密并查阅日记备份 \| ✅ **保留 —— 而它的位置从"飞升的触发路径"改成"扫墓里的一项"** \|` | 槽 `diaryBackup`＝扫墓第一项 |
| 8 | `刺激与接口.md` L515 | `\| **死亡前的情绪断层** ★ \| 缓存 + `safe_death_record` \| **她停下那一刻的断面** —— 十维情绪、六维感情、以及当时正被注入的一切 \|` | 槽 `body`＝「那具身体」 |

引用对齐机检：`node app/selfcheck/check-citations.mjs` ⇒ `textmismatch=0`（**全文（含代码注释）**，`EXIT=0`）。

## 三 · 只读面口径（**恰两槽**）

`SWEEP_READ_SLOTS = ['diaryBackup', 'body']`：

| 槽 | 是什么 | 依据 |
|---|---|---|
| `diaryBackup` | **日记备份** | `刺激与接口.md` L500 |
| `body` | **那具身体**（死亡前角色断面） | `刺激与接口.md` L515 |

**面外的名字 ⇒ 拒**（`code: 'sweep-slot-not-on-face'`，**fail-closed，不给默认值**）：
`对话`（§8.3 L120「**无与角色对话的通道**」——该行引用仅见于既有 `ascension-flow.ts` 注释，本件不新增引用）、
`互动`（她已在飞升时停了）、`复活`（`safe_frozen` 永久终止、无解冻）、`写日记备份`／`写`／`回滚`（L481「一个字都写不进去」）。
其余任意名字 ⇒ 同一拒码 ＋ 原因句「墓碑面上没有「X」这一件」。

**未授予 ⇒ 连面都没有**：先过既有 `checkAscendedAction(attempt, '扫墓')`，拒码 `not-ascended`（判据 T4）。

## 四 · 「留一句告别」＝**只出接口占位**

`farewellPlaceholder()` 恒返回：

```
{ kind: 'farewell-placeholder', wiringState: '待接线（并入管理员动作入口）',
  targetEntry: '管理员动作', implemented: false, reason: '只出接口占位：并入既有的管理员动作入口，写入口不增' }
```

- **不写、不改世界、不落盘**（无 `writeFileSync`／无路由）；归档位置＝**既有的「管理员动作」入口**（L474），**不新开路径**。
- **归档位置已在既有代码里**：`app/src/core/protection/user-write-channel.ts` L20 注「本件不判"管理员动作合不合法"（那条通道上的约束在 `刺激与接口` §5.1 与 `理论总纲` 第六章，另属他件）」⇒ 本单**不碰该件**，只标占位。
- ⚠️ **本轮缺依据，不实现**：告别的**字数／时限／可否撤回／是否可读**＝**文档未载、所有者未给** ⇒ **不自定数值**，占位不上线。
- ⚠️ **未并轨**（如实记，不推定）：`harness/src/types/wiring.ts` L218／L235 另立**三件遗物＋断面四件**；本单只给**两槽** ⇒ 两处口径**未并轨**，本件**不新增、不删减**他处定义（越界即他单写域）。

## 五 · 机检（`app/selfcheck/check-tomb.mjs`）

| 判据 | 内容 |
|---|---|
| T1 | 只读面＝恰两件（`body,diaryBackup` 升序机读）＋面内全放行＋面外全拒 |
| T2 | `对话／互动／复活` 逐个拒且拒码＝`sweep-slot-not-on-face` |
| T3 | `view` 写入**抛错**（冻结） |
| T4 | 未授予 ⇒ 全拒且 `view === undefined`，拒码＝`not-ascended` |
| T5 | 告别＝占位（`待接线（并入管理员动作入口）`＋`implemented:false`＋键集**恰 5**） |
| T6 | `ui-api.ts` 的 `WRITE_ACTIONS` **仍恰 5**（机读原文，不信申报） |

**负控制 2 条**（都由**真模块的编译产物**派生，不是另写对照实现）：

- **N1**：`SWEEP_READ_SLOTS` 里塞进 `'对话'` ⇒ **T1／T2 必红**；
- **N2**：把 `checkAscendedAction` 调用点改成恒 `true`（拆掉扫墓闸门）⇒ **T4 必红**。

**独立复现**（不复用 `check-tomb` 的 `evaluate`，另一支脚本只读**拒码**）：
`_tmp/impl-tomb/independent-negcontrol.mjs` ⇒ 真产物 `PASS`；N1 ⇒ `FAIL(真报错)`（`code_对话` 不再是 `sweep-slot-not-on-face`）；N2 ⇒ `FAIL(真报错)`（未授予的 `fresh_code` 不再是 `not-ascended`）。

## 六 · 回归读数

| 命令 | 退出码 | 末行 |
|---|---|---|
| `node app/selfcheck/check-tomb.mjs` | **0** | `[check-tomb] 判据 8 条，失败 0 条；产物=…\_tmp\impl-tomb\build\core\authority\tomb.js` |
| `tsc -p app/tsconfig.build.json` | **0** | 无输出 |
| `node app/selfcheck/check-citations.mjs` | **0** | `CITATIONS total=1168 exact=402 lineoff=474 textmismatch=0 undecided=292`（本单新增引用后复跑） |
| `node app/selfcheck/check-all.mjs` | **1** | `{"total":105,"passed":86,"failed":1,"skipped":18,"exit":1}` |

`check-all` 的**唯一失败**＝`check-a1-rest.mjs`（记忆检索 `O_eff` 数字，正控 A1-④5-a／CONF-1 两条红；**单跑 exit 1**）。

**该失败与本单无关，但本件不自证"无影响"** —— 只给可核对的事实：该脚本 L50 只读 `app/src/core/numeric/{activation-seconds,forgetting,time-axis}.ts` 三件，**全文不含 `authority`**；且它的失败自报为「规格冲突（CONF-1）」＝**逻辑冲突而非回归**。⇒ **判为前置存在，待核验方独立复核**。
另：`check-tomb.mjs` 在总闸里被**跳过**（含 `spawn`，R-005）⇒ 它**不进** `failed` 计数，单跑才是它的读数；该跳过是本单**新增 1 条 skip**（不入 failed）。
