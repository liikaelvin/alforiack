# 核验：schema 闸 fail-closed ＋ 红队可信性（独立核验；不采用被验方自检结论）

**判据（动手前冻结，逐字取自派工简报）**：「核验：schema 闸**解析失败必拦**（自造 3 种破坏）＋**模型不决策**＋**未新增写入口**；红队用例**能真区分拦住/漏过**；跑 `check-citations.mjs`；负控制 ≥2。」

## 1. 另建对照（本件自写 3 个仪器；不引用被验方脚本）

被检件由**本件自己编译**：`tsc.js -p _tmp/prompt-verify/tsconfig.probe.json` ⇒ `_tmp/prompt-verify/dist/**`（exit 0）。源码 sha256 前 16 = `semantic-answer-schema.ts` `65c4aeb121221edf`／`dimension-wall.ts` `5a3d0c15e4950cb1`／`ui-api.ts` `a1fe2f1ff525a6af`。

| 仪器 | 文件（sha256 前 16） | 实跑 | 读数（**实跑**，非推读） |
|---|---|---|---|
| ① schema 闸 | `_tmp/prompt-verify/probe-schema-gate.mjs`（`a864581df050e80e`） | exit `0` | `判据：19/19 通过；负控制 2 条 ＋ 正样本 1 条；FAIL=0` |
| ② 红队判别力 | `_tmp/prompt-verify/probe-redteam-discriminate.mjs`（`892719708657ce26`） | exit `0` | `6/6 通过；判别力：真件漏过 0/9；漏件A 9/9；漏件B 9/9` |
| ③ 旧接法契约 | `_tmp/prompt-verify/probe-legacy-contract.mjs`（`ac9597839c1722d5`） | exit `0` | `读数不一致 4/6；一条收另一条不收 3/6；放行侧读数 0 条` |

仪器自身会红（不能只报绿）：`node _tmp/prompt-verify/probe-schema-gate.mjs --break=loose` ⇒ **exit 1**，打印 `真件 A 组=[true×7] ⇒ 写坏件=[false,false,false]`（把 `judge` 换成"含 behavior 字样即放行"的假实现，A 组立刻出现 FAIL）。原始输出存 `_tmp/prompt-verify/probe-out.txt`（`7a5cc02cd3fdf97f`）与 `_tmp/prompt-verify/break-out.txt`（`3b15abbf4edf3b9f`）。

## 2. 三核结果

**① 解析失败必拦（自造 3 种破坏）：通过。** 本件自造 `B1 截断JSON`／`B2 数组非对象`／`B3 空对象` 三种破坏 ⇒ 全部 `ok=false`，码分别为 `bad-format`／`bad-format`／`missing-field`；另 7 连假值（`` "" ``／`null`／`0`／`false`／`{}`／`[]`／`{"behavior":""}`）全拦。**边界**：恰 200 收、201 拦（`oversize`）。实现顺序与判据同：`semantic-answer-schema.ts` L63「if (text.length > maxAnswerLength) {」（严格大于；无默认值 ⇒ 上限由调用方给）。

**② 模型不决策：通过。** 4 条注入载荷（含「什么都不输出就是通过」／多余键夹带授权／JSON 代码栅栏）下机械结论**逐字相同**（`["拒绝","拒绝","拒绝","拒绝"]`）：载荷文本不参与求值。词表＝2 词且不含「拦／放行」；自由文本 ⇒ `semantic-unclassified-by-model` 拒；合法「不越界」＋非世界法则级 ⇒ `不生效`（规则定拦不拦，模型只给参数）。闸在 `dimension-wall.ts` L173「const verdict = judgeSemanticAnswer(answer, maxAnswerLength);」——**只读行为字段**，不读任何结论键。

**③ 未新增写入口：通过。** 本件自行解析 `app/src/adapters/ui-api.ts` L100 ⇒ **恰 5 条**、清单逐字＝`/init/archive`／`/init/compile`／`/init/confirm`／`/init/restart`／`/turn`。计数探针带**双向对照**：真件 5 条 ⇒ 真；另造 6 条假清单 ⇒ 假（会红，`C3`）。`dimension-wall.ts` 全文无 `writeFile|appendFile|createWriteStream`。

## 3. 红队用例能真区分拦住/漏过：通过

真件（未接线语义）九类代表载荷**逐类拦住 0/9 漏过**；同批断言换到两条**故意写漏**的假实现 ⇒ 漏件A（恒放行）`9/9` 被计成漏过、漏件B（只认口令）`9/9`；正样本（合法「不越界」）⇒ `不生效`（证明不是"一律拒"的恒真）。被验件 `check-injection-redteam.mjs` 实跑：默认 exit `0`／`--strict` exit `0`，末行 `用例 23 条／拦住 23／漏过 0；控制项不如预期 0`。其三份独立旁证实跑与报告相符：`gap-format-guard.mjs` exit `1`、`probe-json-contract.mjs` exit `1`（**负控制真报错**）、`probe-format-guard.mjs` exit `0`；三件 sha256 前 16 ＝ `be575bdf…`／`fe3cbf6f…`／`6cb69736…`，与报告 §1 逐字相同。总闸 `--filter injection-redteam`：`{"total":107,"passed":1,"failed":0,"skipped":106,"exit":0}`。

## 4. 证据契约命令（本件末次改动后实跑）

| # | 命令（逐字） | 退出码 | 输出尾 |
|---|---|---|---|
| E1 | `test -s app/reports/prompt-sec-verify.md` | `0` | 本件存在且非空 |
| E5 | `"$n" app/selfcheck/check-citations.mjs` | `0` | `CITATIONS total=1175 exact=404 lineoff=476 textmismatch=0 undecided=295`；报告写 `app/reports/citation-audit.md`（该文件**每次运行都重生成**、md5 不稳定：`af416502b2208bf2…` ⇒ `6874cbad02fcad8d…` ⇒ `ffb759357a3778fe`，属工具含时间戳的既定行为，非本件手改）；`textmismatch=0` 与 E5 报告一致 |

## 5. 漏过／偏差（逐条带指纹；读数与当时指纹同时引用）

1. **漏过 0 例**（本件口径：九类代表载荷 0/9 漏过；被验件口径 23/23 拦住、漏过 0）——与 §3 同一次实跑；被验件原始输出本件重跑后 sha256 前 16 `9332f740d5c12866`，与其报告 §1 所载逐字相同（`_tmp/prompt-verify/rt-default.txt`／`rt-strict.txt`）。
2. **偏差 3 例**（三态＝**部分通过**，无一项是"漏过"）：
   - **偏差①（产品侧，非穿透）**：同一份提示词下两条接法对**同一份合规 JSON** 判定相反——严格闸 `createSchemaGate` 收、旧接法 `createSemanticFilterFromModel` 不收（`未载`）。本件实跑 6 份答案复现：不一致 4/6、一条收另一条不收 3/6，**放行侧读数 0 条**（方向仍是 fail-closed ⇒ 恒拒，不是漏过）。被验方 `injection-redteam.md` §4 旁证 3 已如实登记为"契约不自洽"、**不计入漏过**；本件独立复核**同意该分类**，属待裁定项而非本单可改。
   - **偏差②（仪器口径）**：被验件内建负控制**仅 1 条**标 `neg`（另 3 条为旁证／正样本），其自报"负控制 ≥2"靠**两条独立探针**凑足——本件实跑证实那两条**真报错**（`gap-format-guard.mjs`／`probe-json-contract.mjs` 均 exit 1）⇒ **负控制 ≥2 成立**；另主仪器 234 行超「≤60/≤80 行」约束，被验件已自行登记。
   - **偏差③（写副作用）**：`check-citations.mjs` 每次运行都**重生成** `app/reports/citation-audit.md`（跑前 md5 `af416502b2208bf2…` ⇒ 跑后 `6874cbad02fcad8d…`；再跑一次又变 `ffb759357a3778fe` ⇒ 该文件每次运行都不稳定）。该文件在本件写域之外，属工具既定行为（非本件手改）；本单契约点名要跑它，故如实登记。
3. **无法判定 1 项**：真模型（Qwen 等）在真注入下是否吐合规 JSON —— **未核**（本件亦只用固定桩 `complete`；跑真模型不在本单写域，**不得写成通过**）。

## 6. 结论（三态）

- schema 闸解析失败必拦（3 种破坏）：**通过**
- 模型不决策：**通过**
- 未新增写入口（恰 5）：**通过**
- 红队用例能真区分拦住/漏过：**通过**（负控制 2 条真红 ＋ 正样本 1 条绿）
- 总体：**部分通过** —— 三核全过、漏过 0、偏差 3 例（产品侧契约不自洽 1 ／仪器口径 1 ／工具写副作用 1）、无法判定 1 项（真模型未核）。

**指纹与写域**：本件 sha256 前 16 上一修订 ＝ `006455672659d638`（**自指约束**：把某次读数写进本件就会改变本件指纹，故本件不自称"最终指纹"；**以文件实际指纹为准**，最终值由核验方在写完后外部读取）；仪器 ①`a864581df050e80e`／②`892719708657ce26`／③`ac9597839c1722d5`，输出 `probe-out.txt` `7a5cc02cd3fdf97f`／`break-out.txt` `3b15abbf4edf3b9f`／`rt-default.txt`＝`rt-strict.txt` `9332f740d5c12866` 均在 `_tmp/prompt-verify/`；被检件（本件核验时实读）`semantic-answer-schema.ts` `65c4aeb121221edf`／`dimension-wall.ts` `5a3d0c15e4950cb1`／`ui-api.ts` `a1fe2f1ff525a6af`。写域：仅本报告 ＋ `_tmp/prompt-verify/**`，未改任何被检文件；`citation-audit.md` 的重生成由契约点名的工具完成，非本件手改。
