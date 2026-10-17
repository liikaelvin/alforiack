# 立规「改源即构建」＋机检窗口期（`build-rule` 落文）

- **立件**：`build-rule`（档案官自办，run `run-mvbvkgha-ifph`，2026-10-16）。
- **写域（实写四处）**：`team/spec-datum-discipline.md`（**只加行**）、`app/selfcheck/check-source-newer-than-dist.mjs`（新建）、本件、`_tmp/build-rule/**`。**未动 `app/src/**`、未动 `app/dist/**`、未写账本**。
- **性质**：立规＋加机检；不改业务代码、不放宽既有判据、不新增写入口。

## 1 · 规矩落点

| 项 | 内容 | 出处（2026-10-17T04:08Z 复算） |
|---|---|---|
| 立规位置 | `team/spec-datum-discipline.md` §9「规矩七：改源即构建」 | 第 `99` 行起至第 `108` 行止；件由 `98` → `108` 行（**只加 10 行**，含 1 行空行） |
| 规矩 A | 编辑 `app/src/**` 的单**必须同单末尾构建并留退出码** | 同件 §9「规矩 A（同单末尾构建）」，第 `102` 行 |
| 规矩 B | **重建不得作后置任务／另单** | 同件 §9「规矩 B（重建不是后置任务）」，第 `103` 行 |
| 规矩 C＋负控制 | 窗口期机检与三项控制 | 同件 §9 第 `104`／`105` 行 |
| 机检器件 | `app/selfcheck/check-source-newer-than-dist.mjs` | 新建，`92` 行；0＝0 件 stale／1＝有 stale 或 missing／2＝**本检失效** |

## 2 · 机检口径（写死）

- **stale** ＝ `mtime(app/src/**/*.ts)` **晚于** `mtime(app/dist/**/*.js)`（`.d.ts` 不产 `.js`，不作源）。**missing** ＝ 有源无产物。二者皆判 `FAIL`。
- 只**报**不**改**：本器**不**替人重建、**不**碰 `dist`、**不**改任何 mtime（改 mtime 即作弊，见 §9 读法）。
- `--negcontrol`：三项固定样本，每轮 `rmSync` 重建于 `_tmp/build-rule/nc/**`；**任一没响 ⇒ 退出码 2、读数作废**。
- **总闸口径（照登）**：本器含写盘（负控制样本）⇒ `check-all.mjs` 第 66 行「含写操作（总闸不改盘）」规则**跳过**它（实跑正则命中 `writeFileSync|mkdirSync|rmSync` ⇒ `true`）。故本器读数**须单跑并附在报告里**，与 `check-citations.mjs`／`check-exempt-audit.mjs` 同族；**不得**因此把本器当「已纳入总闸」。

## 3 · 读数（本单实测，同一台机、同一份源）

### 3.1 负控制／正控制（三项全响）

```
$ "$n" app/selfcheck/check-source-newer-than-dist.mjs --negcontrol
[src-newer] 控制 负·源比 dist 新⇒必报 stale：响
[src-newer] 控制 正·dist 比源新⇒必不报：响
[src-newer] 控制 负·缺产物⇒必报 missing：响
[src-newer] 源 .ts=283；stale=0；missing=0
[src-newer] PASS —— 源比 dist 新件数=0（控制 3 项全响）
```
- **注（自证有效）**：首版器件第 ③ 项**曾真报「没响」**——样本复用上一轮残留产物，`missing` 判不出；加 `rmSync` 每轮重建后转绿。⇒ 本检「失效即红、退出码 2」的通路是活的，不是摆设。

### 3.2 真树读数（窗口期开→关，全程被本器抓到）

| 时刻（UTC） | 读数 | 判定 |
|---|---|---|
| `04:07:44` | `源 .ts=283；stale=1；missing=0` ⇒ `FAIL`，`adapters/ui-api-mobile.ts(+5553ms)` | 窗口期**开着**（并行单正在改源） |
| `04:08:15` | `源 .ts=283；stale=0；missing=0` ⇒ `PASS` | 窗口期**已关** |
| `04:08:18` | `stale=0` ⇒ `PASS`，退出码 `0` | **本单末次读数：源比 dist 新 ０ 件** |

- **归因（不是本单造成，本单也不代修）**：`app/src/adapters/ui-api-mobile.ts` mtime `12:07:44.171 +0800`，其产物 `app/dist/adapters/ui-api-mobile.js` 当时停在 `12:07:38.618 +0800`（差 **5.5 秒**）；至 `12:07:47.866 +0800` 产物被**真构建刷新**，本器随即转 `PASS`。⇒ 该件属**并行单**（同 §9 规矩 A 的责任方），本单只把它当**实证样本**：**规矩要禁的那段窗口期，实跑里当场被本器抓到，且靠真构建而不是靠改判据变绿。**

## 4 · 指纹（`sha256sum`，`2026-10-17T04:08:15Z`）

| 件 | 行数 | sha256 |
|---|---|---|
| `team/spec-datum-discipline.md` | 108 | `66d61688f6de26d0a5f2e52ea7b16883b76175bb1faaba2379acbc759c7310c8` |
| `app/selfcheck/check-source-newer-than-dist.mjs` | 92 | `cb2d5841d4f65e9db5ccd461afb877096541153b8182bf0b7fed2647db80eaad` |

## 5 · 边界与未做（照登，不得当已通过）

- **不写账本**：`team/theory-ledger.md`／`team/write-log.md` 由 `reg-runL` 单写，本单不动。
- **无构建义务**：强制构建只针对「改了 `app/src/**`」的单；本单只改文档＋新增自检器，**未改 `app/src/**`** ⇒ 未跑 `tsc`、`app/dist/**` 一字未动（动了即越界到并行单写域）。
- **已知边界 1**：本器只比 `mtime`；粗粒度文件系统上「同秒改源＋未构建」可能漏报（本机 NTFS 实测亚毫秒，本批未复现）。
- **已知边界 2**：`PASS` 只作**交付前置条件**，**不**证明 dist 内容正确（内容对应另由 `check-dist-sync.mjs` 与构建退出码管）。
- **未做**：未把本器登记进 `app/selfcheck/check-all.mjs` 的例外说明（该件不在本单写域），故总闸仍按「含写操作」跳过；单跑口径见 §2。
