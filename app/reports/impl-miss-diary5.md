# impl-miss-diary5 —— 未见 211 · 日记（第五组）：落三条结构实现

> 单号 `miss-diary5`｜写域：`app/src/core/diary/**`、`app/selfcheck/check-miss-diary5.mjs`、本件、`_tmp/miss-diary5/**`
> 口径：只落**结构**，**不动数值**；未载处**明拒**，不发明默认值；**不新增写入口**（纯函数，无路由、无写盘、零 `Date.now()`）。
> 与历批不重复：第一组 `impl-miss-diary.md`＝D1 划掉／D2 重开／D3 批注；第二组 `impl-miss-diary2.md`＝D4 日切／D5 备份只追加／D6 查阅权；
> 第三组 `impl-miss-diary3.md`＝D7 封存／D8 销毁／D9 Step 7 自我认知；本组 **D10 重读的边／D11 §5 与对话的关系／D12 §9.5 重复与密度**，是另外三条。
> 编号交代（事实）：事件账里日记侧只有「落三条结构实现」（第一组）、（第二组）、（第三组）、本单（第五组）——**没有第四组**；本单按简报自称「第五组」，条目号续 D9 之后用 D10–D12。
> 本件自陈：**只报「改了什么／跑了什么／未决项」**；不下「无损失／无影响／等价」一类断言（那属核验方）。

## 1 · 选取（3 条，均自「未见 211」DY 片且**不需新取值**）

依据源：`app/reports/design-code-diary.md` §一 三列表（日记片 19 条：已实现 3／部分 5／未见 11）／§三 待处置清单。

| # | 资产条款（行号＋原样句） | 本轮动什么 |
|---|---|---|
| D10 | `日记系统.md:290`「她可以重读自己的日记。重读会:」＋`:292`「1. **刷新**该日记的激活值」／`:293`「2. **可能触发新的情绪反应**(现在看当时的事,感受不同了)」／`:294`「3. **可能触发对某段记忆的重新评价**」；★ 限定在 `:299–301`「"**可能触发对某段记忆的重新评价**"**没有单独机制**」＋`:302`「**所以它不是一条"日记 → 记忆"的写边**:日记**不写记忆碎片的分数**」／`:303`「(记忆系统立为断言:只有检索改变分数)。」 | **补**：`rereadPathVerdict()` —— 重读写**记忆碎片的分数** ⇒ **真报错**；没有新情绪却报「重新评价」 ⇒ **真报错**（`:299–301` 明写它没有单独机制）；第 2／3 条是「**可能**」⇒ **不触发不算违例**（不把「可能」写成「必然」） |
| D11 | `日记系统.md:313`「日记是她的私人空间。她**不会主动**把日记内容拿给 用户 看。除非:」＋`:315`「- 用户 明确要求看某篇日记」／`:316`「- **她主动选择分享**」／`:317`「- 日记内容通过记忆系统被间接检索到(**但她有权说"这个不想说"**)」；`日记系统.md:319`「## 5.2 影响对话的三条路径」＋`:323–325` 三行表 | **补**：`assertDisplayReason()`（**只有**这三条理由；表外理由 ⇒ 真报错）＋`assertInfluencePaths()`（路径**恰三条**：少／多／重复都真报错；每行两列齐全） |
| D12 | `日记系统.md:521`「## 9.5 重复与密度是有信息的」＋`:525`「\| **同一主题被反复书写** \| 那件事在**反复咀嚼** \| 喂给记忆系统作为**巩固信号**;或作为**冲击**的候选 \|」＋`:526`「\| **书写密度**(某段时期篇数/长度激增) \| 情绪剧烈 \| 作为**情绪状态的旁证** \|」 | **补**：`repeatDensitySignals()` —— 反复主题／密度激增各判一支；**两个「量」未载**（`:528` 的「连续五天」在引号里＝举例句，**不是阈值**）⇒ 阈值由**调用方**给，缺／NaN／0／∞ ⇒ **真报错** |

**为什么是这三条**：都不需要**新取值**——D10 的判定面是「有／没有那条分数写边」；D11 的「三条」是表里的**名字**，逐字可判；
D12 明确把形状与量分开（资产只给形状）⇒ 本单**没有自定任何数值**，一处也没有从被测文件里取字面量当判据。

**为什么另起新文件**：`app/src/core/diary/library.ts` 已 **375 行**，接 `app/selfcheck/check-code-health.mjs` 的
**单文件 ≤400 行**红线（该件实测把 400 行当红线：`registry.ts:408` 现挂在第①条上）⇒ 本组三条落在**新源件** `dialogue-signals.ts`，
`library.ts` **一行未动**。

## 2 · 改前 → 改后（逐条＋依据）

「改前」＝本单动工前的日记目录（`library.ts` 375 行／`index.ts` 40 行／`long-sleep.ts` 37 行／`emotion-backdrop.ts` 46 行）。
本单**新增 1 件、改 1 件**，**无删除、无替换**：

- **新增** `app/src/core/diary/dialogue-signals.ts` ＝ **57 行**（含逐条引文注释）：
  - `:15` `rereadPathVerdict(effects)`｜`:16–18` `memoryScoreWrites` 非空 ⇒ **抛**（`:302`）；`:19–21` `reEvaluation && !newEmotionReaction` ⇒ **抛**（`:299–301`）；`:22` 否则给 `reread-via-retrieval`（`:304–305`「重读走的是**检索**」）。
  - `:27–28` `DIALOGUE_DISPLAY_REASONS`（三条）／`DIALOGUE_INFLUENCE_PATHS`（三条）；`:30–33` `assertDisplayReason()`；`:34–41` `assertInfluencePaths()`（名字集合必须恰等于三条；机制列不得为空）。
  - `:44–50` 阈值／主题计数／密度窗口／信号四个载体接口；`:51–57` `repeatDensitySignals()`（`:53–55` 阈值未载 ⇒ **抛**；`:56–57` 返回 `repeatedThemes`／`emotionEvidence`，**不替下游选**「巩固信号 vs 冲击候选」）。
- **改** `app/src/core/diary/index.ts`：`40 行 → 43 行`，**追加 3 行**桶导出 `./dialogue-signals.js` 的 6 个函数／常量名（既有 40 行一字未改）。
- **没做的事**：`library.ts`（375 行，D1–D9 的落点）**逐字未动**；`long-sleep.ts`／`emotion-backdrop.ts` **未动**；
  `app/src/types/memory.ts`（写域外）**未动**；`app/src/adapters/ui-api.ts` 的 `WRITE_ACTIONS` **未碰**（仍恰 5 条，机读见 §4）；
  **未新增任何写盘／路由**；**未自建 `dist`**（新增源件进 dist 由 `rebuild-gate11` 负责）。

### 增行数（如实记）
- 新增源件 **＋57 行**；`index.ts` **＋3 行** ⇒ **合计 ＋60 行**（＝简报上限，**不超**）。

## 3 · 自检与负控制（`app/selfcheck/check-miss-diary5.mjs`，192 行）

- **被测对象＝源文件**：`import()` 直接读 `app/src/core/diary/dialogue-signals.ts`（Node type stripping；口径抄 `check-miss-diary2／3.mjs`）⇒ **不读 `dist`**。
- **变异体走 data: URL**（`typescript` 去类型后 base64；取不到 `typescript` 即退 2，**不静默退化**）⇒ 本件**零 spawn、零写盘**，因此 `check-all` **不把它当写者跳过**（实测在总闸内被跑，见 §4）。
- **判据 11 条**：D10a 正控（「可能」不强求）／D10b 写记忆分数⇒真报错／D10c 无新情绪却报重新评价⇒真报错；
  D11a 三条路径正控＋少／多／重复三种坏输入⇒真报错／D11b 三条例外逐条通过＋表外理由⇒真报错；
  D12a 正控（阈值由调用方给）／D12b NaN／0／∞ 三种未载阈值⇒真报错；
  **＋1 组「引文与行号对齐」**：本件标注的 11 处「行号＋引文」必须与 `日记系统.md` 该行原文逐字对得上（本批「重锚」口径）。
- **负控制 3 条**（都**真变了结果**）：①删 D10 守卫 ⇒ 写记忆分数变**静默通过**；②删 D11 守卫 ⇒ 少一条路径变**静默通过**；③删 D12 守卫 ⇒ NaN 阈值变**静默通过**。
- **另有一份更宽的对齐自查**（临时件，不进自检集）：`_tmp/miss-diary5/check-cites.mjs` —— **20 处**「行号＋引文」逐一比对，**20/20 对齐**（覆盖本单注释里引到的全部行：L290／292／293／294／300／302／303／304／313／315／316／317／319／323／324／325／521／525／526／528）。

## 4 · 证据（命令 · 退出码 · 尾巴）

`$n` ＝ `C:/Users/lenovo/.dsh/dsh-runtimes/dsh-primary-runtime/dependencies/node/bin/node.exe`；cwd ＝ 工作区根。**读数均为最终改动之后**。

1. **本单主检**：`$n app/selfcheck/check-miss-diary5.mjs` ⇒ **exit 0**
   ```
   PASS D10a 正控 …第 2／3 条是「**可能**」…⇒ 不触发也不算违例
   PASS D10b 重读试图写**记忆碎片的分数**(L302…)⇒ **真报错**
   PASS D10c 「重新评价」**没有单独机制**(L299–301)⇒ …⇒ **真报错**
   PASS 负控制① 变异体 ⇒ 静默通过        PASS D11a 条数=3;三种坏输入=报错/报错/报错
   PASS D11b 例外条数=3;表外理由=报错     PASS 负控制② 变异体 ⇒ 静默通过
   PASS D12a 反复=["同一件事"];旁证=["某段时期"]   PASS D12b 报错/报错/报错
   PASS 负控制③ 变异体 ⇒ 静默通过        PASS 引文对齐 全部对齐（L292／…／L526）
   [check-miss-diary5] 源码指纹 sha256_16=74957bfc2b371bb9（app/src/core/diary/dialogue-signals.ts）
   [check-miss-diary5] failed=0
   ```
2. **引文对齐（临时件，更宽）**：`$n _tmp/miss-diary5/check-cites.mjs` ⇒ **exit 0**，尾巴 `[cites] 对齐=20/20（日记系统.md）`。
3. **类型闸（全项目）**：`$n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json --noEmit` ⇒ **exit 0**（无输出）。
4. **总闸（只读面）**：`$n app/selfcheck/check-all.mjs` ⇒ **exit 1**
   ```
   [check-all] {"total":120,"passed":99,"failed":2,"skipped":19,"exit":1,
   "failures":[{"file":"check-dist-sync.mjs","code":1,"error":""},{"file":"check-miss-world9.mjs","code":1,"error":""}],…}
   ```
   - `check-miss-diary5.mjs` **不在 failures、也不在 skipList** ⇒ 它在总闸内跑了并且过了。
   - `check-dist-sync.mjs` 单跑尾巴：`**缺失 .js**(2):core/diary/dialogue-signals.js, core/init/world-preset-products.js`（**本单新增源件 + 并行单 `miss-init7` 的新源件尚未重建**；重建归 `rebuild-gate11`，本单按约束**不自建 dist**）。
   - `check-miss-world9.mjs` 属并行单（写域外），本单未碰。
   - 上一次总闸（同一改动、压缩注释之前）读到 `passed":98,"failed":3`，两条同一批 + `check-owner-attribution.mjs`（`ENOENT …app/reports\.re`，并行写盘期的瞬时读数，最新一轮已回绿）——**只报事实，不作因果断言**。
5. **本单在总闸内的过滤读数**：`$n app/selfcheck/check-all.mjs --filter diary` ⇒ **exit 0**，`{"total":120,"passed":3,"failed":0,"skipped":117,…}`
   （3 件＝`check-miss-diary2／3／5.mjs`；`check-miss-diary.mjs` 仍因「含写操作」被总闸跳过）。
6. **代码体检里与本单有关的红**：`$n app/selfcheck/check-code-health.mjs --json _tmp/miss-diary5/code-health.json` ⇒ **exit 1**
   ```
   FAIL  ① 单文件 ≤ 400 行 … 越线=["core/protection/registry.ts:408"];例外表可读=true
   PASS  ⑥ 写入口恰 5 条 — 条数=5;清单=["POST /init/archive","POST /init/compile","POST /init/confirm","POST /init/restart","POST /turn"]
   ```
   本单新件 **57 行**，不在越线名单里；`core/protection/registry.ts` **不在本单写域**（本单未碰该件）⇒ 只报不改。
7. **依赖方向（日记→记忆）**：`$n app/selfcheck/import-graph.mjs` ⇒ **exit 0**，`[graph] 日记→记忆=0(须 0;…重读只刷新激活值,不写新记忆)`。
   ⚠️ 如实交代：该件按自身口径**重写了 `app/data/import-graph.snapshot.json`**（22:47；该件是它的产物，**不在本单写域**，事后才知道；如实报，不停手）。
8. **阶段 5 验收未被破坏**：`$n app/selfcheck/check-stage5.mjs` ⇒ **exit 0**，`[selfcheck-stage5] 18/18 通过`，夹具 SHA-256 与阈值读数照旧。
9. **指纹（sha256 全值 · 交付时值，核对方可复算）**：
   - `app/src/core/diary/dialogue-signals.ts` ＝ `74957bfc2b371bb9b1da6bccc8cefca2fb6d7d653f7dc4809bc19866c11ffe98`（5542 B／57 行）
   - `app/src/core/diary/index.ts` ＝ `9d052509a89147608f5f9f9f96cb511be9fe8e76f3244b701bb0a8fc4fe26ab0`（1277 B／43 行）
   - `app/selfcheck/check-miss-diary5.mjs` ＝ `9040856521111b5e14b257cb93b8b3d0985864135c7cedb4f25319d3e29c8880`（12240 B／192 行）

## 5 · 未决项（只报不改）

1. **D12 的两个量仍未定**：`:525`「反复书写」到几次算反复、`:526`「激增」相对什么基线——资产未载 ⇒ 本件只把**形状**与**拒收**落地，值由调用方／后续定值阶段给。
2. **D12 的用途分叉未落**：`:525` 明写「喂给记忆系统作为**巩固信号**;或作为**冲击**的候选」——**选哪一支**由记忆侧的口径定（同件 `:526` 的「情绪旁证」也只是旁证）⇒ 本件**不替下游选**，也不写记忆（写记忆属另一条边，非本模块）。
3. **D11 只落「理由是否合法」与「路径是否恰三条」**：`5.1` 的「**她主动选择分享**」由谁触发、`5.2` 表格里的**机制文本**如何在注入侧生效，均不在本单写域（`core/diary/**`）⇒ 未落。
4. **D10 只落「不是写边」这一面**：`:292`「**刷新**该日记的激活值」的实际刷新由**检索通路**完成（`:304–305`／`design-code-diary.md` §三 第 7 条），日记条目**没有激活值字段**（`types/memory.ts`，写域外）⇒ 本件只判「有没有那条非法的分数写边」，不落激活值字段。
5. **桶里只转发 6 个名字**：`DiaryRereadEffects`／`DiaryRereadVerdict`（内联返回类型）／`DiaryInfluencePath`／`DiarySignalThresholds`／`DiaryThemeTally`／`DiaryDensityWindow`／`DiarySignals` 这些**载体类型只在 `dialogue-signals.ts` 上导出**（为守「≤60 行」未进桶）⇒ 若下游要从桶拿类型，须由属主补 `export type`（属**格式**问题，不改语义）。
6. **本单不在 dist**：新增源件要等 `rebuild-gate11` 重建后才进 `app/dist/**`；`check-dist-sync` 现红即此（另一条是并行单的 `core/init/world-preset-products.js`）。
