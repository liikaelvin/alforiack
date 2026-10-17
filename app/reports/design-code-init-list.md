# 设计↔代码 覆盖对账 · 波4 · 初始化清单.md

- 资产切片＝`初始化清单.md` **全部**（§一 L10–L27／§二 L31–L52／§三 L56–L153／§四 L157–L174／§五 L178–L271／§5.5 L275–L379／§六 L383–L392；未越界读其它文档正文）
- 体积（ctx-probe 口径）：`初始化清单.md | 字节=21089 | 行=392 | sha256_16=4fa167a70cc8fe93 | token粗估=10545 | 占32K=32%`（＜32K ⇒ 本片允许一次通读）
- 代码侧口径：`app/src/**`、`app/data/**`、`app/selfcheck/**`（排除 `app/dist/`、`app/verify/.task139-build/`、`*.bak`）
- 只读对账，未改任何资产／代码／账本；行号以 `grep -n`／`awk` 单行复验；未含任何凭据类行段
- **重点答复（本单指定）· 初始化四步 × `WRITE_ACTIONS` 五条**：
  代码侧四步＝**写档案 → 编译 → 看雷达图 → 同意／重来**（`app/src/adapters/ui-api-mobile.ts:107`、`ui-api-mobile-form.ts:51` 逐字照抄冻结件 C7）；
  五条写入口＝**`POST /init/archive`．`/init/compile`．`/init/confirm`．`/init/restart`．`/turn`**（`app/src/adapters/ui-api.ts:97`）。
  映射＝**四步各有一条**（radar 是只读 `GET /init/radar`，不计入写入口）＋`/turn` 属"初始化后"⇒ **对齐**；但**资产 §四 是七步**（L163–L171），四步是把七步**并成一步"写档案"**的结果
- 三态计数：**已实现 8 · 部分 10 · 未见 9**（合计 27 条）
- 抽样核数（`_tmp/w4-init/probe.mjs` 实跑）：块内数据行 **29**（L307–L335，`awk` 计）；`app/data/parameters.json` **31** 行；**逐位同名的行 ＝ 17／29**

| 条款（出处行号） | 代码落点（文件行号） | 三态 |
|---|---|---|
| §二 29 项基础值（L35） | `app/data/parameters.json`（**31 行**，`index 1–31`）；`core/compile/scope.ts:40` `INITIAL_PARAM_COUNT=31` | 部分 |
| §二 三条文本产出（L36） | `core/compile/scope.ts:24、61`（`TEXT_BLOCK_COUNT=3`／`TEXT_BLOCK_TO_STATE=2`）；`chain.ts:45–46`（`self_concept_seed`／`baseline_seed`） | 已实现 |
| §二／§3.2 世界锚点 `(k₀,h₀,w₀)`（L37、L70） | 未见：`app/src` 内 `k₀\|h₀\|w₀\|k0\|h0\|w0` **0 命中**；`锚点` 仅指 CLI 测试输入 `--anchor`（`cli/world.ts:30、118`）与落盘行锚点（`adapters/world-persist.ts:55`）；宽模式复核同 0 | 未见 |
| §3.2 种子→世界可复现（L73、L78） | `core/world/prng.ts:10`（字符串种子→FNV-1a 32→xorshift32，确定性）；`core/world/weather.ts:2–5`（种子＋权重） | 已实现 |
| §3.2 种子是**用户填**的初始化输入（L78） | 未见：`ui-api-mobile.ts`／`ui-api-mobile-form.ts` 内 `seed` **0 命中**；初始化页两维是 4 选 1、**无种子字段** | 未见 |
| §3.2 区域配置／景观配置／天气集合（L82–L84） | 部分：世界两维（`env_nature`／`env_civ`）落 `ui-api-mobile-form.ts:42–43`→`ui-api.ts:97` 会话；**区域表／景观表／天气集合**在 `app/src` **0 命中** | 部分 |
| §3.2 起始日期与时刻 ⇒ `k₀`／`h₀`（L80） | 部分：`adapters/ui-api.ts:304、308` 收 `atEpochSeconds` 存 `session.confirmedAtEpochSeconds`，**只作确认时刻，不派生 `k₀/h₀`** | 部分 |
| §3.2 初始天气 `w₀`（L81） | 未见：天气只由权重抽取（`core/world/weather.ts:19–31`），**无初值入口、无 `w₀` 常量** | 未见 |
| §3.3 四类记忆库初值（L95） | 部分：`core/memory/library.ts:15–27`（`writeMemory` 取**统一初始激活值**）；**"四类库"分类**在 `app/src` **0 命中**（`自传体` 0） | 部分 |
| §5.2 连带1 统一初始激活值：形状已定／数值待标定（L235） | `types/memory.ts`（`MemoryConfig.initialActivation` 注释逐字「形状已定…数值待标定 ⇒ 夹具值」）；`library.ts:15` 注释同 | 已实现 |
| §3.3 日记库为空（L98） | 部分：`core/diary/library.ts` 有三态／24h 触发（`trigger24h`）；**初始化写空日记库**这一步无落点 | 部分 |
| §3.3 `self_concept` 初值（L99） | `core/compile/chain.ts:45`（`self_concept_seed`）；`types/archive.ts:16` | 已实现 |
| §5.1 核心记忆表为空（L190–L202） | 未见：`app/src` 内 `core_memory\|coreMemory\|CORE_MEMORY` **0 命中**；`核心记忆` 只在 `param-ranges-derived.ts:217` 的 `basisRef` 引文里 | 未见 |
| §5.2 初始记忆**不带**情绪指纹（L218） | 部分：`types/memory.ts` `MemoryEntry` 确无情绪指纹字段（⇒ 不带）；但**"第一次想起时才算"的生成动作**无落点（`app/src` 内 `情绪指纹` 0 命中） | 部分 |
| §5.2 「第一次想起」＝日记的**重读**（L222–L223） | 部分：`cli/stage5.ts:9、195`「一次重读＝刷新激活值、条目数不变」有实跑，但那是**CLI 演示**，不与初始化条目挂钩 | 部分 |
| §3.4／§5.4 「落基线」＝缓存每个当前值写成基线值（L131、L266–L271） | 部分：规约已写进 `三部分架构.md:114–136`（含两个调用者表）；代码侧**无缓存层结构**，只有熔断退基线 `core/fuse.ts:18`（`withFuseB`） | 部分 |
| §3.5 她开口说的第一句话（L151） | 未见：`app/src` 内 `第一句话\|开场\|firstUtterance` **0 命中**（资产 L186 亦标"仍待定"） | 未见 |
| §四 七步（L163–L171） | 部分：代码四步（`ui-api-mobile.ts:107`），第 1／2／6 步并入"写档案"、第 3 步并入 `world` 两维、**第 4／5 步无对应界面** | 部分 |
| §四 第七步＝唯一关卡，确认即冻结不可逆（L173–L174） | `adapters/ui-api.ts:266`（`frozen-cannot-restart`）；`cli/stage95.ts:70–79`（档案 SHA 前后不变）；`/init/irreversible-notice`（`ui-api.ts:196`） | 已实现 |
| **重点**：初始化四步 ↔ `WRITE_ACTIONS` 恰 5 条（对齐） | `adapters/ui-api.ts:97`（五条逐字）；读侧 `GET /init/radar`（`ui-api.ts:200`＋`radarFigure():225`）；机检 `selfcheck/check-code-health.mjs:175–178`（断言恰 5）、`check-ui-shell.mjs:52`（`otherWrites=0`） | 已实现 |
| §5.5.1 定界符与解析规则（实现人 `parse` 该块）（L284–L295） | 未见：全仓 `BEGIN: INIT_PARAMS` **0 命中**（`app/`＋`team/` 一并 grep）；**无解析器、无 29 行校验、无唯一性校验** | 未见 |
| §5.5.1 哨兵出现两次⇒取最后一对（L294–L295） | 未见：无解析器 ⇒ 该消歧规则无人执行；资产侧确有两对（`grep -n INIT_PARAMS`：L289／L290／L305／L336） | 未见 |
| §5.5.2 `32 − 3 框架`／`INITIAL_PARAM_COUNT = 29`（L299–L301） | 已实现：`core/compile/scope.ts:15、18、21`（`32`／`29`／`3`）＋`countsAreConsistent():73–75`；被排除三常数 `scope.ts:64`（`'r','β_emo','β_aff'`逐字） | 已实现 |
| §5.5.2 同名常量 `INITIAL_PARAM_COUNT` 现为 **31**（L299 写 29） | `core/compile/scope.ts:40`＝`31`（注释 L29–L38：29→31 因新增 `env_nature`／`env_civ`）；**同名字、不同义**（代码 29 改叫 `DERIVED_FROM_ARCHIVE_COUNT:18`） | 部分 |
| §5.5.2 六组分组计数 6+3+10+4+5+1＝29（L303） | 部分：`parameters.json` 的 `group` 字段实测 **6+3+10+1+4+5＝29**（＋世界 2）⇒ **集合等价**；但组名 **文档「漂移分维」 vs 代码「动力学」**（`parameters.json` #20 `group`；`ui-api.ts:337` `groupOf` 兜底亦返回 `'动力学'`） | 部分 |
| §5.5.3 第 2 列「填了 16 行，剩 13 行 `(待补登)`」（L338、L346） | **与块内不符**：L307–L335 **29 行全有标识符**，`grep -n 待补登` 只命中 L338／L346 两处**散文**，块内 **0** 处 | 部分 |
| §5.5.3 标识符必须能追到 `术语表.md` 一行（L340–L341） | 部分（**冲突**）：块内 9 个 id（`exp_address_thr_anx`／`exp_address_thr_avo`／`aff_attach_anx_rate`／`aff_attach_avo_rate_i`／`aff_attach_avo_rate_e`／`percept_time_scale_anx|longing|commit|avo`）**在 `术语表.md` 各命中 1 行**（L806、L809…）；而 `parameters.json` 同位置用 `addr_threshold_*`／`rate_attach_*`／`time_percept_*`，其 `idAuthority` 自标 **「团队自造 · 文档未载」**（`team/id-authority.md:30、32`） | 部分 |
| §5.5.4 `aff_drift_band` 不进编号体系、引 `参数清单` §6.2（L356–L370） | 已实现：`core/compile/scope.ts:58`（`RULE_PARAM_IDS=['aff_drift_band']`）、`scope.ts:45–53`（`NUMBERED_PARAM_COUNT=28`）；`parameters.json` #20 `idAuthority` 引「术语表 L815;并记 初始化清单 L335」 | 已实现 |
| §5.5.4 判据「不是一格待填的数 ⇒ 可不进编号体系，但必须有节号出处」（L369） | `core/compile/scope.ts:47–48`（逐字引 `参数清单` §6.2）＋`parameters.json` `hasNumberedCell:false`（#20、#30、#31） | 已实现 |
| §六 本文状态：产物分几份**待定**、只剩两件事（L386–L392） | 未见：无对应代码断言／门（`app/selfcheck` 无该判据）—— 属"清单自述"，可判为无需落点，但**无任何机检** | 未见 |

## 待处置清单（只挂账，一个字未改）

1. **`INITIAL_PARAM_COUNT` 同名不同义**：资产 L299 写「`INITIAL_PARAM_COUNT` = **29**」，代码 `app/src/core/compile/scope.ts:40` 已是 **31**（29 改叫 `DERIVED_FROM_ARCHIVE_COUNT:18`）。凡照 L299 读数者会取到 31。建议资产侧改标常量名（引用 `DERIVED_FROM_ARCHIVE_COUNT`），**不裁**归属。
2. **§5.5.3 的 16／13 与块内实际不符**（L338／L346 vs L307–L335 全填、无 `(待补登)`）：资产内部自相矛盾，两条散文所述"待补登 13 行"已被块内自身推翻。
3. **两套标识符并存（本单最大缺口）**：块内 `exp_address_thr_*`／`percept_time_scale_*`／`aff_attach_*_rate` 可追 `术语表.md`（L806、L809…）；代码 `app/data/parameters.json` 的 #7／#8、#22–#24、#25–#28 用团队自造名（`id-authority.md:30、32` 自标「文档未载」）。逐位同名仅 **17/29**；doc-only 9 个、code-only 9 个（另 `env_nature`／`env_civ` 为新增 2 项）。**与 §5.5.3「不许出现第二套命名」直接冲突**，需所有者裁一次（本单只报不裁）。
4. **§5.5.1 的"唯一一份"块无人解析**：`BEGIN: INIT_PARAMS` 在 `app/`＋`team/` 全仓 0 命中 ⇒ 定界符、TSV 5 列、29 行、第 2 列唯一、哨兵取最后一对 —— **五条解析规则全部无守卫**；`parameters.json` 与块内容靠人工同步（＝资产 §5.5.1 自称要防的漂移来源）。
5. **初始化链的资产侧三块（世界／记忆／第 0 秒）大面积无落点**：`(k₀,h₀,w₀)`、种子输入、区域／景观／天气集合、`w₀`、核心记忆表为空、第一句话 —— 9 条"未见"。其中 `w₀`／种子属 §3.2 链的**起点**，目前代码侧只有"种子→PRNG"（`prng.ts:10`，作为 CLI 测试输入），**没有把用户输入接上那条链的那一段**。
6. **§四 七步被代码压成四步**（`ui-api-mobile.ts:107`）：第 4 步"起始时刻"只落到 `/init/confirm` 的 `atEpochSeconds`（`ui-api.ts:304`），**不派生 `k₀/h₀`**；第 5 步"她的过去（她记得吗）"**无界面、无字段**（`自传体` 0 命中）。资产 §5.2 已裁"第一次被想起时才算"，代码侧只有统一初始激活值（`library.ts:15`），**"生成情绪指纹"那一步缺位**。
7. **§3.4／§5.4「落基线」只在文档层面闭环**：规约已写进 `三部分架构.md:114–136`，但代码侧**无缓存层**，只有熔断退基线（`core/fuse.ts:18`）——"初始化时把当前值写成基线值"这个动作仍无落点（资产 L133 自称"全库没有任何一份文档写过它"，现已被 `三部分架构.md` 补上，故本轮应改称"**无代码落点**"）。
8. **分组名漂移**：文档第六组叫「漂移分维」（L303、L335），代码 `parameters.json` #20 `group='动力学'`，`adapters/ui-api.ts:337` `groupOf()` 兜底也返回 `'动力学'`；雷达图分组呈现（`/init/radar`）取的是代码那套名 ⇒ 界面上的分组名与资产不一致。
