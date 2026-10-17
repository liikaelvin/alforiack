# 开发者调试页：可看量全盘盘点（task-debug-inv，只读）

口径：**已接口暴露**＝现有 GET 路由能直接读到；**有留档可读**＝盘上有件、读得到；**仅内存**＝当前无通道，须新开。行号＝盘点时点（易过期，以符号名为准）。
**结论先行**：共盘出 **42 项可看量**——已接口暴露 13／有留档可读 17／**仅内存（须新开通道）12**；缺口集中在动力学常数（`β`／`k`／`r`）、记忆 `k`、天气权重与转移式、服务路径每轮留档四处（建议，非裁定）。

## 1 参数区间层（`app/src/core/compile/param-ranges.ts`）

| # | 量 | 在哪（文件＋行号） | 条目数 | 档 |
|---|---|---|---|---|
| 1 | band 桶 `PARAM_RANGE_BANDS` | `param-ranges.ts` L52–L158 | 26（L51 原样句「**26 项区间／带**（#20／#21／#29 不在本表…）」） | 已接口暴露（`GET /init/radar`，`ui-api.ts` L115） |
| 2 | gap 桶 `PARAM_RANGE_GAPS` | `param-ranges.ts` L161–L180 | 3（L160「**3 项"不给数"**」；id＝aff_drift_band／appr_asem_weight／appr_bias） | 同上（仅登记触发条件，无数值） |
| 3 | enum 桶 `PARAM_RANGE_ENUMS` | `param-ranges.ts` L208–L223 | 2（index 30／31） | 已接口暴露（`GET /init/world`，L118） |
| 4 | 三桶合计 `PARAM_RANGE_TOTAL` | `param-ranges.ts` L229–L234 | —（L226 原样句「区间 26 ＋ 缺口 3 ＋ 枚举 2 ＝ 31 ＝ 参数表项数」） | 已接口暴露（随 radar 计数） |
| 5 | 落地登记 `PARAM_RANGE_DERIVED` | `param-ranges-derived.ts` L54–L271 | 17（derived 5／recorded 12／pointLike 2，见 L312–L323） | 有留档可读：`app/data/numeric-landing-20261015.json` |
| 6 | 待所有者定 `PARAM_RANGE_PENDING_CHOICES` | `param-ranges-derived.ts` L278–L309 | 5（L322 `pendingOwnerChoices`） | 有留档可读（同上 json） |
| 7 | 参数表本体 | `app/data/parameters.json` | 31 行；7 处 `rangeStatus: "undetermined"`（L317／L333／L458／L471／L491…） | 有留档可读 |

## 2 情绪与感情动力学

| # | 量 | 在哪 | 现行取值形态 | 档 |
|---|---|---|---|---|
| 8 | 十维静息值 `emo_*` #10–19 | `param-ranges.ts` L85–L94 | 区间 `0 – 1` | 已接口暴露（radar 分组「情绪静息值」，`ui-api.ts` L334） |
| 9 | 衰减速率分组 `r`（#43） | `param-ranges-derived.ts` L67–L78（`r_emo_all_dimensions`） | 区间 `[0.0014, 1.1111] 1/h`（团队构造） | 有留档可读；**逐维点值＝仅内存** |
| 10 | 十维各自的基础衰减率 | 资产 `参数清单.md` L236（#43，原样句「**按维度分组**（十维各有自己的基础衰减率或至少分档,**具体值待定**）」） | 方向已载、**点值待定** | **仅内存／未落地**（代码内无十维速率表） |
| 11 | `β_emo`／`β_aff` 倍数 | `param-ranges-derived.ts` L280–L283（pending #1） | **不给区间**（原样句「β 本身不进任何桶」） | **仅内存**（等所有者一句话） |
| 12 | `k` | `param-ranges-derived.ts` L285–L290（pending #2） | 两正典冲突（`参数清单` L242 #49 vs `变量关系表` L322／L337／L347） | **仅内存**（未定） |
| 13 | `β` 量纲口径 | `param-ranges-derived.ts` L291–L296（pending #3） | 未载 | **仅内存**（未定） |
| 14 | 情绪衰减速率（A／正性／负性／悲伤／距离 5 档） | `param-ranges-derived.ts` L127–L186 | 区间（照录提案，团队构造） | 有留档可读 |
| 15 | 焦虑对衰减的调制 `m_anx` | `param-ranges-derived.ts` L187–L198 | 区间 `0.5–1.5`（乘性分支，另一分支 0–1 未裁） | 有留档可读；分支选择**未定** |
| 16 | 天气对衰减 `m_world` | `param-ranges-derived.ts` L199–L210 | 区间 `0.5–1` | 有留档可读 |
| 17 | 时间感知 ×4 | `param-ranges.ts` L122–L157 | 区间 `0.5–1.5`（团队构造） | 已接口暴露（radar） |
| 18 | 依恋速率 #22–24 | `param-ranges.ts` L95–L121 | 区间 `0.02–0.05` | 已接口暴露（radar） |
| 19 | 感情回归 `r_aff`、时标比 | `param-ranges-derived.ts` L79–L102 | 区间 `[0.0014,0.006] 1/h`／比 `28–720` | 有留档可读 |
| 20 | 情绪时标 `τ_emo` | `param-ranges-derived.ts` L55–L66 | 区间 `[0.9, 6] 小时` | 有留档可读 |
| 21 | 运行时情绪当前值 | `app/src/adapters/file-inputs.ts` L139–L152（`readStateFile`；原样句「`emotion` 可选(**注入无效**,组装器会排除它)」） | 只在快照件里、且**不入注入** | **仅内存**（服务进程内无快照通道） |

## 3 记忆层

| # | 量 | 在哪 | 档 |
|---|---|---|---|
| 22 | 遗忘曲线 4 个实测点 | 资产 `记忆系统.md` L307–L312（20 分钟 ~58%／1 小时 44.2%／1 天 33.7%／1 周 25%） | 有留档可读（资产） |
| 23 | 遗忘速度 `dF/dt` | `param-ranges-derived.ts` L103–L114 | 区间 `[0.098, 22.2] 百分点/小时` ＋导出处 | 有留档可读 |
| 24 | 遗忘跨度 `mem_oblivion_span` | `param-ranges-derived.ts` L115–L126 | 区间 `1–7 天`（推导读数 2.12 天落在内） | 有留档可读 |
| 25 | 遗忘度阈值 70 | 资产 `记忆系统.md` L320 | 点值已载；刻度待认（pending #4 L297–L302） | 有留档可读；刻度**未定** |
| 26 | 巩固三级门槛 20／60／100 | 资产 `记忆系统.md` L369–L375；代码 `param-ranges-derived.ts` L247–L258（`pointLike: true`） | 有留档可读 |
| 27 | 巩固触发（情感强度 ≥8／连续 ≥3 轮／`//记住`） | 资产 `记忆系统.md` L365–L367；代码 `param-ranges-derived.ts` L259–L270（**只到团队件转引**） | 有留档可读 |
| 28 | 竞争抑制 `k`（top 2k，前 k 强化／后 k 减半） | 资产 `记忆系统.md` L322–L331（L326–L331 代码块）；候选数区间 `param-ranges-derived.ts` L235–L246 | 有留档可读；**k 本身未落地＝仅内存** |
| 29 | 记忆条数／激活度 | `app/src/core/memory/library.ts` L33 `memoryCount`／L79 `activationOf` | 已接口暴露（`GET /self/memory`，`ui-api-self.ts` L37／L64） |

## 4 世界层
| # | 量 | 在哪 | 档 |
|---|---|---|---|
| 30 | 自然／人文两维枚举（4×4） | 代码 `app/src/core/world/world.ts` L24／L27／L30／L33；资产 `世界标签库.md` §一／§二 | 已接口暴露（`GET /init/world`；`ui-api.ts` L118） |
| 31 | 七种天气与静态概率 | 资产 `世界系统.md` L450–L460（晴 35%／多云 25%／雨 15%／雾 10%／雪 5%／风暴 5%／阴 5%） | **只在资产**：代码 `weather.ts` L10 原样句「**权重数值＝世界预设库内容 ⇒ 已挂起**」，`selectWeather` 权重**一律由调用方传入**、无内置默认 |
| 32 | PRNG 转移式 | 资产 `世界系统.md` L411–L412（`段时长(k) = 1 + floor( PRNG(全局种子, k, "dur") * 6 )`／`段天气(k) = 加权抽取( PRNG(全局种子, k, "wx"), 段天气(k-1) )`） | **部分进代码**：`app/src/core/world/prng.ts` L11 FNV-1a／L35 `createPrng`（确定性流已在）；**1–6 小时段时长与马尔可夫转移未实现**（`world.ts` L57 逐 tick 独立抽取） |
| 33 | 世界窗口产出（天气序列／事件／modelCallCount） | `app/src/core/world/world.ts` L50–L86 | 有留档可读（`runWorld` 产出为纯函数记录） |

## 5 每轮对话过程
| # | 量 | 在哪 | 档 |
|---|---|---|---|
| 34 | prompt（约束＋句子） | 留档 `app/data/turn-local-*.json` 键 `prompt.constraint`／`prompt.sentence`；写入 `app/src/cli/turn-local.ts` L186–L197 | 有留档可读（CLI 路径，共 107 个 `turn-local-*` 件） |
| 35 | 原始应答 `rawResponse` | 同上键 `rawResponse`（L197） | 有留档可读 |
| 36 | usage `{inputTokens, outputTokens}` | 同上键 `usage`（L184 取 `takeUsage()`、L197 落盘） | 有留档可读 |
| 37 | 一轮注入内容 | 服务路径只在应答里回 **keys**：`app/src/adapters/ui-api.ts` L327 `injectionKeys: Object.keys(result.injection…)` | **仅内存**（服务路径不落 prompt／应答／usage） |

## 6 呈现面与插件（现有只读面）
| # | 面 | 落点 | 能拿到什么 | 档 |
|---|---|---|---|---|
| 38 | `GET /present/self` | `app/src/core/shell/presentation.ts` L24 `presentExpression`（表达六维 items）＋L33 `presentedLabels`＋`app/src/core/shell/trace.ts` L70 `traceReadings`（痕迹「用过@…现在还在／没了」）；清单 `ui-api.ts` L108–L110 | 表达六维＋痕迹账 | 已接口暴露 |
| 39 | `GET /plugins` | `app/src/core/plugin/host.ts` L180 `listMounted`（id／layer／enabled）＋L132 `MountedPlugin`；清单 `ui-api.ts` L111–L112 | 已挂载插件表 | 已接口暴露 |
| 40 | `GET /state/self` | `app/src/adapters/file-inputs.ts` L143 `readStateFile`；`ui-api.ts` L113 | 快照件里的 expression／emotion | 已接口暴露（**只在快照件存在时**） |
| 41 | `GET /init/radar` | `ui-api.ts` L115–L116 → `param-ranges.ts` L52 ＋ `attachment.ts` L34 | 六组分区＋区间（**不给内部数值**，`ui-api.ts` L121） | 已接口暴露 |
| 42 | `GET /self/*`（diary／memory／relation） | `app/src/adapters/ui-api-self.ts` L3／L36–L38／L45／L64／L91 | 日记摘要／记忆条数＋激活度／关系阶段（数值未定 ⇒ 如实「判不了」） | 已接口暴露 |

## 7 口径与缺口
- **数**：本单共盘出 **42 项可看量**；档位分布＝已接口暴露 13／有留档可读 17／仅内存 12（**其中 9 项属未定或未落地、3 项属服务路径无留档**）。
- **缺口四面**（建议，非裁定）：动力学常数（`β`／`k`／`r`）／记忆 `k`／天气权重与转移式／服务路径每轮留档。
- **本单不做**：不给点值、不代裁未定项、不改任何代码或资料。
