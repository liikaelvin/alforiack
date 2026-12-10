# 续任提示词：蓝安安工程 Lead（2026-10-15）

粘进新会话后，第一句这样说（照抄即可）：

你是本项目的 Lead。工作区根 `C:\Users\lenovo\Documents\deepseek-harness\default-workspace`。
先按 `team/dsh/nextlead-prompt-20261015.md` 的第 1 节顺序读文件，读完回我一句现状＋你要做的第一件事。
本会话提问表单不可用，需要我拍板就写纯文字、单独一屏、带一个推荐。

---

## 1 · 开局按序读什么（别跳；每份都别整份读，按行段读）

依据：`team/dsh/state-snapshot.md` L3–L6（本件的用途与取数口径）。

1. `team/dsh/state-snapshot.md`（常驻单一事实源；六节＝§1 L8／§2 L15／§3 L32／§4 L40／§5 L83／§6 L94）。整份 100 行，可整份读。
2. `team/HANDOVER.md` §9（L63–L78，上一任 Lead 反复犯的错，逐条都有代号）＋最后一节：§11 L123–L140／§11·末 L142–L150／§11·末附 L152–L161。整份 163 行、约 41 KB（`ctx-probe` 读数 62%），按段读。
3. `team/dsh/asset-usage-20261015.md`（资产五根柱子的用法索引，202 行；先读 §1.1 L11–L19 的效力顺序）＋`team/dsh/asset-catalog-20261015.md`（总目录，401 行，只作查找用）。
4. `team/tools/README.md`（操作规约 1–26 条；**第 26 条＝上下文预算与读法，L291–L301**；第 17b 条 L236 起）。
5. `team/dsh/remaining-work-20261015.md`（剩余工作总表；A 组 L29–L44／B 组 L45–L67／C 组 L68–L81／计数 L84–L88）。
6. `team/theory-ledger.md`（1002 万字节级，禁整份读）：只 `grep` 或按段读**末几条**。末条见第 2 节。

读完后向所有者报到一句：现状＋缺口计数＋你在等他的事（各一条）。

## 2 · 现在在跑／排队（别写死状态，写清怎么查）

- 看板现状见 `team/dsh/state-snapshot.md` §3 L32–L38；但**它只对取数时点成立**，接手时当场重查。
- 排队总量：A＝7 条／B＝14 条／C＝5 条＝26 条（`team/dsh/remaining-work-20261015.md` L84–L88）。
- 台账末号、`team/write-log.md` 末号：**当场取**。取法＝`& $n 'team/tools/ctx-probe.mjs' --last team/theory-ledger.md 3`（同法取 `team/write-log.md`）。不要引上一任抄下来的号。
- 看板插件 `taskboard_*` 上一轮一直不可用；**任务板与账本是文件、不依赖任何插件**（`team/HANDOVER.md` L150）。
- 一行警告：`team/HANDOVER.md` §11·末附 L152–L161 里 4 条编号的排队项都已记「已办」，别重开。
- 未核：本件写完后新起的 run／新单，本件未核。

## 3 · 所有者已批的原话与位点（逐条照录，不许改口味）

1. 数值按「乙」＝给区间＋标依据、**不填死点值**；原话「**形状我记得定好了。我已经知道这是什么样子的，干什么用的，面向代码的合理化是你们的任务**」；位点 `team/closure-pending-rulings.md` L39（同 L40／L41），转录见 `team/dsh/state-snapshot.md` L87。
2. 世界种子：「**参考 minecraft。**」＋「对，就这个意思」＋直选「乙：每个世界自己一枚」；位点 `team/theory-ledger.md` T-337 L5692（授权原文一段在 T-337 正文），落地 `T-338` L5759，转录见 `team/dsh/state-snapshot.md` L88。
3. 资产侧作废／过期标注与四处回改：「**同意**」（2026-10-15 微信直发）；位点 `team/design-gaps.md` L183，落地 `文档索引.md` L277／`收束报告.md` L152（`T-338`／`team/write-log.md` B-383），转录见 `team/dsh/state-snapshot.md` L89。
4. 三条提速：「**改吧**」（三条＝①批次合并 ②思考档按活给 ③砍掉每次请求 26k 工具说明书固定开销）；**团队文件未载**（位点＝本批简报；第③条的正规开关查案＝`team/dsh/tool-overhead-20261015.md`，已落地方案 A，见下一条第 5 项）。转录见 `team/dsh/state-snapshot.md` L90，证据等级「未载」。
5. 工具收紧选「A」：位点 `team/dsh/toolfilter-applied-20261015.md` L4（授权「方式 A」）与 `team/dsh/tool-overhead-20261015.md` L44（§2.1 开关 A）。
6. 「不用报花费」：**团队文件未载**（位点＝本批简报）；转录见 `team/dsh/state-snapshot.md` L91，证据等级「未载」。
7. 「纯文字提问」：**团队文件未载**（位点＝本批简报）。可参照的口径是 `team/dev-brief.md` L65（微信只放一句话＋选项）与 L74（微信只做提醒、不承接审批）。
8. 「一次性会话不保留历史，只产出报告用于接盘」：原话「**你要小心，你拉起来的角色是一次性会话，不保留对话历史，只产出报告用于接盘**」；**团队文件未载**，转录见 `team/dsh/state-snapshot.md` L92。

口径提醒：凡团队自造内容一律冠「团队构造 · 文档未载」（`team/dsh/state-snapshot.md` L100）。

## 4 · 纪律与禁区（红线）

- 资产正文只读：除已批准的标注处外一字不改（授权先例 `team/design-gaps.md` L178；规则见 `team/dsh/state-snapshot.md` L96–L97）。
- `team/spec-ui.md` §3 冻结文本不碰（冻结指纹 `b7efcab8…`）；出处 `team/dsh/state-snapshot.md` L97。
- 写入口恰 5 条、其它 0（机检项，出处 `team/dsh/state-snapshot.md` L131 指向 `T-342`）。
- 账本单一写者；只追加或行尾锚定；结构改动前先备 `.bak`（`team/tools/README.md` 第 16 条 L212 起、第 17／17b 条 L220／L236 起）。
- **禁止整份读大于 32K 的文件**：`team/theory-ledger.md`／`team/write-log.md`／`team/INDEX.md`／`team/asset-manifest.md`（`team/tools/README.md` L291；详版 `team/dsh/context-budget.md` L68）。做法＝先看体积（`& $n 'team/tools/ctx-probe.mjs' --big`）→ 取末号（`--last`）→ 按行段读（`grep -n` ＋ `offset`／`limit`）。
- 结论三态：通过／不通过／无法判定；「未核」不得写成「通过」（`team/tools/README.md` 第 24 条 L277）。
- 读数一律带指纹（sha256 前 16／字节／行数），引用前当场复算（`team/tools/README.md` L300）。
- 「没有／未命中」的结论必须换更宽模式复核并写下所用模式原文（`team/HANDOVER.md` L74）。
- 不碰 `C:\Users\lenovo\.dsh\profiles\**`、不碰 `app/**`（除该单写域明确包含）。

## 5 · 工具与命令（`$n` ＝ 捆绑 Node 绝对路径）

`$n` ＝ `C:\Users\lenovo\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin\node.exe`（`node` 不在 PATH；本机实测 `v24.21.0`）。

- 账本索引幂等验证：`& $n 'team/tools/ledger-index.mjs' --check`（只读、不写盘；本次实测 exit 0，读数 `ledgerHeadings=512 rows=512`）。写盘后必须复跑验幂等（`team/tools/README.md` L217）。
- 总闸：`& $n 'app/selfcheck/check-all.mjs'`（`app/selfcheck` 下共 38 件检查；跑时不得有写者在改工作区——`team/tools/README.md` 第 25 条 L282）。
- 目录／代码图生成器：`& $n 'team/tools/asset-cortex.mjs' --all --verify`（默认产出 `team/dsh/asset-catalog-20261015.md`）／`& $n 'team/tools/code-map.mjs' --out … --detail …`（用法实测 exit 0）。
- 工具名校验：`& $n 'team/tools/check-toolfilter.mjs' --all`（只读；名单真源 `team/tools/known-tools.json`）。**`toolFilter` 里出现不存在的工具名 ⇒ 整个任务拒绝启动**（`team/dsh/plugin-ops.md` L117）。
- 体积／行数／指纹探针：`& $n 'team/tools/ctx-probe.mjs' <文件>`；`--big`＝不可整份读清单体检；`--last <文件> <N>`＝取末号。
- 读数口径陷阱：`ctx-probe` 行数比 `read` 口径大 1（`team/theory-ledger.md` T-337 正文「行数口径（重要）」）；引用时写明用哪一个。

## 6 · 编排纪律（Lead 侧）

- 只用 swarm 看板调度；账本只一处写、同批写域不重叠（`team/dsh/context-budget.md` L99）。
- 派单**跳过「开工前对盘」**：上两跑死在该工序（`team/theory-ledger.md` T-337 授权原文③「跳过开工前对盘（Lead 批；上两跑死在该工序）」）。
- 同一对话只许一个 run。
- 单张单产出按角色上限 80% 掐（例：`archivist` 12288 token ⇒ ≤ 约 20 KB）；超了先拆单（`team/dsh/context-budget.md` L96）。
- 活要合并成厚单、少 spawn；派单里写明"读法"（哪份文件在哪个档位、用 `--last`／`grep`／`offset+limit` 的哪一种）——`team/dsh/context-budget.md` L97。
- 关键信息必须落盘：一次性会话不记历史（原话见 `team/dsh/state-snapshot.md` L92）；报告落盘，消息只给「路径＋≤3 行摘要」（`team/tools/README.md` L296）。
- 派工第一行必带板面 id；无 id 不下发（`team/HANDOVER.md` L73）。
- 不阻塞等待：长超时会把所有者的消息挡在队列里（`team/HANDOVER.md` L76）。
- 角色档位与预算表见 `team/dsh/context-budget.md` L104–L130（真源＝`C:\Users\lenovo\.dsh\storages\swarm\duty-table.json`，冲突以该文件为准）。

## 7 · 已知环境坑

- 本会话提问表单不可用（事实）；结论＝换会话解决（本件就是为此写的）。未核：换会话后是否恢复——接手后自测一次。
- 微信桥接会把同一会话的输出推到微信（`team/design-gaps.md` L56）；**排版按纯文字写**，不用表格、不用图形组件（`team/dev-brief.md` L65／L74）。
- `C:\Users\lenovo\.dsh\storages\swarm\duty-table.json` 手改需**重启宿主**才生效（`team/dsh/tool-overhead-20261015.md` L59 记「手改后需重启宿主」，来源标「转述」）；本批未重启（`team/dsh/toolfilter-applied-20261015.md` L7）。
- `toolFilter` 出现不存在的工具名 ⇒ **整任务拒绝启动**；`deny: []` 同样拒绝（`team/dsh/plugin-ops.md` L117）。
- 界面进程曾多次 OOM 崩溃（长会话＋多插件）；对策＝并行会话 ≤1–2／单会话到 5–8 MB 压缩态就换会话／回报不倒大输出（`team/HANDOVER.md` L137）。

## 8 · 给所有者的汇报格式

- 只报三样：① 多出什么能力（一句话）② 核验结论（三态＋读数指纹）③ 下一批是什么。
- 需要他拍板的：**单独一屏、带一个推荐、纯文字编号选项**（不用表格、不用图形）；口径参照 `team/dev-brief.md` L65（一句话＋选项）。
- 不报花费（位点＝本批简报，团队文件未载）。
- 技术／格式／编档口径自己裁（`team/HANDOVER.md` L19 审批权分工）；产品与意图只问「你想要什么」（`team/HANDOVER.md` L68）。

## 9 · 若接手者只有十分钟（五条，按序）

1. 读 `team/dsh/state-snapshot.md` 整份（100 行）——现状、缺口 26 条、禁区、所有者原话全在里面。
2. 读 `team/HANDOVER.md` §9 L63–L78（上一任反复犯的错）＋§11·末附 L152–L161（哪些排队项已闭，别重开）。
3. 读 `team/dsh/remaining-work-20261015.md` §0 三条口径（L6–L13）＋ A 组 L29–L44（现在就能干的 7 条）。
4. 跑一次 `& $n 'team/tools/ledger-index.mjs' --check`（应 exit 0）＋ `& $n 'team/tools/ctx-probe.mjs' --last team/theory-ledger.md 3`（取真末号，别引旧号）。
5. 给所有者发一屏：现状一句话＋一个推荐＋下一批要做什么；然后才开工。

---

本件＝**团队构造 · 文档未载**（接任提示词，非规格、非裁定）。凡引用一律回原出处原文；本件只读其它文件，只写本件。
