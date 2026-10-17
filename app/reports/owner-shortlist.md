# owner-shortlist · 21 条压成最急 8 条（一屏拍完）

- **唯一来源**：`team/pending-owners.md`（91 行）。本件**只取已有登记**，不新增判据、不搬正文。
- **权威在所有者**：下面「我推荐」列是**检索者建议**，不是裁定。
- 出处一律写「文件:行」。数值类未定的照写 **未取值**。

---

## 一、最急 8 条（一句话｜两选一或给值范围｜我推荐｜不裁会阻塞什么）

| 编号 | 一句话 | 两选一／给值范围 | 我推荐（建议，非裁定） | 不裁会阻塞什么 |
|---|---|---|---|---|
| PO-09 | 初值 27 项里「必须所有者 6 项」：表达六维基线维名列 ＋ `self_concept` 条数上限（团队无权补） | 甲：所有者直接给 6 个维名 ＋ 条数上限（给值范围需所有者定）；乙：授权团队草拟一版「候选维名列＋候选上限」待所有者复核 | 甲（登记自陈「团队无权补」，乙会让"候选"混进初值层） | 初始值层；六维名列全库未见＝下游派生无锚。出处 `app/reports/spec-init-27values.md:24-29,35,60,69` |
| PO-10 | 上帝块口径两处：情绪段硬约束清单（A2）＋ `定义层` L721／L729 的 0.5 语义冲突 | 甲：0.5 定为「零点」；乙：0.5 定为「阈值」。A2 清单同步给值 | 甲（"零点"是一处歧义，选一个即可闭口） | 情绪段实现；0.5 语义零点。出处 `app/reports/impl-eval-emo-checks.md:31`；`spec-eval-emo-derivation.md:129`；`impl-init-s3.md:51`；`init-S3-design.md:34` |
| PO-12 | 长度预算（token／字数级上限）未载；已载只有「单次注入 ≤3 条」 | 给值范围：单次注入 token 上限 ＋ 字数上限（具体数值需所有者给） | 先给一个弱上限即可（条数 ≠ 长度，须同读） | 上下文工程；只卡条数不卡长度＝预算不可算。出处 `team/design-gaps.md:51`（B-9）；`team/dsh/remaining-work-20261015.md:57`（B7）；`team/impl-readiness-init.md:81` |
| PO-17 | Cap「只降不升」（巩固只降上限、默认拒绝升格）＝ `spec §6-O4` 暂定项，现实现按暂定口径跑 | 甲：追认暂定口径；乙：改为可升格（需另给升格条件） | 甲（现实现已在此口径上，改乙＝返工） | 巩固→上限路径口径；`retentionCeiling` 写点。出处 `app/reports/impl-consolidation-cap.md:51,53` |
| PO-18 | 巩固路径数值未取值：η ＋ 忘记度形状三参 `F_max`／`t_c`／`α` | 给值范围：η 与三参各给区间（未取值，只测形状、下压量不代拟） | 先给形状三参区间，η 可后补 | 巩固→上限数值层；SKIP 项原地不动。出处 `app/reports/impl-consolidation-cap.md:52`；`app/src/core/numeric/undetermined.ts:172` |
| PO-19 | A1 ④2 封顶口径＝规格内部冲突 `CONF-1`／`CONF-2` | 甲：封顶夹总量 `O − cap`；乙：只夹下降量 `O − min(max(0,n·ρ),cap)` | 乙（甲会把总量一起砍，幅度过大） | 遗忘度封顶实现；判据常在（两读法都能自证）。出处 `app/reports/impl-a1-rest.md:38,44,73` |
| PO-20 | A1 ④4 `τ`／`s` 与 ④6 `A_min`／`span` 未取值；另 ④6 上游冲突（`记忆系统.md:508` 单驱动 ↔ `参数清单.md:285` 三者取最小）未调和 | 给值范围：`τ`／`s`／`A_min`／`span`；冲突二选一＝单驱动／取最小 | 先调冲突再给值（取最小更保守）；`τ` 影响 `A₀(8) ≥ τ` 挂起项 | 情感强度锚点对账；`A₀(8) ≥ τ` 挂起。出处 `app/reports/impl-a1-rest.md:69,70` |
| PO-21 | 拒绝信号的用户可见文案口径：资产那句（`REFUSAL_ONE_SENTENCE`）是否替换既有 `REFUSAL_SIGNAL_TEXT` | 甲：替换（她看到资产那句）；乙：保留现状（仍是「刚才有件事被拒绝了」） | 甲（文案更具体；否则该资产白造） | 用户可见文案；`REFUSAL_SIGNAL_TEXT` 一字未改。出处 `app/reports/impl-world-sec-partial2.md:115`；`team/spec-refusal-visibility.md` §7 |

**选入口径**（照 brief，非新增判断）：① 阻塞最多件／阻塞实现（PO-09／10／12／17／18／19／20／21）② 追认且早已到期 ③ 选路线类——本簿 A–D 四条表**未载日期字段**，故 ②③ 无「到期」可据；`PO-13`～`PO-16` 见下节。

---

## 二、其余 13 条（只列编号＋一句话）

- PO-01 旧团队遗留 10 条的分类处置（甲待 Lead 裁、乙待所有者；甲压着乙）— `team/closure-pending-rulings.md:53`
- PO-02 世界/场景能不能从档案推出来 → 转「平行对齐」（已给方向，待落）— `team/closure-pending-rulings.md:42`
- PO-03 上帝行为五类判级：INV-077 跨档重复计入是否追认（未定）— `team/theory-ledger.md:6900-6901`
- PO-04 重开题「她可以有哪几类」（依恋4类／Oldham14／四气质·MBTI标签／混用）— `team/asks/Q-010.md:27`
- PO-05 `spec-time-traceability` §3 三项：P-7 三手段是否落码／外部锚载体／安全层分寸边界 — `team/spec-time-traceability.md:17,30`
- PO-06 `spec-god-final` §F 六条：机械／语义划分判据等属团队构造 — `team/write-log.md:723`
- PO-07 台账编号追认：T-356→T-357 等派生编号（简报与实况不符）— `team/theory-ledger.md:6472,6480,6505`
- PO-08 T-048「阶段 3 实现工作包／数值输入」审批状态＝待所有者审批 — `team/theory-ledger.md:1324`
- PO-11 「档」↔`[0,1]` 的算术换算未载 — `app/reports/spec-affect-world-derivation.md:47,76`
- PO-13 远程接入三路线：甲自建中继／乙用户自备隧道／丙打洞 — `team/dsh/remaining-work-20261015.md:75`（C2）
- PO-14 对话是否默认接真模型：本机 `E:` 盘本地模型／云 provider — `team/dsh/remaining-work-20261015.md:76`（C3）
- PO-15 阶段 7（DSH 适配器）是否做 — `team/dsh/remaining-work-20261015.md:63`（B13）
- PO-16 发布形态四件：发布密钥归谁／同签名才可覆盖升级／未知来源安装引导／上架是否要 AAB＋隐私政策 — `team/dsh/remaining-work-20261015.md:74`（C1）

计数：最急 8 ＋ 其余 13 ＝ 21（＝旧 16 ＋ 本批 5，见来源簿 F 节）。`PO-C1`～`PO-C7` 未列入 21 条（来源簿「只计数不逐条登」）。

---

## 三、指纹（本件不写自指指纹，写进去即自我失效——同来源簿 L73 口径）

`sha256_16 = e7e192fe98086607`（正文定稿＝本件「## 三、指纹」之前的全部内容：45 行／6256 字节）；复算件见 `_tmp/owner-short/readings.txt`。
