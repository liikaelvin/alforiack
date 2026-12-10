# 第 2 站 · `app/src/core/turn.ts`（代码块 · 干了什么 · 对应理论 · 三部分一致性核验）

> 合稿件。三段作者不同：第 1 段＝档案官、第 2 段＝实现者、第 3 段＝核验者；第 4 段＝另一名核验者（本件的唯一新增内容）。
> **本件不改前三段任何一字**：三段按原文行区间原样搬运（区间台账见交付说明 `_tmp/s2p4/merge-plan.json`），第 4 段只在每块尾部追加四行。

**判据原文（`team/code-annot/README.md` §二「每块的固定四段」，逐字摘）**：

```markdown
#### 1 代码块
​```
<逐字原文>
​```

#### 2 这段干了什么
- 输入 →
- 做了什么（≤5 条，人话）→
- 输出 →
- 谁调用它 / 它调用谁
- 异常面：什么情况下报错、报什么

#### 3 对应理论
| 理论条（逐字摘） | 出处（文件＋行锚） | 判定 |
|---|---|---|
| … | … | 符合 / 偏差 / 无落点 |

#### 4 三部分一致性核验（第四人）
- 代码块是否逐字（比对 sha）
- 第 2 段是否与代码一致（抽 ≥2 处）
- 第 3 段理论条是否可查（抽 ≥2 条）
- 结论：一致 / 不一致（不一致写差在哪）
```

## 第 4 段 · 合稿口径与核验读数（本核验者）

- 判据冻结（动手前写死）：① 代码块逐字＝块内各行与 `turn.ts` 同号行**逐行相同**且重算 `sha256_16` ＝块头值、块长 ≤30 行；② 第 2 段与代码一致＝把第 2 段块内每条可机断言的陈述落到 `turn.ts` 的具体行上重算；③ 第 3 段理论条可查＝引号 `「」` 内文本必须是**出处行内的连续子串**、行锚在册、判定词只取 `符合/偏差/无落点`、`无落点` 行不得给代码落点。抽样量按 README 原文「抽 ≥2 处／≥2 条」执行，本核验者对**全部**块与**全部** 77 条都跑了机检，读数见下。
- 指纹台账（本核验者独立重算，**不采信任何一段的自陈**）：

| 文件 | 行数 | sha256（原始字节） | sha256_16 |
|---|---|---|---|
| `app/src/core/turn.ts` | 405 | `a22563625582703e14674b2ac81844aab1c1149fb83ac1f351c9d1f7c03cbcd3` | `a22563625582703e` |
| `team/code-annot/02-turn.part1.md` | 569 | `dc0208d16a1740733e7719ddd970790212a1b8d6ddbc96346478b715df147fbc` | `dc0208d16a174073` |
| `team/code-annot/02-turn.part2.md` | 209 | `da87b8ef7cb1449be46b6f46d22fe481aa91114ae691b59a6d3cd293b74b1a26` | `da87b8ef7cb1449b` |
| `team/code-annot/02-turn.part3.md` | 371 | `5850aa05df335747824f78fbb7b977db60fa78ca06503b198fc03bfa4af10529` | `5850aa05df335747` |

- 机检规模：80 条断言（第 1 段 24 ／ 第 2 段 42 ／ 第 3 段 6 ／ 交叉 8），全绿=true。
- 负控制：14 条故意写错的样本（改代码一字、改块头指纹、改索引行、改源码使第 2 段说法失效、改第 2 段块头、改第 3 段引文一词、改行锚、改判定分布、给 `无落点` 行硬塞代码落点、代码落点越界、改自陈计数、删一整块）**全部被判红**，正样本全绿 —— 仪器有效（`_tmp/s2p4/negctl.mjs`）。

## 三项核验结果（第 4 段结论）

| 项 | 判据（README §二 第 4 段原文） | 读数 | 结论 |
|---|---|---|---|
| 1 | 代码块是否逐字（比对 sha） | 20/20 块逐行相同且 `sha256_16` 重算 ＝ 块头值；最长块 30 行（≤30）；Σ块行 390，未摘 15 行（块间空行 14 ＋ 文末空行 1）；源文件 sha256 重算 ＝ `a2256362…` | **通过** |
| 2 | 第 2 段是否与代码一致（抽 ≥2 处） | 19/20 块断言全中（每块 2–3 条，共 42 条）；块 16 第 ① 条与代码冲突 1 处 | **部分通过（1 处不一致）** |
| 3 | 第 3 段理论条是否可查（抽 ≥2 条） | 77/77 条引文是出处行内连续子串、行锚在册、判定词合法、无落点行未给代码落点；重算分布 符合 49／偏差 15／无落点 13 ＝ 第 3 段自陈；相位表 A–G 2/5/2、16 段 6/10 亦与自陈一致 | **通过** |
| 4 | 结论：一致 / 不一致 | 见下 | **不一致（1 处）** |

### 不一致清单（照原样保留，不改前三人内容）

- **F1** 位置：块 16 第 ① 条 / 第 2 段全局表 llm 行。
  - 第 2 段原文（块 16 第 ① 条）：「这是本轮唯一一次模型调用」——这是对「本轮调了几次模型」的断言。
  - 代码实际：turn.ts:275 与 turn.ts:385（deps.semantic 省略时 createSemanticFilterFromModel → dimension-wall.ts:143 judge 再调 llm.complete）。`turn.ts:275` 的 `deps.llm.complete(request)` 之外，`turn.ts:385` 有 `deps.semantic ?? createSemanticFilterFromModel(deps.llm, …)`；`createSemanticFilterFromModel` 的 `judge` 内 `await llm.complete(...)`（`app/src/core/protection/dimension-wall.ts:139-151`）。
  - 旁证：第 2 段自己的全局表 llm 行写着「`deps.llm.complete(request)`（由宿主注入）｜块 16；**另在块 20 被 `createSemanticFilterFromModel` 拿去建语义过滤**」；第 3 段全局 C 第 12 条也据此判「偏差」（`turn.ts:385`）。三段中只有块 16 这一句与其余各处相反。
  - 处置：本件只登记，不改第 2 段一字（照 README §四「合并不等于编辑」）。

### 已登记但**不计入**不一致的两处张力（来源是理论条之间，不是三人之间）

1. 「时基＝轮」（`感情更新机制.md:291`）与「tick／步／轮均不作时间节拍」（`team/spec-time-traceability.md:38`）在同一事实上互不相同 —— 第 3 段已在全局 C 备注与块 11 备注中**自行登记并声明「只登记、不裁」**，故三段之间不构成不一致。
2. 相位 D 的感情一步排在相位 F 的模型步之后（`turn.ts:390` 在 `turn.ts:378-387` 之后）—— 第 3 段判「偏差」，第 2 段块 19／块 20 亦按同一顺序描述（「先过次元壁，再跑这一轮」＋感情步在 `gated` 之后），两者同向，不构成不一致。

### 未取证项（本核验者不写成「通过」）

1. 第 2 段里无法机断言的散文（如「下游照旧取这个字段」这类意图描述）只核了可落到具体行的部分；其余未逐句取证。
2. 第 3 段 77 条引文的**语义**判定（符合／偏差／无落点是否判得对）不在本件取证范围：本件只核「引文逐字可查、行锚在册、判定词合法、计数自洽」。
3. 第 3 段 13 条「无落点」所对应的环节是否在别的文件有落点 —— 未取证（第 3 段亦自陈未取证）。
4. 「相位顺序确定性」的重放实测未跑（第 3 段自陈未跑）；本件同样只登记代码顺序固定、无定时器／无随机源。

---

## 第 1 段前言（档案官，逐字保留）

# 第 2 站 · `app/src/core/turn.ts` · 第 1 段（代码块）

- 站号：第 2 站（`app/src/core/turn.ts`，一次回合调了谁）；站序对齐 `team/CODE-WALK.md`。
- 本文件**只有第 1 段**：机械摘录 —— 逐字原文 ＋ `文件:起-止` ＋ 指纹。
- 第 2 段（干了什么）、第 3 段（对应理论）、第 4 段（一致性核验）由其他角色写，本文件不写、不解释、不评价。

## 摘录口径

- 行号＝源文件实际行号（1 起）；块内**逐字**，无截断、无改写、无重排。源文自带的 `…`（中文注释内）与 `...`（对象展开）照原样保留，**不是**省略。
- 共 20 块、覆盖 390 行（源文件 405 行；差额 15 行＝块间空行／文件末尾空行，未摘）；每块 ≤30 行。
- 块间空行属未摘录区（仅为切块方便），块内不含该空行。
- `sha256_16` ＝ 对该块**原文各行以 `\n` 连接（不含行尾换行符）**的 UTF-8 字节做 sha256，取前 16 位十六进制小写。
- 全文件 sha256 ＝ `a22563625582703e14674b2ac81844aab1c1149fb83ac1f351c9d1f7c03cbcd3`；总行数 ＝ 405。

## 索引

| 块 | 文件:起-止 | 行数 | sha256_16 |
|---|---|---|---|
| 1 | app/src/core/turn.ts:1-12 | 12 | `ca01fcddde49d751` |
| 2 | app/src/core/turn.ts:14-38 | 25 | `3e07c2a691ecc1e0` |
| 3 | app/src/core/turn.ts:40-63 | 24 | `913e901e8d02f33f` |
| 4 | app/src/core/turn.ts:65-71 | 7 | `2fd2d632b5b3c7c6` |
| 5 | app/src/core/turn.ts:73-88 | 16 | `37ca52410a140aec` |
| 6 | app/src/core/turn.ts:89-99 | 11 | `3c0627a7157dbaea` |
| 7 | app/src/core/turn.ts:101-127 | 27 | `c935afc92e135486` |
| 8 | app/src/core/turn.ts:129-154 | 26 | `1f3c22953f2e74af` |
| 9 | app/src/core/turn.ts:155-184 | 30 | `b506015bfce7f319` |
| 10 | app/src/core/turn.ts:185-198 | 14 | `107fd1f4b17e3bb3` |
| 11 | app/src/core/turn.ts:200-207 | 8 | `1347686dd778cdc0` |
| 12 | app/src/core/turn.ts:209-221 | 13 | `a340dad2cc3a9f44` |
| 13 | app/src/core/turn.ts:223-237 | 15 | `ba379fddfcfa3103` |
| 14 | app/src/core/turn.ts:239-256 | 18 | `1b2422ea89e45800` |
| 15 | app/src/core/turn.ts:257-271 | 15 | `2a103a6cf66dee6d` |
| 16 | app/src/core/turn.ts:273-296 | 24 | `76ce63eab210c607` |
| 17 | app/src/core/turn.ts:298-317 | 20 | `e73d34c8b08c05f1` |
| 18 | app/src/core/turn.ts:319-345 | 27 | `c258ef1e0d270aec` |
| 19 | app/src/core/turn.ts:347-374 | 28 | `d3bf6864a3e5c6e0` |
| 20 | app/src/core/turn.ts:375-404 | 30 | `824c619b8453c01c` |

## 第 2 段前言（实现者，逐字保留）

# 第 2 站 · `app/src/core/turn.ts` · 第 2 段（这段干了什么）

- 站号：第 2 站（`app/src/core/turn.ts`，一次回合调了谁）；站序对齐 `team/CODE-WALK.md`。
- 本文件**只有第 2 段**：只讲行为（输入 → 处理 → 输出 → 调用关系 → 异常面），**不引理论、不评价好坏、不重抄代码**。
- 分块＝第 1 段（`02-turn.part1.md`）的同一套 20 块，块头逐字沿用其 `文件:起-止` 与 `sha256_16`，便于第 4 段逐块对齐。
- 源文件 sha256 ＝ `a22563625582703e14674b2ac81844aab1c1149fb83ac1f351c9d1f7c03cbcd3`（405 行）。

## 全局：这个文件一共调了谁

| 被调模块（运行时 import） | 用到的导出 | 在哪一块被调用 |
|---|---|---|
| `./numeric/window-stats.js` | `computeWindowStats` | 块 16 |
| `./numeric/window-drift.js` | `evaluateWindowDrift`、`isHelplessnessPattern` | 块 16 |
| `./injection.js` | `assembleInjection` | 块 19 |
| `./expression-derivation.js` | `deriveExpressionProfile`、`emotionStrengthOf` | 块 18 |
| `./perception/world-brief.js` | `worldBriefOf`（该文件本身只是把 `../world/context-brief.js` 的 `worldBriefOf` 转出口） | 块 19 |
| `./numeric/affection-impact.js` | `detectImpact`、`affectionStep` | 块 17 |
| `./numeric/affection-state.js` | `loadAffectionState` | 块 17 |
| `./memory/forgetting-state.js` | `forgettingOfLibrary`、`loadForgettingCurve` | 块 19 |
| `./time.js` | `DeltaT`（静态方法 `between`） | 块 19 |
| `./protection/dimension-wall.js` | `createSemanticFilterFromModel` | 块 20 |
| `./protection/refusal-turn-gate.js` | `gateUserTurn`（内部再转 `gateRefusedTurn` → `crossDimensionWall`） | 块 20 |
| `./protection/refusal-visibility.js` | 常量 `REFUSAL_CARRIER` | 块 20 |
| 端口 `../ports/clock.js` | `deps.clock.now()`（由宿主注入） | 块 19 |
| 端口 `../ports/llm.js` | `deps.llm.complete(request)`（由宿主注入） | 块 16；另在块 20 被 `createSemanticFilterFromModel` 拿去建语义过滤 |

其余 `import`（块 2 中的 `import type`）只参与编译期类型检查，编译后不产生运行时依赖。

---

## 第 3 段前言与全局对账（核验者，逐字保留）

# 第 2 站 · `app/src/core/turn.ts` · 第 3 段（对应理论）

**判据原文（`team/code-annot/README.md` §二 第 3 段，逐字）**：

```markdown
#### 3 对应理论
| 理论条（逐字摘） | 出处（文件＋行锚） | 判定 |
|---|---|---|
| … | … | 符合 / 偏差 / 无落点 |
```

- 站号：第 2 站（`app/src/core/turn.ts`，一次回合调了谁）；站序对齐 `team/CODE-WALK.md`。
- 本文件**只有第 3 段**：只做理论对账 —— 理论条逐字摘 ＋ 出处（文件＋行锚） ＋ 判定（符合／偏差／无落点）。
- 本文件**不写**第 1 段（代码块）、第 2 段（干了什么）、第 4 段（一致性核验）；不改前两人内容（只读 `02-turn.part1.md`／`02-turn.part2.md`）。
- **零评价口径**：只登记「理论条在代码里有没有落点、落点在哪、与条文合不合」，不判好坏、不写改法、不出修改意见。禁词表（自查用；本件全文除本表外零命中）：

```text
很好 优秀 合理 健壮 良好 完美 巧妙 得当 值得 建议 较好 不理想 质量
```

## 判据冻结（动手前写死，后续不改口径）

| # | 冻结项 | 内容 |
|---|---|---|
| K1 | 判定词表 | 只取三个：`符合`＝理论条在代码里有落点且与条文一致；`偏差`＝有落点但与条文不一致，或只落了一部分；`无落点`＝本文件内找不到该条的落点 |
| K2 | 「逐字」的核法 | 引号 `「」` 内文本必须是**出处行内的连续子串**（`String.prototype.includes`）；不做同义改写、不补标点、不跨行拼接 |
| K3 | 行锚的核法 | `文件:起-止` 为**在册行号**（1 起）；引文必须落在该区间某一行内 |
| K4 | 代码落点的核法 | 判定列里 `·` 之后的反引号片段（形如 文件:起-止）指向**代码**（非文档）；`无落点` 行不给代码落点 |
| K5 | 「回合应包含哪些环节」的判据来源 | 只取 `刺激与接口.md` §5.13.0 轮内相位表（A–G）与 `team/PIPE-CHECK.md` §二 16 段清单；**不拿 `落地顺序.md` §三 阶段表当回合内容判据**（阶段表回答建造顺序，不回答一轮里有哪几段） |
| K6 | 采样口径 | 20 块**逐块**给理论条（每块 ≥1 条）；另设三张全局表：相位 A–G、16 段、横切口径 |
| K7 | 读数带指纹 | 每条读数只在「指纹台账」所列指纹下成立；换版即失效 |

## 指纹台账（本件独立重算；`sha256_16`＝全 64 位十六进制的前 16 位）

| 文件 | sha256_16 | sha256 | 行数 | 字节 |
|---|---|---|---|---|
| `app/src/core/turn.ts` | `a22563625582703e` | `a22563625582703e14674b2ac81844aab1c1149fb83ac1f351c9d1f7c03cbcd3` | 405 | 23628 |
| `team/code-annot/02-turn.part1.md` | `dc0208d16a174073` | `dc0208d16a1740733e7719ddd970790212a1b8d6ddbc96346478b715df147fbc` | 569 | 28164 |
| `team/code-annot/02-turn.part2.md` | `da87b8ef7cb1449b` | `da87b8ef7cb1449be46b6f46d22fe481aa91114ae691b59a6d3cd293b74b1a26` | 209 | 21564 |
| `team/PIPE-CHECK.md` | `caebb4d910d752b8` | `caebb4d910d752b81566b28ce24bf974a3cbc608ce8cf2b2b64fded581a4a2fc` | 44 | 2719 |
| `team/spec-stage1.md` | `608c41c7289ab557` | `608c41c7289ab557c1d78cab61a1b3e1dbb5e5317c22c0dcab83fe3dec79abbc` | 65 | 8168 |
| `team/spec-time-traceability.md` | `db5cbc38b384692b` | `db5cbc38b384692b9a08ec932e9e256eaa404ad276de6ff412a6be63e4c31594` | 48 | 5116 |
| `刺激与接口.md` | `195209b5798e3778` | `195209b5798e37780c9e6a7258df5710495fe1cf0c348025256decf766158978` | 1353 | 70604 |
| `世界系统.md` | `9a386f2f5b585f68` | `9a386f2f5b585f6829b9928347675e506638efd2b36f422778f33f65631aefc1` | 948 | 39566 |
| `理论总纲.md` | `7f25b07e41785dd3` | `7f25b07e41785dd3c7cd65a63d0f3823575ce6f3ca3730e020563d1c86850a72` | 1234 | 56543 |
| `施工决策.md` | `7fb44e2fc1e6c833` | `7fb44e2fc1e6c8333629bb92c3da6bf2b422d00b66a290912e71820728479a66` | 832 | 52069 |
| `感情更新机制.md` | `57907b38f9b606a6` | `57907b38f9b606a6f2c43c40d5f91f92e0d640f4cfedfe14f5766279476656c5` | 939 | 39768 |
| `落地顺序.md` | `15455c391b2783ea` | `15455c391b2783ea4d02d5a2c315c41972ff91e2777deacfa86d868972beec4e` | 501 | 27719 |
| `app/src/core/injection.ts` | `070398f6df37081c` | `070398f6df37081cd1ec3a2e9e4e1b4fbf822ae1846d5663f70f00efc490f92e` | 62 | 2831 |
| `app/src/core/protection/dimension-wall.ts` | `5a3d0c15e4950cb1` | `5a3d0c15e4950cb1071fedf9b30c27f086df26c57109bfdb0c7c4065e348532c` | 241 | 12170 |
| `app/src/core/numeric/affection-impact.ts` | `a135b9ac45c2f64d` | `a135b9ac45c2f64d51adf526f55dc64ad08050a9af05f790febf166dbd404faf` | 115 | 10228 |
| `app/src/core/world/context-brief.ts` | `fd56d497ad5141e6` | `fd56d497ad5141e6851fa33c61804e7dd70b1844c8a07e9b503868d5b79c8fb0` | 59 | 3625 |
| `app/src/core/protection/refusal-turn-gate.ts` | `8a80f540aaa8539c` | `8a80f540aaa8539ca726ea7ab745de050fd668413788300ae1593dd491a596ab` | 69 | 3831 |

- 源文件指纹与 part1 自陈一致：`turn.ts` 全 sha256 ＝ `a22563625582703e14674b2ac81844aab1c1149fb83ac1f351c9d1f7c03cbcd3`（405 行）——本件重算，不采用 part1 读数。
- 以下所有引文与落点行号都在上述指纹下成立；任一文件换版，本段表需重做。

---

## 全局 A · 回合内应有环节（`刺激与接口.md` §5.13.0 轮内相位表 A–G）

判据原文（同一件 L1064 标题）：`# ★ 5.13.0 轮内相位(本轮新立,按逻辑推出)`

| 理论条（逐字摘） | 出处（文件＋行锚） | 判定 |
|---|---|---|
| 「世界(天气/时段/潮汐/事件 + `world_seq`)· 时钟 · 感情四维 · 两个缓存」 | `刺激与接口.md:1078` | 偏差 · `turn.ts:354` |
| 「`cache_attention` · 情绪 · 输入」 | `刺激与接口.md:1079` | 无落点 |
| 「**评价六维** · `appr_importance`」 | `刺激与接口.md:1080` | 无落点 |
| 「情绪 → 感情 → 派生 → 表达」 | `刺激与接口.md:1081` | 偏差 · `turn.ts:390` |
| 「**断面**(给模型的那一份)」 | `刺激与接口.md:1082` | 符合 · `turn.ts:367-374` |
| 「**七条写回**(见 §5.12)」 | `刺激与接口.md:1083` | 偏差 · `turn.ts:274-296` |
| 「记忆 · 情绪窗口」 | `刺激与接口.md:1084` | 偏差 · `turn.ts:279-294` |
| 「**D 内部有严格顺序**:情绪 → 感情 → 派生 → 表达。」 | `刺激与接口.md:1091` | 偏差 · `turn.ts:390` |
| 「**一、相位的顺序是确定性的** —— 同一份输入重跑,七个相位的顺序与结果必须逐位相同。」 | `刺激与接口.md:1096` | 符合 · `turn.ts:349-403` |

- 备注（A 相）：相位 A 的「读什么」列了四项（世界＋时钟＋感情四维＋两个缓存），「写什么」列了四项（环境描述·调制信号·注意到的事件·`cache_world_cursor`）；`turn.ts:354` 只以 `worldBriefOf(input.world)` 取「两维＋种子＋事件时刻＋天气权重」得一行环境文本（`app/src/core/world/context-brief.ts:52-58`），其余三项在 `turn.ts` 内无入参、无产出。
- 备注（B／C 相）：`turn.ts` 全文无检索类导入、无评价类导入（`turn.ts:14-38` 的 import 清单内无对应模块）；`turn.ts:75-77` 的注释自陈「产品侧的上游情绪（管道 5 评价 → 6 情绪）尚未接进 `runTurn`」。
- 备注（D 相）：`turn.ts` 内 D 的两个子步落在两处 —— 派生／表达在 `turn.ts:366`（`expressionOf`），感情一步在 `turn.ts:390`（`affectionStepOf` 的调用点）；`turn.ts:390` 在 `gateUserTurn(...)`（`turn.ts:378-387`）返回之后，即相位 F 的模型步（`turn.ts:275`）之后。
- 备注（G 相）：`turn.ts:279-294` 只做相位 G 的「情绪窗口」半边（`computeWindowStats`／`evaluateWindowDrift`／`isHelplessnessPattern`），且该步在 `modelStep` 内（`turn.ts:274-296`）；「记忆条目」半边在 `turn.ts` 内无落点。
- 备注（顺序确定性）：本件只登记「执行顺序由代码顺序固定、无定时器、无随机源」（`turn.ts` 全文 `setTimeout`／`setInterval`／`Date.now`／`new Date`／`performance.now` 命中数＝0；`clock.now()` 运行期调用点 1 处＝`turn.ts:349`），未跑重放实测 —— 重放实测不在本件取证范围。

## 全局 B · 回合内应有环节（`team/PIPE-CHECK.md` §二 16 段清单）

判据原文（同一件 L15 标题）：`## 二、管道清单（按水流顺序，16 段）`；L36：「1. **顺着水流走**：先跑 1→16 的主干（就是 `e2e-loop`），哪段出口不对就停在那段。」

| 理论条（逐字摘） | 出处（文件＋行锚） | 判定 |
|---|---|---|
| 「**滑档管道**：用户拖动 → 滑块位置 → 偏移量」 | `team/PIPE-CHECK.md:17` | 无落点 |
| 「**建档管道**：七步输入 → 档案 → 29 项初值」 | `team/PIPE-CHECK.md:18` | 无落点 |
| 「**编译管道**：档案＋初值 → 派生量（净值/矛盾/唤醒/强度…）」 | `team/PIPE-CHECK.md:19` | 无落点 |
| 「**感知管道**：用户输入 → 感知落点（六种）→ 评价可用」 | `team/PIPE-CHECK.md:20` | 无落点 |
| 「**评价管道**：感知落点 → 评价六维」 | `team/PIPE-CHECK.md:21` | 无落点 |
| 「**情绪管道**：评价六维＋惯性＋记忆注入＋感知调制 → 情绪十维」 | `team/PIPE-CHECK.md:22` | 无落点 |
| 「**感情管道**：冲击检测 → 感情六维 → 上限/巩固」 | `team/PIPE-CHECK.md:23` | 符合 · `turn.ts:300-317` |
| 「**记忆写管道**：一轮结束 → 记忆条目（content＋分数＋激活）」 | `team/PIPE-CHECK.md:24` | 无落点 |
| 「**记忆读管道**：查询 → 检索命中 → 注入上下文（激活值更新）」 | `team/PIPE-CHECK.md:25` | 无落点 |
| 「**遗忘管道**：真实 Δt → 遗忘度上升 → 模糊态」 | `team/PIPE-CHECK.md:26` | 符合 · `turn.ts:356-364` |
| 「**表达管道**：情绪＋感情＋派生量＋感知 → 六维 → 一句话」 | `team/PIPE-CHECK.md:27` | 符合 · `turn.ts:336-344` |
| 「**世界管道**：两维＋种子 → 世界状态 → 注入她的上下文」 | `team/PIPE-CHECK.md:28` | 符合 · `turn.ts:354` |
| 「**日记管道**：一天 → 日记条目 → 可被读」 | `team/PIPE-CHECK.md:29` | 无落点 |
| 「**时间管道**：任何“现在” → 一律来自系统钟（测试用 TestClock）」 | `team/PIPE-CHECK.md:30` | 符合 · `turn.ts:349-350` |
| 「**安全管道**：越界输入 → 可见拒绝（资产那句）→ 她不泄漏」 | `team/PIPE-CHECK.md:31` | 符合 · `turn.ts:378-387` |
| 「**飞升管道**：三闸门 → 30 分钟 → 墓碑（只读、不再运行）」 | `team/PIPE-CHECK.md:32` | 无落点 |

- 备注：本表的「无落点」只表示**`turn.ts` 内找不到该段**；该段是否在别处有落点，本件未取证（见文末「本件未取证项」）。段 1–3 属初始化链、段 13／16 属日记与飞升，均不在 `runTurn` 的入参（`TurnInput`，`turn.ts:130-198`）里。
- 备注：段 7 的「上限/巩固」半边，落点是 `turn.ts:97`（`consolidation` 字段）与 `turn.ts:315`；上限由被调件 `app/src/core/numeric/affection-impact.ts` 内的 `capImpactMagnitude`／`capImpactSteps` 施加（非本件核）。

## 全局 C · 回合内的横切口径（时间／端口／注入／熔断／壁）

| 理论条（逐字摘） | 出处（文件＋行锚） | 判定 |
|---|---|---|
| 「用户连接角色世界的唯一通道」 | `世界系统.md:659` | 符合 · `turn.ts:378` |
| 「**用户对角色世界的一切写入,都从这里过**——没有第二条路」 | `世界系统.md:668` | 符合 · `turn.ts:376-387` |
| 「**熔断期间,注入的表达六维必须等于基线值。**」 | `理论总纲.md:631` | 符合 · `turn.ts:329-335` |
| 「**⇒ 所以阶段 1 注入的是 `表达六维`,不是情绪十维。**」 | `落地顺序.md:217` | 符合 · `turn.ts:366-368` |
| 「**零 token**;天气真的在变;**离线可精确重放**」 | `落地顺序.md:105` | 符合 · `turn.ts:354` |
| 「由宿主传入，**不发明默认值**」 | `team/spec-stage1.md:61` | 符合 · `turn.ts:139-147` |
| 「**定时端口**（阶段 1 无按点任务）」 | `team/spec-stage1.md:45` | 符合 · `turn.ts:1-12` |
| 「**tick／步／轮** 均**不作时间节拍**；节拍**只能来自真实时间**。」 | `team/spec-time-traceability.md:38` | 偏差 · `turn.ts:200-206` |
| 「一切推进量取**真实时间差 Δt**（读真实钟），**不按格子数累加**。」 | `team/spec-time-traceability.md:39` | 符合 · `turn.ts:356-364` |
| 「**每个状态更新都必须带时间戳;而所有"多久一次"都写成 `Δt` 的函数。**」 | `刺激与接口.md:1029` | 偏差 · `turn.ts:300-317` |
| 「**只变"状态注入"的那一块** · 每组 3 条。」 | `施工决策.md:535` | 符合 · `turn.ts:366-368` |
| 「一次调用；异步；失败只有一种表示」 | `team/spec-stage1.md:43` | 偏差 · `turn.ts:385` |

- 备注（注入口径）：`turn.ts:367` 把派生的 `expression.profile` 覆盖进 `injectedState`，`turn.ts:368` 交 `assembleInjection`；同件 `app/src/core/injection.ts:54-56` 把 `state.emotion` 记入 `excluded`、`injection.ts:58-60` 只拼 `archive`／`world`／`expression`／`constraint` 四断面。情绪十维不进注入文本 —— 与本表第 4 条一致。
- 备注（时间口径冲突）：本表第 8 条（`team/spec-time-traceability.md:38`「轮不作时间节拍」）与逐块表中的「时基:轮」（`感情更新机制.md:291`，`turn.ts:40`／`turn.ts:200-201` 照抄）在同一事实上互不相同。本件只登记，不裁（part4 与 Lead 处置）。
- 备注（Δt）：`turn.ts:356-364` 把 `startedAt.epochSeconds`（`turn.ts:349` 的 `clock.now()`）与条目自带时刻一起交 `forgettingOfLibrary`，`turn.ts` 内无 `+1`、无计数式推进。
- 备注（模型调用次数）：本表第 12 条「一次调用」在 `turn.ts` 内有第二处模型调用的可能 —— `turn.ts:385` 在 `deps.semantic` 未注入时现建 `createSemanticFilterFromModel(deps.llm, …)`（`app/src/core/protection/dimension-wall.ts:139-151`），其 `judge` 调 `llm.complete`（同件 `:143`）。故「省略 `deps.semantic`」时，一轮可含两次 `llm.complete`（`turn.ts:275` 与 `dimension-wall.ts:143`）。

---


## 逐块合稿（20 块 · 每块四段）

> 下一行是第 3 段原文的小节标题（逐字保留）；再往下即 20 块，每块＝第 1 段代码块 ＋ 第 2 段行为 ＋ 第 3 段理论表 ＋ 第 4 段一致性核验。

## 逐块对账（20 块，块头逐字沿用 `02-turn.part1.md`）

### 块 1 · app/src/core/turn.ts:1-12（sha256_16=ca01fcddde49d751）

#### 1 代码块

```ts
/**
 * core/turn.ts —— **最小闭环编排**(核心侧)
 *
 * 一句话进来 → 注入 → 一次模型调用 → 一句话出去(`team/spec-stage1.md` §1)。
 *
 * 用到的端口:`Llm`(一次调用;异步;失败只有一种表示 = reject)与 `ClockSource`
 * (算截止时刻;core 定策略、适配器执行)—— 见 `team/spec-stage1.md` §3。
 * **不用**:定时端口(阶段 1 无按点任务)、存储端口(状态从文件读属宿主侧动作)。
 *
 * ★ 零真实定时器、零轮次计数:本文件的全部时间输入都来自 `ClockSource.now()` 与
 *   宿主给定的**绝对时刻**(`TurnInput.deadline`)。
 */
```

#### 2 这段干了什么
- 输入 → 无。本块是文件头注释，不含可执行语句。
- 做了什么（≤5 条，人话）→ ① 声明本模块职责＝「一句话进来 → 注入 → 一次模型调用 → 一句话出去」；② 声明本模块只使用 `Llm` 与 `ClockSource` 两个端口；③ 声明不使用定时端口与存储端口；④ 声明时间输入只有两个来源：`ClockSource.now()` 与宿主给的 `TurnInput.deadline`。
- 输出 → 无返回值、无副作用。
- 谁调用它 / 它调用谁 → 不被调用、不调用任何模块；内容只供人读。
- 异常面：无（注释不参与执行）。

#### 3 对应理论

| 理论条（逐字摘） | 出处（文件＋行锚） | 判定 |
|---|---|---|
| 「一句话进来 → 注入 → 一次模型调用 → 一句话出去（最小闭环）。」 | `team/spec-stage1.md:7` | 符合 · `turn.ts:348-403` |
| 「**定时端口**（阶段 1 无按点任务）」 | `team/spec-stage1.md:45` | 符合 · `turn.ts:1-12` |
| 「**不加速,不减速,不暂停。**」 | `世界系统.md:520` | 符合 · `turn.ts:349-350` |

- 备注：本块是文件头注释；`turn.ts:10-11` 自述「零真实定时器」，与 `turn.ts:1-12` 的端口范围声明同源。

#### 4 三部分一致性核验（第四人）

- 代码块是否逐字（比对 sha）：**是** —— 块内 12 行与 `app/src/core/turn.ts:1-12` 逐行相同；重算 `sha256_16`＝`ca01fcddde49d751`（块头 `ca01fcddde49d751`）；块长 12 ≤ 30。指纹由本核验者独立重算，未采信第 1 段自陈。
- 第 2 段是否与代码一致（抽 ≥2 处，本块机检 2 条全中）：**一致** —— ① 非注释行=0（`P2.b1.commentOnly`）；② Llm/ClockSource/不用定时/存储端口 均在块内（`P2.b1.ports`）。
- 第 3 段理论条是否可查（抽 ≥2 条）：**可查** —— 「一句话进来 → 注入 → 一次模型调用 → 一句话出去（最小闭环）。」 → `team/spec-stage1.md:7`（引文逐字命中、行锚在册）；「**定时端口**（阶段 1 无按点任务）」 → `team/spec-stage1.md:45`（引文逐字命中、行锚在册）；本块 3 条全部命中。
- 结论：**一致**（本块代码块逐字／第 2 段断言／第 3 段引文三项均核过）

---

### 块 2 · app/src/core/turn.ts:14-38（sha256_16=3e07c2a691ecc1e0）

#### 1 代码块

```ts
import { computeWindowStats } from './numeric/window-stats.js';
import { evaluateWindowDrift, isHelplessnessPattern } from './numeric/window-drift.js';
import { assembleInjection } from './injection.js';
import { deriveExpressionProfile, emotionStrengthOf } from './expression-derivation.js';
import type { AddressThresholds, ExpressionDerivationResult } from './expression-derivation.js';
import { worldBriefOf } from './perception/world-brief.js';
import type { WorldBrief, WorldBriefInput } from './perception/world-brief.js';
import { affectionStep, detectImpact } from './numeric/affection-impact.js';
import { loadAffectionState } from './numeric/affection-state.js';
import type { AffectionStepResult, ImpactFinding } from './numeric/affection-impact.js';
import { forgettingOfLibrary, loadForgettingCurve } from './memory/forgetting-state.js';
import type { LibraryForgetting } from './memory/forgetting-state.js';
import type { ForgettingCurve } from './numeric/mem-approved.js';
import type { MemoryEntry } from '../types/memory.js';
import { DeltaT } from './time.js';
import { createSemanticFilterFromModel, type SemanticDimensionFilter, type WallCategory } from './protection/dimension-wall.js';
import { gateUserTurn } from './protection/refusal-turn-gate.js';
import { REFUSAL_CARRIER } from './protection/refusal-visibility.js';
import type { ClockSource } from '../ports/clock.js';
import type { Llm } from '../ports/llm.js';
import type { WindowConfig, WindowLevels, WindowSample, WindowStats } from '../types/emotion.js';
import type { ArchiveInput, Injection, StateInput } from '../types/injection.js';
import type { LlmRequest } from '../types/llm.js';
import type { Resolved } from '../types/numeric.js';
import type { Timestamp } from '../types/time.js';
```

#### 2 这段干了什么
- 输入 → 无入参；本块是模块的 import 区，ESM 加载时执行。
- 做了什么（≤5 条，人话）→ ① 绑定 12 个模块的**值**导出（`computeWindowStats`、`evaluateWindowDrift`／`isHelplessnessPattern`、`assembleInjection`、`deriveExpressionProfile`／`emotionStrengthOf`、`worldBriefOf`、`affectionStep`／`detectImpact`、`loadAffectionState`、`forgettingOfLibrary`／`loadForgettingCurve`、`DeltaT`、`createSemanticFilterFromModel`、`gateUserTurn`、`REFUSAL_CARRIER`）；② 其余 20 余条是 `import type`，只在类型层生效，编译后擦除；③ 模块加载时**不执行**这些模块里除顶层以外的工作（只取导出引用）。
- 输出 → 无返回值；效果是本模块作用域里出现上述绑定。
- 谁调用它 / 它调用谁 → Node/打包器解析本文件时执行；它把上表 12 个模块拉进依赖图。
- 异常面：任一相对路径解析失败 ⇒ 加载期抛 `ERR_MODULE_NOT_FOUND`（含 `import type` 的解析同样在编译期要求路径存在）。

#### 3 对应理论

| 理论条（逐字摘） | 出处（文件＋行锚） | 判定 |
|---|---|---|
| 「**模型端口**（一次调用；异步；失败只有一种表示）」 | `team/spec-stage1.md:43` | 符合 · `turn.ts:33` |
| 「**时钟端口**（算截止时刻；core 定策略、适配器执行）」 | `team/spec-stage1.md:44` | 符合 · `turn.ts:32` |

- 备注：本块是 import 区；上两条只核「端口绑定在册」，不核调用次数（次数见全局 C 第 12 条）。

#### 4 三部分一致性核验（第四人）

- 代码块是否逐字（比对 sha）：**是** —— 块内 25 行与 `app/src/core/turn.ts:14-38` 逐行相同；重算 `sha256_16`＝`3e07c2a691ecc1e0`（块头 `3e07c2a691ecc1e0`）；块长 25 ≤ 30。指纹由本核验者独立重算，未采信第 1 段自陈。
- 第 2 段是否与代码一致（抽 ≥2 处，本块机检 3 条全中）：**一致** —— ① 值导入语句 12 条（＝第 2 段称的「12 个模块」）（`P2.b2.valueImports12`）；② import type 名数 21（≥20，对应「20 余条」）（`P2.b2.typeImports20`）；③ 25 个 specifier 全部可解析（.js 说明符回落 .ts）（`P2.b2.pathsResolve`）。
- 第 3 段理论条是否可查（抽 ≥2 条）：**可查** —— 「**模型端口**（一次调用；异步；失败只有一种表示）」 → `team/spec-stage1.md:43`（引文逐字命中、行锚在册）；「**时钟端口**（算截止时刻；core 定策略、适配器执行）」 → `team/spec-stage1.md:44`（引文逐字命中、行锚在册）。
- 结论：**一致**（本块代码块逐字／第 2 段断言／第 3 段引文三项均核过）

---

### 块 3 · app/src/core/turn.ts:40-63（sha256_16=913e901e8d02f33f）

#### 1 代码块

```ts
/** 一轮的**窗口样本输入**(相位 G 的输入侧;时基＝轮,`感情更新机制` L291–292)。 */
export interface TurnWindowInput {
  /** 本轮的**情绪逐维取值**(十维;窗口统计只取其中八维)。 */
  readonly emotionValues: Readonly<Record<string, number>>;
  /** 已有的历史样本(旧的在前;本轮样本由本文件追加)。 */
  readonly history: readonly WindowSample[];
  /**
   * **本回合事件的真实时刻**(秒;由**事件入口**给,如 `openEvent().at.epochSeconds`)。
   *
   * 2026-10-16 所有者裁定「**所有时间严格与现实同步**」:本层**不是时间来源**
   * ⇒ 原写法「上一轮 `atEpochSeconds + 1`」是**凭空造时刻**(`team/spec-stage1.md` B1
   * 「不许把次数当时戳」),**已删**。
   * **无事件时刻** ⇒ 调用方**不传 `window`** ⇒ 整个窗口步不跑
   * (本文件 L72 既有口径「不给 ⇒ 不跑…**不留占位数值**」),本层**不造**替身时刻。
   */
  readonly atEpochSeconds: number;
  /** 窗口配置(四组判定线未载 ⇒ 传 `null` ⇒ 结果 `undetermined`,不补默认值)。 */
  readonly config: WindowConfig;
  /**
   * 映射表的**判定线**(`WindowLevels`;**入参,不是硬编码** —— spec-fix-mememo §3 末条)。
   * 传 `null` ⇒ 漂移评估与无助形状**判不了**(`undetermined`),**不补默认线**。
   */
  readonly levels: WindowLevels | null;
}
```

#### 2 这段干了什么
- 输入 → 无（类型声明）。
- 做了什么（≤5 条，人话）→ ① 声明「一轮窗口样本的入参」形状：`emotionValues`（十维取值）、`history`（旧样本，旧的在前）、`atEpochSeconds`（本回合事件的真实时刻，秒）、`config`（窗口配置）、`levels`（判定线，可为 `null`）；② 全部字段 `readonly`；③ `levels` 类型写成 `WindowLevels | null`，即允许显式「没有判定线」；④ 无默认值、无运行时校验。
- 输出 → 无；只产生一个类型。
- 谁调用它 / 它调用谁 → 被本文件 `TurnInput.window` 用作字段类型；其实例字段在块 11（`collectWindowSamples`）与块 16（`computeWindowStats` 等）被读取。
- 异常面：无运行时行为，不会抛。

#### 3 对应理论

| 理论条（逐字摘） | 出处（文件＋行锚） | 判定 |
|---|---|---|
| 「**每个状态更新都必须带时间戳;而所有"多久一次"都写成 `Δt` 的函数。**」 | `刺激与接口.md:1029` | 符合 · `turn.ts:47-55` |
| 「**时基:轮。** 它挂在"那一次情绪评估"上,因此一步之内不会算两次。」 | `感情更新机制.md:291` | 符合 · `turn.ts:40` |

- 备注：`turn.ts:40` 逐字引 `感情更新机制` L291–292 的「时基＝轮」；`turn.ts:55` 把 `atEpochSeconds` 定为必填真实时刻。

#### 4 三部分一致性核验（第四人）

- 代码块是否逐字（比对 sha）：**是** —— 块内 24 行与 `app/src/core/turn.ts:40-63` 逐行相同；重算 `sha256_16`＝`913e901e8d02f33f`（块头 `913e901e8d02f33f`）；块长 24 ≤ 30。指纹由本核验者独立重算，未采信第 1 段自陈。
- 第 2 段是否与代码一致（抽 ≥2 处，本块机检 2 条全中）：**一致** —— ① 5 字段 readonly 均在（`P2.b3.fields`）；② levels: WindowLevels|null 且无默认值（`P2.b3.levelsNull`）。
- 第 3 段理论条是否可查（抽 ≥2 条）：**可查** —— 「**每个状态更新都必须带时间戳;而所有"多久一次"都写成 `Δt` 的函数。**」 → `刺激与接口.md:1029`（引文逐字命中、行锚在册）；「**时基:轮。** 它挂在"那一次情绪评估"上,因此一步之内不会算两次。」 → `感情更新机制.md:291`（引文逐字命中、行锚在册）。
- 结论：**一致**（本块代码块逐字／第 2 段断言／第 3 段引文三项均核过）

---

### 块 4 · app/src/core/turn.ts:65-71（sha256_16=2fd2d632b5b3c7c6）

#### 1 代码块

```ts
/** 相位 G 的**窗口产出**(只留可观测的读数,不留历史)。 */
export interface TurnWindowResult {
  readonly samples: readonly WindowSample[];
  readonly stats: Resolved<WindowStats>;
  readonly effects: Resolved<readonly { readonly target: string; readonly direction: 1 | -1 }[]>;
  readonly helplessness: Resolved<boolean>;
}
```

#### 2 这段干了什么
- 输入 → 无（类型声明）。
- 做了什么（≤5 条，人话）→ ① 声明窗口步的产出形状：`samples`（本轮样本串）、`stats`、`effects`、`helplessness`；② 后三者都是 `Resolved<…>`，即「已定／未定」二态包装；③ `effects` 的元素是 `{target, direction: 1 | -1}`；④ 不携带历史。
- 输出 → 无；只产生一个类型。
- 谁调用它 / 它调用谁 → 被块 16 的 `modelStep` 返回值与块 14 的 `TurnResult.window` 使用；`window` 为 `undefined` 时表示窗口步没跑。
- 异常面：无运行时行为。

#### 3 对应理论

| 理论条（逐字摘） | 出处（文件＋行锚） | 判定 |
|---|---|---|
| 「记忆 · 情绪窗口」 | `刺激与接口.md:1084` | 偏差 · `turn.ts:279-294` |

- 备注：相位 G 的「谁在这里跑」是「记忆 · 情绪窗口」两件；本块四字段（`samples`／`stats`／`effects`／`helplessness`）只承载情绪窗口一件。

#### 4 三部分一致性核验（第四人）

- 代码块是否逐字（比对 sha）：**是** —— 块内 7 行与 `app/src/core/turn.ts:65-71` 逐行相同；重算 `sha256_16`＝`2fd2d632b5b3c7c6`（块头 `2fd2d632b5b3c7c6`）；块长 7 ≤ 30。指纹由本核验者独立重算，未采信第 1 段自陈。
- 第 2 段是否与代码一致（抽 ≥2 处，本块机检 2 条全中）：**一致** —— ① 4 字段均在（`P2.b4.fields`）；② Resolved<> 3 处、direction: 1 | -1 在场、块内无 history 字段（`P2.b4.resolved`）。
- 第 3 段理论条是否可查（抽 ≥2 条；本块第 3 段只给 1 条，第 2 条取自同一件的全局表）：**可查** —— 「记忆 · 情绪窗口」 → `刺激与接口.md:1084`（引文逐字命中、行锚在册）；「世界(天气/时段/潮汐/事件 + `world_seq`)· 时钟 · 感情四维 · 两个缓存」 → `刺激与接口.md:1078`（引文逐字命中、行锚在册）。
- 结论：**一致**（本块代码块逐字／第 2 段断言／第 3 段引文三项均核过）

---

### 块 5 · app/src/core/turn.ts:73-88（sha256_16=37ca52410a140aec）

#### 1 代码块

```ts
/**
 * **管道 7 的上游情绪输入**（可选；`team/PIPE-CHECK.md` §二 第 7 行「冲击检测 → 感情六维 → 上限/巩固」）。
 * ⚠️ **本字段是调用方测试输入，不是产品真值**：产品侧的**上游情绪**（管道 5 评价 → 6 情绪）尚未接进
 * `runTurn`（`app/reports/turn-gap.md` 判 5／6 段「断」）⇒ 本轮情绪与静息值只能由**调用方给**；
 * 本件**不造**情绪来源。乙案（重排主链）接上 5／6 段后，本字段应改吃情绪段的出口。
 * 给了 ⇒ 轮内跑 `detectImpact`（冲击检测）→ `affectionStep`（六维一步），读数落 `TurnResult.affection`；
 * 不给 ⇒ 不跑（`undefined`），与改前逐字相同。
 */
export interface TurnAffectionInput {
  /** 本轮情绪十维取值（**调用方测试输入**；`emo_*` 十维，冲击＝取其中最大维）。 */
  readonly emotion: Readonly<Record<string, number>>;
  /** 情绪静息值（**调用方给**；仅用于在 S4 表里定类，本件不自选默认类）。 */
  readonly resting: Readonly<Record<string, number>>;
  /** 数据件路径覆盖（测试夹具用）；缺 ⇒ 读 `app/data/*`（cwd 须为工作区根）。 */
  readonly paths?: { readonly s4?: string; readonly approved?: string };
}
```

#### 2 这段干了什么
- 输入 → 无（类型声明）。
- 做了什么（≤5 条，人话）→ ① 声明感情步的入参：`emotion`（十维取值）、`resting`（静息值）、可选 `paths`（`s4`／`approved` 两个数据件路径覆盖）；② 注明这两个数值字段由调用方提供；③ `paths` 省略时由下游 `loadAffectionState` 回落到 `app/data/*`。
- 输出 → 无；只产生一个类型。
- 谁调用它 / 它调用谁 → 被 `TurnInput.affection`（块 9）引用，实例传给块 17 的 `affectionStepOf`。
- 异常面：无运行时行为。

#### 3 对应理论

| 理论条（逐字摘） | 出处（文件＋行锚） | 判定 |
|---|---|---|
| 「**感情管道**：冲击检测 → 感情六维 → 上限/巩固」 | `team/PIPE-CHECK.md:23` | 符合 · `turn.ts:300-317` |

- 备注：`turn.ts:74` 的注释逐字引本条；`TurnAffectionInput` 给的是「本轮情绪十维＋静息值」，与「冲击检测 → 感情六维」的入参形状一致。

#### 4 三部分一致性核验（第四人）

- 代码块是否逐字（比对 sha）：**是** —— 块内 16 行与 `app/src/core/turn.ts:73-88` 逐行相同；重算 `sha256_16`＝`37ca52410a140aec`（块头 `37ca52410a140aec`）；块长 16 ≤ 30。指纹由本核验者独立重算，未采信第 1 段自陈。
- 第 2 段是否与代码一致（抽 ≥2 处，本块机检 2 条全中）：**一致** —— ① emotion/resting/paths? 均在（`P2.b5.fields`）；② loadAffectionState(paths 默认 {}) 且 S4_DEFAULTS_FILE=app/data/s4-defaults.json（`P2.b5.downstreamDefault`）。
- 第 3 段理论条是否可查（抽 ≥2 条；本块第 3 段只给 1 条，第 2 条取自同一件的全局表）：**可查** —— 「**感情管道**：冲击检测 → 感情六维 → 上限/巩固」 → `team/PIPE-CHECK.md:23`（引文逐字命中、行锚在册）；「世界(天气/时段/潮汐/事件 + `world_seq`)· 时钟 · 感情四维 · 两个缓存」 → `刺激与接口.md:1078`（引文逐字命中、行锚在册）。
- 结论：**一致**（本块代码块逐字／第 2 段断言／第 3 段引文三项均核过）

---

### 块 6 · app/src/core/turn.ts:89-99（sha256_16=3c0627a7157dbaea）

#### 1 代码块

```ts
/** 管道 7 的**感情读数**（六维一步前后 ＋ 冲击 ＋ 巩固交接量）。 */
export interface TurnAffectionResult {
  readonly classId: string;
  readonly current: Readonly<Record<string, number>>;
  readonly after: Readonly<Record<string, number>>;
  readonly changed: AffectionStepResult['changed'];
  readonly impact: ImpactFinding;
  readonly deltas: Readonly<Record<string, number>>;
  readonly consolidation: AffectionStepResult['consolidation'];
  readonly gaps: readonly string[];
}
```

#### 2 这段干了什么
- 输入 → 无（类型声明）。
- 做了什么（≤5 条，人话）→ ① 声明感情步的读数：`classId`、`current`（前）、`after`（后）、`changed`、`impact`、`deltas`、`consolidation`、`gaps`；② 三个字段直接复用下游类型（`AffectionStepResult['changed']`／`['consolidation']`、`ImpactFinding`），不另立结构。
- 输出 → 无；只产生一个类型。
- 谁调用它 / 它调用谁 → 是块 17 `affectionStepOf` 的返回类型，也是块 15 `TurnResult.affection` 的类型。
- 异常面：无运行时行为。

#### 3 对应理论

| 理论条（逐字摘） | 出处（文件＋行锚） | 判定 |
|---|---|---|
| 「**感情管道**：冲击检测 → 感情六维 → 上限/巩固」 | `team/PIPE-CHECK.md:23` | 符合 · `turn.ts:97` |

- 备注：`turn.ts:97-98` 的 `consolidation`／`gaps` 承载「巩固」与未定项；「上限」由 `turn.ts:315` 处传入的 `capC` 与 `steps` 决定（被调件内施加）。

#### 4 三部分一致性核验（第四人）

- 代码块是否逐字（比对 sha）：**是** —— 块内 11 行与 `app/src/core/turn.ts:89-99` 逐行相同；重算 `sha256_16`＝`3c0627a7157dbaea`（块头 `3c0627a7157dbaea`）；块长 11 ≤ 30。指纹由本核验者独立重算，未采信第 1 段自陈。
- 第 2 段是否与代码一致（抽 ≥2 处，本块机检 2 条全中）：**一致** —— ① 8 字段均在（`P2.b6.fields8`）；② 复用 AffectionStepResult/ImpactFinding（`P2.b6.reuse`）。
- 第 3 段理论条是否可查（抽 ≥2 条；本块第 3 段只给 1 条，第 2 条取自同一件的全局表）：**可查** —— 「**感情管道**：冲击检测 → 感情六维 → 上限/巩固」 → `team/PIPE-CHECK.md:23`（引文逐字命中、行锚在册）；「世界(天气/时段/潮汐/事件 + `world_seq`)· 时钟 · 感情四维 · 两个缓存」 → `刺激与接口.md:1078`（引文逐字命中、行锚在册）。
- 结论：**一致**（本块代码块逐字／第 2 段断言／第 3 段引文三项均核过）

---

### 块 7 · app/src/core/turn.ts:101-127（sha256_16=c935afc92e135486）

#### 1 代码块

```ts
/**
 * **管道 11 的派生入参**（可选；`team/PIPE-CHECK.md` §二 第 11 行「情绪＋感情＋派生量＋感知 → 六维」）。
 *
 * 给了（或 `state.emotion` 非空）⇒ 五标量与称呼由 `deriveExpressionProfile`
 * （`core/expression-derivation.ts`；公式不重写，等分权重＝团队构造·可调）从**上游取值**算，
 * 再交给 `assembleInjection` 渲染；读数落 `TurnResult.expression`。
 * **不给且 `state.emotion` 为空** ⇒ 仍渲染落盘六维（与改前逐字相同）。
 * ⚠️ **产品侧的上游来源仍缺**：情绪十维／派生量（净值·矛盾度·唤醒）／感情六维在 `readStateFile`
 *   那边只有 `expression`＋`emotion`（见 `app/reports/state` 夹具）⇒ 本轮先吃**调用方测试输入**，
 *   派生项的缺值逐条进 `gaps`（**不按 0 顶**）。
 */
export interface TurnExpressionInput {
  /** 上游取值（键名逐字：情绪十维／派生量 `emo_valence|emo_ambivalence|emo_arousal`／感情六维／`exp_self_disclosure`）。 */
  readonly upstream: Readonly<Record<string, number>>;
  /** `w_{D,k}`（幅度）；`null`／省略 ⇒ 等分权重 `1/|驱动集|`（团队构造·可调，非批准值）。 */
  readonly weights?: Readonly<Record<string, Readonly<Record<string, number>>>> | null;
  /** `appr_importance`（评价 → 动作密度；管道 5 未接 ⇒ 由调用方给）。 */
  readonly apprImportance?: number;
  /** 感知层落点 E 是否命中（雪／凌晨／深夜；偏移幅度未载 ⇒ 只给 0/1）。 */
  readonly perceptionLandingE?: boolean;
  /** 称呼三阈值（`I` 类人格参数）；省略 ⇒ 三路**判不了** ⇒ 称呼沿用基线（本层不发明阈值）。 */
  readonly addressThresholds?: AddressThresholds;
  /** 情绪强度（`exp_address_thr_emo` 的刻度）；省略 ⇒ `emotionStrengthOf(upstream)`（十维最大值）。 */
  readonly emotionStrength?: number;
  /** 熔断标志（`safe_breaker`；读表第六类）。真 ⇒ 六维＝基线（覆盖，短路上面的合成式）。 */
  readonly fuse?: boolean;
}
```

#### 2 这段干了什么
- 输入 → 无（类型声明）。
- 做了什么（≤5 条，人话）→ ① 声明表达派生的入参：必填 `upstream`（上游取值表），可选 `weights`（`null` 也允许）、`apprImportance`、`perceptionLandingE`、`addressThresholds`、`emotionStrength`、`fuse`；② 每个可选字段都写明「省略时下游用什么」——`weights` 省略／`null` ⇒ 等分权重、`fuse` 真 ⇒ 六维取基线、`emotionStrength` 省略 ⇒ 取十维最大值；③ 本块不写死任何阈值。
- 输出 → 无；只产生一个类型。
- 谁调用它 / 它调用谁 → 被 `TurnInput.expression`（块 10）引用，实例在块 18 `expressionOf` 中按键读取。
- 异常面：无运行时行为。

#### 3 对应理论

| 理论条（逐字摘） | 出处（文件＋行锚） | 判定 |
|---|---|---|
| 「**表达管道**：情绪＋感情＋派生量＋感知 → 六维 → 一句话」 | `team/PIPE-CHECK.md:27` | 符合 · `turn.ts:112-127` |

- 备注：`turn.ts:102` 的注释逐字引本条；`upstream`（`turn.ts:114`）容纳「情绪／派生量／感情六维」，`perceptionLandingE`（`turn.ts:120`）容纳「感知」，与条文四项对应；「一句话」在 `turn.ts` 内由模型侧产出（`turn.ts:275`），不在本块。

#### 4 三部分一致性核验（第四人）

- 代码块是否逐字（比对 sha）：**是** —— 块内 27 行与 `app/src/core/turn.ts:101-127` 逐行相同；重算 `sha256_16`＝`c935afc92e135486`（块头 `c935afc92e135486`）；块长 27 ≤ 30。指纹由本核验者独立重算，未采信第 1 段自陈。
- 第 2 段是否与代码一致（抽 ≥2 处，本块机检 2 条全中）：**一致** —— ① upstream 必填=true 可选=6/6（`P2.b7.fields`）；② 块内无「比较／赋值 + 数字」写法（阈值全部是入参）（`P2.b7.noThresholdLiteral`）。
- 第 3 段理论条是否可查（抽 ≥2 条；本块第 3 段只给 1 条，第 2 条取自同一件的全局表）：**可查** —— 「**表达管道**：情绪＋感情＋派生量＋感知 → 六维 → 一句话」 → `team/PIPE-CHECK.md:27`（引文逐字命中、行锚在册）；「世界(天气/时段/潮汐/事件 + `world_seq`)· 时钟 · 感情四维 · 两个缓存」 → `刺激与接口.md:1078`（引文逐字命中、行锚在册）。
- 结论：**一致**（本块代码块逐字／第 2 段断言／第 3 段引文三项均核过）

---

### 块 8 · app/src/core/turn.ts:129-154（sha256_16=1f3c22953f2e74af）

#### 1 代码块

```ts
/** 一次闭环的输入(两份输入 + 一句话 + 约束 + 宿主给的截止时刻)。 */
export interface TurnInput {
  /** 档案(人设) —— 第一份输入。 */
  readonly archive: ArchiveInput;
  /** 状态 —— 第二份输入(只变这一块,即可让注入不同)。 */
  readonly state: StateInput;
  /** 进来说的那一句话。 */
  readonly sentence: string;
  /** 约束(如「只输出台词」)。spec §2:三次实验用**同一约束**。 */
  readonly constraint: string;
  /**
   * **截止时刻(绝对时刻,由宿主给定)。**
   *
   * 为什么不收「秒数」:超时秒数**文档未载** ⇒ **不发明默认值**
   * (`team/spec-stage1.md` §5 第 1 条);而核心侧的一贯口径是
   * 「策略以**数据形式(绝对时刻)**下传」(`team/spec-stage0.md` §5 模型端口行)。
   * ⇒ 宿主给绝对时刻,core 由**两个时刻相减**得出预算(时间契约 B2 的唯一路径)。
   */
  readonly deadline: Timestamp;
  /**
   * **本轮的窗口样本**(可选)。给了 ⇒ `runTurn` 在收尾跑一次**相位 G 的窗口步**
   * (`computeWindowStats` ＋ `evaluateWindowDrift` ＋ `isHelplessnessPattern`),
   * 读数落在 `TurnResult.window`。
   * 不给 ⇒ 不跑(窗口结果 `undefined`),**不留占位数值**。
   */
  readonly window?: TurnWindowInput;
```

#### 2 这段干了什么
- 输入 → 无（类型声明）。
- 做了什么（≤5 条，人话）→ ① 声明 `TurnInput` 的前半：`archive`、`state`、`sentence`、`constraint`、`deadline`、可选 `window`（类型为块 3 的 `TurnWindowInput`）；② 明确 `deadline` 收的是**绝对时刻**（`Timestamp`），不收秒数；③ 全部 `readonly`。
- 输出 → 无；只产生一个类型。
- 谁调用它 / 它调用谁 → 是 `runTurn`（块 19／20）的第二入参类型。
- 异常面：无运行时行为（字段缺失是编译期错误，不是运行时抛错）。

#### 3 对应理论

| 理论条（逐字摘） | 出处（文件＋行锚） | 判定 |
|---|---|---|
| 「档案与状态是**两份输入**：同一人设、同一句话、同一约束，只变状态注入那一块。」 | `team/spec-stage1.md:9` | 符合 · `turn.ts:130-138` |
| 「同一份人设 · 同一句话(「我回来了。今天挺累的。」)· 同一约束(只输出台词)·」 | `施工决策.md:534` | 符合 · `turn.ts:130-138` |
| 「超时秒数文档未载（全库无一处登记）」 | `team/spec-stage1.md:61` | 符合 · `turn.ts:139-147` |

- 备注：`turn.ts:142-145` 写明「为什么不收秒数」并引 `team/spec-stage0.md` §5（该件本件未取证）；`deadline` 为必填绝对时刻（`turn.ts:147`）。

#### 4 三部分一致性核验（第四人）

- 代码块是否逐字（比对 sha）：**是** —— 块内 26 行与 `app/src/core/turn.ts:129-154` 逐行相同；重算 `sha256_16`＝`1f3c22953f2e74af`（块头 `1f3c22953f2e74af`）；块长 26 ≤ 30。指纹由本核验者独立重算，未采信第 1 段自陈。
- 第 2 段是否与代码一致（抽 ≥2 处，本块机检 2 条全中）：**一致** —— ① 6 字段均在（`P2.b8.fields`）；② deadline: Timestamp 且无 deadlineSeconds（`P2.b8.deadlineTimestamp`）。
- 第 3 段理论条是否可查（抽 ≥2 条）：**可查** —— 「档案与状态是**两份输入**：同一人设、同一句话、同一约束，只变状态注入那一块。」 → `team/spec-stage1.md:9`（引文逐字命中、行锚在册）；「同一份人设 · 同一句话(「我回来了。今天挺累的。」)· 同一约束(只输出台词)·」 → `施工决策.md:534`（引文逐字命中、行锚在册）；本块 3 条全部命中。
- 结论：**一致**（本块代码块逐字／第 2 段断言／第 3 段引文三项均核过）

---

### 块 9 · app/src/core/turn.ts:155-184（sha256_16=b506015bfce7f319）

#### 1 代码块

```ts
  /**
   * **世界(环境)输入**(可选;管道 12)。给了 ⇒ 由**感知层**的门
   * (`./perception/world-brief.js`:两维＋种子＋事件时刻＋天气权重)算出世界状态,
   * 并以 `world` 断面进注入(`TurnResult.world` 留读数)。
   * 不给 ⇒ 不算、注入里无该断面(与改前逐字相同)。
   * ⚠️ 天气权重**由调用方给**(`climate` 七维数值未载,本层不设默认权重)。
   */
  readonly world?: WorldBriefInput;
  /**
   * **感情一步的上游情绪**（可选；管道 7）。⚠️ 见 `TurnAffectionInput`：**调用方测试输入**，
   * 产品侧无情绪来源（管道 5／6 未接）⇒ 本层只吃调用方给值、不造来源。
   * 不给 ⇒ 感情步不跑（`TurnResult.affection` 为 `undefined`）。
   */
  readonly affection?: TurnAffectionInput;
  /**
   * **记忆库快照**(可选;**管道 10 遗忘**;`team/PIPE-CHECK.md` §二 第 10 行「真实 Δt → 遗忘度上升 → 模糊态」)。
   * 给了 ⇒ 轮首按**真实 Δt**(条目 `createdAtEpochSeconds` → 本轮 `clock.now()`)逐条算遗忘度
   * (`memory/forgetting-state.ts` 的 `forgettingOfLibrary`;曲线取批准文件 `mem.forgetting_curve`)。
   * 读数只落 `TurnResult.forgetting`:**不改注入、不删条目**(注入无记忆断面位)。
   * 不给 ⇒ 不算(`TurnResult.forgetting` 为 `undefined`),与改前逐字相同。
   * ⚠️ 模糊阈值**由调用方给**(资产 L321 只写「(如 70)」＝举例,见 `memory/oblivion.ts`);
   *   缺 ⇒ 模糊判定 `undetermined` 原样上抛,**本层不补默认值**。
   */
  readonly forgetting?: {
    readonly library: readonly MemoryEntry[];
    /** 模糊阈值(缺 ⇒ 不判模糊,只给遗忘度数)。 */
    readonly threshold?: number;
    /** 曲线三参覆盖(测试/夹具用);缺 ⇒ 读批准文件。 */
    readonly curve?: ForgettingCurve;
  };
```

#### 2 这段干了什么
- 输入 → 无（类型声明；本块是 `TurnInput` 的续体）。
- 做了什么（≤5 条，人话）→ ① 追加可选字段 `world`（`WorldBriefInput`）、`affection`（块 5 类型）、`forgetting`（内联对象：`library` 必填、`threshold` 可选、`curve` 可选）；② `forgetting.curve` 省略 ⇒ 运行时由块 19 调 `loadForgettingCurve()` 读批准文件；③ `threshold` 省略 ⇒ 下游只给遗忘度数、模糊判定留未定。
- 输出 → 无；只产生类型片段。
- 谁调用它 / 它调用谁 → 同块 8，属 `TurnInput`。
- 异常面：无运行时行为。

#### 3 对应理论

| 理论条（逐字摘） | 出处（文件＋行锚） | 判定 |
|---|---|---|
| 「**世界管道**：两维＋种子 → 世界状态 → 注入她的上下文」 | `team/PIPE-CHECK.md:28` | 符合 · `turn.ts:162-168` |
| 「**遗忘管道**：真实 Δt → 遗忘度上升 → 模糊态」 | `team/PIPE-CHECK.md:26` | 符合 · `turn.ts:178-184` |

- 备注：`turn.ts:170` 逐字引本条（遗忘管道）；「模糊态」的阈值由调用方给（`turn.ts:180-181`），缺 ⇒ `undetermined`（`turn.ts:175-176`）。

#### 4 三部分一致性核验（第四人）

- 代码块是否逐字（比对 sha）：**是** —— 块内 30 行与 `app/src/core/turn.ts:155-184` 逐行相同；重算 `sha256_16`＝`b506015bfce7f319`（块头 `b506015bfce7f319`）；块长 30 ≤ 30。指纹由本核验者独立重算，未采信第 1 段自陈。
- 第 2 段是否与代码一致（抽 ≥2 处，本块机检 2 条全中）：**一致** —— ① world/affection/forgetting 均在（`P2.b9.fields`）；② 块 19 有 curve ?? loadForgettingCurve()（`P2.b9.curveFallback`）。
- 第 3 段理论条是否可查（抽 ≥2 条）：**可查** —— 「**世界管道**：两维＋种子 → 世界状态 → 注入她的上下文」 → `team/PIPE-CHECK.md:28`（引文逐字命中、行锚在册）；「**遗忘管道**：真实 Δt → 遗忘度上升 → 模糊态」 → `team/PIPE-CHECK.md:26`（引文逐字命中、行锚在册）。
- 结论：**一致**（本块代码块逐字／第 2 段断言／第 3 段引文三项均核过）

---

### 块 10 · app/src/core/turn.ts:185-198（sha256_16=107fd1f4b17e3bb3）

#### 1 代码块

```ts
  /**
   * **表达六维的派生入参**（可选；管道 11）。见 `TurnExpressionInput`：
   * 不给且 `state.emotion` 为空 ⇒ 注入仍渲染落盘六维（与改前逐字相同）。
   */
  readonly expression?: TurnExpressionInput;
  /**
   * **这条一句话的越界判定入口**（管道 15；`世界系统.md` L656「**用户连接角色世界的唯一通道**」）——
   * 每一句用户输入都先过次元壁（`crossDimensionWall`），过了才跑这一轮。
   * 省略 ⇒ 类别按「其它」、不带口令（＝普通一句话，仍要过壁）。
   * `passphrase`（口令／暗号）**一出现即被拒**：边界不是装饰（`档案编译规范` L221）。
   * ⚠️ 本字段**不是开关**：给不给，都要过壁；它只声明类别与口令。
   */
  readonly wall?: { readonly category?: WallCategory; readonly passphrase?: string };
}
```

#### 2 这段干了什么
- 输入 → 无（类型声明；本块收尾 `TurnInput` 并闭合接口）。
- 做了什么（≤5 条，人话）→ ① 追加可选 `expression`（块 7 类型）与可选 `wall`（`{category?: WallCategory, passphrase?: string}`）；② `wall` 只是「声明类别与口令」，**不是开关**：省略也要过壁；③ 声明 `passphrase` 一出现即被拒的行为落在被调方（块 20 透传，判定在 `dimension-wall`）。
- 输出 → 无；只产生类型片段。
- 谁调用它 / 它调用谁 → 同块 8；其 `wall` 字段只在块 20 被读取。
- 异常面：无运行时行为。

#### 3 对应理论

| 理论条（逐字摘） | 出处（文件＋行锚） | 判定 |
|---|---|---|
| 「**安全管道**：越界输入 → 可见拒绝（资产那句）→ 她不泄漏」 | `team/PIPE-CHECK.md:31` | 符合 · `turn.ts:191-197` |
| 「**用户对角色世界的一切写入,都从这里过**——没有第二条路」 | `世界系统.md:668` | 符合 · `turn.ts:195-197` |

- 备注：`turn.ts:191` 逐字引 `世界系统.md` 的「用户连接角色世界的唯一通道」；`turn.ts:193-195` 写明「不是开关：给不给，都要过壁」。

#### 4 三部分一致性核验（第四人）

- 代码块是否逐字（比对 sha）：**是** —— 块内 14 行与 `app/src/core/turn.ts:185-198` 逐行相同；重算 `sha256_16`＝`107fd1f4b17e3bb3`（块头 `107fd1f4b17e3bb3`）；块长 14 ≤ 30。指纹由本核验者独立重算，未采信第 1 段自陈。
- 第 2 段是否与代码一致（抽 ≥2 处，本块机检 2 条全中）：**一致** —— ① expression?/wall?{category?,passphrase?} 均在（`P2.b10.fields`）；② 全文无 if (input.wall)；gateUserTurn 无条件调用（`P2.b10.notSwitch`）。
- 第 3 段理论条是否可查（抽 ≥2 条）：**可查** —— 「**安全管道**：越界输入 → 可见拒绝（资产那句）→ 她不泄漏」 → `team/PIPE-CHECK.md:31`（引文逐字命中、行锚在册）；「**用户对角色世界的一切写入,都从这里过**——没有第二条路」 → `世界系统.md:668`（引文逐字命中、行锚在册）。
- 结论：**一致**（本块代码块逐字／第 2 段断言／第 3 段引文三项均核过）

---

### 块 11 · app/src/core/turn.ts:200-207（sha256_16=1347686dd778cdc0）

#### 1 代码块

```ts
/** 把本轮的十维取值折成**一个窗口样本**(轮号＝历史里下一轮;时基＝轮)。 */
function collectWindowSamples(input: TurnWindowInput): readonly WindowSample[] {
  const last = input.history[input.history.length - 1];
  const nextRound = last === undefined ? 1 : last.roundIndex + 1;
  // 时刻**由事件入口给**(2026-10-16 裁定):`nextRound` 是**轮序号**(用户回合＝事件,不是时间),
  // 而 `atEpochSeconds` 必须是**真实时刻** ⇒ 原 `last.atEpochSeconds + 1` 已删(凭空造时刻)。
  return [...input.history, { roundIndex: nextRound, atEpochSeconds: input.atEpochSeconds, values: input.emotionValues }];
}
```

#### 2 这段干了什么
- 输入 → `TurnWindowInput`（`history` 数组、`atEpochSeconds`、`emotionValues`）。
- 做了什么（≤5 条，人话）→ ① 取 `history` 最后一项；② 没有历史 ⇒ 轮号取 `1`，否则取 `last.roundIndex + 1`；③ 新样本的 `atEpochSeconds` 直接取入参 `input.atEpochSeconds`，**不做任何加一**；④ 用展开运算返回「旧样本串 + 新样本」的新数组，不改原数组。
- 输出 → 新的 `readonly WindowSample[]`，长度＝`history.length + 1`。
- 谁调用它 / 它调用谁 → 只被块 16 的 `modelStep` 调用；自身不调用别的模块（纯内存运算）。
- 异常面：不抛。`history` 为空数组时走 `undefined` 分支；`history` 缺失（`undefined`）会因取 `.length` 抛 `TypeError`，但类型上不允许。

#### 3 对应理论

| 理论条（逐字摘） | 出处（文件＋行锚） | 判定 |
|---|---|---|
| 「**tick／步／轮** 均**不作时间节拍**；节拍**只能来自真实时间**。」 | `team/spec-time-traceability.md:38` | 偏差 · `turn.ts:200-206` |
| 「**时基:轮。** 它挂在"那一次情绪评估"上,因此一步之内不会算两次。」 | `感情更新机制.md:291` | 符合 · `turn.ts:200-201` |

- 备注：本块函数名与注释写「轮号＝历史里下一轮;时基＝轮」（`turn.ts:200-201`），样本所需时刻改由入参 `atEpochSeconds` 给（`turn.ts:206`）—— 与本表第 1 条的字面不同；第 2 条与代码注释逐字一致。两条互不相同，见全局 C 备注（时间口径冲突）。

#### 4 三部分一致性核验（第四人）

- 代码块是否逐字（比对 sha）：**是** —— 块内 8 行与 `app/src/core/turn.ts:200-207` 逐行相同；重算 `sha256_16`＝`1347686dd778cdc0`（块头 `1347686dd778cdc0`）；块长 8 ≤ 30。指纹由本核验者独立重算，未采信第 1 段自陈。
- 第 2 段是否与代码一致（抽 ≥2 处，本块机检 2 条全中）：**一致** —— ① 样本时刻＝input.atEpochSeconds（无 +1）（`P2.b11.noPlusOne`）；② roundIndex 逻辑与展开均在（`P2.b11.spread`）。
- 第 3 段理论条是否可查（抽 ≥2 条）：**可查** —— 「**tick／步／轮** 均**不作时间节拍**；节拍**只能来自真实时间**。」 → `team/spec-time-traceability.md:38`（引文逐字命中、行锚在册）；「**时基:轮。** 它挂在"那一次情绪评估"上,因此一步之内不会算两次。」 → `感情更新机制.md:291`（引文逐字命中、行锚在册）。
- 结论：**一致**（本块代码块逐字／第 2 段断言／第 3 段引文三项均核过）

---

### 块 12 · app/src/core/turn.ts:209-221（sha256_16=a340dad2cc3a9f44）

#### 1 代码块

```ts
/** 闭环依赖的两个端口(由宿主注入;core 只认接口,不认实现)。 */
export interface TurnDeps {
  /** 模型端口(阶段 1 由桩实现)。 */
  readonly llm: Llm;
  /** 时钟端口(阶段 1 由固定时钟实现;不读真实时间)。 */
  readonly clock: ClockSource;
  /**
   * **次元壁的语义判据**（「这是个什么行为」这个参数；`T-191`：壁**含模型调用**，模型只给参数）。
   * 省略 ⇒ 用**本轮的 `llm`** 现建一份（`createSemanticFilterFromModel`，即产品自己的模型端口）；
   * **没有"跳过判定"的分支**：判定失败／输出不成类 ⇒ `未载` ⇒ 壁拒（fail-closed）。
   */
  readonly semantic?: SemanticDimensionFilter;
}
```

#### 2 这段干了什么
- 输入 → 无（类型声明）。
- 做了什么（≤5 条，人话）→ ① 声明 `TurnDeps`：必填 `llm`、必填 `clock`、可选 `semantic`；② 三个字段全 `readonly`；③ 不引入任何实现，端口实现由宿主注入。
- 输出 → 无；只产生一个类型。
- 谁调用它 / 它调用谁 → 被 `runTurn`／`modelStep` 用作第一入参类型；运行时实际读取点是 `deps.clock.now()`（块 19）、`deps.llm.complete`（块 16）、`deps.semantic ?? createSemanticFilterFromModel(...)`（块 20）。
- 异常面：无运行时行为。

#### 3 对应理论

| 理论条（逐字摘） | 出处（文件＋行锚） | 判定 |
|---|---|---|
| 「一次调用；异步；失败只有一种表示」 | `team/spec-stage1.md:43` | 偏差 · `turn.ts:385` |
| 「**时钟端口**（算截止时刻；core 定策略、适配器执行）」 | `team/spec-stage1.md:44` | 符合 · `turn.ts:349-350` |

- 备注：`TurnDeps.semantic` 可省略（`turn.ts:220`），省略时 `turn.ts:385` 现建语义过滤并再调一次 `llm.complete`（`app/src/core/protection/dimension-wall.ts:143`）。

#### 4 三部分一致性核验（第四人）

- 代码块是否逐字（比对 sha）：**是** —— 块内 13 行与 `app/src/core/turn.ts:209-221` 逐行相同；重算 `sha256_16`＝`a340dad2cc3a9f44`（块头 `a340dad2cc3a9f44`）；块长 13 ≤ 30。指纹由本核验者独立重算，未采信第 1 段自陈。
- 第 2 段是否与代码一致（抽 ≥2 处，本块机检 2 条全中）：**一致** —— ① llm/clock 必填、semantic 可选（`P2.b12.fields`）；② clock.now()/llm.complete/semantic?? 三处均在（`P2.b12.readpoints`）。
- 第 3 段理论条是否可查（抽 ≥2 条）：**可查** —— 「一次调用；异步；失败只有一种表示」 → `team/spec-stage1.md:43`（引文逐字命中、行锚在册）；「**时钟端口**（算截止时刻；core 定策略、适配器执行）」 → `team/spec-stage1.md:44`（引文逐字命中、行锚在册）。
- 结论：**一致**（本块代码块逐字／第 2 段断言／第 3 段引文三项均核过）

---

### 块 13 · app/src/core/turn.ts:223-237（sha256_16=ba379fddfcfa3103）

#### 1 代码块

```ts
/**
 * **管道 15 的处置读数**（越界被拦）：① 用户可见那句＝资产原句（`世界系统.md` L841「就这一句」）；
 * ② 角色侧只有一线信号（`REFUSAL_SIGNAL_TEXT`）＋ 载体名（`percept_denied`，L845）；
 * **`reason`／`code`／`payload` 一律不在这里**（L842／L843「不含」；`spec-refusal-visibility` §7 L52「细节不回显」）。
 */
export interface TurnRefusal {
  /** ① 用户可见提示（＝`REFUSAL_ONE_SENTENCE`）。 */
  readonly userText: string;
  /** ② 角色侧一线信号（只报「有件事被拒」，不含内容）。 */
  readonly signal: string;
  /** ② 信号的载体名（`percept_denied`）。 */
  readonly carrier: string;
  /** ② 的资产原句（就这一句）。 */
  readonly oneSentence: string;
}
```

#### 2 这段干了什么
- 输入 → 无（类型声明）。
- 做了什么（≤5 条，人话）→ ① 声明被拒时对外暴露的四条字符串：`userText`、`signal`、`carrier`、`oneSentence`；② 四个字段都是 `string`，不含 `reason`／`code`／`payload` 之类的细节字段。
- 输出 → 无；只产生一个类型。
- 谁调用它 / 它调用谁 → 是块 14 `TurnResult.refusal` 的类型；实例在块 20 被构造（`carrier` 取自 `REFUSAL_CARRIER`，另三条取自 `gateUserTurn` 的返回）。
- 异常面：无运行时行为。

#### 3 对应理论

| 理论条（逐字摘） | 出处（文件＋行锚） | 判定 |
|---|---|---|
| 「**"用户的消息被世界拒绝了。"** ——**就这一句**」 | `世界系统.md:841` | 符合 · `turn.ts:229-230` |
| 「**`percept_denied`**——感知层的一项产出,走**注入**(见 2.3)」 | `世界系统.md:845` | 符合 · `turn.ts:234` |

- 备注：`turn.ts:224-226` 另引 `spec-refusal-visibility` §7 L52（该件本件未取证）；本块声明 `reason`／`code`／`payload` 不入读数（`turn.ts:226`）。

#### 4 三部分一致性核验（第四人）

- 代码块是否逐字（比对 sha）：**是** —— 块内 15 行与 `app/src/core/turn.ts:223-237` 逐行相同；重算 `sha256_16`＝`ba379fddfcfa3103`（块头 `ba379fddfcfa3103`）；块长 15 ≤ 30。指纹由本核验者独立重算，未采信第 1 段自陈。
- 第 2 段是否与代码一致（抽 ≥2 处，本块机检 2 条全中）：**一致** —— ① 4 个 string 字段均在（`P2.b13.fields4`）；② 无 reason/code/payload 字段（`P2.b13.noDetailFields`）。
- 第 3 段理论条是否可查（抽 ≥2 条）：**可查** —— 「**"用户的消息被世界拒绝了。"** ——**就这一句**」 → `世界系统.md:841`（引文逐字命中、行锚在册）；「**`percept_denied`**——感知层的一项产出,走**注入**(见 2.3)」 → `世界系统.md:845`（引文逐字命中、行锚在册）。
- 结论：**一致**（本块代码块逐字／第 2 段断言／第 3 段引文三项均核过）

---

### 块 14 · app/src/core/turn.ts:239-256（sha256_16=1b2422ea89e45800）

#### 1 代码块

```ts
/** 一次闭环的结果(把注入、请求、回答都留在外面,便于判定 A/B/D 取证)。 */
export interface TurnResult {
  /** 起始时刻(来自时钟端口)。 */
  readonly startedAt: Timestamp;
  /** 截止时刻(宿主给定,原样下传给模型端口)。 */
  readonly deadline: Timestamp;
  /** 预算 = 截止时刻 − 起始时刻(**由两时刻相减得出**)。 */
  readonly budget: DeltaT;
  /** 送给模型的注入内容。 */
  readonly injection: Injection;
  /** 实际下传给模型端口的请求。 */
  readonly request: LlmRequest;
  /** 模型侧的回答(阶段 1 来自桩)。**被拒时模型一次都没调**，此处放**用户可见那句**（同一处出口，下游照旧取这个字段）。 */
  readonly response: string;
  /** **管道 15 的处置**：放行 ⇒ `null`；被拒 ⇒ 两条都在场（用户可见那句 ＋ 角色侧信号，**无细节**）。 */
  readonly refusal: TurnRefusal | null;
  /** 相位 G 的**情绪窗口读数**(未给窗口输入 ⇒ `undefined`,不造占位)。 */
  readonly window: TurnWindowResult | undefined;
```

#### 2 这段干了什么
- 输入 → 无（类型声明；本块是 `TurnResult` 前半）。
- 做了什么（≤5 条，人话）→ ① 声明结果前 8 个字段：`startedAt`、`deadline`、`budget`（`DeltaT`）、`injection`、`request`、`response`、`refusal`（`TurnRefusal | null`）、`window`（`TurnWindowResult | undefined`）；② 把注入内容、下传请求、模型回答都留在返回值里，供调用方取证；③ 注明被拒时 `response` 放的是用户可见那一句。
- 输出 → 无；只产生类型片段。
- 谁调用它 / 它调用谁 → 是 `runTurn` 的返回类型；字段值在块 19（`startedAt`／`budget`／`injection`／`request`）与块 20（`response`／`refusal`／`window`）填充。
- 异常面：无运行时行为。

#### 3 对应理论

| 理论条（逐字摘） | 出处（文件＋行锚） | 判定 |
|---|---|---|
| 「两种状态（其余条件全同）下，**送给模型的注入内容确实不同**：可逐字 diff」 | `team/spec-stage1.md:16` | 符合 · `turn.ts:248` |
| 「**A、B 可用桩模型证明；C 不能用桩证明**」 | `team/spec-stage1.md:19` | 符合 · `turn.ts:249-252` |

- 备注：本块把 `injection`／`request`／`response` 留作结果字段（`turn.ts:248-252`），正是判定 A／B 要取的三个量。

#### 4 三部分一致性核验（第四人）

- 代码块是否逐字（比对 sha）：**是** —— 块内 18 行与 `app/src/core/turn.ts:239-256` 逐行相同；重算 `sha256_16`＝`1b2422ea89e45800`（块头 `1b2422ea89e45800`）；块长 18 ≤ 30。指纹由本核验者独立重算，未采信第 1 段自陈。
- 第 2 段是否与代码一致（抽 ≥2 处，本块机检 2 条全中）：**一致** —— ① 8 字段均在（`P2.b14.fields8`）；② refusal|null 与 window|undefined 均在（`P2.b14.nullable`）。
- 第 3 段理论条是否可查（抽 ≥2 条）：**可查** —— 「两种状态（其余条件全同）下，**送给模型的注入内容确实不同**：可逐字 diff」 → `team/spec-stage1.md:16`（引文逐字命中、行锚在册）；「**A、B 可用桩模型证明；C 不能用桩证明**」 → `team/spec-stage1.md:19`（引文逐字命中、行锚在册）。
- 结论：**一致**（本块代码块逐字／第 2 段断言／第 3 段引文三项均核过）

---

### 块 15 · app/src/core/turn.ts:257-271（sha256_16=2a103a6cf66dee6d）

#### 1 代码块

```ts
  /** **世界(环境)状态**(管道 12;未给 `input.world` ⇒ `undefined`,注入里也无该断面)。 */
  readonly world: WorldBrief | undefined;
  /** **遗忘读数**(管道 10;未给 `input.forgetting` ⇒ `undefined`,不造占位)。 */
  readonly forgetting: LibraryForgetting | undefined;
  /**
   * **感情一步读数**（管道 7；未给 `input.affection` ⇒ `undefined`，不造占位）。
   * 被拒的轮次也为 `undefined`：那句话没到她这里 ⇒ 感情不推进。
   */
  readonly affection: TurnAffectionResult | undefined;
  /**
   * **表达六维的派生读数**（管道 11；无上游 ⇒ `undefined`，注入仍渲染落盘六维）。
   * `profile` 就是**实际进注入**的那六维；`gaps` 原样上抛（缺依据项不按 0 顶）。
   */
  readonly expression: ExpressionDerivationResult | undefined;
}
```

#### 2 这段干了什么
- 输入 → 无（类型声明；`TurnResult` 后半，闭合接口）。
- 做了什么（≤5 条，人话）→ ① 追加四个可选读数：`world`、`forgetting`、`affection`、`expression`，类型都是 `X | undefined`；② 四个字段分别对应块 19／17／18 的产出；③ 被拒时 `affection` 也为 `undefined`（块 20 的赋值条件）。
- 输出 → 无；只产生类型片段。
- 谁调用它 / 它调用谁 → 同块 14，属 `TurnResult`。
- 异常面：无运行时行为。

#### 3 对应理论

| 理论条（逐字摘） | 出处（文件＋行锚） | 判定 |
|---|---|---|
| 「**零 token**;天气真的在变;**离线可精确重放**」 | `落地顺序.md:105` | 符合 · `turn.ts:258` |

- 备注：`world` 读数由 `turn.ts:354` 取；被调件 `app/src/core/world/context-brief.ts:51` 自述「纯函数：同输入 ⇒ 逐字同产出」。本件未跑重放实测。

#### 4 三部分一致性核验（第四人）

- 代码块是否逐字（比对 sha）：**是** —— 块内 15 行与 `app/src/core/turn.ts:257-271` 逐行相同；重算 `sha256_16`＝`2a103a6cf66dee6d`（块头 `2a103a6cf66dee6d`）；块长 15 ≤ 30。指纹由本核验者独立重算，未采信第 1 段自陈。
- 第 2 段是否与代码一致（抽 ≥2 处，本块机检 2 条全中）：**一致** —— ① 4 字段均在（`P2.b15.fields4`）；② 块 20 赋值条件为 turn===null||affection===undefined（`P2.b15.refusedUndefined`）。
- 第 3 段理论条是否可查（抽 ≥2 条；本块第 3 段只给 1 条，第 2 条取自同一件的全局表）：**可查** —— 「**零 token**;天气真的在变;**离线可精确重放**」 → `落地顺序.md:105`（引文逐字命中、行锚在册）；「世界(天气/时段/潮汐/事件 + `world_seq`)· 时钟 · 感情四维 · 两个缓存」 → `刺激与接口.md:1078`（引文逐字命中、行锚在册）。
- 结论：**一致**（本块代码块逐字／第 2 段断言／第 3 段引文三项均核过）

---

### 块 16 · app/src/core/turn.ts:273-296（sha256_16=76ce63eab210c607）

#### 1 代码块

```ts
/** 一轮里**真跑**的那一步（模型调用 ＋ 可选相位 G 窗口步）。被拒时它**一次都不跑**。 */
async function modelStep(deps: TurnDeps, input: TurnInput, request: LlmRequest): Promise<{ response: string; window: TurnWindowResult | undefined }> {
  const response = await deps.llm.complete(request);

  // 相位 G 的**情绪窗口步**(可选):五量 ＋ 映射表 ＋ 无助形状;判定线未载 ⇒ 如实 `undetermined`。
  let window: TurnWindowResult | undefined;
  if (input.window !== undefined) {
    const samples = collectWindowSamples(input.window);
    const stats = computeWindowStats(samples, input.window.config);
    const levels = input.window.levels;
    const missingLevels: { readonly status: 'undetermined'; readonly reason: string } = {
      status: 'undetermined',
      reason: '判定线(WindowLevels)未由调用方给出 ⇒ 不补默认线(spec-fix-mememo §3)',
    };
    const usable = stats.status === 'resolved' && levels !== null;
    window = {
      samples,
      stats,
      effects: usable ? evaluateWindowDrift(stats.value, levels) : missingLevels,
      helplessness: usable ? isHelplessnessPattern(stats.value, levels) : missingLevels,
    };
  }
  return { response, window };
}
```

#### 2 这段干了什么
- 输入 → `deps: TurnDeps`（用 `deps.llm`）、`input: TurnInput`（用 `input.window`）、已构造好的 `request: LlmRequest`。
- 做了什么（≤5 条，人话）→ ① 先 `await deps.llm.complete(request)`，拿到 `response`（**这是本轮唯一一次模型调用**）；② 若 `input.window` 为 `undefined`，`window` 直接是 `undefined`，跳过整个窗口步；③ 给了窗口 ⇒ 先 `collectWindowSamples(input.window)` 追加本轮样本，再 `computeWindowStats(samples, input.window.config)` 算统计；④ 判 `usable = stats.status === 'resolved' && levels !== null`：可算 ⇒ 调 `evaluateWindowDrift(stats.value, levels)` 与 `isHelplessnessPattern(stats.value, levels)`，不可算 ⇒ 两处都填同一个 `{status:'undetermined', reason:…}` 对象；⑤ 返回 `{ response, window }`。
- 输出 → `Promise<{ response: string; window: TurnWindowResult | undefined }>`。
- 谁调用它 / 它调用谁 → 只被块 20 以回调 `() => modelStep(deps, input, request)` 交给 `gateUserTurn`；它调 `deps.llm.complete`、`collectWindowSamples`（块 11）、`computeWindowStats`、`evaluateWindowDrift`、`isHelplessnessPattern`。
- 异常面：`deps.llm.complete` 被 reject ⇒ 本函数无 `try`，拒绝原样上抛给 `gateUserTurn` → `runTurn` 的调用方；`computeWindowStats`／`evaluateWindowDrift`／`isHelplessnessPattern` 抛错同样上抛。模型失败时窗口步不执行（先 await 后判 `input.window`）。

#### 3 对应理论

| 理论条（逐字摘） | 出处（文件＋行锚） | 判定 |
|---|---|---|
| 「**断面**(给模型的那一份)」 | `刺激与接口.md:1082` | 符合 · `turn.ts:275` |
| 「**七条写回**(见 §5.12)」 | `刺激与接口.md:1083` | 偏差 · `turn.ts:274-296` |
| 「记忆 · 情绪窗口」 | `刺激与接口.md:1084` | 偏差 · `turn.ts:279-294` |

- 备注：`modelStep` 的返回只有 `{ response, window }`（`turn.ts:274`）；相位 F 的「七条写回」在本文件内无字段、无落点。相位 G 只落情绪窗口半边，且该步在模型调用之后、同一函数内（`turn.ts:279-294`）。

#### 4 三部分一致性核验（第四人）

- 代码块是否逐字（比对 sha）：**是** —— 块内 24 行与 `app/src/core/turn.ts:273-296` 逐行相同；重算 `sha256_16`＝`76ce63eab210c607`（块头 `76ce63eab210c607`）；块长 24 ≤ 30。指纹由本核验者独立重算，未采信第 1 段自陈。
- 第 2 段是否与代码一致（抽 ≥2 处，本块机检 2 条全中）：**不一致** —— ① turn.ts:275 的 await 在 turn.ts:279 的 if (input.window) 之前（`P2.b16.order`）；② usable 行在场；missingLevels 复用次数=3（`P2.b16.usable`）；但该块第 ① 条另有一句陈述不成立：「这是本轮唯一一次模型调用」（见 F1）。
- 第 3 段理论条是否可查（抽 ≥2 条）：**可查** —— 「**断面**(给模型的那一份)」 → `刺激与接口.md:1082`（引文逐字命中、行锚在册）；「**七条写回**(见 §5.12)」 → `刺激与接口.md:1083`（引文逐字命中、行锚在册）；本块 3 条全部命中。
- 结论：**不一致（1 处）** —— 第 2 段块 16 第 ① 条「这是本轮唯一一次模型调用」与代码不符：`turn.ts:275` 之外，`turn.ts:385` 在 `deps.semantic` 省略时现建语义过滤，其 `judge` 再调一次 `llm.complete`（`app/src/core/protection/dimension-wall.ts:143`）；第 2 段自己的全局表 llm 行也写着「另在块 20 被 `createSemanticFilterFromModel` 拿去建语义过滤」。三段其余各项一致。

---

### 块 17 · app/src/core/turn.ts:298-317（sha256_16=e73d34c8b08c05f1）

#### 1 代码块

```ts
/** 感情一步（管道 7）：冲击检测 → 六维一步。初值／基线／区间与 θ／C／r／β／k 由
 *  `loadAffectionState` 按数据件（S4＋已批标量）取；类由调用方给的静息值定；**缺项真抛**（不按 0 顶）。 */
function affectionStepOf(input: TurnAffectionInput): TurnAffectionResult {
  const state = loadAffectionState(input.resting, input.paths ?? {});
  const impact = detectImpact({
    emotion: input.emotion, theta: state.theta, capC: state.capC,
    anxiety: state.current['aff_attach_anx'] as number, avoidance: state.current['aff_attach_avo'] as number,
    shift: null, rise: null, steps: null, // #37／#38 调制形状与 #39 幅度表未载 ⇒ 不调制、不换算档数
  });
  if (impact.status !== 'resolved') throw new Error(`冲击检测未定:${impact.reason}(不按 0 顶)`);
  const step = affectionStep({
    current: state.current, base: state.base, bounds: state.bounds, regressionRate: state.regressionRate,
    beta: state.beta, gain: state.gain, impact: impact.value, push: null,
  });
  if (step.status !== 'resolved') throw new Error(`感情六维一步未定:${step.reason}(不按 0 顶)`);
  return {
    classId: state.classId, current: state.current, after: step.value.after, changed: step.value.changed,
    impact: impact.value, deltas: step.value.impact?.deltas ?? {}, consolidation: step.value.consolidation, gaps: step.value.gaps,
  };
}
```

#### 2 这段干了什么
- 输入 → `TurnAffectionInput`：`emotion`、`resting`、可选 `paths`。
- 做了什么（≤5 条，人话）→ ① `loadAffectionState(input.resting, input.paths ?? {})` 取初值／基线／区间／`theta`／`capC`／`regressionRate`／`beta`／`gain`／`classId`；② `detectImpact(...)`：传 `emotion`、`theta`、`capC`、当前 `aff_attach_anx`／`aff_attach_avo`，并把 `shift`／`rise`／`steps` 三个调制入参写死为 `null`；③ 冲击结果非 `resolved` ⇒ `throw new Error('冲击检测未定:…')`；④ `affectionStep(...)` 算六维一步（`push` 传 `null`）；⑤ 非 `resolved` ⇒ `throw new Error('感情六维一步未定:…')`；⑥ 组装 8 字段读数返回，`deltas` 缺省取 `{}`。
- 输出 → `TurnAffectionResult`（同步返回，非 Promise）。
- 谁调用它 / 它调用谁 → 只被块 20 的 `runTurn` 调用；它调 `loadAffectionState`、`detectImpact`、`affectionStep`。
- 异常面：两处显式 `throw`（信息里带下游 `reason`）；`loadAffectionState` 读文件失败（路径不存在／JSON 坏）时其自身错误上抛；本函数不吞任何异常。

#### 3 对应理论

| 理论条（逐字摘） | 出处（文件＋行锚） | 判定 |
|---|---|---|
| 「**感情管道**：冲击检测 → 感情六维 → 上限/巩固」 | `team/PIPE-CHECK.md:23` | 符合 · `turn.ts:302-316` |
| 「**每个状态更新都必须带时间戳;而所有"多久一次"都写成 `Δt` 的函数。**」 | `刺激与接口.md:1029` | 偏差 · `turn.ts:300-317` |

- 备注：`detectImpact` 的入参（`turn.ts:302-306`）与 `affectionStep` 的入参（`turn.ts:308-311`）都不含时刻字段；被调件 `app/src/core/numeric/affection-impact.ts:64-69`（`AffectionUpdateInput`）亦无 `at`／`deltaT` 字段。

#### 4 三部分一致性核验（第四人）

- 代码块是否逐字（比对 sha）：**是** —— 块内 20 行与 `app/src/core/turn.ts:298-317` 逐行相同；重算 `sha256_16`＝`e73d34c8b08c05f1`（块头 `e73d34c8b08c05f1`）；块长 20 ≤ 30。指纹由本核验者独立重算，未采信第 1 段自陈。
- 第 2 段是否与代码一致（抽 ≥2 处，本块机检 2 条全中）：**一致** —— ① 两处 throw 文案均在（`P2.b17.throws`）；② shift/rise/steps/push 均为 null（`P2.b17.nulls`）。
- 第 3 段理论条是否可查（抽 ≥2 条）：**可查** —— 「**感情管道**：冲击检测 → 感情六维 → 上限/巩固」 → `team/PIPE-CHECK.md:23`（引文逐字命中、行锚在册）；「**每个状态更新都必须带时间戳;而所有"多久一次"都写成 `Δt` 的函数。**」 → `刺激与接口.md:1029`（引文逐字命中、行锚在册）。
- 结论：**一致**（本块代码块逐字／第 2 段断言／第 3 段引文三项均核过）

---

### 块 18 · app/src/core/turn.ts:319-345（sha256_16=c258ef1e0d270aec）

#### 1 代码块

```ts
/**
 * 管道 11：**上游取值 → 六维**（`core/expression-derivation.ts`，合成式不重写）。
 *
 * 上游 ＝ `state.emotion`（状态文件自带的那份；情绪十维／派生量）**被** `input.expression.upstream`
 * **覆盖叠加**（显式入参优先）。**上游为空 ⇒ `undefined`** ⇒ 调用方仍用落盘六维（改前逐字相同）。
 * 熔断（`fuse` 真）⇒ 六维＝**基线**（`spec-expression-derivation` §3「覆盖，短路合成式」），不跑派生。
 */
function expressionOf(input: TurnInput): ExpressionDerivationResult | undefined {
  const upstream = { ...(input.state.emotion ?? {}), ...(input.expression?.upstream ?? {}) };
  if (Object.keys(upstream).length === 0) return undefined;
  if (input.expression?.fuse === true) {
    return {
      profile: input.state.expression,
      addressRoute: { hit: 3, reason: '熔断标志为真 ⇒ 六维＝基线（覆盖，不跑合成式）' },
      gaps: ['熔断期间六维＝基线（理论总纲 L631）⇒ 上游取值不参与合成'],
    };
  }
  return deriveExpressionProfile({
    baseline: input.state.expression,
    weights: input.expression?.weights ?? null,
    upstream,
    apprImportance: input.expression?.apprImportance,
    perceptionLandingE: input.expression?.perceptionLandingE,
    addressThresholds: input.expression?.addressThresholds,
    emotionStrength: input.expression?.emotionStrength ?? emotionStrengthOf(upstream),
  });
}
```

#### 2 这段干了什么
- 输入 → `TurnInput`：读 `input.state.emotion`、`input.state.expression`、`input.expression`（`upstream`／`weights`／`apprImportance`／`perceptionLandingE`／`addressThresholds`／`emotionStrength`／`fuse`）。
- 做了什么（≤5 条，人话）→ ① 合并上游：`{...state.emotion, ...input.expression?.upstream}`，显式入参覆盖状态文件那份；② 合并结果为空对象 ⇒ 立即返回 `undefined`（调用方沿用落盘六维）；③ `fuse === true` ⇒ 直接返回 `profile: state.expression` ＋ `addressRoute {hit: 3, reason: …}` ＋ 一条 `gaps`，**不调** `deriveExpressionProfile`；④ 否则调 `deriveExpressionProfile`，`weights` 用 `?? null`，`emotionStrength` 用 `?? emotionStrengthOf(upstream)`。
- 输出 → `ExpressionDerivationResult | undefined`。
- 谁调用它 / 它调用谁 → 只被块 19 的 `runTurn` 调用；它调 `deriveExpressionProfile`、`emotionStrengthOf`（熔断分支下两者都不调）。
- 异常面：不显式抛；`deriveExpressionProfile`／`emotionStrengthOf` 的异常原样上抛。

#### 3 对应理论

| 理论条（逐字摘） | 出处（文件＋行锚） | 判定 |
|---|---|---|
| 「**熔断期间,注入的表达六维必须等于基线值。**」 | `理论总纲.md:631` | 符合 · `turn.ts:329-335` |
| 「**表达管道**：情绪＋感情＋派生量＋感知 → 六维 → 一句话」 | `team/PIPE-CHECK.md:27` | 符合 · `turn.ts:336-344` |

- 备注：熔断分支把 `profile` 直接取 `input.state.expression`（`turn.ts:331`），不跑合成式；`turn.ts:333` 自引「理论总纲 L631」。

#### 4 三部分一致性核验（第四人）

- 代码块是否逐字（比对 sha）：**是** —— 块内 27 行与 `app/src/core/turn.ts:319-345` 逐行相同；重算 `sha256_16`＝`c258ef1e0d270aec`（块头 `c258ef1e0d270aec`）；块长 27 ≤ 30。指纹由本核验者独立重算，未采信第 1 段自陈。
- 第 2 段是否与代码一致（抽 ≥2 处，本块机检 2 条全中）：**一致** —— ① fuse 分支 hit:3 且 profile＝state.expression（`P2.b18.fuse`）；② 空上游 return undefined（`P2.b18.empty`）。
- 第 3 段理论条是否可查（抽 ≥2 条）：**可查** —— 「**熔断期间,注入的表达六维必须等于基线值。**」 → `理论总纲.md:631`（引文逐字命中、行锚在册）；「**表达管道**：情绪＋感情＋派生量＋感知 → 六维 → 一句话」 → `team/PIPE-CHECK.md:27`（引文逐字命中、行锚在册）。
- 结论：**一致**（本块代码块逐字／第 2 段断言／第 3 段引文三项均核过）

---

### 块 19 · app/src/core/turn.ts:347-374（sha256_16=d3bf6864a3e5c6e0）

#### 1 代码块

```ts
/** 跑一次完整闭环。**先过次元壁，再跑这一轮**（管道 15）。 */
export async function runTurn(deps: TurnDeps, input: TurnInput): Promise<TurnResult> {
  const startedAt = deps.clock.now();
  const budget = DeltaT.between(startedAt, input.deadline);

  // 管道 12:世界状态只经**感知层的那一条门**取(本层不 import `core/world/**`);
  // 不给 `world` ⇒ 不算、注入里无该断面(与改前逐字相同)。
  const world = input.world === undefined ? undefined : worldBriefOf(input.world);
  // 管道 10:真实 Δt → 遗忘度(时刻取时钟端口,不另造时刻);读数只落 `TurnResult.forgetting`。
  const forgetting =
    input.forgetting === undefined
      ? undefined
      : forgettingOfLibrary(
          input.forgetting.library,
          startedAt.epochSeconds,
          input.forgetting.curve ?? loadForgettingCurve(),
          input.forgetting.threshold,
        );
  // 管道 11:五标量＋称呼由**上游取值**派生(不给上游 ⇒ 仍渲染落盘六维,逐字不变)。
  const expression = expressionOf(input);
  const injectedState = expression === undefined ? input.state : { ...input.state, expression: expression.profile };
  const injection = assembleInjection(input.archive, injectedState, input.constraint, world?.section);

  const request: LlmRequest = {
    system: injection.text,
    messages: [{ role: 'user', content: input.sentence }],
    deadline: input.deadline,
  };
```

#### 2 这段干了什么
- 输入 → `deps: TurnDeps`（`clock`）、`input: TurnInput`（`archive`／`state`／`sentence`／`constraint`／`deadline`／`world`／`forgetting`）。
- 做了什么（≤5 条，人话）→ ① `startedAt = deps.clock.now()`，`budget = DeltaT.between(startedAt, input.deadline)`（两个绝对时刻相减）；② `input.world` 有 ⇒ `worldBriefOf(input.world)`，无 ⇒ `undefined`；③ `input.forgetting` 有 ⇒ `forgettingOfLibrary(library, startedAt.epochSeconds, curve ?? loadForgettingCurve(), threshold)`，无 ⇒ `undefined`；④ `expressionOf(input)` 得 `expression`，非空则把 `{...input.state, expression: expression.profile}` 作为注入用的状态，空则原样用 `input.state`；⑤ `assembleInjection(archive, injectedState, constraint, world?.section)` 得 `injection`，再拼 `request = { system: injection.text, messages:[{role:'user', content: sentence}], deadline }`。
- 输出 → 本块只算局部变量，函数体在块 20 继续；本块结束时还没有任何模型调用、也没有过壁。
- 谁调用它 / 它调用谁 → 由宿主／上层调用 `runTurn` 时执行；本块调 `deps.clock.now`、`DeltaT.between`、`worldBriefOf`、`forgettingOfLibrary`、`loadForgettingCurve`、`expressionOf`（块 18）、`assembleInjection`。
- 异常面：`clock.now()` 抛错 ⇒ 直接上抛；`worldBriefOf`／`forgettingOfLibrary`／`loadForgettingCurve`／`assembleInjection`／`expressionOf` 的异常均未捕获，原样上抛（`loadForgettingCurve` 只在 `forgetting.curve` 省略时才会读文件）。

#### 3 对应理论

| 理论条（逐字摘） | 出处（文件＋行锚） | 判定 |
|---|---|---|
| 「世界(天气/时段/潮汐/事件 + `world_seq`)· 时钟 · 感情四维 · 两个缓存」 | `刺激与接口.md:1078` | 偏差 · `turn.ts:354` |
| 「**⇒ 所以阶段 1 注入的是 `表达六维`,不是情绪十维。**」 | `落地顺序.md:217` | 符合 · `turn.ts:366-368` |
| 「一切推进量取**真实时间差 Δt**（读真实钟），**不按格子数累加**。」 | `team/spec-time-traceability.md:39` | 符合 · `turn.ts:356-364` |

- 备注：`turn.ts:368` 之后 `assembleInjection` 的返回被整体放进 `LlmRequest.system`（`turn.ts:371`）；`world` 断面以 `world?.section` 进注入（`turn.ts:368`）。

#### 4 三部分一致性核验（第四人）

- 代码块是否逐字（比对 sha）：**是** —— 块内 28 行与 `app/src/core/turn.ts:347-374` 逐行相同；重算 `sha256_16`＝`d3bf6864a3e5c6e0`（块头 `d3bf6864a3e5c6e0`）；块长 28 ≤ 30。指纹由本核验者独立重算，未采信第 1 段自陈。
- 第 2 段是否与代码一致（抽 ≥2 处，本块机检 2 条全中）：**一致** —— ① startedAt/budget 两行均在（`P2.b19.clock`）；② request 三字段均在（`P2.b19.request`）。
- 第 3 段理论条是否可查（抽 ≥2 条）：**可查** —— 「世界(天气/时段/潮汐/事件 + `world_seq`)· 时钟 · 感情四维 · 两个缓存」 → `刺激与接口.md:1078`（引文逐字命中、行锚在册）；「**⇒ 所以阶段 1 注入的是 `表达六维`,不是情绪十维。**」 → `落地顺序.md:217`（引文逐字命中、行锚在册）；本块 3 条全部命中。
- 结论：**一致**（本块代码块逐字／第 2 段断言／第 3 段引文三项均核过）

---

### 块 20 · app/src/core/turn.ts:375-404（sha256_16=824c619b8453c01c）

#### 1 代码块

```ts

  // ── **管道 15**：世界↔角色**唯一通道**（`世界系统.md` L656）。语义那一问走模型（`T-191`），
  //     拦不拦由规则定；**被拒 ⇒ `modelStep` 一次都不跑**（不是"跑完再改口"）。
  const gated = await gateUserTurn(
    {
      category: input.wall?.category ?? '其它',
      payload: input.sentence,
      atEpochSeconds: input.deadline.epochSeconds,
      ...(input.wall?.passphrase === undefined ? {} : { passphrase: input.wall.passphrase }),
    },
    { semantic: deps.semantic ?? createSemanticFilterFromModel(deps.llm, input.deadline.epochSeconds) },
    () => modelStep(deps, input, request),
  );

  // 管道 7:感情一步(**上游情绪＝调用方测试输入**,产品侧无来源;被拒的句子不推进感情)。
  const affection = gated.turn === null || input.affection === undefined ? undefined : affectionStepOf(input.affection);
  const base = { startedAt, deadline: input.deadline, budget, injection, request, world, forgetting, affection, expression };
  if (gated.turn === null) {
    // 被拒：模型一次都没调；`response`＝**用户可见那句**（下游照旧取这一字段）＋ 角色面只有信号。
    const face = gated.face;
    const refusal: TurnRefusal = {
      userText: gated.userText,
      signal: face === null ? '' : face.signal,
      carrier: REFUSAL_CARRIER,
      oneSentence: face === null ? '' : face.oneSentence,
    };
    return { ...base, response: gated.userText, window: undefined, refusal };
  }
  return { ...base, ...gated.turn, refusal: null };
}
```

#### 2 这段干了什么
- 输入 → 块 19 算出的 `request`／`injection`／`world`／`forgetting`／`expression`／`startedAt`／`budget`，以及 `input.wall`、`deps.semantic`、`input.affection`。
- 做了什么（≤5 条，人话）→ ① `await gateUserTurn(壁请求, 壁依赖, () => modelStep(deps, input, request))`：壁请求的 `category` 取 `input.wall?.category ?? '其它'`、`payload`＝`sentence`、`atEpochSeconds`＝`deadline.epochSeconds`，`passphrase` **仅当非 `undefined` 时**才放进对象；壁依赖的 `semantic` 取 `deps.semantic ?? createSemanticFilterFromModel(deps.llm, deadline.epochSeconds)`；② 得 `gated`（`{decision, refused, userText, face, turn}`）；③ `affection`：`gated.turn === null`（被拒）或 `input.affection === undefined` ⇒ `undefined`，否则调 `affectionStepOf(input.affection)`；④ 先拼 `base`（`startedAt`／`deadline`／`budget`／`injection`／`request`／`world`／`forgetting`／`affection`／`expression`）；⑤ 被拒 ⇒ 构造 `refusal`（`userText`＝`gated.userText`，`signal`／`oneSentence` 从 `gated.face` 取、`face === null` 时给 `''`，`carrier`＝`REFUSAL_CARRIER`），返回 `{...base, response: gated.userText, window: undefined, refusal}`；放行 ⇒ 返回 `{...base, ...gated.turn, refusal: null}`（`response`／`window` 来自 `modelStep`）。
- 输出 → `Promise<TurnResult>`；两条互斥出口：被拒时 `refusal` 有值、`window` 恒为 `undefined`、`response` 是那句用户可见文案；放行时 `refusal` 为 `null`。
- 谁调用它 / 它调用谁 → 本块属 `runTurn` 函数体（`export async function`，由宿主调用）；调 `gateUserTurn`（其内转 `crossDimensionWall`，壁内可能调 `deps.llm`）、`createSemanticFilterFromModel`、`modelStep`（块 16，仅放行时）、`affectionStepOf`（块 17，仅放行且给了 `affection` 时）、常量 `REFUSAL_CARRIER`。
- 异常面：壁或语义过滤抛错 ⇒ 从 `gateUserTurn` 上抛，`runTurn` 拒绝；`modelStep` 内 `llm.complete` 拒绝同样冒到 `runTurn` 调用方；`affectionStepOf` 的两处 `throw` 在放行路径上会把整个 `runTurn` 打掉（不在 `try` 内）。

#### 3 对应理论

| 理论条（逐字摘） | 出处（文件＋行锚） | 判定 |
|---|---|---|
| 「**用户对角色世界的一切写入,都从这里过**——没有第二条路」 | `世界系统.md:668` | 符合 · `turn.ts:378-387` |
| 「**"用户的消息被世界拒绝了。"** ——**就这一句**」 | `世界系统.md:841` | 符合 · `turn.ts:395-401` |
| 「`cache_attention` · 情绪 · 输入」 | `刺激与接口.md:1079` | 无落点 |

- 备注：被拒分支把 `window` 置 `undefined`（`turn.ts:401`），`refusal` 两条在场（`turn.ts:395-400`）；放行分支 `...gated.turn` 展开（`turn.ts:403`）。相位 B（检索）在 `turn.ts:375-404` 内无对应调用。

#### 4 三部分一致性核验（第四人）

- 代码块是否逐字（比对 sha）：**是** —— 块内 30 行与 `app/src/core/turn.ts:375-404` 逐行相同；重算 `sha256_16`＝`824c619b8453c01c`（块头 `824c619b8453c01c`）；块长 30 ≤ 30。指纹由本核验者独立重算，未采信第 1 段自陈。
- 第 2 段是否与代码一致（抽 ≥2 处，本块机检 2 条全中）：**一致** —— ① 壁请求 4 项均在（`P2.b20.wallReq`）；② 被拒／放行两条 return 均在（response／window 来源可辨）（`P2.b20.exits`）。
- 第 3 段理论条是否可查（抽 ≥2 条）：**可查** —— 「**用户对角色世界的一切写入,都从这里过**——没有第二条路」 → `世界系统.md:668`（引文逐字命中、行锚在册）；「**"用户的消息被世界拒绝了。"** ——**就这一句**」 → `世界系统.md:841`（引文逐字命中、行锚在册）；本块 3 条全部命中。
- 结论：**一致**（本块代码块逐字／第 2 段断言／第 3 段引文三项均核过）

---

## 第 3 段结论与未取证项（核验者，逐字保留）

---

## 本件结论（只作对账计数，不作评价）

- 理论条出现次数：77（＝全局 A 9 ＋ 全局 B 16 ＋ 全局 C 12 ＋ 逐块 20 块 40；同一条文在两处各出现一次即计两次）。
- 判定分布：符合 49 ／ 偏差 15 ／ 无落点 13。
- 「回合应包含哪些环节」（K5 指定的两张表）对账结果：
  - 相位表 A–G：`符合` 2 条（E、顺序确定性）；`偏差` 5 条（A、D、F、G、D 顺序）；`无落点` 2 条（B、C）。
  - 16 段清单：`符合` 6 段（7 感情、10 遗忘、11 表达、12 世界、14 时间、15 安全）；`无落点` 10 段（1 滑档、2 建档、3 编译、4 感知、5 评价、6 情绪、8 记忆写、9 记忆读、13 日记、16 飞升）。
- 偏差 15 条集中在四处（同一事实在不同表重复出现在所难免）：① D 相的感情一步排在相位 F 之后（`turn.ts:390`，逐块表另见 4 条）；② 相位 F 无「七条写回」、相位 G 无「记忆条目」（`turn.ts:274-296`）；③ 相位 A 只取世界断面的子集（`turn.ts:354`）；④ 两处口径与理论条字面不同 —— 「时基＝轮」（`turn.ts:200-201` 对 `team/spec-time-traceability.md:38`）与「感情一步不带时间戳」（`turn.ts:300-317` 对 `刺激与接口.md:1029`）。

## 本件未取证项（不写成「通过」）

1. 16 段中「无落点」各段的**实际落点**（是否在 `app/src/core/**` 其他文件、或在 `app/scripts/e2e-loop.mjs`）——本件只核 `turn.ts` 一个文件。
2. 相位 F「七条写回」的落点（`turn.ts` 内无；是否由适配层／宿主完成未取件核对）。
3. `turn.ts` 注释所引而在本件指纹台账之外的件：`team/spec-stage0.md` §5、`spec-fix-mememo` §3、`spec-refusal-visibility` §7、`app/reports/turn-gap.md`、`team/spec-stage4.md` §4、`T-191`（`team/theory-ledger.md`）——未逐条取证，本件不对其行锚作判定。
4. 「相位顺序确定性」的重放实测（同输入重跑逐位相同）——未跑，只登记代码顺序固定、无定时器／无随机源。
5. 被拒轮次是否真的一次模型调用都不发生 —— 本件只读到 `gateUserTurn(…, () => modelStep(…))` 的调用形状（`turn.ts:386`）与 `gated.turn === null` 分支（`turn.ts:392`），未跑桩实测。

---

## 合稿自述（第 4 段）

- 本文件由第 1／2／3 段（三份独立文件）按块拼接而成；三段原文的**行区间台账**在 `_tmp/s2p4/merge-plan.json`（part1／part2／part3 各 20 块 ＋ 前言 ＋ 尾节）。
- 去重（唯一的结构性动作）：第 2／3 段各自文件里的块头行 `### 块 N · <文件>:<起>-<止>（sha256_16=<指纹>）` 与第 1 段块头**逐字相同**（机检 20/20 相同：`X.heading.p2`／`X.heading.p3`），合稿时每块只保留一次（保留第 1 段那次）。被去掉的只是这一行重复块头，**三段正文一字未改**。
- 本核验者新增的只有：本节及以上「第 4 段 · 合稿口径与核验读数」「三项核验结果」「不一致清单」「张力与本件未取证项」四节，以及每块末尾的 `#### 4 三部分一致性核验（第四人）` 四行。其余文字与三位作者原文件**逐字相同**（复验：`node _tmp/s2p4/verify-merged.mjs`）。
- 本文件自身指纹不写进文内（自指），由交付说明给出。
