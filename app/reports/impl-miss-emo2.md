# 未见211·情绪/感情（第三组）—— 三条结构实现（`task-miss-emo2`）

- 写域：`app/src/core/numeric/**`、`app/selfcheck/check-miss-emo2.mjs`、`app/reports/impl-miss-emo2.md`、`_tmp/miss-emo2/**`
- 冻结清单：`app/reports/design-code-pending-master.md`（片 AFB／DD／AFA）；差异表：`app/reports/design-diff-emotion.md`
- 口径：只落**结构／枚举／只读面／谓词**；**不自定数值**；未取值的钩子一律回 `undetermined`（`undetermined.ts` 铁律 1–3）。
- **与前两批不重复**：本单三条**均未出现在** `impl-miss-emo-aff.md`（五量「面」／两维有意不进统计／`win_peak` 读「出现」）、`impl-miss-mem.md`、`impl-miss-world.md` 等已落报告里；本单**未触碰** `window-shape.ts`／`window-drift.ts`／`index.ts` 既有导出行以外的任何旧文件内容（`index.ts` 只**追加**导出块）。
- 修改文件（5 个）：`app/src/core/numeric/time-perception.ts`（新增）、`app/src/core/numeric/longing-time-edge.ts`（新增）、`app/src/core/numeric/affection-read-face.ts`（新增）、`app/src/core/numeric/index.ts`（**追加**导出）、`app/selfcheck/check-miss-emo2.mjs`（新增）＋ 构建产物 `app/dist/**`（由 `tsc -p app/tsconfig.build.json` 重新生成）。

## 落三条（依据 ＋ 改前 / 改后）

### 条目 1｜时间感知系数（主观时长）的四维结构面（新增 `core/numeric/time-perception.ts`）

- **依据（原样句）**：`感情更新机制.md` **L676**「主观时长 = 客观时长 × 时间感知系数(状态)」；
  **L681–686** 表四行「`aff_attach_anx` 焦虑高｜**放大**」「`aff_longing` 渴望高｜**放大**」
  「`aff_commitment` 承诺高｜**压缩**」「`aff_attach_avo` 回避高｜**压缩**」；
  **L697**「**注意焦虑与承诺是相反的**,这是它有意义的地方」；
  **L688**「⚠️ **本表删掉了一行 `aff_security` 安全高。**」＋ **L694**「**规则:派生量不得作为任何更新的输入。**」。
- **`design-code-pending-master.md` 出处格（AFB 片）**：「`L675~L677`︱N｜§10.1 主观时长 = 客观时长 × 时间感知系数｜`src/`」（标**未见**）、「`L704~L705`︱N｜§10.3 主观时长写入 aff_longing 与 aff_attach_anx｜`/`」（标**未见**）。
- **改前**：`grep -rn "time_percept|timePerception|主观时长|subjectiveDuration" app/src` ⇒ 仅命中 `core/compile/param-ranges.ts:124–151`（四项**区间登记**）与 `core/id-authority.ts:60–63`（id 在册）；`app/src/core/numeric/` 下**没有任何**「系数读哪四维、往哪个方向」的结构面，也**没有**「派生量不得作输入」的机检点（该规则只以散文存在于 `派生量与动力学.md` 1.1 与 `感情更新机制.md` L694）。
- **改后**：
  - `time-perception.ts:48–54` 导出只读面 `TIME_PERCEPTION_SPECS`（逐维 `dimension`／`sourceLine`／`direction`＝`amplify|compress`／`coefficientIds`），四维顺序＝L681–686 表行序；`TIME_PERCEPTION_DIMENSIONS` 为 id 表。
  - `time-perception.ts:43–46` `TIME_PERCEPTION_DIRECTION_SIGN`＝`{amplify: +1, compress: −1}`——**符号是结构约定（不是数值）**，其依据是 L697「焦虑与承诺是相反的」（两向都登记才判得出来）。
  - `time-perception.ts:60–62` `DERIVED_QUANTITY_INPUT_BAN = ['aff_security']`（L688／L694 逐字）。
  - `time-perception.ts:73–89` `validateTimePerceptionInputs(dims)`：**派生量入参 ⇒ 抛**、缺维 ⇒ 抛、表外维 ⇒ 抛，全部 `TimePerceptionShapeError`（**真报错**，不返回 `undetermined`——这是非法形状，不是缺输入）。
  - `time-perception.ts:105–114` `timePerceptionBound(dimension, bounds)`：**按维上界的值属于未定输入**（见条目 2）⇒ 未给 ⇒ `undetermined`（reason 带稳定 id `time_percept.bound`），**不设兜底上界、不填默认值**。
- **未取值**：四维权重的**值**、按维上界的**值** ＝ **未取值**（L764「**具体上界待定**——本轮不填数」；`参数清单.md` §十七·五／§十七·六）。

### 条目 2｜「渴望 → 时间感知系数 → 主观时长」这条边的饱和判定（新增 `core/numeric/longing-time-edge.ts`）

- **依据（原样句）**：`感情更新机制.md` **L742** 正反馈式「渴望高 → 系数放大 → 主观时长变长 → 渴望更高 → ……」；
  **L748–749**「⚠️ **建议**:渴望 → 时间感知 这条边**加一个上限或饱和**,否则"越等越难熬、越难熬越觉得等得久"会自我强化」；
  **L753**「✅ **本轮裁:这条边必须有饱和(或上限)**」；
  **L757**「**它是唯一一条输入与输出同为 `aff_longing` 的边**——正反馈里最危险的那一类」；
  **L763**「时间感知系数**按维有上界**(或饱和),**不是无界的乘法**」；**L764**「**具体上界待定**」。
- **`design-code-pending-master.md` 出处格（AFB 片）**：「`L753~L764`︱N｜§10.5 裁定「这条边必须有饱和（或上限）；时间感知系数按维有上…｜`src/`」（标**未见**：全 `app/src` 里**没有** `saturat|maxMultiplier|饱和|上界` 的运行时落点——`grep` 仅命中 `dynamics.ts:107–115` 的 **θ 上移**（另一条边）与 `param-ranges-derived.ts` 的**区间登记**）。
- **改前**：这条边只以散文存在于资产；代码里**没有**「输入与输出同为 `aff_longing` ⇒ 必须有上界」的**可判谓词**，也**没有**任何地方能把「忘了给上界」这件事**报出来**。
- **改后**：
  - `longing-time-edge.ts:24–39` `AffectionTimeEdge`：`{edgeId, target, selfInfluencedInput, inputIsSubjectiveDuration, declaresCap, bounds}`。
  - `longing-time-edge.ts:51–53` `capRequired(edge)`：**逐字实现 L757 的结构条件**（`selfInfluencedInput !== null && === target`），返回布尔——**不是手感判据**。
  - `longing-time-edge.ts:55–70` `validateAffectionTimeEdge(edge)`：输入**必须**是主观时长（L704–705「原来 客观空闲时长｜现在 **主观时长**」）；`capRequired` 为真而 `declaresCap !== true` ⇒ **抛 `AffectionTimeEdgeError`**。
  - `longing-time-edge.ts:72–77` `edgeMultiplierBound(edge, dimension)`：先过结构校验，再走 `timePerceptionBound` ⇒ **上界的值只能由调用方给**；未给 ⇒ `undetermined`（L764）。
- **未取值**：上界的**值** ＝ **未取值**（L764；`参数清单.md` §十七·六 真设计缺口）。本文件**无任何数值常量**。

### 条目 3｜感情更新「读什么」的消费者面（新增 `core/numeric/affection-read-face.ts`）

- **依据（原样句）**：`派生量与动力学.md` **L725**「滑动窗口统计 ──▶ 感情六维」、
  **L726**「连续:  s·k·g(d) − d·r」、**L727**「离散:  冲击(θ 被焦虑调制,C 封顶)」、
  **L729**「派生: 依恋安全 = (1−anx)(1−avo)」、**L730**「关系阶段 = 当前分区 + 到达过」；
  `刺激与接口.md` §5.2 表「| **主观时长** | 感知层 | 渴望 / 焦虑的时间输入 |」与「| 记忆 | — | **不读** |」「| 日记 | — | **不读** |」。
- **`design-code-pending-master.md` 出处格（AFA 片）**：「`L133~L135`︱N｜§〇 四、需要模型：否｜`core/numeric/`」（标**未见**）；DD 片「`L707~L734`︱P｜完整更新式八步、每格有归属」。
- **改前**：更新式的**每格归属**散在八步实现与各模块注释里；**没有任何一处**把「这条回路读哪些面／**明写不读**哪些面」登记成**可机检**的表 —— 于是「多读了一项（例如把 `memory` 塞进读面）」在代码里**不会被报出来**。
- **改后**：`affection-read-face.ts:40–49` 只读面 `AFFECTION_READ_SPECS`（七项：`win_stats`／`impact_event`／`percept_time_subjective` 归 `upstream`；`aff_security`／`aff_stage` 归 `derived`；`memory`／`diary` 归 `not-read`，逐项挂资产行号）；`AFFECTION_NOT_READ_IDS` 为明写不读项；`validateAffectionReadFace(ids)`：**含明写不读项 ⇒ 抛**、缺必备项 ⇒ 抛、表外项 ⇒ 抛；`affectionReadFamily(id)` 未登记 ⇒ 抛。
- **未取值**：无（纯枚举／校验，不涉数值）。权重、阈值、时间常数**一概未触**。

## 未取值清单（本单未自定任何数值）

- 时间感知系数**四个权重的值**、**按维上界的值**：**未取值**（`感情更新机制.md` L764「本轮不填数」；`参数清单.md` §十七·五／§十七·六）。
- 新增三文件里**没有**任何取值数值常量：仅 `TIME_PERCEPTION_DIRECTION_SIGN` 的 `+1／−1`（**方向符号约定**，依据 L697 的「两向相反」，非量值）。
- **无新增写入口**：三个新文件只导出**只读面＋校验器＋谓词**（无 setter、无写状态函数、无 I/O）；本次**未触碰** `core/injection.ts`／`core/authority/**`／`harness/**`。

## 自验（本单实跑，命令原样 ＋ 退出码）

- 构建：`"$n" app/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` ⇒ **exit 0**。
- 单跑：`"$n" app/selfcheck/check-miss-emo2.mjs` ⇒ `[check-miss-emo2] 22/22 passed`，**exit 0**。
  **6 条负控制**（均真报错／真回未定）：N1 系数输入塞派生量 `aff_security` ⇒ 抛；N2 系数缺一维 ⇒ 抛；N3 表外维 ⇒ 抛；N4 自反馈边未声明上界 ⇒ 抛；N5 读面混进明写「不读」的 `memory` ⇒ 抛；N6 读面缺项（少 `win_stats`）⇒ 抛。
- 定向回归（本单实跑，均 **exit 0**）：`check-miss-emo-aff` 22/22 · `check-mememo` 31/31 · `check-emotion-partial` 16/16 · `check-mem-emo-partial2` 18/18。
- 总闸（**本单最终实跑，收尾时读数**）：`"$n" app/selfcheck/check-all.mjs` ⇒ `{"total":77,"passed":61,"failed":0,"skipped":16,"exit":0}`，**exit 0**，`failures` 为空 ⇒ **failed 数 ＝ 0**。
  - 同一次收尾前的读数（留档对比）：`{"total":76,"passed":59,"failed":1,"skipped":16,"exit":1}`，唯一 `failures` 件＝`check-miss-mem2.mjs`（`code:2`，其自述输出「`[check-miss-mem2] 骨架：断言尚未落盘`」＝**并行记忆单正在写的骨架件**，**不在本单写域**，随后由该单补齐、读数转 0）。本单**未改**记忆侧任何文件——**不下「无影响」断言，交核验方**。
  - 读数口径：`total 77 / passed 61 / failed 0 / skipped 16`；总闸**件数在并批并行期间会变**（本单实际两次读数 76→77），以当场实跑为准。

## 报告指纹

- 本文件 sha256_16 见回报行；`_tmp/miss-emo2/**` 只放探针，**不留**最终产物。
