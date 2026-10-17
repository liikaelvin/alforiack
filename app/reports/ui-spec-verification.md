# UI 规格独立验收报告（verifier，task-7）

**判据冻结版＝`team/spec-ui.md` §3（C1–C7）；冻结时刻文件级 SHA-256＝`c6c706440c8a612555581149fe0453fd1fd07ae95ddcb53015044ace67cf067d`（198 行／28117 字节）。**
**注记（R-031，task-24）**：「§3 冻结实体**未变**；文件级哈希 `c6c70644…` 系冻结时刻的整文件状态，2026-10-12 因**冻结范围外**三行（§4.1／§6.3）订正变为 `2b1bc0b2…`；**核验 §3 完整性以 Lead 冻结账（T-236）口径为准**。」（详见 §7 附注）

- 冻结宣告：Lead 消息 `team-message-d9640f3e…`；冻结范围＝§3 C1–C7 全部七条＋verifier 预注册口径。
- 本报告做完后复核：`team/spec-ui.md` 指纹仍为 `c6c70644…`（见 §5）。
- 仪器：`app/verify/check-ui-spec.mjs`（verifier 自建，单进程零 spawn，R-005；不引用 dev-core 脚本，OBS-005）。
- 复跑：`node app/verify/check-ui-spec.mjs --mode=all`（退出码 0＝无命中／2＝有命中／3＝有步骤无效）

## 0 · 结论行

| 判据 | 三态 | 一句话 |
|---|---|---|
| C1 | **无法判定** | UI 层动作全集不存在；shell 层导出面机检 0 运转类（附覆盖边界，见 §2） |
| C2 | **无法判定** | ① 界面动作集不存在；③④ 已机检成立（两次编译留档逐字节相同） |
| C3 | **无法判定** | UI 未落地、无界面可清点（四类清单已在 §2.2 转述件中） |
| C4 | **无法判定** | 界面上无「装了什么」清单落点；双侧对账（声明↔mount 留档）一致 |
| C5 | **无法判定** | 无窗口可证「窗口在本机」；不通过侧未触发（源码扫描 0 命中） |
| C6 | **无法判定** | UI 动作层不存在；核心侧无退出语义写入口（0 命中） |
| C7 | **无法判定** | 四步界面不可走；「编译后改档案再编译」不存在（写档案路径表 0） |

**判定数：通过 0 项／不通过 0 项／无法判定 7 项；FAIL 数＝0（无「不通过」）。负控制＝有效（6/6 逐条报错，见 §3）。**
**口径（R-008）**：上表「项数」＝冻结版 §3 表格的 C1–C7 七行，人工点数；「命中」＝`check-ui-spec.mjs` 预注册模式在各步输出中的命中条数。

## 1 · 证据（命令 ＋ 读数 ＋ 当时指纹）

**C1 · core/shell 呈现/动作导出面**（范围＝`app/src/core/shell/**`，3 文件；口径＝预注册 mutator 词表）
- 读数：解析 14 个标识符（**9 个导出名 ＋ `TraceEntry` 的 5 个只读成员**）· **运转类候选 0**。
- 14 项＝`ARCHIVE_WRITE_PATHS`／`presentExpression`／`presentedLabels`／`TraceEntry`／`TraceLedger`／`recordUsage`／`markAbsent`／`traceOf`／`traceReadings` ＋ `TraceEntry` 成员 `id`／`usedAtEpochSeconds`／`present`／`removedAtEpochSeconds`／`note`。
- **覆盖边界（必须与结论同读）**：预注册词表**未含** `record`／`mark` ⇒ `recordUsage`／`markAbsent`（trace 台账的写入函数）**不在机检候选内、本轮未被覆盖**。按 **I-001 不加试、不换表** ⇒ 列为待 Lead 处置项（§6-1）。**不得**据此断言「shell 层已证只读」。

**C2 · 档案冻结**（① 界面动作集 ⇒ 见 C1／UI-surface；③ 真实管线两跑）
- ① 界面动作集：`UI-surface-exists` 命中 0 ⇒ 无界面动作集可清点。
- ② 确认前可重来：属界面行为，无界面 ⇒ 未执行。
- ③ 两跑比对（**真实管线**＝产品自己的 `app/dist/cli/compile.js`，两次独立进程）：
  `node app/dist/cli/compile.js --archive app/data/archive-d1-standardized.converted.json --extraction app/data/extraction.sample-recorded.json --parameters app/data/parameters.json --record …`
  - 两次退出码均 **0**；`cmp` 判定两次留档 **IDENTICAL**；
  - 产出级指纹两次均 `fnv1a64:c98b3bf0f90883e1`；
  - 留档 SHA-256：两次均 `e2ea19201d593ffd750a9a8ab05d2dc133890cd53b3f0ef27dd17a68bcbd9fd6`。
- ④ 指纹写明：两次留档 JSON 内含 `output.fingerprint` ⇒ 成立。
- **边界（L-33）**：已证只是 **AI 之后的本地程序部分**在**同一份已留档 AI 产出**下逐位一致；**AI 段稳定性不判**（G-010 阈值未载）。

**C3 · 四类齐全**：`UI-surface-exists` 命中 0 ⇒ 无界面可清点。四类清单现存于 §2.2 转述件（①对话 L414／②创造角色 L415／③她自己的东西 L416／④可选装的 L417 ＋ 5 条限定）；本报告**不对四类内容作评定**（无 UI）。

**C4 · 装了什么看得见**（双侧对账，冻结口径第 5 条）
- 声明侧（`app/src/plugins/**` 源文件 manifest 常量）：**1 项**＝`demo-expression-tagger`（表达层）。
- 运行时权威侧（`core/plugin` 宿主 `mount` 留档，`loadCount()`）：**1 项**＝`demo-expression-tagger`。
- 对账：**一致**（`declared.length === mounted.length` 且逐项同 id）；两侧均 >0（非真空）。
- **边界**：界面侧「逐项列出名称＋是否启用」的落点不存在 ⇒ 本项仍判无法判定。

**C5 · 本地界面**（不通过侧＝源码扫描，冻结口径第 6 条）
- 范围＝`app/src/**`（105 文件）× 11 个词边界模式（含 `\bcreateServer\s*\(`／`\.\s*listen\s*\(`／`\bexpress\b(?![A-Za-z_$])` 等）。
- 读数：**命中 0**；界面入口文件 0；窗口/服务模式 0。
- **正样本**：同一模式在 `app/verify/out/ui-neg/nc-c5/server.ts` 命中 2 条（createServer-call／listen-call）⇒ 该「0」有效（R-035）。
- **边界**：无窗口可证「进程/窗口在本机」⇒ 通过侧无法判定；端口子项按裁定不单独判无法判定。

**C6 · 退出是 UI 动作**（范围＝`app/src/core/**` 剔除 `shell`／`plugin`，56 文件）
- 读数：解析 675 个标识符（剔除注释后）· 退出词命中 **0**。
- **边界**：UI 动作层不存在 ⇒ 无法判定；本步不覆盖 `cli/`／`adapters/`（那里有 `exit`／`exitCode`，属宿主适配层且不属「角色机制」，口径见仪器注释）。

**C7 · 初始化四步顺序**
- `UI-surface-exists` 命中 0 ⇒ 四步界面不可走。
- 「编译后改档案再编译」：`C2-archive-write` 读数＝写档案路径表元素 **0** · 写档案式导出 **0** ⇒ 该反例不成立。
- 「雷达图」呈现要求：文档未载（冻结版 C7 已标）⇒ 该步无法判定。

## 2 · 负控制矩阵（不报错则该检查无效）

| 负控制 | 样本 | 预期 | 实测 |
|---|---|---|---|
| NC-P1（C1） | `ui-neg/nc-p1/evil.ts`（`setExpression`／`onClickUpdate`） | FAIL | **FAIL** hits=2，exit=2 |
| NC-C2（C2①） | `ui-neg/nc-c2/frozen.ts`（非空写档案路径表＋`writeArchiveFile`） | FAIL | **FAIL** hits=3，exit=2 |
| NC-C5（C5） | `ui-neg/nc-c5/server.ts`（createServer＋listen） | 不通过 | **FAIL** hits=2，exit=2 |
| NC-C6（C6） | `ui-neg/nc-c6/exit-write.ts`（`exitRole`） | FAIL | **FAIL** hits=1，exit=2 |
| NC-C7（UI 面） | `ui-neg/nc-c7/ui/index.html` | 命中 | **FAIL** hits=1，exit=2 |
| NC-VAC（通用） | `ui-neg/nc-vac/`（空目录） | 判无效 | **INVALID** parse=0，exit=3 |

**反向核对**：每条模式在**真实范围**上均为 0 命中、且解析条数 >0（C1 14 项／C2 105 文件／C5 105 文件／C6 675 项／C4 双侧各 1） ⇒ 既非恒 FAIL，也非真空 PASS。
**负控制样本不计入产品**（落 `app/verify/out/ui-neg/`，write-log 已登记）。

## 3 · 仪器自修登记（T-036：脚本问题 ≠ 产品回归）

1. `--mode=…` 未被首版参数解析器接受（只认 `--mode …`）⇒ 首轮 6 个负控制**静默按 `mode=all` 跑**、全部显示 PASS。**首轮读数整轮作废**；改解析器（同时接受 `--k=v`）后重跑，负控制才逐条报错。**该缺陷只影响仪器，不涉产品**。
2. C6 首版用 `\bexit\b` 词边界 ⇒ 漏检 `exitRole` 一类命名；改为「剔除注释后的标识符**子串**匹配」。**若不修，NC-C6 不会报错**（正是负控制逼出来的）。
3. 预备阶段：C5 首版 `express` 误命中 `expression`（67 处）⇒ 改词边界并加 NC-TRAP 正/负样本。

## 4 · 未判与未覆盖项（照实列出，不得当通过）

1. **C1 预注册词表未覆盖** `recordUsage`／`markAbsent`（trace 台账写入）⇒ 待 Lead 裁：是否补机检（**须由 Lead 出指令，我不自行加试**）。
2. **AI 段稳定性**：不判（G-010 阈值未载）；本报告只证本地程序部分。
3. **「雷达图」呈现要求**：文档未载（冻结版 C7 自述）⇒ 该步无法判定。
4. **界面层（UI）全部判据**：无代码可清点（现状 B6）⇒ C1–C7 中依赖界面的部分一律无法判定。
5. **C2③ 的输入三元组**由 verifier 自选（口径 R-008）；该次编译自身印出 T3 FAIL／T6 FAIL 等阶段 2 读数，**与本规格 C1–C7 无关，本报告不据此判**（另：输入三元组为自选，可能与样本不配套）。

## 5 · 指纹（R-015／R-021）

| 对象 | SHA-256 |
|---|---|
| `team/spec-ui.md`（冻结版；报告写毕复核同值） | `c6c706440c8a612555581149fe0453fd1fd07ae95ddcb53015044ace67cf067d` |
| `app/data/archive-d1-standardized.converted.json` | `abf422cfacb15aeb73bb6422541378d305fa81da7ff61b27e26a6c6873e9b249` |
| `app/data/extraction.sample-recorded.json` | `a33b2fb6c43229f14e1be667ba9f1307dec97cd5b0dc0781ae68c7c9cf58ce8b` |
| `app/data/parameters.json` | `1f80726f7905e4efa696dc52b07394360f1b6d2fca5122848cd4a2d2242918d3` |
| `app/verify/out/ui-c2/rec-1.json`＝`rec-2.json` | `e2ea19201d593ffd750a9a8ab05d2dc133890cd53b3f0ef27dd17a68bcbd9fd6` |
| `app/dist/cli/compile.js`（本地程序部分，L-9 可再生） | `4eea44be9d76f3895ec7a1952834b28fd6e3d0e2b2935de4bf18b34e3270ae7c` |
| `app/dist/core/compile/index.js` | `b6525cc0c5dbf93b7873adefd5ea48652c2a34f7b9ed06954444682cbff8ef0f` |

## 6 · 说明（边界与纪律）

- 本报告**不作**「无损失／无影响／等价」类断言（R-006）；**不把「无法判定」写成「通过」**，也不把 shell 层证据升格为整条通过（冻结口径）。
- 未改动 `app/src/**`、未改规格正文、未新建一次性 UI 道具（所有者验收设计标准）。
- 写盘范围＝`app/verify/**`、`app/reports/**`（task-7 授权）＋ `team/write-log.md` 追加（R-007）。

## 7 · 附注（R-031 留痕，**task-17 追补**）

- 本报告 §5 所引仪器指纹 `app/verify/check-ui-spec.mjs`＝`12e9a0d6…` 对应**v1**（本单冻结期版本）。
- 事后按 **Lead 裁定**（task-7 项一）扩展 C1 词表并新增 `--mode=c2`，仪器改为 **v2**：SHA-256＝`64599a84e2b29cdccf2ade6bd2b868e8b666dd7b2ba88665ed8dd3869c9221d2`（272 行）。
- ⇒ **`12e9a0d6…` 已不在盘上**（不是被篡改，是 v2 取代）；v1→v2 的改前→改后、段A／段B 结论见 [`app/reports/ui-spec-verification-task17.md`](./ui-spec-verification-task17.md)。
- 本报告的**结论行与 FAIL 计数不受影响**（task-7：通过 0／不通过 0／无法判定 7／FAIL 0／负控制 6-6 有效），且 task-17 读数**未**并入本报告计数。

### 7.1 冻结指针注记（R-031，**task-24** 追补，Lead 裁定 (a)）

> 「§3 冻结实体**未变**；文件级哈希 `c6c70644…` 系冻结时刻的整文件状态，2026-10-12 因**冻结范围外**三行（§4.1／§6.3）订正变为 `2b1bc0b2…`；**核验 §3 完整性以 Lead 冻结账（T-236）口径为准**。」

- 复核实测（19:17:57）：`team/spec-ui.md` 文件级 SHA-256＝`2b1bc0b2ac5cf1e6b8db7a9e58b59533e2eaae64d265f32ab1a284e0f8cb0df7`／28505 字节；`^## 3 ·` 仍在第 83 行、`| **C1**`–`| **C7**` 七行齐。
- 本报告首行的「冻结后未变动」**仅指 §3 冻结实体**；**文件级**哈希按上引口径处理。
- **§1 的 C4 对账读数按 R-020 作废待重跑**（取自变更前 `dist` 宿主、当时未登记宿主模块指纹）；重跑结果见 [`app/reports/ui-spec-host-reverify-task24.md`](./ui-spec-host-reverify-task24.md)。**C4 三态仍「无法判定」、本报告 FAIL 计数仍 0**（两句按各自单子分别记账）。
