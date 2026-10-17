# task-17 报告：段A（C1 词表扩展）＋ 段B（C2③ 配套输入复跑）

**分账声明**：本报告属 **task-17**，与 **task-7** 分开记账。**段B 的读数不得混进 task-7 的 FAIL 计数**；task-7 结论**不变**（通过 0／不通过 0／无法判定 7／FAIL 0／负控制 6-6 有效）。
**冻结版复核**：`team/spec-ui.md` §3 冻结实体；本单复核时点（19:11:10）**文件级** SHA-256＝`c6c706440c8a612555581149fe0453fd1fd07ae95ddcb53015044ace67cf067d`。
**冻结指针注记（R-031，task-24 追补，Lead 裁定 (a)）**：「§3 冻结实体**未变**；文件级哈希 `c6c70644…` 系冻结时刻的整文件状态，2026-10-12 因**冻结范围外**三行（§4.1／§6.3）订正变为 `2b1bc0b2…`；**核验 §3 完整性以 Lead 冻结账（T-236）口径为准**。」
**仪器**：`app/verify/check-ui-spec.mjs` 本单内更新为 **v2**（SHA-256 `64599a84e2b29cdccf2ade6bd2b868e8b666dd7b2ba88665ed8dd3869c9221d2`，272 行）；改动依据＝**Lead 裁定**（task-7 项一），**非 verifier 自行加试**（I-001）。
**口径（R-008）**：下述「命中／候选」＝仪器模式在指定范围上的命中条数；扫描范围与文件类型逐段写明。

---

## 段A · C1 词表扩展与「纯函数 vs 有副作用」两栏

### 改动（R-031 改前→改后）

| 项 | 改前（v1，冻结版预注册） | 改后（v2，Lead 裁定追补） |
|---|---|---|
| C1 mutator 词表 | `set｜write｜edit｜mutate｜update｜delete｜remove｜add｜put｜patch｜apply｜commit｜save｜click` ＋ `on[A-Z]` | v1 ＋ **`record｜mark｜append｜push｜splice`**（`write` 已在 v1） |
| 分类要求 | 命中即候选 | 命中后**分两栏**：**纯函数（无副作用）** vs **有副作用／写调用点**；判据＝**有没有副作用**，不是名字像不像写 |
| 附加要求 | — | 查「**痕迹账本由谁持久化**」；并判「是否存在**用户动作可触发**的写痕迹入口」 |

### 重扫读数

- 范围＝`app/src/core/shell/**`（`.ts`，3 文件，剔除注释外的导出名＋类型成员）。
- 读数：解析 **14 个标识符**（9 个导出名 ＋ `TraceEntry` 的 5 个只读成员）· **候选 2 个**＝`recordUsage`、`markAbsent`（仪器 exit=2）。

### 两栏分类（逐条读码核，非按名判）

| 栏 | 条目 | 依据（读码） |
|---|---|---|
| **纯函数（无副作用）** | `recordUsage` | 入参 `ledger`＋`{id,atEpochSeconds}`，返回**新数组**；无 I/O、无外部状态写入（`trace.ts` L30–44） |
| **纯函数（无副作用）** | `markAbsent` | 入参 `ledger`，`map` 返回**新数组**；无 I/O（`trace.ts` L47–58） |
| **有副作用／写调用点** | **0 条** | `core/shell/**` 内无 `fs` 写、无外部可变状态写入；`traceOf`／`traceReadings` 为读；`ARCHIVE_WRITE_PATHS` 为数据（空表） |

### 痕迹账本由谁持久化（Lead 指定的关键一项）

- 全库（`app/src/**` 口径）检索 `recordUsage｜markAbsent｜traceOf｜traceReadings｜TraceLedger`：**唯一调用点＝`app/src/cli/stage95.ts`**（L23／L108–L119），即**后段场景运行器**。
- 语义：`ledger` 由**调用者传入并持有**，`core/shell/trace.ts` 自身**不落盘**；stage95 把读数经 `writeRecordFile` 写成**运行器留档**（`app/data/stage95-p5-trace.json`），属**系统写入、非用户触发**。
- **用户动作可触发的写痕迹入口：无**——无 UI 层（界面入口文件 0／窗口模式 0，见 task-7 `UI-surface-exists` 读数）；唯一调用点是 CLI 场景运行器，不是界面动作。

### 段A 结论

**C1 不因词表扩展而改判「不通过」**：两栏分类下 `core/shell` 内部**无有副作用的写入口**；按 Lead 口径——**界面硬规矩约束的是界面动作；系统内部痕迹写入不构成 C1 不通过**。
**C1 整体仍＝「无法判定」**（UI 层动作集不存在，与 task-7 同）；本次只是把 shell 层证据从「词表内 0 候选」升级为「**扩展词表后仍 0 条有副作用写入口**，且痕迹写入的触发源已定位」。
**仪器回归**：NC-P1（`setExpression`／`onClickUpdate`）仍 **FAIL exit=2** ⇒ 词表扩展未使该步失效。

---

## 段B · C2③ 配套输入复跑

### 配套输入（来源与配套性依据）

- **来源**：`app/reports/stage2-verification-r2.md` 第 41–43 行指名的**阶段 2 标准三元组**：
  - `app/data/archive.sample.json`＝`0b344670b697f49be4a3bf096eecc273112ffd9d051f9960ff7730abd73ab0a6`
  - `app/data/extraction.sample-recorded.json`＝`a33b2fb6c43229f14e1be667ba9f1307dec97cd5b0dc0781ae68c7c9cf58ce8b`
  - `app/data/parameters.json`＝`1f80726f7905e4efa696dc52b07394360f1b6d2fca5122848cd4a2d2242918d3`
- **未自造样本、未新建一次性道具**：三份均为 `app/data/` 下既有件。
- **配套性依据（实测，不只是出处）**：本次跑出的 **T3 PASS**（6 条 A 类全部有效）与 **T6 PASS**（29 项全部有有效覆盖）；而 task-7 用**错配**三元组（`archive-d1-standardized.converted.json` ＋ `extraction.sample-recorded.json`）时 T3／T6 为 FAIL ⇒ **task-7 那次的 T3／T6 FAIL 的成因是档案与抽取错配**（**只记事实**，不改判据、不换词表、不加试）。

### 两跑读数

| 项 | run 1 | run 2 |
|---|---|---|
| 退出码 | **0** | **0** |
| 产出级指纹 | `fnv1a64:6a8891371ef25d2e` | `fnv1a64:6a8891371ef25d2e` |
| 留档 SHA-256 | `3403bcba810113daea750b7cc9b2fe6bce1b6889328face1d47d374591909034` | **同左** |
| 留档字节 | 36825 | 36825 |

- 仪器比较：`--mode=c2` ⇒ **PASS**（`逐字节相同`，exit=0）。
- **负控制**：两份**不同**留档（`ui-neg/nc-c2b/rec-a.json` `3935f78a…` vs `rec-b.json` `71007a3c…`）⇒ **FAIL exit=2**（比较若不报错则该检查无效）。

### 段B 结论

**C2③ 机检成立**：以**同一份已留档的 AI 产出**（`extraction.sample-recorded.json`）连跑两遍真实管线编译，**本地程序部分逐字节相同**，且指纹已写进留档（C2④ 的形态）。
**边界（L-33）**：已证的只是 **AI 之后的本地程序部分**的确定性；**AI 段稳定性不判**（G-010 阈值未载）。
**与 task-7 的关系**：task-7 的 C2 **整体仍＝「无法判定」**（①界面动作集不存在）；本单只是把 C2③ 这一**子项**在**配套输入**下做实。**task-7 的 FAIL 计数不变（0）**。

---

## 指纹（R-015）

| 对象 | SHA-256 |
|---|---|
| `team/spec-ui.md`（冻结版，本单复核同值） | `c6c706440c8a612555581149fe0453fd1fd07ae95ddcb53015044ace67cf067d` |
| `app/verify/check-ui-spec.mjs`（v2，272 行） | `64599a84e2b29cdccf2ade6bd2b868e8b666dd7b2ba88665ed8dd3869c9221d2` |
| `app/verify/out/ui-c2b/rec-1.json`＝`rec-2.json` | `3403bcba810113daea750b7cc9b2fe6bce1b6889328face1d47d374591909034` |
| `app/verify/out/ui-neg/nc-c2b/rec-a.json`（负控制） | `3935f78ad14b1025b874e62571839d5487d9804afa1fe741dffa82ace415fc0b` |
| `app/verify/out/ui-neg/nc-c2b/rec-b.json`（负控制） | `71007a3c2d5dabf4ca2ffa166ec9f25cc112406c85cd570ba9a532f389ce7725` |

## 纪律

- 未改 `app/src/**`、未改规格；单进程、零 spawn（R-005）；统计带口径（R-008）；负控制逐条报错（否则判无效）。
- **仪器 v2 的改动背景**：task-7 报告所引仪器指纹 `12e9a0d6…` 对应**v1**（冻结期版本）；本单按 Lead 裁定改为 **v2**（`64599a84…`）。task-7 报告已加 R-031 留痕指向本条。
