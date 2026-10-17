# impl-miss-mem12 —— 记忆侧「未见」第十二组三条结构实现（`miss-mem12`）

- 单号：`miss-mem12`（swarm run「修最后 1 条 DRIFT＋未见四组＋七件单跑＋入账」）；执行：dev-core。
- 写域（派单指定）：`app/src/core/memory/**`、`app/selfcheck/check-miss-mem12.mjs`、本文件、`_tmp/miss-mem12/**`。
  本单**自己写**的件＝§0-2 表内 5 件（`index.ts` 为**纯追加导出**，未删改既有行）。写域外**一行未改**。
- 依据件（**只读**）：资产 `记忆系统.md` L115–L126／L356–L360／L741–L748；`app/reports/impl-miss-mem{,2,3,4,5,7,8,9,10,11}.md`（历批重复性核对）。
  这些依据件**一行未改**。
- 选条口径（**本单自定，非所有者口径**）：态＝**未见**（`app/src/core/memory` 0 命中，先查后写见 §0-1）
  ∧ 落点在 `core/memory/**` ∧ 与历批 11 组**不重复** ∧ **不需取值**（值未载处只拒收／抛错，不代拟）。
- 数值纪律（R9）：三个新源件里**新增数值常量＝0 个**（`121/122/…`／`139/582/…`／`743–748` 都是**资产行号**）。
- 绑定的 Node：`C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（下称 `$n`）。
  本工作区**不是 git 仓库**（无 diff／commit 可采）。

## 0-1 · 重复性核对（先查后写）

| 历批件 | 已落 | 本单是否碰 |
|---|---|---|
| `impl-miss-mem{,2,3,4,5}.md` | 九字段／mem_weight·mem_mood／重要性／竞争抑制／三级门槛／睡眠巩固／注入／核心表上限·成长值求和封顶 | 否 |
| `impl-miss-mem7.md` | L216／L227–229／L231–245（激活值 vs 遗忘度） | 否 |
| `impl-miss-mem8.md` | §〇·五 L15–59（三线／时机分档／冲击形状） | 否 |
| `impl-miss-mem9.md` | §8.1 三条边／§11.2 噪声 s／§十 七条原则 | 否（`core-principles.ts` 只落 §十 与「不绑当下」，本单落 §一 定位句） |
| `impl-miss-mem10.md` | §6.3 判据／成长值不衰减／禁「阈值随成长上升」公式 | 否（本单 B 落 §6.1 的「巩固＝转化」，不碰 §6.3 判据） |
| `impl-miss-mem11.md` | L651–L693（实际底色／消费者／作用域划分） | 否 |

改动前实查（本单实跑，读数原文，`grep -rln <词> app/src/core/memory`）：`可检索` ⇒ 无／`可巩固` ⇒ 无／`不直接决定` ⇒ 无／
`转化` ⇒ 无／`从短期到长期` ⇒ 无／`不得作依据` ⇒ 无（`现实同步` 在 `core/memory` 亦 0，`core/diary/library.ts` 有日记侧同款登记）。
改后同一检索只命中本单三件（＋`index.ts` 的导出行）。

## 0-2 · 交付物与指纹（`sha256_16`）

| 文件 | 行数 | 字节 | sha256_16 |
|---|---|---|---|
| `app/src/core/memory/system-position.ts`（**新增**·A） | 60 | 3794 | `bd4e332ddec6697a` |
| `app/src/core/memory/consolidation-transform.ts`（**新增**·B） | 42 | 2635 | `1016ad0d36c25325` |
| `app/src/core/memory/time-ruling-block.ts`（**新增**·C） | 52 | 3095 | `9f33d6351613fea3` |
| `app/src/core/memory/index.ts`（**改：＋25 行纯追加导出**，无删改） | 278 | 9861 | `d3d292f86e022828` |
| `app/selfcheck/check-miss-mem12.mjs`（**新增**） | 52 | 6107 | `d81d7492e62c0406` |

- 三件源件＋机检件**均在派单「≤60 行」之内**（60／42／52／52）。
- 指纹计法原样：`$n -e "const{readFileSync}=require('fs'),{createHash}=require('crypto');const b=readFileSync(process.argv[1]);console.log(b.length+'B '+createHash('sha256').update(b).digest('hex').slice(0,16))" <文件>`。
- ⚠️ 本文件上表**自指不可闭合**（回填本行即改本件）⇒ 本件终值以核对方自算为准。

## 1 · 三条（每条：资产行号＋原样句 ⇒ 改前 ⇒ 改后 ⇒ 判据）

### A · **§一 系统定位：记忆系统不决定她说什么；记忆库三性＝可检索／可遗忘／可巩固**（资产 L115–L126）

- 出处原样句：L117「三个系统回答三个问题:」；L121「| 情绪系统 | 她**此刻**是什么情绪 |」；L122「| 感情系统 | 她对这段关系的**长期状态** |」；
  L123「| **记忆系统** | 她**记得什么**,以及这些记忆**如何影响她的现在** |」；L125「**记忆系统不直接决定她说什么。**」；
  L126「它维护一个**可检索、可遗忘、可巩固**的记忆库,供情绪系统和模型推演读取。」
- 改前：`系统定位`／`不直接决定`／`可检索`／`可巩固` 在 `core/memory` **0 命中** ⇒ 定位句与库三性无处可查：
  记忆层可被当成「决定表达」的一层、库只剩「可存」一性，**代码不报错**。
- 改后（`system-position.ts`）：`SYSTEM_ROLES`（L121–L123 三行，含 `line` 标注）／`MEMORY_NOT_SPEECH_DECIDER`（L125）／
  `MEMORY_LIBRARY_QUALITIES`＋`MEMORY_LIBRARY_PROPERTIES`＋`MEMORY_LIBRARY_READERS`（L126）＋
  `requireNotSpeechDecider`：`decidesSpeech` 为真 ⇒ **抛错**、层名空 ⇒ **抛错**；
  `requireLibraryQuality`：不在三性内（第四性／近义变体）⇒ **抛错**、申报未落点 ⇒ **抛错**。
  **不是写入口**：不接表达层、不建库、不写状态。
- 判据（机检 A1／A2）：五句原样在场＋两道拒收分支；桩 A1n（三性改写成「可存储」）在同一判据下**不过**。

### B · **§6.1 巩固不是「保存」，是转化（短期 → 长期）**（资产 L356–L360）

- 出处原样句：L358「## 6.1 巩固不是"保存",是转化」；L360「**从短期到长期的转化过程。**」
- 改前：`转化`／`从短期到长期` 在 `core/memory` **0 命中**（`复制` 只作注释出现在 `consolidation-level.ts`）⇒
  巩固可以被实现成「把短期条目原样抄一份进长期」（保存＝复制）而**代码不报错**。
- 改后（`consolidation-transform.ts`）：`CONSOLIDATION_IS_TRANSFORM`（L358）／`CONSOLIDATION_DIRECTION`（L360）／`CONSOLIDATION_MODE＝'转化'`＋
  `requireConsolidationTransform`：方式非「转化」（保存／复制）⇒ **抛错**；`from`／`to` 空 ⇒ **抛错**；`from === to`（同形）⇒ **抛错**。
  **不是写入口**：不写库、不改条目。**判据「同形不算转化」＝本单推演**（依据 L358「不是保存」），非所有者原话。
- 判据（机检 B1／B2）：两句原样＋「方式≠转化」「同形」两道分支；桩 B1n（删掉方式拒收分支）在同一判据下**不过**。

### C · **资产末尾的时间口径裁定块（2026-10-16）：六行「不得作依据」**（资产 L741–L748）

- 出处原样句：L741「# 时间口径标注（2026-10-16 裁定 · 「所有时间严格与现实同步」）」；L742 说明块「本块**只新增行**；以上正文一字未改」；
  L743–L748 六条裁定行分别点名 L139／L582／L618／L646／L648／L639 与『所有时间严格与现实同步』冲突，**不得作依据**。
- 改前：`不得作依据`／`现实同步` 在 `core/memory` **0 命中** ⇒ 代码可以拿这六行里的 `tick`／`年` 当时基依据而不被拦。
- 改后（`time-ruling-block.ts`）：`TIME_RULING`（L741）／`RULING_ONLY_ADDS_LINES`（L742）／`RULED_OUT_NOT_BASIS`（L743–L748 字面）／
  `RULED_OUT_LINES`（六行：资产行号＋该行原样片段＋裁定引用行号，**恰 6 条**）＋ `requireBasisNotRuledOut`：
  被引行在六行内 ⇒ **抛错**；`basis` 空 ⇒ **抛错**。**不是写入口**：不读时钟、不算时刻、不改时基。
- 判据（机检 C1／C2）：裁定句＋六行原样与资产双向对齐、引用行号序＝743–748、行数恰 6；桩 C1n（「不得作依据」反写成「允许作依据」）在同一判据下**不过**。

**未新增写入口（只读读数）**：`check-code-health` ⑥ `写入口恰 5 条 — 条数=5`（清单仍为 `POST /init/archive|compile|confirm|restart|/turn`），**本单未改 `app/src/adapters/ui-api.ts`**。

## 2 · 断言与负控制（3 条）

`app/selfcheck/check-miss-mem12.mjs`：**7 条断言** · **负控制 3 条**（A1n／B1n／C1n，与 3 条断言**共用同一条判据**）。
负控制口径：脚本内另取**同形状桩**（源码文本变体：A 用 `replaceAll` 把三性改写成「可存储」；B 删掉「方式≠转化」分支；C 把「不得作依据」反写成「允许作依据」），
用**同一条判据**对桩求值 ⇒ 桩必须**不被判过**。

⚠️ 本件检什么、不检什么（如实申报，**不含**「等价／无损失」一类断言）：本件读三个新源件的**源码文本**
（原样句、拒收分支在场、引用行号与资产原文双向对齐），**不 import 任何模块** ⇒ **运行期行为不由本件证明**。

## 3 · 回归读数（本单实跑；命令与退出码，cwd＝工作区根）

| # | 命令 | 退出码 | 尾部（原文） |
|---|---|---|---|
| 1 | `$n app/selfcheck/check-miss-mem12.mjs` | **0** | `[check-miss-mem12] 断言 7 条 · 负控制 3 条 · FAIL 0 · 全过` |
| 2 | `$n app/selfcheck/check-all.mjs --filter miss-mem12` | **0** | `{"total":143,"passed":1,"failed":0,"skipped":142,"exit":0,...}` ⇒ 本件**真被总闸执行** |
| 3 | `$n app/node_modules/.pnpm/typescript@5.9.3/node_modules/typescript/lib/tsc.js -p app/tsconfig.build.json` | **0** | （无输出；产物落 `app/dist/**`，含本单三件） |
| 4 | `$n app/selfcheck/check-source-newer-than-dist.mjs` | **0** | `[src-newer] 源 .ts=311；stale=0；missing=0` |
| 5 | `$n app/selfcheck/check-dist-sync.mjs` | **0** | `[dist-sync] 源 .ts=311;dist .js=311;.d.ts=311;.js.map=311` ⇒ `PASS —— 一一对应=true` |
| 6 | `$n app/selfcheck/check-code-health.mjs` | **0** | `[check-code-health] …文件=311；函数=739；写入口=5` |

- 命令 1–6 都是在**最后一次改动之后**跑的；本单**没有**为跳过去改任何断言，**没有**放宽任何既有判据。
- 本单**未跑**全量 `check-all`（其内含 `check-citations`，该件会覆盖写 `app/reports/citation-audit.md`，**不在本单写域**）⇒ 全量红绿读数**本单不认领**。

## 4 · 未决项（**本单不替所有者裁**）

- **O-B**（A 条口径）：「记忆库只有三性」的拒收面是本单按 L126 原样句做的；「三性之外的其它性质（若有）」文档未载，本单**不代拟**。
- **O-C**（B 条判据）：「同形＝保存」是**本单推演**（L358 只说「不是保存」），资产没有给出转化的形态判据；该推演是否采纳，**由所有者裁**。
- **O-D**（C 条适用范围）：六行裁定点名的是**记忆系统.md 自身**的六行；本件只做「引用前查裁定」的拒收面，
  **不判断**其它文档（例如 `design-code-memory.md`）转抄这六行时的口径，也**不声明**记忆侧删掉了 `tick`。
- **O-E**（C 条与日记侧）：`core/diary/library.ts` 已有日记资产的同款裁定登记；两处**是否统一口径**不在本单写域，**本单不判**。
- **O-F**（全单）：机检件的**分辨力**（沙盒注入即红）由核验方另建仪器判；本件只做只读静态判据。
- **未自证项**：本单**不写**「无损失／无影响／等价／不影响别处」一类断言；账本（`coverage-progress.md`）按派单**不由本单写**；
  `index.ts` 的**纯追加导出**是否影响别处、以及并行单的状态，**不由本单判**。
