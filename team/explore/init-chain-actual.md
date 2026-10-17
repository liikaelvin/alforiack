# 初始化链路在盘上的实况（`task-54`，dev-core · **只读实测**）

**性质**：**实测盘上这条链**——六段逐段给六栏；**不评好坏、不重构**。**未改 `app/src/**`**、**未新建一次性道具**、单进程（R-005）。
**判据（Lead 定死，动手前冻结）**：**只有「可复现入口 ＋ 留档 ＋ 非空产出」三者齐**，才可写「**已跑通**」；否则只能写「**入口有但产出为空**」／「**只有形状、无数值**」／「**无入口**」之一。**不用"应该没问题"代替实测。**
**实跑 vs 推读（DF-010）**：每栏标 **【实跑】**（我本轮真跑，附退出码）／**【实读】**（我读了盘上文件／其头注）／**【推读】**（未实跑，只由文件与判据推出）。
**读数口径（R-008）**：指纹＝`sha256sum <文件>`；计数＝括号内写明扫的是什么。

---

## 0 · 一句话总览（先给结论，细节在 §1–§6）

| 段 | 判定（按冻结判据） | 一句话 |
|---|---|---|
| ① 用户输入 | **入口有；"固定选项清单"＝未载** | 样例档案有 9 区块（非空、非资产内容）；**「固定选项」在 `team/**`＋`app/src/**` 检索 0 命中** |
| ② 抽取 | **入口有但产出为空**（无模型产出留档） | 现成留档是**人工构造的样例**，不是模型产出；转录脚本只把已有文本转成机器可读副本 |
| ③ 编译 | **已跑通**（本轮实跑 exit 0） | 29 项**结构非空、`value` 全为 `null`**（0/29 有值） |
| ④ 出厂数值表 | **只有形状、无数值** | 四类名／两坐标／值域在；`defaultValues` 全 `null` |
| ⑤ 注入 | **已跑通（形态层）** | 注入形态自检 12/12；connect 留档在、且被独立比对过 |
| ⑥ 结果用途 | **入口有但本轮未跑**（环境前置缺） | 历史留档在（真模型调用一次）；本机无端点／模型 ⇒ 未复跑 |

---

## ① 用户输入（固定选项 ＋ 散文描述）

| 栏 | 内容 |
|---|---|
| **入口** | `node app/dist/cli/compile.js --archive <档案.json> --extraction <抽取留档.json> --parameters <29项清单.json>`（用法见 `app/src/cli/compile.ts` L22–L37）【实读】 |
| **产出** | 输入侧：`app/data/archive.sample.json`（**样例**、非资产内容）；其 `blocks` ＝ **9 个区块**：`identity,user,trait,drive,safe_rules,self_concept_seed,notice_whitelist,address_terms,baseline_seed`【实跑：读盘列键】 |
| **实际读数** | 样例档案**非空**（区块齐）；**「固定选项」清单：检索 0 命中** —— 口径＝模式 `固定选项`，范围 `team/**` ＋ `app/src/**`，**正样本**＝同范围搜 `选项` 命中 **64** 处（`team/*.md`）⇒ **不是真空 0 命中**（R-035）⇒ 按本单要求写「**未载**」，**我不替它补选项**【实跑】 |
| **前置** | 一份档案 JSON（区块见 `team/spec-stage2-appendix.md` §5，**转引**）；**"固定选项"若要落地，得先有清单** |
| **下游** | ② 抽取（读散文区块）＋ ③ 编译（`--archive` 直接吃档案） |
| **留档** | `app/data/archive.sample.json`（`_note` 自述「样例档案（非资产内容、非真实角色）」）【实读】 |

**缺口点名**：**「用户部分自定义＝固定选项 ＋ 散文描述」里的"固定选项清单"盘上未载**；散文描述有样例；**选项从哪来＝无出处**。

## ② 抽取（模型参与）

| 栏 | 内容 |
|---|---|
| **入口** | ① `compile.js --extraction <留档>`（**读**抽取结果，不产生它）；② `node app/selfcheck/extract-real-model-record.mjs`（**只做逐字转录**：从 `team/research/stage6-real-trigger-run.md` 取模型输出原文／usage／失败原文／延迟读数，写入 `app/data/local-model-recorded.json`；见其头注 L2–L11）【实读】 |
| **产出** | `app/data/extraction.sample-recorded.json`（**人工构造**，`app/data/README.md` **L9** 明写「人工构造，**不是模型产出**」）、`app/data/extraction.standard-sample.json`【实读】 |
| **实际读数** | **无模型产出留档**：`app/data/README.md` **L18** 明写「真实的抽取留档（模型产出）＝**缺**；本轮喂入的是样例留档 ⇒ S-1/S-3 未定；**不伪造模型版本**」；抽取一致率的 N 与阈值亦缺（**G-010**，同文件 L17）【实读】 |
| **前置** | 一个**模型端点**（本机无；见 ⑥）＋ 抽取字段表（`team/spec-stage2-appendix.md` §4，转引） |
| **下游** | ③ 编译（`--extraction`） |
| **留档** | **有样例留档，无真实（模型）留档** ⇒ 按判据：**「入口有但产出为空」**（＝无模型产出） |

## ③ 编译（本地程序）

| 栏 | 内容 |
|---|---|
| **入口** | `node app/dist/cli/compile.js --archive app/data/archive.sample.json --extraction app/data/extraction.sample-recorded.json --parameters app/data/parameters.json`（`--record` 可选写留档）【实跑】 |
| **产出** | 判定输出（stdout）；`--record` 时写 JSON 留档（本单**未加** `--record`，**不新建文件**）【实跑】 |
| **实际读数** | **exit 0**；判定行：`T3 PASS`（6 条 A 类全有效）／`T5 PASS`（12 条注入文本与 6 条 A 类 quote 无相等命中；另有 dual_use 1 条）／`T6 PASS`（29 项全部有效覆盖）／`T7 PASS`（C 类均已交用户或不存在）；`T4 系列`＝**UNDETERMINED**（T4／T4-c／T4-d／T4-e：阈值／下限／机械判据文档未载）；`T4-a PASS`（B 类 24；仅 A 覆盖 4/29）、`T4-b PASS`（strength 档 3／confidence 档 3／有效 A 类 6）【实跑】 |
| **前置** | 三份输入（档案＋抽取留档＋29 项清单）；`parameters.json` 顶层键＝`_source,_note,_id_naming,parameters,_counts`，**29 项**，其中 **`value` 非 null 者＝0/29**（口径＝逐项数 `value !== null`）【实跑】 |
| **下游** | ⑤ 注入（编译产出 → 状态 → 断面） |
| **留档** | **本轮未写**（无 `--record`）；**既有**编译留档在 `app/verify/out/rec-compile-*.json`（verifier 侧）【实读：目录里见到该两文件】 |

**判定**：**已跑通**（入口可复现 ＋ 判定有非空输出）；**但产出里的数值层是空的**（`value` 全 `null`），且 T4 系列按判定式**本就不判**。

## ④ 出厂数值表（Q-010 形状层）

| 栏 | 内容 |
|---|---|
| **入口** | `node app/dist/cli/stage35.js --out-dir app/data`【实跑】 |
| **产出** | `app/data/stage35-attachment-shape.json`（SHA-256 `2c8155206438457fc189acd71aa573ed67174feae5e6946497b2392321954117`）【实跑】 |
| **实际读数** | 生成器 **exit 0**；自检 `node app/selfcheck/check-stage35.mjs` **exit 0**，打印＝**共 8 条目：7 条实数通过 ＋ 1 条「空真」不计为证据（不通过 0）**；留档内**数值型 JSON 值＝0 处**（口径＝正则 `:\s*-?\d`）；四类名＝`安全/迷恋/回避-轻视/恐惧-回避`，两坐标＝`aff_attach_anx`／`aff_attach_avo`（值域栏照抄 `0 – 1`），`defaultValues` **全 `null`**【实跑】 |
| **前置** | 四类名转述件（`team/values-proposal-q005-attach.md` §六 L39）；值域出处（`变量列表.md` L105／L106，archivist 回执） |
| **下游** | **无下游**——数值层空 ⇒ ③ 的"数值合成"与"查表"都还没有可吃的表 |
| **留档** | **有**（上面那份 JSON） |

**判定**：**只有形状、无数值**（**实测证实**：`defaultValues` 全 `null`、留档零数值）。**缺口**＝`Q-011`（粒度，暂缓）／`G-028`（算法与区间未载）／`G-008`（原型库未载）／**类↔坐标映射未载**。

## ⑤ 注入（每轮）

| 栏 | 内容 |
|---|---|
| **入口** | ① `node app/selfcheck/check-injection-form.mjs`；② `node app/dist/cli/connect.js --state <f> --produced <f> --out <record.json>`（用法见 `app/src/cli/connect.ts` L15）【实跑 ①／实读 ②】 |
| **产出** | `app/data/prompt-instance-v2.json`（`44d1d0c60d31e394f8db57b8a7e54e3eaf76ea5c91417037d48bfc406a0a6b00`）；`app/data/connect-produced.json`（`64e4ab01a932f3dfcb3f2782c4191598f25d66cfdbf5e8d9c61a34d662a5ecfe`）；`app/data/connect-state-initial.json`（`0ef2ef0fa9f0c18d30a9c7ed31ee1df927f88fd3ebe199ccbfe90837e902c569`）【实读＋实跑校验】 |
| **实际读数** | `check-injection-form` **exit 0**（尾部 `12/12 通过`）；`check-connect` **exit 0**（尾部 `10/10 通过` ＋ 留档 SHA-256 `06631e316aebfddd559a60af8c9588010e116ada763e5f68733d9f8c2654a6a5`）【实跑】 |
| **前置** | ③ 的编译产出 ＋ 一份状态文件 |
| **下游** | ⑥ 结果用途（断面 → 模型 → 回答／痕迹） |
| **留档** | **有**（上面三份 connect／injection 相关 JSON） |

**判定**：**已跑通（形态层）**——入口可复现、留档在、产出非空；**注入内容里的数值仍来自 `null` 的那一层**（与 ④ 的空表同源）。

## ⑥ 结果用途（回答／痕迹）

| 栏 | 内容 |
|---|---|
| **入口** | `node app/dist/cli/probe-local.js`（产品 → 本地模型 真联通；头注 L3–L9 说明它发真请求并落盘请求／响应原文）【实读】**本轮未跑** |
| **产出** | 请求／响应留档（历史：`app/data/local-model-call-record.json`，`8d412c737831def08c40623f2810c9a07df8d34b77e52226ab1ed417ab748c0d`）；状态快照 `app/data/role-state.snapshot.json`（`091d87fb6acc8f0ba86be2fb5cde486a4eed132101e0f7cade9b835f6a5d2c9d`）【实读】 |
| **实际读数** | **本轮未实跑**：前置＝**宿主给定的模型端点**；本机**无网络／无本地模型／无端点**（`team/design-gaps.md` C-1，转引）⇒ 写「**入口有但本轮未跑（环境前置缺）**」，**不写"跑通"**【推读（未跑）＋实读（历史留档在）】 |
| **前置** | 可用的模型端点 ＋ ⑤ 的断面 ＋ 时钟 |
| **下游** | 用户可见的回答／她侧的状态与痕迹（写入状态文件；痕迹见 `core/shell/trace.ts`） |
| **留档** | **有历史留档**（真模型调用一次，task-76）；**本机当前不可复现** |

---

## 7 · 逐段缺口点名（本单第 3 条）

1. **① 固定选项清单＝未载**（检索 0 命中＋正样本 64 命中；不补）。
2. **② 真实（模型）抽取留档＝缺**；现有为人工样例（`app/data/README.md` L9／L18）；抽取一致率 N／阈值＝**G-010**。
3. **③ 编译"已跑通"但数值层空**（`value` 0/29 有值）；T4 系列按判定式 **UNDETERMINED**（阈值未载）。
4. **④ 只有形状、无数值**（实测）；缺口 `Q-011`／`G-028`／`G-008`／**类↔坐标映射未载**。
5. **⑤ 注入已跑通（形态层）**，但注入里的数值仍来自 ④ 的空表。
6. **⑥ 入口有、本机未跑**（无端点／模型）；历史留档在。

**链路上的硬断点（按判据口径）**：**②（无模型产出留档）**、**④（数值全空）**、**⑥（环境前置缺）**；① 的**固定选项清单未载**。

## 8 · 口径与边界

- **本文件只写 `team/explore/init-chain-actual.md` ＋ write-log**；**未改 `app/src/**`**、未改他人文件、未新建一次性道具。
- **判据前置**：本单的判定式（"可复现入口＋留档＋非空产出"）**由 Lead 冻结**；我按它逐段判，**未放宽、未加试**。
- **R-006**：本文件**不作"链路没问题／无损失"一类断言**；只报实测与缺口。
- **R-012**：引用一律给文件＋行号；资产侧一律**转引**（`变量列表` 等行号来自 archivist 回执）。
