# 残留「行号错位」逐条列因 v2（fix-lineoff2，机读生成）

- 来源：`app/reports/citation-audit.md` 的「行号错位」全量行；本页由 `_tmp/fix-lineoff2/emit2.mjs` 生成，只写本页。
- 定位口径（本器 v2，比 `_tmp/fix-lineoff/relocate-lineoff.mjs` 宽一档）：把被引文件每行「剥空白＋剥 Markdown 装饰」后，
  取**整串含引文**的行；仅当该行唯一且≠原行号才改写行号。行号本就命中（仅差装饰）不动。
- 判据未被本单放宽：`app/selfcheck/check-citations.mjs` 未改。本单写的只是**行号**，引文文字一字未动。
- 复跑命令：`"$n" _tmp/fix-lineoff2/classify2.mjs`；`"$n" _tmp/fix-lineoff2/emit2.mjs`。
- 指纹：`_tmp/fix-lineoff2/relocate2.mjs` sha256[0:16] = `a320ed932e79ba9e`。

## 一 · 分桶计数与建议处置

| 类别 | 条数 | 建议处置 |
|---|---|---|
| A1 行号本就对（仅差装饰，改行号无用） | 143 | 行号本就对，差异在引文 Markdown 装饰（`｜` vs `|`、`**`、`\`）；改行号无用，改引文越出本单写域 |
| A2 可定位却未改（器漏） | 2 | 引文归一后仅一行命中且≠原行号；但归一后长度 <6 字，低于比对门槛，本单不据此改（建议：人工核或补长引文） |
| C 目标行不唯一 | 16 | 见明细 |
| D 省略号各截跨行（无单行含全文） | 6 | 见明细 |
| E 引文已改/已删（至少有截全库核不到） | 15 | 见明细 |
| G 跨文件：引文实现在别的文件 | 4 | 见明细 |
| 合计 | 186 | |

## 二 · 逐条明细（按类别）

## A1 行号本就对（仅差装饰，改行号无用）（143）

| 被检文件 | 被引 | 引文 | 建议处置 | 依据 |
|---|---|---|---|---|
| app/reports/asset-validity-table.md:34 | 感情更新机制.md:254 | 本节的系数不含"差一个量级"那条 —— 它**已作废**(依据被调研否掉) | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L254 |
| app/reports/asset-validity-verify-v2.md:17 | 感情更新机制.md:228 | 而 §5.5 已把**本节这半句**判为**已废** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L228 |
| app/reports/asset-validity-verify-v2.md:43 | 文档索引.md:562 | **内容已并入** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L562 |
| app/reports/asset-validity-verify.md:40 | team/design-gaps.md:177 | `世界系统` L63 **一带**需加标注 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L177 |
| app/reports/beta-derivable.md:43 | 感情更新机制.md:779 | \\| 推动力远强 \\| 容易改变,但人格没有重量——**变成墙头草** \\ | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L779 |
| app/reports/design-hidden-preset.md:22 | team/spec-ui-handoff.md:52 | 不得补默认值 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L52 |
| app/reports/design-prose-extraction.md:28 | 角色初始化.md:111 | **称呼词表** ｜ 三路选择器各自用哪个词 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L111 |
| app/reports/design-prose-extraction.md:74 | 记忆系统.md:441 | 评价六维(前四对)+ 上一轮位移(惯性残留)+ **记忆注入** + 感知层调制 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L441 |
| app/reports/design-prose-extraction.md:89 | 角色初始化.md:292 | **不变**｜**内容路** —— 它**必须被注入**,不许被编译 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L292 |
| app/reports/fix-admin-code.md:11 | 落地顺序.md:305 | **并列其二** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L305 |
| app/reports/fix-admin-residue-verify.md:2 | app/reports/fix-admin-verify.md:29 | 该行字面量仍是权限分层/身份（`PermissionTier\|TIER_RAN | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L29 |
| app/reports/fix-check-world-weather.md:26 | app/reports/impl-safety-dimwall.md:84 | 复跑 3 次稳定复现（exit=1 ×3） | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L84 |
| app/reports/fix-citation-mark-assets.md:21 | 施工决策.md:168 | > **⚠️ 引据提示（2026-10-15）**：本处所引 **\ | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L168 |
| app/reports/fix-citations-sweep.md:24 | 理论总纲.md:585 | \\| **表达六维** \\| 由情绪 + 感情调制 \\| **等于基线值* | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L585 |
| app/reports/fix-cover2.md:18 | 初始化清单.md:48 | 感情 / 情绪 / 表达十数维的**当前值**｜**= 基线值** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L48 |
| app/reports/fix-cover2.md:19 | 世界预设库.md:134 | **`w₀` 初始天气**｜`PRNG(种子, 0, "wx")` 在 `cli | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L134 |
| app/reports/fix-cover2.md:29 | 初始化清单.md:48 | 感情 / 情绪 / 表达十数维的**当前值**｜**= 基线值** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L48 |
| app/reports/fix-cover2.md:30 | 世界预设库.md:134 | **`w₀` 初始天气**｜`PRNG(种子, 0, "wx")` 在 `cli | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L134 |
| app/reports/fix-time-sync-growth.md:22 | team/spec-time-traceability.md:12 | \\|P-2 \\|**时间与现实同步**：一律取真实钟，不加速、不减速、不暂停 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L12 |
| app/reports/fix-time-sync-growth.md:59 | 世界系统.md:426 | tick 概念待删；刷新机制待定论 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L426 |
| app/reports/gap-ui-surface.md:43 | app/reports/task-debug-design.md:1 | **开发者调试页** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L1 |
| app/reports/impl-ascension.md:15 | 参数清单.md:393 | 飞升确认的次数 ≥ 3 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L393 |
| app/reports/impl-init-s3.md:18 | 人格原型库.md:420 | 四个象限之间 ✅ 能 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L420 |
| app/reports/impl-miss-safety3.md:13 | 世界系统.md:707 | **删掉她 ｜ 不适用 ｜ 没有这个操作** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L707 |
| app/reports/init-db-B-section.md:11 | 变量列表.md:101 | `aff_intimacy` ｜ 亲密感 ｜ S ｜ **位置** ｜ −1 – | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L101 |
| app/reports/init-db-B-section.md:12 | 参数清单.md:161 | 24 ｜ 承诺感基础值 ｜ 1 个 ｜ ⚠️ | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L161 |
| app/reports/init-db-B-section.md:13 | 参数清单.md:162 | 25 ｜ 信任基础值 ｜ 1 个 ｜ ⚠️ | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L162 |
| app/reports/init-db-B-section.md:14 | 变量列表.md:104 | `aff_longing` ｜ 渴望 ｜ S ｜ **驱动** ｜ 0 – 1 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L104 |
| app/reports/init-db-B-section.md:14 | 参数清单.md:163 | 26 ｜ 渴望基础值 ｜ 1 个 ｜ ⚠️ | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L163 |
| app/reports/init-db-B-section.md:15 | 参数清单.md:164 | 27 ｜ 依恋焦虑基础值 ｜ 1 个 ｜ ⚠️ | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L164 |
| app/reports/init-db-B-section.md:16 | 参数清单.md:165 | 28 ｜ 依恋回避基础值 ｜ 1 个 ｜ ⚠️ | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L165 |
| app/reports/init-db-B-section.md:18 | 参数清单.md:149 | 21 ｜ 称呼的三个阈值 ｜ 焦虑超阈 / 回避低于阈 / 情绪强度高 ｜ ** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L149 |
| app/reports/init-db-B-section.md:20 | 角色初始化.md:110 | **抓取白名单** ｜ 什么算"值得注意的" | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L110 |
| app/reports/init-db-B-section.md:21 | 角色初始化.md:111 | **称呼词表** ｜ 三路选择器各自用哪个词 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L111 |
| app/reports/init-db-B-section.md:28 | 初始化清单.md:98 | **日记库** ｜ **空** —— 她没有昨天 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L98 |
| app/reports/init-db-B-section.md:29 | 参数清单.md:375 | 72 ｜ "一天"的切点 ｜ 默认凌晨 4 点 ｜ 框架 ｜ ✅ | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L375 |
| app/reports/init-db-B-section.md:30 | 参数清单.md:376 | 73 ｜ 强制触发周期 ｜ 24 小时 ｜ 框架 ｜ ✅ | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L376 |
| app/reports/init-db-B-section.md:31 | 参数清单.md:377 | 74 ｜ 补写上限 ｜ 单次最多 7 天 ｜ 框架 ｜ ✅ | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L377 |
| app/reports/init-db-B-section.md:32 | 三部分架构.md:124 | 世界读游标 ｜ 0 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L124 |
| app/reports/init-db-B-section.md:33 | 三部分架构.md:123 | 注意力焦点 ｜ 空 / 中性 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L123 |
| app/reports/init-db-B-section.md:41 | 变量关系表.md:84 | 动作密度基线 ｜ **D** ｜ 公式 ｜ 同上 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L84 |
| app/reports/init-db-B-section.md:44 | 变量关系表.md:87 | 主动行为基线 ｜ **D** ｜ 公式 ｜ `aff_attach_avo` 的 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L87 |
| app/reports/init-db-B-section.md:45 | 人格分类.md:203 | ③ 否则 → **默认** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L203 |
| app/reports/init-db-B-section.md:46 | 变量列表.md:112 | `aff_stage` ｜ 关系阶段 ｜ ⚙ ｜ 派生 ｜ 四档 ｜ **否** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L112 |
| app/reports/init-db-B-section.md:47 | 参数清单.md:237 | 42 ｜ 阶段棘轮 ｜ 只记最高到达过 ｜ ✅ | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L237 |
| app/reports/init-db-B-section.md:48 | 变量列表.md:312 | `safe_breaker` ｜ 熔断标志 ｜ S | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L312 |
| app/reports/init-db-B-section.md:51 | 刺激与接口.md:515 | **死亡前的情绪断层** ★ ｜ 缓存 + `safe_death_record | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L515 |
| app/reports/init-db-B-section.md:52 | 三部分架构.md:30 | **`safe_rules`** ｜ **安全规则表**——声明式条目。改它 = | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L30 |
| app/reports/init-db-B-section.md:56 | 初始化清单.md:51 | **她开口说的第一句话** ｜ 产品级交互 ｜ ❌ | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L51 |
| app/reports/init-db-B-section.md:57 | 初始化清单.md:153 | **日记的第一次触发** ｜ 24 小时后 —— **那"第一天"从哪一刻起算* | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L153 |
| app/reports/init-db-B-section.md:73 | 角色初始化.md:58 | **29** ｜ **初始化产出** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L58 |
| app/reports/init-db-B-section.md:79 | 初始化清单.md:346 | **② 查不到** ｜ **13** ｜ ⚠️ `(待补登)` | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L346 |
| app/reports/init-db-B-section.md:84 | 参数清单.md:586 | 85 ｜ 四象限边界 ｜ **依恋安全、关系阶段都靠它** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L586 |
| app/reports/init-db-B-section.md:85 | 参数清单.md:581 | 41 ｜ 关系阶段的边界 ｜ 四阶段**没有分区线** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L581 |
| app/reports/init-db-B-section.md:88 | 初始化清单.md:125 | ⚠️ **登记为待裁** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L125 |
| app/reports/po06-handling.md:9 | app/reports/qa-theory-invariants.md:14 | **这条划分是我们加的**，**资产未载** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L14 |
| app/reports/qa-admin-ascension.md:123 | team/spec-stage8.md:59 | **权限链三档（使用者／管理员／开发者）** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L59 |
| app/reports/qa-admin-ascension.md:182 | 术语表.md:649 | 同一个人,两个心理位置 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L649 |
| app/reports/qa-admin-ascension.md:183 | 术语表.md:743 | **飞升** \\| `admin_ascend` \\| **管理员权限被授予 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L743 |
| app/reports/qa-admin-ascension.md:183 | 三部分架构.md:60 | **飞升成管理员 = 她停止运行** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L60 |
| app/reports/qa-admin-ascension.md:184 | 三部分架构.md:623 | ### 三、飞升的仪式:**多次确认 + 递增冷却** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L623 |
| app/reports/qa-admin-ascension.md:184 | 修订档案.md:145 | **与安全层独立对话,多次确认 + 递增冷却** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L145 |
| app/reports/qa-admin-ascension.md:185 | 参数清单.md:393 | \\| 79 \\| **飞升确认的次数** \\| ≥ 3 \\| 框架 \\ | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L393 |
| app/reports/qa-admin-ascension.md:186 | 参数清单.md:394 | \\| 80 \\| **飞升确认的冷却时长** \\| 递增,总时长够他离开再 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L394 |
| app/reports/qa-admin-ascension.md:192 | 修订档案.md:144 | \\| 四 \\| **没有解冻** \\| 不可撤销 \\| | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L144 |
| app/reports/qa-admin-ascension.md:192 | 墓碑.md:145 | **这一条让"飞升"彻底不可逆** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L145 |
| app/reports/qa-god-vs-wall.md:28 | 理论总纲.md:1123 | \\| **单向性** \\| **轮** \\| 翻译者(感知层)读世界与缓存 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L1123 |
| app/reports/qa-god-vs-wall.md:52 | 世界系统.md:706 | **直接改她的情绪值** \\| **上帝** \\| **不有害,但它取消了" | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L706 |
| app/reports/qa-god-vs-wall.md:53 | 理论总纲.md:160 | \\| 无法全知 \\| 无联网、无外部感知 \\| 世界系统 \\| | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L160 |
| app/reports/qa-god-vs-wall.md:55 | 日记系统.md:670 | **她有一个你没看过的地方。** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L670 |
| app/reports/qa-god-vs-wall.md:58 | 刺激与接口.md:71 | \\| **管理员动作** \\| 显式操作 \\| **能改,但翻越了次元壁* | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L71 |
| app/reports/qa-god-vs-wall.md:67 | 功能模块.md:236 | \\| 让产出**进入**评价 / 情绪 / 感情 / 记忆 / 日记的**更新 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L236 |
| app/reports/qa-god-vs-wall.md:69 | 三部分架构.md:609 | \\| **能不能重来** \\| **能 —— 回滚** \\| **不能 — | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L609 |
| app/reports/qa-god-vs-wall.md:71 | 日记系统.md:666 | \\| 而**用户**随时可以看 \\| **"她有一个你没看过的地方"这件事不 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L666 |
| app/reports/qa-god-vs-wall.md:71 | 日记系统.md:188 | \\| **私密标记** \\| **是否愿意被 用户 看到(她自己决定)**  | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L188 |
| app/reports/qa-god-vs-wall.md:72 | 世界系统.md:883 | \\| 反复试探边界、问元问题 \\| 评价:**关系信号模糊** \\| ** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L883 |
| app/reports/qa-god-vs-wall.md:87 | 项目现状.md:140 | **拒绝以系统提示返回,不进角色对话,她不经历** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L140 |
| app/reports/qa-god-vs-wall.md:88 | 世界系统.md:707 | 删掉她 \\| **不适用** \\| **没有这个操作** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L707 |
| app/reports/qa-refusal-visibility.md:43 | team/HANDOVER.md:129 | **本地服务口径**（仅本机/私网、必须鉴权、**拒绝可见不留痕**、**服务只 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L129 |
| app/reports/qa-refusal-visibility.md:46 | team/spec-plugin-permissions.md:113 | **码 `not-your-layer`，与次元壁 `not-interferi | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L113 |
| app/reports/qa-refusal-visibility.md:46 | team/impl-readiness-init.md:70 | **洞① 已实现**（`emit` **先过次元壁再落既有通路**；**被拒不留 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L70 |
| app/reports/qa-refusal-visibility.md:47 | team/spec-plugin-runtime.md:32 | **F16 核心不可卸（5 形态＋拒绝可见＋负控制）＝已有** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L32 |
| app/reports/qa-refusal-visibility.md:94 | team/theory-ledger.md:4986 | **"不生效" ≠ "她一定察觉"** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L4986 |
| app/reports/qa-safety-layer.md:46 | 刺激与接口.md:318 | **两个过滤器** \\| **安全层**(保护人与她)/ **上帝行为阻止** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L318 |
| app/reports/qa-safety-layer.md:47 | 修订档案.md:118 | 两个过滤器 \\| **安全层**(保护人与她)/ **上帝阻止**(保护世界的 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L118 |
| app/reports/qa-safety-layer.md:52 | 修订档案.md:145 | **确认仪式** \\| 与安全层独立对话,**多次确认 + 递增冷却**;** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L145 |
| app/reports/qa-safety-layer.md:62 | 落地顺序.md:355 | 安全层(条文求值) \\| **两样都不要** \\| 阶段 8 \\| 判据只 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L355 |
| app/reports/qa-safety-layer.md:66 | 世界系统.md:785 | **世界法则** \\| **在次元壁这一处求值** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L785 |
| app/reports/qa-safety-layer.md:83 | team/spec-stage8.md:171 | **仍待回查**：两个过滤器是"规则求值"还是"模型调用" | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L171 |
| app/reports/qa-safety-layer.md:85 | 量化层设计.md:445 | \\| **语义判断** —— "用户这句话是什么意思" \\| 模型 \\| | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L445 |
| app/reports/rebuild-blueprint.md:16 | 世界系统.md:63 | \\| **更新**(上游·写入) \\| **自己**;以及**次元壁交互** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L63 |
| app/reports/rebuild-blueprint.md:17 | 日记系统.md:30 | \\| **时基** \\| **tick** —— **等距真实时间**,每  | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L30 |
| app/reports/rebuild-blueprint.md:59 | 日记系统.md:30 | + **离线补写** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L30 |
| app/reports/rebuild-blueprint.md:66 | 施工决策.md:54 | \\| **`CacheRefresh`** \\| **缓存刷新**(世界读游 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L54 |
| app/reports/rebuild-blueprint.md:67 | 世界系统.md:253 | 感知层**读取时更新** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L253 |
| app/reports/rebuild-blueprint.md:73 | 量化层设计.md:80 | \\| 冲击封顶 \\| `dyn_impact_cap` (`C`) \\|  | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L80 |
| app/reports/rebuild-blueprint.md:73 | 参数清单.md:224 | \\| 34 \\| **冲击阈值 `θ`** \\| 默认 0.9 \\| 框 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L224 |
| app/reports/rebuild-blueprint.md:73 | 量化层设计.md:81 | 某维 ≥ θ 才触发冲击(**默认 0.9**) | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L81 |
| app/reports/refresh-mechanisms-ruling.md:59 | 世界系统.md:253 | \\| **`cache_world_cursor`** \\| **缓存数据( | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L253 |
| app/reports/refresh-mechanisms-ruling.md:63 | 日记系统.md:30 | …每 24 小时一次(**在固定的墙上时刻切,默认凌晨 4 点**)+ **离线 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L30 |
| app/reports/refresh-mechanisms-ruling.md:83 | 施工决策.md:54 | \\| **`CacheRefresh`** \\| **缓存刷新**(世界读游 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L54 |
| app/reports/spec-fix-mememo.md:9 | 参数清单.md:180 | 形状有了,**判定的线还没有** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L180 |
| app/reports/spec-fix-mememo.md:40 | 参数清单.md:180 | 形状有了,**判定的线还没有** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L180 |
| app/reports/spec-fix-world.md:7 | 参数清单.md:355 | 天气概率分布 晴 35% / 多云 25% / 雨 15% / 雾 10% /  | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L355 |
| app/reports/spec-s4-29items.md:13 | 人格原型库.md:420 | \\| **四个象限之间** \\| ✅ **能** \\| | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L420 |
| app/reports/spec-s4-29items.md:55 | 人格原型库.md:656 | `#7` 那一行**是特意放在"不能填"里的** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L656 |
| app/reports/task-B-group-triage.md:22 | team/design-gaps.md:31 | **无出处**（内容缺口；\ | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L31 |
| app/reports/task-B-group-triage.md:20 | team/pending-numbers.md:32 | \| PN-01 \| \ | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L32 |
| app/reports/task-B-group-triage.md:25 | team/design-gaps.md:36 | **数值合成规则（方向 / 强度 / 置信 → 数值）**（缺口 **G-012 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L36 |
| app/reports/task-B-group-triage.md:40 | team/design-gaps.md:51 | \| B-9 \| **「长度预算」未载**（上下文工程的 token／字数级上 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L51 |
| app/reports/task-B-group-triage.md:45 | team/impl-readiness-init.md:83 | \| **U6** \| 世界组"**多句叙事**" \| **待触发**（＝开 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L83 |
| app/reports/task-b14-hanglist.md:11 | team/design-gaps.md:22 | \\| A-3 \\| `season_hint` 与起始小时的合成规则未给 \ | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L22 |
| app/reports/task-b14-hanglist.md:11 | team/pending-numbers.md:90 | `收束报告` §五 的 `season_hint` 与 `h₀` 的**合成规则 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L90 |
| app/reports/task-b14-hanglist.md:11 | 世界预设库.md:62 | \\| 六 \\| `season_hint` \\| **起始季节倾向** \ | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L62 |
| app/reports/task-b14-hanglist.md:11 | 世界预设库.md:133 | \\| **`h₀`** \\| 用户选的起始时刻 + `season_hint | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L133 |
| app/reports/task-b14-hanglist.md:11 | team/closure-rulings.md:61 | \\| C11 \\| **季节提示合成规则（`A-3`）** \\| 阶段 4 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L61 |
| app/reports/task-b14-hanglist.md:12 | 初始化清单.md:235 | \\| **1** \\| **统一初始激活值取多少** \\| ⚠️ **数值 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L235 |
| app/reports/task-b14-hanglist.md:12 | team/spec-stage5.md:69 | \\| 3 \\| 统一初始激活值 \\| 不阻塞 \\| `初始化清单` ** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L69 |
| app/reports/task-b14-hanglist.md:14 | team/design-gaps.md:108 | \\| **G-028** \\| **依恋路线的两项数值前置**：**① 坐标 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L108 |
| app/reports/task-b14-hanglist.md:19 | team/design-gaps.md:153 | \\| 33 \\| `spec-stage8.md` L174 \\| G-0 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L153 |
| app/reports/task-b14-hanglist.md:19 | team/INDEX.md:258 | \\| G-027 \\| G-027 缺口登记：**4 路「是否调模型 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L258 |
| app/reports/task-b14-hanglist.md:26 | team/design-gaps.md:24 | 统一初始激活值**未给** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L24 |
| app/reports/task-b14-hanglist.md:27 | team/design-gaps.md:22 | `世界预设库` **待裁条** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L22 |
| app/reports/task-c2-cloudflared-steps.md:57 | team/HANDOVER.md:129 | 本地服务口径（…**仅本机/私网、必须鉴权**…） | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L129 |
| app/reports/task-c2-cloudflared-steps.md:57 | team/spec-ui.md:99 | **服务只绑本机（`127.0.0.1`）或私网段** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L99 |
| app/reports/task-c2-cloudflared-steps.md:59 | team/HANDOVER.md:127 | **仅本机/局域网、必须鉴权** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L127 |
| app/reports/task-c2-steps-v2.md:50 | team/spec-ui.md:99 | **服务只绑本机（`127.0.0.1`）或私网段（局域网）**（`0.0.0. | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L99 |
| app/reports/task-numB1-survey.md:52 | team/pending-numbers.md:66 | \| PN-20 \| \ | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L66 |
| app/reports/task-numB1-survey.md:62 | 初始化清单.md:78 | **种子**｜用户填,或随机 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L78 |
| app/reports/task-numB1-survey.md:62 | 世界预设库.md:128 | **同一个种子 + 同一对标签,必须得到同一个世界** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L128 |
| app/reports/team-ops-study.md:28 | team/dev-brief.md:38 | **建单与派工是两步，缺任一步都等于没派** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L38 |
| app/reports/team-ops-study.md:83 | team/team-charter.md:97 | 每次找你时：给**一句话问题＋选项＋我的推荐＋一句进度** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L97 |
| app/reports/team-ops-study.md:124 | team/dev-brief.md:186 | **判据强度与证据形态一条不降** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L186 |
| app/reports/time-cleanup.md:87 | 世界预设库.md:134 | `w₀` 初始天气 ｜ `PRNG(种子, 0, "wx")` | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L134 |
| app/reports/time-rollback-design.md:53 | team/spec-funcmod-outline.md:83 | **清掉＝替她删掉一段过去＝另一种读档** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L83 |
| app/reports/verify-advance.md:30 | 人格原型库.md:420 | 四个象限之间 ✅ 能 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L420 |
| app/reports/verify-beta-and-record.md:22 | 参数清单.md:258 | 位移刚度 `β_aff`｜感情层,应远大于情绪 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L258 |
| team/dsh/decision-world-seed-20261015.md:40 | 初始化清单.md:78 | **种子**｜用户填,或随机 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L78 |
| team/dsh/nextlead-prompt-20261015.md:85 | team/dsh/tool-overhead-20261015.md:59 | 手改后需重启宿主 | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L59 |
| team/spec-preset-classes.md:15 | team/research/personality-taxonomy-01.md:33 | **维度重测信度 r≈.56–.72** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L33 |
| team/spec-time-traceability.md:23 | team/spec-funcmod-outline.md:86 | "她用过它"＝她的经历，**只增不删、不得抹掉**（**可追溯**） | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L86 |
| team/theory-ledger.md:5695 | 文档索引.md:277 | **已裁（2026-10-15）：档案不许推出环境** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L277 |
| team/theory-ledger.md:7493 | app/reports/qa-theory-invariants.md:14 | **这条划分是我们加的**，**资产未载** | 不改行号；差异在引文装饰，非本单口径 | 归一整串命中即在所标 L14 |

## A2 可定位却未改（器漏）（2）

| 被检文件 | 被引 | 引文 | 建议处置 | 依据 |
|---|---|---|---|---|
| team/design-gaps.md:147 | 施工决策.md:186 | 触发｜产物 | 行号改 L188（引文原样不逐字） | 归一后整串仅一行命中且在别处 |
| team/write-log.md:746 | 初始化清单.md:284 | 取最后一对 | 行号改 L295（引文原样不逐字） | 归一后整串仅一行命中且在别处 |

## C 目标行不唯一（16）

| 被检文件 | 被引 | 引文 | 建议处置 | 依据 |
|---|---|---|---|---|
| app/reports/fix-citation-mark-verify.md:30 | team/theory-ledger.md:5941 | 此引为历史引用、**不作先例** | 行号本就可用（仅差装饰），改行号无用 | 归一后整串落在 6 行 / 原样落在 0 行；所标行在命中集 |
| app/reports/fix-time-sync-growth.md:59 | 刺激与接口.md:1117 | \\|tick \\|真实时间单位 \\|世界、衰减、日记、记忆遗忘 \\| | 行号本就可用（仅差装饰），改行号无用 | 归一后整串落在 2 行 / 原样落在 0 行；所标行在命中集 |
| app/reports/fix-time-sync-growth.md:60 | 日记系统.md:30 | 时基 \\| **tick** —— **等距真实时间**,每 24 小时一次 | 行号本就可用（仅差装饰），改行号无用 | 归一后整串落在 2 行 / 原样落在 0 行；所标行在命中集 |
| app/reports/init-db-B-section.md:24 | 初始化清单.md:96 | **自传体记忆** ｜ **用户决定** | 行号本就可用（仅差装饰），改行号无用 | 归一后整串落在 2 行 / 原样落在 0 行；所标行在命中集 |
| app/reports/init-db-B-section.md:25 | 初始化清单.md:97 | **关于用户的记忆** ｜ 同上 | 行号本就可用（仅差装饰），改行号无用 | 归一后整串落在 2 行 / 原样落在 0 行；所标行在命中集 |
| app/reports/qa-refusal-visibility.md:96 | team/impl-readiness-init.md:70 | 被拒**不留痕** | 行号本就可用（仅差装饰），改行号无用 | 归一后整串落在 2 行 / 原样落在 0 行；所标行在命中集 |
| app/reports/task-b11-phone-gaps.md:3 | team/dsh/remaining-work-20261015.md:61 | team/** | 行号本就可用（仅差装饰），改行号无用 | 归一后整串落在 37 行 / 原样落在 0 行；所标行在命中集 |
| app/reports/task-b14-hanglist.md:57 | team/INDEX.md:222 | 已登记（缺口，**挂起**） | 引文在文件内多处出现，无法唯一定位；建议改引更长的唯一片段 | 归一后整串落在 2 行 / 原样落在 0 行；所标行不在命中集 |
| app/reports/task-verify-b12b14-independent.md:54 | team/INDEX.md:222 | 已登记（缺口，**挂起**） | 引文在文件内多处出现，无法唯一定位；建议改引更长的唯一片段 | 归一后整串落在 2 行 / 原样落在 0 行；所标行不在命中集 |
| app/reports/time-sweep-assets.md:61 | 刺激与接口.md:210 | **客观时间 · 每小时**｜F｜世界锚点推进 | 行号本就可用（仅差装饰），改行号无用 | 归一后整串落在 2 行 / 原样落在 0 行；所标行在命中集 |
| app/reports/time-sweep-assets.md:67 | 功能模块.md:271 | `on_tick`｜每小时｜轮询外部源 | 行号本就可用（仅差装饰），改行号无用 | 归一后整串落在 2 行 / 原样落在 0 行；所标行在命中集 |
| app/reports/time-sweep-assets.md:64 | 刺激与接口.md:210 | **客观时间 · 每小时**｜F｜世界锚点推进 | 行号本就可用（仅差装饰），改行号无用 | 归一后整串落在 2 行 / 原样落在 0 行；所标行在命中集 |
| app/reports/time-sweep-assets.md:68 | 功能模块.md:271 | `on_tick`｜每小时｜轮询外部源 | 行号本就可用（仅差装饰），改行号无用 | 归一后整串落在 2 行 / 原样落在 0 行；所标行在命中集 |
| team/spec-time-traceability.md:12 | 世界系统.md:515 | \\| 当前时刻 \\| 真实时间戳,精确到秒 \\| | 行号本就可用（仅差装饰），改行号无用 | 归一后整串落在 2 行 / 原样落在 0 行；所标行在命中集 |
| team/write-log.md:692 | team/pending-numbers.md:65 | \| PN-19 \| \ | 行号本就可用（仅差装饰），改行号无用 | 归一后整串落在 2 行 / 原样落在 0 行；所标行在命中集 |
| team/write-log.md:719 | 世界系统.md:515 | \\| 当前时刻 \\| 真实时间戳,精确到秒 \\| | 行号本就可用（仅差装饰），改行号无用 | 归一后整串落在 2 行 / 原样落在 0 行；所标行在命中集 |

## D 省略号各截跨行（无单行含全文）（6）

| 被检文件 | 被引 | 引文 | 建议处置 | 依据 |
|---|---|---|---|---|
| app/reports/asset-validity-verify.md:49 | team/theory-ledger.md:5762 | 各单交件自陈多用 `read` 工具口径，比本口径小 1（实例：`文档索引.md | 无单行逐字含全文，改行号无法归一；建议只引一截或合并引文 | 各截所在行 1（所标 L5762） |
| app/reports/impl-diary-ui-partial.md:56 | app/reports/gap-ui-surface.md:32 | 第三类＝**她自己的东西**：日记（可读）·记忆（可读不可改）·关系阶段｜`ui | 无单行逐字含全文，改行号无法归一；建议只引一截或合并引文 | 各截所在行 1（所标 L32） |
| app/reports/init-S3-design.md:40 | 人格原型库.md:779 | 离原型的距离小于离任何其他原型 | 无单行逐字含全文，改行号无法归一；建议只引一截或合并引文 | 各截所在行 1（所标 L779） |
| app/reports/spec-fix-world.md:41 | 世界标签库.md:13 | **集合不许增删** —— 七种天气是世界系统 §5.2 的常数,**预设只改权 | 无单行逐字含全文，改行号无法归一；建议只引一截或合并引文 | 各截所在行 1（所标 L13） |
| app/reports/task-B-group-triage.md:57 | team/closure-rulings.md:44 | **只有"触发条件"的**——**它们不欠所有者任何东西，只在条件到达时才需要人 | 无单行逐字含全文，改行号无法归一；建议只引一截或合并引文 | 各截所在行 1（所标 L44） |
| app/reports/verify-fix-mememo-world.md:20 | 世界标签库.md:13 | **集合不许增删** —— 七种天气是世界系统 §5.2 的常数,**预设只改权 | 无单行逐字含全文，改行号无法归一；建议只引一截或合并引文 | 各截所在行 1（所标 L13） |

## E 引文已改/已删（至少有截全库核不到）（15）

| 被检文件 | 被引 | 引文 | 建议处置 | 依据 |
|---|---|---|---|---|
| app/reports/asset-validity-table.md:72 | app/reports/asset-baseline-t005.md:65 | **两侧均未点名**…**第 6 件两侧皆未载** | 人工复核该截是否已被改写或删除 | 未寻获的截： |
| app/reports/asset-validity-verify.md:18 | 世界系统.md:65 | **本节**状态推进语义已被取代——现＝**锚点＋种子的纯函数**;**缓存刷新 | 人工复核该截是否已被改写或删除 | 未寻获的截： |
| app/reports/impl-diary-ui-partial.md:39 | app/reports/design-code-diary.md:19 | 离线补写：查缺口→逐日补→**记录实际书写时间与日记日期的偏差**（L92–10 | 人工复核该截是否已被改写或删除 | 未寻获的截： |
| app/reports/qa-admin-verify.md:76 | 刺激与接口.md:463 | 那几条写边…**全部不存在** | 人工复核该截是否已被改写或删除 | 未寻获的截： |
| app/reports/qa-refusal-visibility.md:29 | 世界系统.md:783 | \| **安全层** \| `safe_rules`(档案里,只读) \| …  | 人工复核该截是否已被改写或删除 | 未寻获的截： |
| app/reports/qa-refusal-visibility.md:33 | 修订档案.md:126 | 用户可以对她说"你其实不是女仆"。**系统不拦他。** … **写入被拒绝了,而 | 人工复核该截是否已被改写或删除 | 未寻获的截： |
| app/reports/qa-refusal-visibility.md:41 | team/spec-ui.md:218 | \| 4 \| **失败行为** \| **拒绝可见、不留痕**（…**且不得让 | 人工复核该截是否已被改写或删除 | 未寻获的截： |
| app/reports/qa-refusal-visibility.md:50 | team/theory-ledger.md:4929 | **判据＝"调用清单外能力 ⇒ 被拒，且拒绝可见（不得静默）"**；…**运行期 | 人工复核该截是否已被改写或删除 | 未寻获的截：运行期半边不能（缺"清单实体"与"拒绝可 |
| app/reports/qa-safety-layer.md:58 | team/spec-stage8.md:117 | **熔断乙**……**要的是「参数 | 人工复核该截是否已被改写或删除 | 未寻获的截： |
| app/reports/task-b14-hanglist.md:12 | team/design-gaps.md:22 | \\| A-4 \\| 统一初始激活值未给 \\| A \\| … \\| 我方 | 人工复核该截是否已被改写或删除 | 未寻获的截： |
| app/reports/task-b14-hanglist.md:12 | team/closure-rulings.md:62 | \\| C12 \\| … \\| S7 初值口径需要时 \\| 我方（值待所有 | 人工复核该截是否已被改写或删除 | 未寻获的截： |
| app/reports/task-b14-hanglist.md:13 | team/closure-rulings.md:63 | \\| C13 \\| … \\| 阶段 8 该处要判定时 \\| Lead \ | 人工复核该截是否已被改写或删除 | 未寻获的截： |
| app/reports/task-c5-thaw.md:32 | team/theory-usage-charter.md:80 | **团队规格层** … **Lead 授权执行** | 人工复核该截是否已被改写或删除 | 未寻获的截： |
| team/spec-preset-classes.md:24 | team/spec-init-options.md:82 | **每项均有一个从"该项文档区间／方向"推出的默认位置……拖动＝覆盖它** | 人工复核该截是否已被改写或删除 | 未寻获的截： |
| team/spec-preset-classes.md:53 | app/reports/init-S3-design.md:9 | **S3 的"像不像"只能在 2 维上量**……把它写成 29 维是空转 | 人工复核该截是否已被改写或删除 | 未寻获的截： |

## G 跨文件：引文实现在别的文件（4）

| 被检文件 | 被引 | 引文 | 建议处置 | 依据 |
|---|---|---|---|---|
| app/reports/init-db-B-section.md:22 | 角色初始化.md:116 | **推演约束文本**——档案里那些推不成数值、但必须进上下文的东西 | 核对被引文件是否写错（实现在 app/reports/citation-audit.md、app/reports/fix-lineoff-residual.md） | 同串出现在 5 个别文件 |
| app/reports/spec-fix-mememo.md:6 | 记忆系统.md:252 | `B_i = ln( Σ t_j^(-d) )` | 核对被引文件是否写错（实现在 app/reports/chain-4-timemem.md、app/reports/citation-audit.md） | 同串出现在 13 个别文件 |
| app/reports/verify-beta-and-record.md:22 | 派生量与动力学.md:610 | `g(d) = 1 / (1 + β·d)` | 核对被引文件是否写错（实现在 app/reports/beta-derivable.md、app/reports/breakpoints-triage-verify.md） | 同串出现在 21 个别文件 |
| app/reports/verify-fix-mememo-world.md:21 | 记忆系统.md:252 | `B_i = ln( Σ t_j^(-d) )` | 核对被引文件是否写错（实现在 app/reports/chain-4-timemem.md、app/reports/citation-audit.md） | 同串出现在 13 个别文件 |
