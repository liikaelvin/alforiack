# 独立核报告：②抽取的第一份真实留档（E1–E8）—— task-59

**判据冻结版＝ E1–E8（Lead 动手前冻结，`task-59`）；被检产物指纹（本单实测，R-015）：**
- 留档 `app/data/extraction.real-local-20261012T213624.json`＝`5bf9752910f46c68ccf1173d9c898cfb5fca13ca96c583982b0d34d112fa5829`（**2712 B**）
- 原始应答 `…213624.raw.txt`＝`f4d20e3ea3c8b1dbcdc643a3d122ccb1ca8618562a03ca69714b4ff4334a3dae`（**1283 B**）
- 样例（**未被覆盖的对照**）`app/data/extraction.sample-recorded.json`＝`a33b2fb6c43229f14e1be667ba9f1307dec97cd5b0dc0781ae68c7c9cf58ce8b`
- 入口代码 `app/src/cli/extract-real.ts` 存在（9934 B）；被检检查器 `app/selfcheck/check-extract-nonempty.mjs` 存在（6029 B）；dist 入口 `app/dist/cli/extract-real.js` 存在

**仪器**：`app/verify/check-extract-real.mjs`（verifier 自建；**不引用** `check-extract-nonempty.mjs`、不共用真相源；单进程零 spawn，R-005）。
**复跑**：`node app/verify/check-extract-real.mjs`（0 全过／1 有 FAIL／2 有无法判定／3 有步骤无效）。
**实跑 vs 推读（DF-010）**：本报告结论**全部来自实跑**（命令与原样输出行逐条给出）；**凡属语义解释者（"护栏是否真的拦住"）以实跑 CLI 验证，不以推读代替**。**唯一一处"读取源码得到的口径"是 §6 的硬编码观察，已明标为推读。**

## 0 · 结论行（三态）

| 判据 | 三态 | 依据摘要 |
|---|---|---|
| **E1** 真实存在且非样例 | **通过** | 留档／原始应答在场；留档指纹 ≠ 样例指纹；**样例与我方 `task-17` 登记值同值 ⇒ 未被覆盖** |
| **E2** 三判据逐条 | **通过** | 入口代码在场；`producedBy` 指向存在文件；`producedAt` **UTC→+08:00 后与文件名时间戳逐秒一致**；**护栏实跑 exit=2 且未写盘** |
| **E3** 产出非空且结构合法 | **通过** | `entries=4`／`support=4`／**缺字段条 0**；独立重算 SHA 已给 |
| **E4** 原始应答在场且能对上 | **通过** | `.raw.txt` 1283 B 非空；**逐条 7 字段比对差异 0**（口径见 §5） |
| **E5** 服务无残留 | **通过** | **四条命令独立实跑**：进程 0／`Get-NetTCPConnection` 0 条／`netstat` 0 行／LISTENING 计数 0 |
| **E6** 凭据粒度 | **无法判定** | revision ✓／权重 SHA ✓／model 家族·量化 ✓；**`credential=null` 不可核**（PROVENANCE 未对该字段作断言）⇒ 按三态纪律**不写成通过** |
| **E7** 负控制有效 | **通过** | 实跑被检检查器：D1–D4 **4/4 PASS**；**D5 两条（置空／删 `producedBy`）均报出 FAIL（有效）**；EXIT=0 |
| **E8** 不得越界声称 | **通过** | 留档文本**无**稳定性声明；被检检查器头注自述"**不判抽取稳定**"；本报告亦不判 |

**判定数：通过 7 项（E1–E5／E7／E8）／不通过 0 项／无法判定 1 项（E6）；FAIL 数＝0。负控制＝有效（我的 3 条 ＋ 他的 2 条，全部真报错）。**

## 1 · E1（非样例 ＋ 样例未被覆盖）

```
-rw-r--r-- 2712 Oct 12 21:36  app/data/extraction.real-local-20261012T213624.json
-rw-r--r-- 1283 Oct 12 21:36  app/data/extraction.real-local-20261012T213624.raw.txt
5bf9752910f46c68ccf1173d9c898cfb5fca13ca96c583982b0d34d112fa5829  …213624.json
f4d20e3ea3c8b1dbcdc643a3d122ccb1ca8618562a03ca69714b4ff4334a3dae  …213624.raw.txt
a33b2fb6c43229f14e1be667ba9f1307dec97cd5b0dc0781ae68c7c9cf58ce8b  extraction.sample-recorded.json
```
- **差异口径**：留档指纹 ≠ 样例指纹（`5bf97529…` vs `a33b2fb6…`）；且文件名前缀 `extraction.real-local-` 与样例 `extraction.sample-recorded` 不同。
- **样例未被覆盖＝反向核对**：我方 `task-17`（2026-10-12 19:0x）登记样例指纹＝`a33b2fb6c43229f1…58ce8b`，**本轮现值同值** ⇒ 未被这次真跑覆盖。

## 2 · E2（三判据逐条）

1. **可复现入口代码**：`app/src/cli/extract-real.ts` 在场（9934 B），`app/dist/cli/extract-real.js` 已构建 ⇒ 留档**不是手写 JSON**；留档 `producedBy` 亦指向该文件。
2. **入口与时间戳**：`producedAt=2026-10-12T13:36:24.178Z` ⇒ **+08:00＝`20261012T213624`**，与文件名 `…20261012T213624…` **逐秒一致**（口径：UTC→本地 +8h 后比对到秒，写入仪器 `E2b`）。
3. **与样例明确区分**：`extractor.kind="external-local-endpoint"`（白名单内）、`model` 非空、文件名不含 `sample`。
4. **护栏＝实跑（非推读）**：
```
$ node app/dist/cli/extract-real.js --archive app/data/archive.sample.json \
    --endpoint http://127.0.0.1:8085/v1/chat/completions --model Qwen2.5-7B-Instruct-Q5_K_M \
    --out app/verify/out/extract-nc/sample-guard-probe.json
[extract-real] --out 不得指向样例留档（含 sample）：app/verify/out/extract-nc/sample-guard-probe.json
EXIT=2
ls: cannot access 'app/verify/out/extract-nc/sample-guard-probe.json': No such file or directory
```
⇒ 护栏**在写盘前**拦住，且**目标文件未被创建**。（探针路径落在 `app/verify/out/**`，不触碰真样例。）

## 3 · E3（非空 ＋ 结构合法）

- `entries=4`、`support=4`、**缺字段条 0**（逐条核 `evidence_id／kind／parameter／quote／direction／strength／confidence／rationale／dual_use` ＋ `source.block`）。
- **独立重算**：留档 SHA-256＝`5bf9752910f46c68ccf1173d9c898cfb5fca13ca96c583982b0d34d112fa5829`（2712 B）——我自算，非引他值。

## 4 · E5（服务无残留，**独立实跑**）

```
Get-Process llama-server              => 命中 0 个（无该进程）
Get-NetTCPConnection -LocalPort 8085  => 命中 0 条（无监听）
netstat -ano | Select-String ':8085'  => 无输出（0 行）
(Get-NetTCPConnection -State Listen | Where LocalPort -eq 8085).Count => 0
```
⇒ **无残留**。**未引用 dev-core 的 §7**。（按 Lead 指示：若发现 8085 又有监听须立刻上报——**本轮无此情况**。）

## 5 · E4（原始应答与产出可对上）

- `.raw.txt`＝**1283 B 非空**，单行 JSON：`{"entries":[…]}`，4 条。
- **对照口径（写明，不要求逐字整串相等）**：逐条比对 `evidence_id／parameter／quote／direction／strength／confidence／rationale` 七字段；**容忍**①字段顺序不同（原始应答里 `evidence_id` 位置在条内不固定）、②留档额外补 `dual_use: false`（原始应答无该键，由入口规范化补默认）。
- 实测：**原始 4 条 vs 留档 4 条，差异点 0**。

## 6 · E6（凭据粒度）＋ 一项**无法判定**

| 子项 | 留档值 | PROVENANCE 值 | 判定 |
|---|---|---|---|
| `revision` | `8911e8a47f92bac19d6f5c64a2e2095bd2f7d031` | 同串 | **一致** |
| 权重 `weightsSha256` | `2E998D7E…738C474` | 同串（忽略大小写） | **一致** |
| `model` | `Qwen2.5-7B-Instruct-Q5_K_M` | 家族 `Qwen2.5-7B-Instruct` ＋ 量化 `Q5_K_M` | **一致** |
| `credential=null` | `null` | **PROVENANCE 未对该字段作任何断言** | **不可核 ⇒ 无法判定** |

- **只读授权**：`E:\local-ai\PROVENANCE.md`（**仅此一份**，未读 E 盘其它内容）。
- **局限（须同读）**：PROVENANCE 自述只覆盖**文件层完整性**（§5：未跑基准、**未启动 `llama-server`**、未做推理验证）⇒ **端点行为、服务自述"no API key"、`credential=null` 均不在其覆盖内**。
- **推读（明标）**：`extract-real.ts` **L182–183** 把 `revision`／`weightsSha256` 写成**源码硬编码常量**（非运行期从 PROVENANCE 读取）⇒ 该两字段与 PROVENANCE 的一致性**只能证明"当时的源码抄对了"**，**不构成运行期读凭据的证据**。

## 7 · E7（被检检查器的负控制有效）

实跑 `node app/selfcheck/check-extract-nonempty.mjs`（正样本）**原样输出**：
```
PASS  D1 入口可复现（producedBy 非空且指向存在的文件）  —  producedBy=app/src/cli/extract-real.ts;exists=true
PASS  D2 带入口与时间戳（producedAt 可解析）  —  producedAt=2026-10-12T13:36:24.178Z
PASS  D3 与样例明确区分…  —  kind=external-local-endpoint;model=Qwen2.5-7B-Instruct-Q5_K_M;revision=8911e8a4…
PASS  D4 产出非空（entries ≥ 1 且至少 1 条 support）  —  entries=4;support=4
[check-extract-nonempty] D1–D4：4/4 通过
[check-extract-nonempty] D5 负控制：entries 置空 ⇒ 报出 FAIL（有效）；删 producedBy ⇒ 报出 FAIL（有效）
EXIT=0
```
- 其自报留档 SHA＝`5bf9752910f46c68ccf1173d9c898cfb5fca13ca96c583982b0d34d112fa5829`，**与我独立算的一致**。
- 另以 `--record` 指定同一份留档复跑，D5 仍两条有效、EXIT=0 ⇒ **被检检查器的负控制真的报错**。

## 8 · 我自己的负控制（自造，必须真报错）＋ 正样本

| 用例 | 样本 | 预期 | 实测 |
|---|---|---|---|
| **NC-1**（留档改成空） | `out/extract-nc/nc-1-empty-entries-20261012T213624.json` | E3a FAIL | **FAIL**：`entries=0`（连带 E4b FAIL）⇒ exit=1 |
| **NC-2**（revision 改错） | `out/extract-nc/nc-2-wrong-revision-…json` | E6a FAIL | **FAIL**：留档 `deadbeef…` vs PROVENANCE `8911e8a4…` ⇒ exit=1 |
| **NC-3**（原始应答对不上） | `out/extract-nc/nc-3-raw-mismatch.raw.txt` | E4b FAIL | **FAIL**：差异点 1（`#1.quote`）⇒ exit=1 |
| **正样本**（R-035） | 真实留档 | 全过 | `[summary] 项=15 PASS=14 FAIL=0 无法判定=1` |

## 9 · E8（不越界声称）

- **留档文本机械扫**（模式：`抽取稳定／稳定性已·通过·成立／stable`）⇒ **无命中**。
- 被检检查器头注自述「**本检查不判"抽取稳定"**（那是 `G-010`：N 与阈值未载）」。
- **本报告不声称抽取稳定**。留档现**带** `model／revision／temperature=0`（粒度强于旧样例的 `null`），但 **S-1／S-3 仍不判**——**本单只有一次运行**，`G-010`（取样次数 N 与一致率阈值）**未载**。

## 10 · 仪器自修登记（T-036：脚本问题 ≠ 产品回归）

1. **E6d 首版把「无法判定」写成了 PASS**（先按 `/凭据/` 命中就判 PASS，而其 detail 同时写着"不可核"）⇒ **这正是"把无法判定写成通过"的同类**，我自己抓出并改为**无法判定**（判据＝PROVENANCE 是否对凭据作断言，而非文中是否出现"凭据"二字）。
2. **NC-1／NC-2 首版样本文件名不含时间戳** ⇒ 触发**附带 E2b FAIL**，使负控制读数不干净；改名为带 `20261012T213624` 后，NC-1 只打 E3a（＋必然连带的 E4b）、NC-2 只打 E6a。

## 11 · 指纹与边界

| 对象 | SHA-256 |
|---|---|
| 留档 `.json` | `5bf9752910f46c68ccf1173d9c898cfb5fca13ca96c583982b0d34d112fa5829` |
| 原始应答 `.raw.txt` | `f4d20e3ea3c8b1dbcdc643a3d122ccb1ca8618562a03ca69714b4ff4334a3dae` |
| 样例 `.json`（对照，未变） | `a33b2fb6c43229f14e1be667ba9f1307dec97cd5b0dc0781ae68c7c9cf58ce8b` |
| `app/verify/check-extract-real.mjs`（仪器） | `2be899db1a037566268bb7e4d8647c8d9f8b0788a14f2a00282fae5be74af1b5`（10854 B） |
| 被检检查器 `app/selfcheck/check-extract-nonempty.mjs`（E7 的被检对象） | `5dba1b7415be1d313d9266bf1db90f192a995cef48b3d48c6121887933ba0bd4` |

- **效力边界**：本报告**只对上表指纹成立**；**E5 的"无残留"是时点读数**（本单实跑时刻），不构成"此后也不会有人起服务"的断言（R-017）。
- **未做／未核**：**未改 `app/src/**`**、未改判据（I-001）、**未读资产**、**未起停 `llama-server`**（按 Lead 裁定不跑）；**未核** `E:\local-ai\` 除 `PROVENANCE.md` 外的任何内容。
- **分账**：本单结论只对本单成立；不影响任何在办单的计数。
- **三态纪律**：**E6 记「无法判定」而未被写成通过**（其 3 个子项成立、1 个子项不可核）；负控制不报错即判无效的口径已执行。
