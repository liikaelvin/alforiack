# 全闸复查：FAIL／SKIP 逐条分类 ＋ 核未放宽断言

- 任务：`gate-sweep`（run「清红：对齐 PO-19 乙（不放宽断言）＋全闸复查」）
- 判据（开工前冻结，逐字引用任务简报，**未加试、未换词表、未改样本量**）：
  1. 先建 `app/reports/gate-sweep.md` 骨架。
  2. 全量跑 `check-all`；逐件列出 **FAIL／SKIP**（SKIP 也给原因）；分类“真问题／未取值挂起／设计如此”。
  3. 核 `fix-a1conf`：**没有放宽断言**（对比改前判据文本）；负控制仍真报错。
  4. 跑 `check-citations.mjs` 给读数。
- 证据合同命令：`app/reports/gate-sweep.md` 存在且非空 ⇒ 本件存在、非空。
- 三态口径：通过／部分通过／不通过／无法判定。「核不到」＝无法判定，绝不写成通过。
- **我另写的仪器**（不引用被验方的 `_tmp/fix-a1conf/vcheck.mjs`）：`_tmp/gate-sweep/sweep.mjs`、`_tmp/gate-sweep/skip-attrib.mjs`、`_tmp/gate-sweep/no-write-proof.mjs`。全程**只读被验件**（指纹未变，见 §5）。

## 0. 指纹（每条读数与当时指纹同时引用；推读与实跑分开标注）

| 件 | sha256[0:17] | 说明 |
|---|---|---|
| `app/selfcheck/check-all.mjs` | `7ce80e1fa09d95019` | 总闸，**改前改后同值**（本单未动） |
| `app/selfcheck/check-a1-rest.mjs`（现件） | `41e5d9fda62907d7a` | 192 行 |
| `app/reports/spec-a1-rest.md`（现件） | `ec199a2cc39abe904` | 94 行 |
| `app/selfcheck/check-citations.mjs` | `adf51cac070e2f3ee` | 总闸外单跑件 |
| `app/src/core/numeric/forgetting.ts` | `7d486d6cfd7cc2082` | 被测实现（本单未动） |
| `app/dist/core/numeric/forgetting.js` | `da7672cf0d50e1be2` | 被测产物（本单未动） |
| **改前基线** `check-a1-rest.mjs` | `3920dddace42f2850` | 178 行；取自 `_tmp/reg-miss9/sb/**` 与 `_tmp/verify-miss5/mirror/**` **两份同指纹快照** |
| **改前基线** `spec-a1-rest.md` | `4e4903cf99f7076d5` | 92 行；同上两份快照＋`_tmp/verify-miss4/mirror/**` 共三份同指纹 |

基线可信度：两份 check 快照 `diff` 完全相同，三份 spec 快照同指纹；对同一 `dist` 实跑改前基线得 **`FAIL=A1-④5-a, CONF-1`**，与任务简报「failed=1、失败断言＝CONF-1」逐字吻合 ⇒ 该快照确为**改前判据文本**。

## 1. 全量总闸（实跑）

```
$ "C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe" app/selfcheck/check-all.mjs
exit=0
[check-all] {"total":105,"passed":87,"failed":0,"skipped":18,"exit":0,"failures":[],"skipList":[...]}
```
- **FAIL＝0 件**（改前 failed=1＝`check-a1-rest.mjs`）⇒ 本单要扫的红**已清**。
- 逐件 FAIL 清单：**空**。故「FAIL 分类计数」＝真问题 0／未取值挂起 0／设计如此 0。

## 2. SKIP 18 件逐条分类

SKIP 分两层：**总闸层 18 件**（`check-all.mjs` 只读口径过滤掉、不跑）、**单件层**（`check-a1-rest.mjs` 内部 `SKIP=4`）。两层都已逐条列出。

### 2.1 总闸层 18 件（原因＝总闸自述；读数＝我在沙箱 `_tmp/gate-sweep/sb/` 实跑，原仓不被写）

| # | 件 | 总闸给出的原因 | 沙箱实跑 | 分类 |
|---|---|---|---|---|
| 1 | `check-all.mjs` | 自身（避免递归） | exit=1（跑别件） | **设计如此** |
| 2 | `check-apk-build.mjs` | 含 `child_process`／spawn | exit=0 | **设计如此**（多进程件，须单跑） |
| 3 | `check-ascension.mjs` | 含 `child_process`／spawn | exit=2 前置不满足：`_tmp/impl-ascension/build/core/authority/ascension-flow.js` 不存在（tsc status=1） | **未取值/未产出挂起** |
| 4 | `check-citations.mjs` | 含写操作（总闸不改盘） | exit=0 | **设计如此** |
| 5 | `check-code-health.mjs` | 含写操作 | exit=1，红＝① `cli/ui-shell.ts:439`／`core/expression.ts:425` 越 400 行 | **真问题（既有线，非本单引入）** |
| 6 | `check-datum-consistency.mjs` | 含写操作 | exit=0 | **设计如此** |
| 7 | `check-debug-page.mjs` | 含写操作 | exit=2 前置不满足：读不到 `_tmp/impl-debug/debug-page.html` | **未产出挂起** |
| 8 | `check-diary-ui-partial.mjs` | 含写操作 | exit=0（9/9 通过） | **设计如此** |
| 9 | `check-init-world.mjs` | 含 `child_process`／spawn | exit=0 | **设计如此** |
| 10 | `check-miss-diary.mjs` | 含写操作 | exit=0（failed=0） | **设计如此** |
| 11 | `check-stage3b.mjs` | 含写操作 | exit=0 | **设计如此** |
| 12 | `check-stage4.mjs` | 含写操作 | exit=0 | **设计如此** |
| 13 | `check-tomb.mjs` | 含 `child_process`／spawn | exit=2 前置不满足：`_tmp/impl-tomb/build/core/authority/tomb.js` 不存在（tsc status=1） | **未产出挂起** |
| 14 | `check-turn-model.mjs` | 含 `child_process`／spawn | exit=1，5/9 通过；④ `--model api` 未接线（需凭据）、②`--model stub` 需本地模型 | **真问题（未接线/环境挂起）** |
| 15 | `check-ui-line.mjs` | 含 `child_process`／spawn | exit=0（14/14） | **设计如此** |
| 16 | `convert-standard-sample.mjs` | 含写操作 | exit=0（**是生成器**） | **设计如此** |
| 17 | `extract-real-model-record.mjs` | 含写操作 | exit=0（**是生成器**） | **设计如此** |
| 18 | `import-graph.mjs` | 含写操作 | exit=0（**是生成器**） | **设计如此** |

**总闸层分类计数**：设计如此 14 ／ 未取值（未产出）挂起 3 ／ 真问题 2（`check-code-health` 行数线、`check-turn-model` api 未接线）。**本单引入的 SKIP＝0**（总闸清单未变）。

沙箱读数可信度声明（**不采用**为总闸结论）：沙箱内跑 `check-all` 得 26 件失败，那是**沙箱缺 `app/node_modules` 与 `_tmp/**` 产物**所致，且其中 12 件在沙箱**通过**、与「真 repo 总闸 failed=0」矛盾 ⇒ **该 26 失败判为仪器环境假象，不记作真问题**；对照读数见 `_tmp/gate-sweep/out-skip-check-all.mjs.txt`。

### 2.2 单件层：`check-a1-rest.mjs` 内部 `SKIP=4`（都是「不记通过」）

| SKIP | 理由（件内原文） | 分类 |
|---|---|---|
| `A1-④2-e` 曲线闭式（连续 λ） | 闭式**未载** ⇒ 只给分段线性形 | **未取值挂起** |
| `A1-④5-f` 下降幅度（`ρ` 数值锚点） | `ρ`＝**未取值**；5／3 只是抽样输入 | **未取值挂起** |
| `A1-④4` `τ`／`s` 数值锚点 | `τ`／`s` 未取值 | **未取值挂起** |
| `A1-④6` `A_min`／`span` | 两参未取值 ⇒ `A₀(情感强度=8) ≥ τ` 对账挂起 | **未取值挂起** |

**独立核对**（不引用被验方判据）：现读 `参数清单.md:274`（`d` ⚠️）／`:275`（`τ` ⚠️）／`:276`（`s` ✅ 仅方向）／`:282`（三级 cap ✅ 已定）⇒ 上述「未取值」**属实**，非「没取值就跳过」的托词；`ρ` 在 `:272–285` 段**无登记行**，与件内「未取值」一致。4 条 SKIP 均为挂起、**均未被记成通过**。

## 3. 核 `fix-a1conf`：**没有放宽断言**（对比改前判据文本）

### 3.1 逐处改动（`diff -u` 改前基线 ↔ 现件，全文见 `_tmp/gate-sweep/check-diff.txt`、`spec-diff.txt`）

check 侧共 **5 处改动**（+3 新断言、1 改期望、1 改登记对象）：

| 处 | 改前（`3920dddace42f2850`） | 改后（`41e5d9fda62907d7a`） | 判读 |
|---|---|---|---|
| `A1-④5-a`（:146） | 「实现**字面复现** `min(max(0,O−n·ρ),cap)`」期望模型＝`modelEffLiteral` | 「实现**复现乙式** `O−min(max(0,n·ρ),cap)`」期望模型＝`modelEffDecrementOnly` | **改期望（对齐 PO-19 乙裁定）**；仍是 4 例同容差 `1e-12`，**未减例、未放容差** |
| `A1-④5-a2`（:147–148） | 无 | 新增：显式 `capScope:'total'` 仍须**字面复现夹总量旧式** | **新增更严**（旧口径不许静默删除） |
| `A1-④5-g`（:164–167） | 无 | 新增：`n=0` ⇒ `O_eff = O(t) = 66.3` **不变**（`O(1天)=66.3 > cap=60` 不再被压） | **新增更严** |
| `CONF-1`（:169–172） | 断言「冲突**在场**（默认口径）」`confOne !== 66.3 && === 60` | 断言「冲突**在旧字面式口径内**在场（显式 `'total'`）」同式 | **同断言式，只把口径限定改到显式 `'total'`**（原默认识读随裁定移到 total） |
| `CONF-2`（:173–175） | `Math.min(o, 20) === 20` 纯文字式 | 改为**实调** `effectiveForgetting({...,capScope:'total'}) === 20` | **由文字式改为实调被测实现（更严）** |
| `NC4`（:178–180） | 无 | 新增：夹总量读法下**同一判据函数** `n0Invariant` 必判 false | **新增负控制**（负控制 3→4） |

**改前 5 条判据名逐条仍在现件、且逐条 PASS**：`A1-④1-a/b/c`、`A1-④3-a/b/c/d/e/f`、`A1-④2-a/b/c/d`、`NC1`、`A1-④5-b/c/d/e`、`CONF-1/CONF-2`、`NC2/NC3`。**删除＝0 条**（改前 `PASS=21＋FAIL=2 = 23` 条 → 现件 `PASS=26` 条 = 23＋3 新增）。

### 3.2 我另写的负控制矩阵（**不采用**被验方读数；实跑读数，仪器 `_tmp/gate-sweep/sweep.mjs`）

| 突变 | 实跑读数 | 判读 |
|---|---|---|
| 原样（现件） | `exit=0 PASS=26 SKIP=4 FAIL=0`；`负控制=4` | 正样本通过 |
| ①「封顶写成 `max`」（乙式独立模型改 max） | `exit=1 FAIL=2 → A1-④5-a, NC2` | **判据真报错** |
| ②「默认口径改回夹总量」（沙箱 dist/src 副本改 `DEFAULT_CAP_SCOPE='total'`） | `exit=1 FAIL=2 → A1-④5-a, A1-④5-g` | **判据真报错**；`NC4` 因传显式 `'total'` 不受默认影响（设计如此） |
| ③「乙式加下夹 0」（旧判据②下界读法） | `exit=1 FAIL=1 → A1-④5-a`（`O=36,n=4,ρ=5,cap=20` ⇒ 21 被下夹到 0） | **旧判据②仍有齿** |
| ④ 改前基线对新 dist | `exit=1 FAIL=2 → A1-④5-a, CONF-1`、`负控制=3` | 与任务简报「failed=1／失败断言＝CONF-1」**逐字吻合** |

`[gate-sweep/instr] 汇总：原样全过=true 三个突变均真报错=true 全部通过=true`（`INSTR_EXIT=0`）。

### 3.3 结论：**真无放宽**（判据：改前文本逐条比对 + 负控制真报错）

- **删除＝0、减例＝0、放容差＝0、改松阈值＝0**；改的只有「按 PO-19 乙裁定改判 1 处期望」+「新增 3 处更严」。
- 规格侧 `spec-diff.txt` 同旨：两处字面式 `min(max(0,O−n·ρ),cap)` → `O−min(max(0,n·ρ),cap)`（§1.2:38、§1.5:57），**旧式未删**（在场合＋`A1-④5-a2` 咬住），并**新增两条 ⚠️ 登记**（§1.2:40 判据⑤、§1.5:60 判据② 在乙式下**不再被蕴含**）——**这两条判据文本原样保留、未被改松、未声称已废**。
- **我不认领的部分**：判据⑤／判据② 与乙式的**蕴含缺口**（`n=0` 且 `O(t)>cap` 破上界；`n·ρ>O(t)` 破下界）仍**未决**，属口径变更、须所有者裁定。本单只核「没被悄悄放宽」＝**是**。

## 4. `check-citations.mjs` 读数（实跑）

```
$ ".../node.exe" app/selfcheck/check-citations.mjs
exit=0
CITATIONS total=1168 exact=402 lineoff=474 textmismatch=0 undecided=292
REPORT .../app/reports/citation-audit.md
HOTSPOTS app/reports/init-db-B-section.md=73 team/theory-ledger.md=48 app/reports/task-b14-hanglist.md=39 team/write-log.md=31 app/reports/time-sweep-assets.md=29 app/reports/qa-admin-ascension.md=21 team/qa-god-vs-wall.md=20 app/reports/rebuild-blueprint.md=19
```
- `textmismatch=0`（**无「行号偏移改文本」类污染**）、`exit=0`。
- 注：该件是**生成器**（写 `app/reports/citation-audit.md`，mtime 2026-10-16T10:58Z）⇒ 在总闸层被「含写操作」跳过属**设计如此**；其生成物不在本单写域，我未编辑。二次跑得**同一读数**（`total=1168 exact=402 lineoff=474 textmismatch=0 undecided=292`）⇒ 读数稳定。

## 5. 只核不写（我未动被验件；读数带指纹）

- 被验三件指纹**开工→收工未变**：`check-a1-rest.mjs`＝`41e5d9fda62907d7a`、`spec-a1-rest.md`＝`ec199a2cc39abe904`、`check-all.mjs`＝`7ce80e1fa09d95019`（mtime 分别 2026-10-16T10:54Z／10:54Z／2026-10-13T10:08Z，**均早于我本次开工**）。
- `app/**` 中 mtime 晚于我沙箱起点者**仅 2 件**：`app/reports/citation-audit.md`（＝上条 SKIP 生成器**设计如此**的输出）、`app/reports/gate-sweep.md`（＝本件）。⇒ 我的沙箱实跑**未写原仓**。
- 沙箱写盘全落在 `_tmp/gate-sweep/sb/**`（我的写域内）。
- **旁证**（任务约束 3「不得新增写入口（仍恰 5 条）」）：现读源文本 `app/src/adapters/ui-api.ts` 的 `WRITE_ACTIONS` ＝ **5 条**：`["'POST /init/archive'","'POST /init/compile'","'POST /init/confirm'","'POST /init/restart'","'POST /turn'"]`。沙箱实跑 `check-code-health` ⑥ 亦 `条数=5;期望=5`；其汇总里「写入口 6 条 ⇒ FAIL（有效）」是**负控制标签**，非实际读数（勿误读）。

## 6. 三态结论

| 项 | 结论 |
|---|---|
| 骨架先落盘 | **通过**（本件首步创建） |
| 全量总闸：FAIL 逐件列出 | **通过**：FAIL＝**0 件**，清单为空（无「逐件」可列，已声明） |
| 全量总闸：SKIP 逐件列出＋原因＋分类 | **通过**：总闸层 18 件 + 单件层 4 条，逐条给原因与分类（设计如此 14／未取值挂起 3／真问题 2；单件层 4 条全为未取值挂起） |
| 核 `fix-a1conf` 未放宽断言（对比改前判据文本） | **通过**：删除 0、减例 0、放容差 0；改期望 1 处（对齐裁定）＋新增 3 处更严 |
| 负控制仍真报错 | **通过**：3 个突变全部真报错；改前基线对本 dist 复现 `A1-④5-a,CONF-1` 红 |
| `check-citations.mjs` 读数 | **通过**：`total=1168 exact=402 lineoff=474 textmismatch=0 undecided=292`，exit=0 |
| 未引入 SKIP／新增写入口 | **通过**：总闸 SKIP 清单未变；写入口仍 5 条 |
| 越本单写域 | **通过**：仅写 `app/reports/gate-sweep.md` ＋ `_tmp/gate-sweep/**` |

**遗留（登记，不在本单判据内、不算作通过）**：① 判据⑤／② 与乙式的蕴含缺口仍交所有者；② `check-code-health` 行数红（`cli/ui-shell.ts:439`、`core/expression.ts:425`）与本单无关，属既有线；③ `check-turn-model` ④ `--model api` 未接线；④ `ascension`／`debug-page`／`tomb` 三件缺本机产物（`_tmp/impl-*/build/**`）故无法判定，**不记作通过**。
