/* model-map-data.js —— 可点模型地图数据件。数据只来自 app/reports/chain-1..7，逐项带出处行号；无副作用、无 import/require。
   status: ok=式子+值齐 / warn=有式无值 / bad=无式子或未载 / gone=已删概念。 */
window.MODEL_MAP = {
segments:[
{key:"emotion",label:"① 刺激 → 评价 → 情绪十维",nodes:[
  {id:"stim",label:"刺激",sub:"用户消息",status:"ok",detail:"全系统唯一需要模型判定的状态输入（变量定义.md:36；chain-6 步1）"},
  {id:"appr",label:"评价六维 appr_",sub:"−1~+1 与 0~1 混用",status:"warn",detail:"偏差修正式在、36 个权重无值（参数清单.md:650；chain-6 步3）"},
  {id:"emo8",label:"情绪八维（前四对）",sub:"0~1",status:"bad",detail:"生产式未载，只有必要条件表（变量定义.md:304/306；chain-1 #2）"},
  {id:"impact",label:"冲击判定",sub:"某维 ≥ θ",status:"warn",detail:"θ 两套：文档 0.9 vs 批准 0.6/0.35（参数清单.md:216；chain-6 步5）"},
  {id:"emoVal",label:"净值/矛盾度 (P,N)",sub:"效价 −1~+1",status:"warn",detail:"式子有、P/N 权重与归一算子无值（派生量与动力学.md:90-91；参数清单.md:121）"},
  {id:"emo10",label:"情绪十维现值",sub:"0~1",status:"warn",detail:"更新式有、s 与冲击幅度无值；衰减率 r 有值（量化层设计.md:70；chain-6 步7-8）"},
  {id:"rest",label:"静息基线",sub:"10 个数",status:"warn",detail:"闭包项 #7，哪些维非 0 未载（参数清单.md:110；chain-1 边界表）"}
],edges:[
  {from:"stim",to:"appr",label:"模型判定",formula:"无算术式；偏差修正式 bias_d=Σ(aff−基础值)×w",status:"warn"},
  {from:"appr",to:"emo8",label:"生产式",formula:"未载",status:"bad"},
  {from:"emo8",to:"impact",label:"触发",formula:"某维 ≥ θ",status:"warn"},
  {from:"impact",to:"emo10",label:"位移＋更新",formula:"g(d)=1/(1+β·d)；Δ=s·k·g(d)+冲击(封顶C)−d·r",status:"warn"},
  {from:"emo10",to:"emoVal",label:"合成",formula:"P=Σ(正向×w)；N=Σ(负向×w)；valence=P−N",status:"warn"},
  {from:"emo10",to:"rest",label:"衰减",formula:"d·r，按 Δt 连续退",status:"warn"}
]},
{key:"affect",label:"② 窗口统计 → 感情六维 → 表达",nodes:[
  {id:"win",label:"窗口五量 win_",sub:"mean/freq/trend/peak/recovery",status:"warn",detail:"五式在（window-stats.ts）但 level 无值⇒整体上抛、五量全灭（window-stats.ts:102/227；参数清单.md:172）"},
  {id:"drift",label:"八条漂移规则",sub:"direction ±1",status:"warn",detail:"规则在、判定线 high/low 无值⇒一条也判不出（window-drift.ts:162/167；turn.ts:132-135）"},
  {id:"aff6",label:"感情六维",sub:"−1~+1 与 0~1 混用",status:"bad",detail:"点值式 vs 方向式两套形态未裁定、量纲不符（感情更新机制.md:244；chain-2 B6）"},
  {id:"expr",label:"表达六维",sub:"句长/动作密度/比喻温度/自我暴露/主动/称呼",status:"bad",detail:"无任何算式，只有键名表与渲染（expression.ts:37-49/69-73；chain-2 B7）"}
],edges:[
  {from:"win",to:"drift",label:"判定",formula:"win_* 与 high/low 比对",status:"warn"},
  {from:"win",to:"aff6",label:"方向合成",formula:"八条规则 → effects(±1)",status:"warn"},
  {from:"drift",to:"aff6",label:"幅度",formula:"偏移量=(窗口统计值−当前感情值)×系数(0.03)",status:"bad"},
  {from:"aff6",to:"expr",label:"驱动",formula:"未载（只有定性 ↑↓ 表）",status:"bad"}
]},
{key:"world",label:"③ 种子 → 天气 → 世界两维 → 感知",nodes:[
  {id:"seed",label:"全局种子 #65",sub:"一个整数",status:"warn",detail:"PRNG 全链的起手整数无值（参数清单.md:330；chain-3 B1）"},
  {id:"dur",label:"段时长(k)",sub:"1~6 小时",status:"ok",detail:"全库唯一「式子＋参数齐」的一步（世界系统.md:411；参数清单.md:328 #63）"},
  {id:"wx",label:"段天气(k)",sub:"7 类枚举名",status:"warn",detail:"马尔可夫式在、7×7 转移矩阵无值（世界系统.md:412；参数清单.md:327）"},
  {id:"nature",label:"env_nature（自然）",sub:"枚举 4 值",status:"bad",detail:"climate 七维权重向量「具体描述还未写」（世界预设库.md:58/148/152；chain-3 B4）"},
  {id:"civ",label:"env_civ（人文）",sub:"枚举 4 值",status:"bad",detail:"rooms/threshold/fixtures 同样未写（世界预设库.md:110/148；chain-3 B5）"},
  {id:"envDesc",label:"percept_env（环境描述）",sub:"一段可读文本",status:"bad",detail:"拼接式全库未载，只有「7×8=56 适合模板化」（世界系统.md:501；chain-3 B6）"},
  {id:"modul",label:"percept_modulation",sub:"落点 A–E 偏移量",status:"bad",detail:"只有 ↑↓ 方向、无幅度无界（世界系统.md:177-199；chain-3 B7）"},
  {id:"twodim",label:"世界两维 → 计算链",sub:"接线",status:"bad",detail:"代码明写「不把世界接进任何计算链」（compile/world.ts:19-20；chain-3 B8）"}
],edges:[
  {from:"seed",to:"dur",label:"段时长",formula:"1+floor(PRNG(全局种子,k,\"dur\")*6)",status:"ok"},
  {from:"seed",to:"wx",label:"段天气",formula:"加权抽取(PRNG(种子,k,\"wx\"), 段天气(k−1))",status:"warn"},
  {from:"nature",to:"wx",label:"权重向量",formula:"climate 七维权重 → 天气状态机",status:"bad"},
  {from:"civ",to:"modul",label:"取字段",formula:"rooms/threshold/threshold_fixtures/events_civ",status:"bad"},
  {from:"wx",to:"envDesc",label:"模板化",formula:"未载",status:"bad"},
  {from:"wx",to:"modul",label:"调制",formula:"晴→正向敏感度↑（幅度未载）",status:"bad"},
  {from:"twodim",to:"modul",label:"接线",formula:"资产说接、代码说不接",status:"bad"}
]},
{key:"timemem",label:"④ Δt → 衰减/巩固；记忆写入 → 检索 → 重算",nodes:[
  {id:"dt",label:"Δt",sub:"秒，>0",status:"ok",detail:"Δt=t_now−t_last 有定义式（刺激与接口.md:1035；chain-4 §一）"},
  {id:"tick",label:"时基 tick",sub:"刻度",status:"gone",detail:"已删概念：定长未载、仅剩刻度关系（刺激与接口.md:1037；chain-4 断点①）"},
  {id:"obliv",label:"遗忘度 mem_oblivion",sub:"0~100",status:"bad",detail:"无式子，只有艾宾浩斯表且表给的是保留率（记忆系统.md:318/307-312；chain-4 断点②）"},
  {id:"act",label:"激活值 B_i",sub:"对数域",status:"warn",detail:"式子有、衰减参数 d 无值（记忆系统.md:253；参数清单.md:274）"},
  {id:"prob",label:"检索概率 P(A)",sub:"(0,1)",status:"warn",detail:"式子有、τ 无值与 s 仅方向（记忆系统.md:269；参数清单.md:275-276）"},
  {id:"memtable",label:"核心记忆表 ≤5 条",sub:"29 维偏移",status:"warn",detail:"条数有值、单条偏量级未定（参数清单.md:283/298；chain-4 断点⑨）"},
  {id:"growth",label:"成长值 ⚙",sub:"Σ偏移",status:"warn",detail:"求和式有、整体封顶 #92 与滤镜 #90 无值（参数清单.md:299-302；chain-4 断点⑨⑩）"}
],edges:[
  {from:"dt",to:"tick",label:"刻度换算",formula:"未载（tick 定长）",status:"bad"},
  {from:"tick",to:"obliv",label:"艾宾浩斯",formula:"未载（速率↔真实时间换算）",status:"bad"},
  {from:"dt",to:"act",label:"激活",formula:"B_i = ln( Σ t_j^(-d) )",status:"warn"},
  {from:"act",to:"prob",label:"检索",formula:"P(A) = 1 / (1 + e^((τ−A_i)/s))",status:"warn"},
  {from:"prob",to:"memtable",label:"分数更新",formula:"只有检索改分数（§12.2 断言不存）",status:"bad"},
  {from:"memtable",to:"growth",label:"重算",formula:"成长值 = 各条偏移之和",status:"warn"}
]}
],
breakpoints:[
 {seg:"emotion",what:"评价六维→情绪八维无生产式（原引 变量定义.md:305 为空行，chain-7 校正到 :304/:306）",type:"无式子",where:"变量定义.md:304/306；chain-1 #2"},{seg:"emotion",what:"情绪层 d 口径未载，且与感情层「当前值−基础值」冲突（定义自相矛盾）",type:"未载",where:"派生量与动力学.md:610/632"},
 {seg:"emotion",what:"#11 P/N 权重与归一算子未载",type:"未载",where:"参数清单.md:121；chain-1 #5"},{seg:"emotion",what:"情绪段硬约束清单未载（只有「禁止某些组合」这一类型）",type:"未载",where:"量化层设计.md:429；chain-1 #6"},
 {seg:"affect",what:"win_freq 的「某水平」无值 ⇒ 五量全断（原判：无值·阻断）",type:"缺值",where:"window-stats.ts:102/227；参数清单.md:172"},{seg:"affect",what:"trendEpsilon 未载且下游无消费者（原判：无值）",type:"缺值",where:"window-stats.ts:118"},
 {seg:"affect",what:"win_recovery 需 α（低位判据）与 W（峰后轮数），二者待定（原判：无值）",type:"缺值",where:"window-stats.ts:151/154；参数清单.md §二#33"},{seg:"affect",what:"判定线 WindowLevels.high/low 无值 ⇒ 八条规则一条也判不出（原判：无值·阻断）",type:"缺值",where:"turn.ts:132-135；window-drift.ts:162/167"},
 {seg:"affect",what:"规则 6/8 条件同构 ⇒ aff_longing 同时↑↓ 净 0；「持续/长期」无量（原判：定义自相矛盾）",type:"未载",where:"window-drift.ts:121-139；chain-2 B5"},{seg:"affect",what:"点值式（相减×系数）与实现方向式 ±1 两套形态未裁定、量纲不符（原判：量纲不符·阻断）",type:"未载",where:"感情更新机制.md:244；变量列表.md:101-103"},
 {seg:"affect",what:"感情六维→表达六维无任何算式，链断头（原判：无式子·阻断）",type:"无式子",where:"expression.ts:37-49/69-73；chain-2 B7"},{seg:"world",what:"全局种子 #65 无值，PRNG 全链缺起手整数（原判：无值）",type:"缺值",where:"参数清单.md:330；chain-3 B1"},
 {seg:"world",what:"天气转移概率矩阵 #62（7×7）无值，马尔可夫式拿不到权重（原判：无值）",type:"缺值",where:"参数清单.md:327；世界系统.md:412"},{seg:"world",what:"马尔可夫式 vs §5.2 静态表，代码每格独立抽取（原判：定义自相矛盾＋未实现）",type:"未载",where:"世界系统.md:412/453-461；ui-api-debug-dict.ts:56"},
 {seg:"world",what:"climate 七维权重向量未写 ⇒ 天气抽取无权重可抽（原判：无值）",type:"缺值",where:"世界预设库.md:58/148/152；chain-3 B4"},{seg:"world",what:"env_civ 的 rooms/threshold/fixtures 未写（原判：无值）",type:"缺值",where:"世界预设库.md:110/148/152；chain-3 B5"},
 {seg:"world",what:"percept_env 拼接式全库未载，只有 7×8=56 之说（原判：无式子）",type:"无式子",where:"世界系统.md:501；chain-3 B6"},{seg:"world",what:"枚举名→评价/基线/衰减/阈值/表达的偏移，无幅度、无界（原判：量纲不符）",type:"无式子",where:"世界系统.md:177-199；变量列表.md:224"},
 {seg:"world",what:"资产接线（natural→天气状态机）vs 代码「不参与任何计算」（原判：接口矛盾）",type:"无式子",where:"compile/world.ts:19-20；世界预设库.md:58"},{seg:"timemem",what:"tick 定长未载，只有刻度关系（Δt→tick）",type:"未载",where:"刺激与接口.md:1037；chain-4 断点①"},
 {seg:"timemem",what:"遗忘度速率↔真实时间换算整段未载，且表给的是保留率",type:"未载",where:"记忆系统.md:318/307-312；chain-4 断点②"},{seg:"timemem",what:"B_i 里 t_j 的单位未定",type:"未载",where:"记忆系统.md:253/256；chain-4 断点③"},
 {seg:"timemem",what:"A_i 与 τ 是否同轴未载",type:"未载",where:"记忆系统.md:269/272；chain-4 断点④"},{seg:"timemem",what:"检索 → 遗忘度下降量无式子（无幅度、无系数）",type:"未载",where:"记忆系统.md:337；chain-4 断点⑤"},
 {seg:"timemem",what:"初始激活值无算子（记忆写入那步）",type:"无式子",where:"记忆系统.md:507；chain-4 断点⑥"},{seg:"timemem",what:"§12.2 断言不存，「只有检索改分数」无落点",type:"未载",where:"刺激与接口.md:761/772；记忆系统.md:704"},
 {seg:"timemem",what:"睡眠巩固的「长时间」无区间、无阈值",type:"缺值",where:"记忆系统.md:383；chain-4 断点⑧"},{seg:"timemem",what:"成长值整体封顶 #92 无值",type:"缺值",where:"参数清单.md:302；chain-4 断点⑨"},
 {seg:"timemem",what:"「基础值 经 成长值 变换」的滤镜函数 #90 未定（原判：无式子）",type:"无式子",where:"参数清单.md:300；chain-4 断点⑩"},{seg:"timemem",what:"重算 tick 与成长值时标=年的双时钟口径未对账",type:"未载",where:"记忆系统.md:581/637；chain-4 断点⑪"}
],
closure:{must:27,closureInputs:50,missing:16,redundant:3,list:[
  "情绪静息值 ①（emo_ 十维之一，#7；初始化清单.md:316-325）","情绪静息值 ②（#7，同上）","情绪静息值 ③（#7，同上）","情绪静息值 ④（#7，同上）","情绪静息值 ⑤（#7，同上）","情绪静息值 ⑥（#7，同上）",
  "情绪静息值 ⑦（#7，同上）","情绪静息值 ⑧（#7，同上）","情绪静息值 ⑨（#7，同上）","情绪静息值 ⑩（#7，同上）","亲密感（aff_intimacy，#23；:307-312）","承诺感（aff_commitment，#24）",
  "信任（aff_trust，#25）","渴望（aff_longing，#26）","依恋焦虑（aff_attach_anx，#27）","依恋回避（aff_attach_avo，#28）","语气基线·句长（初始化清单.md:139）","语气基线·动作密度（同上）",
  "语气基线·比喻温度（同上）","语气基线·自我暴露（同上）","语气基线·主动度（同上）","语气基线·称呼（同上）","注意力缓存初值（cache_attention，:49/140）","世界游标缓存初值（cache_world_cursor，:50/141）",
  "上一轮十维状态（惯性残留，#9）","记忆库四类／自传体／关于用户（:42/95-99）","核心记忆表 ≤5 条（:182，#88）"
],note:"chain-5 §4「乙」另列 self_concept、世界锚点(k₀,h₀,w₀)、全局种子#65、env_nature/env_civ 取值共 4 项，本单按 chain-5 自报的 27 项口径未计入 list。"},
trace:{src:"app/reports/chain-6-trace.md（步表）",fields:["no","formula","sub","result","status"],steps:[
 [1,"无算术式","「你今天这件衣服显胖」","appr_ 六维由模型判（非算术步）","warn"],[2,"bias_d=Σ(aff_i−aff_i基础值)×w_{d,i}；appr'_d=clamp(appr_d+bias_d)","上一轮 aff_i=基础值","bias_d=0（唯一从输入侧真算出数的一步）","ok"],
 [3,"上式的 w（6×6＝36 元）","—","断：无值","bad"],[4,"评价→情绪前四对的生产式","—","断：无式子","bad"],
 [5,"某维 ≥ θ","θ：文档 0.9 vs 批准 0.6","断：自相矛盾（两套阈值）","bad"],[6,"g(d)=1/(1+β_emo·d)","β_emo=0.2；d=未载","断：d 无定义","bad"],
 [7,"Δ=s·k·g(d)+冲击(封顶C)−d·r","k=1.0；s 未载；冲击幅度无值","断：两处无值","bad"],[8,"衰减项 d·r","喜悦0.05／悲伤·恐惧·愤怒0.02／其余0.03","可算（唯一齐备项）","ok"],
 [9,"窗口＝轮侧∪时侧取较长","windowRounds/windowHours 值格未载","断：无值","bad"],[10,"win_mean＝Σ／有效样本数","仅依赖步 8-9","可算（若步 9 有值）","warn"],
 [11,"win_freq＝≥level 命中数／窗口轮数","level=未载","断：无值·阻断 ⇒ 五量全灭","bad"],[12,"win_trend＝首值 vs 末值，|Δ|≤ε","trendEpsilon=未载","断：无值（且无消费者）","bad"],
 [13,"win_peak＝max","仅依赖步 9-10","可算","warn"],[14,"win_recovery＝峰值∧峰后有样本∧末值≤α·peak∧峰后≤W","α、W=未载","断：无值","bad"],
 [15,"八条漂移规则：逐条 win_* high/low 判定","WindowLevels=未载","断：无值·阻断 ⇒ 一条也判不出","bad"],[16,"方向合成：命中的 effects 并入，direction=±1","规则 6 与规则 8 条件同构","断：净 0","bad"],
 [17,"偏移量＝(窗口统计值−当前感情值)×系数","系数=0.03；钳制界=未载","断：量纲＋无值","bad"],[18,"感情六维→表达六维","expression.ts 74 行只有键名表","断：无式子·断头","bad"],
 [19,"表达六维→她开口（渲染拼串）","需步 18 的值","断：输入不存在","bad"]
]}};
