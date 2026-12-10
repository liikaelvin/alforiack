/**
 * adapters/ui-api-debug-dict.ts —— **开发者调试页的「每项一句话」字典**（`impl-debug`；只读常量，无路由、无写入口）
 *
 * 来源＝`app/reports/task-debug-design.md` §2 的说明文本 ＋ `app/reports/task-debug-inventory.md` 的盘点行号。
 * **本文件不发明数值**：区间／点数一律照抄设计文档与代码现值的写法，缺就写「未载／未定」。
 * 结构＝`[key, label, note（给开发者看的一句话）, source（文件＋行号）, readOnly]`。
 */

/** 一项：`[键, 显示名, 说明, 出处, 是否只读]`（每项都带出处，页面原样呈现）。 */
export type DebugDictEntry = readonly [key: string, label: string, note: string, source: string, readOnly: boolean];

/** 出处前缀（页面行尾统一渲染）。 */
export const OUT = (file: string, lines: string): string => `${file} ${lines}`;

/** **L1 概览**：她此刻（`GET /present/self`／`/state/self`／`/plugins`／`/init/world`／`/self/relation`／`/init/radar`）。 */
export const OVERVIEW_DICT: readonly DebugDictEntry[] = [
  ['expression', '表达六维（expression）', '她此刻的**外在表达**——注入**有效**的那块，六维缺一不可；刻度 0–1（无载单位 ⇒ 写「刻度」不写秒）', OUT('app/src/adapters/file-inputs.ts', 'L139–L141 契约句；L143 函数（原写 L138＝JSDoc 首行，已订正）'), true],
  ['labels', '表达断面标签（labels）', '表达断面的**可读标签**（由六维现算，不是另存值）', OUT('app/src/core/shell/presentation.ts', 'L33（design L28）'), true],
  ['trace', '痕迹台账（trace）', '「用过 @… 现在还在／没了」——读痕迹台账', OUT('app/src/core/shell/trace.ts', 'L70（design L28）'), true],
  ['installed', '装了什么（installed）', '已挂载插件：名＋是否启用（不展示插件内部细节）', OUT('app/src/core/plugin/host.ts', 'L180（design L28）'), true],
  ['env_nature', '世界·自然分量（env_nature）', '世界两维的自然侧；**只承载、不参与任何计算**（不进编译输入、不改指纹）', OUT('app/src/adapters/ui-api-world.ts', 'L45／L8（design L28）'), true],
  ['env_civ', '世界·人文分量（env_civ）', '世界两维的人文侧；同上——**只承载**。读不到 ⇒ 如实 `stored:false`，不发明值', OUT('app/src/adapters/ui-api-world.ts', 'L45（design L28）'), true],
  ['currentStage', '关系阶段（currentStage）', '关系阶段（`ratchetStage`）；**未定** ⇒ 写 `status=undetermined`＋`reason`＋`gap`（**不得把未定读成 0**）', OUT('app/src/core/numeric/structure.ts', 'L52 ratchetStage（原指 eight-steps.ts L167＝stub `5: (state) => {`，已订正）'), true],
];

/** **L2 · 参数三桶**（区间／带、缺口、枚举；`GET /init/radar`／`/init/world`）。 */
export const PARAM_DICT: readonly DebugDictEntry[] = [
  ['bands', 'band 桶（PARAM_RANGE_BANDS）', '**区间／带**（不是点值；开闭未载 ⇒ 照原样写、不解释）', OUT('app/src/core/compile/param-ranges.ts', 'L52–L158（design L24）'), true],
  ['gaps', 'gap 桶（PARAM_RANGE_GAPS）', '**「不给数」**的项：只登记触发条件，无数值', OUT('app/src/core/compile/param-ranges.ts', 'L161–L180（inv §1 #2）'), true],
  ['enums', 'enum 桶（PARAM_RANGE_ENUMS）', '**枚举**项：取值是名单不是数', OUT('app/src/core/compile/param-ranges.ts', 'L208–L223（inv §1 #3）'), true],
  ['total', '三桶合计（PARAM_RANGE_TOTAL）', '区间＋缺口＋枚举＝参数表项数（计数口径，不是数值）', OUT('app/src/core/compile/param-ranges.ts', 'L229–L234（inv §1 #4）'), true],
  ['basisKind', '依据三型（basisKind）', '`documented-direction`（文档只给方向）／`external-norm-band`（外部规范带）／`team-constructed`（团队构造 · 文档未载）', OUT('app/src/core/compile/param-ranges.ts', 'L22（design L29）'), true],
];

/** **L2 · 情绪十维**（静息值区间；当前值＝`emotion` 键，**不进注入**）。 */
export const EMOTION_DICT: readonly DebugDictEntry[] = [
  ['resting', '十维静息值（emo_* #10–19）', '情绪十维各自的**静息值区间**（刻度 0–1；区间不是点值）', OUT('app/src/core/compile/param-ranges.ts', 'L85–L94（inv #8）'), true],
  ['decay', '十维衰减速率（r）', '**调快 ⇒ 情绪回落快、长情绪更难维持**；形状已载、**逐维点值未落地 ⇒ 仅内存**', OUT('app/src/core/compile/param-ranges-derived.ts', 'L67–L78／参数清单 L236（design L34）'), true],
  ['emotion', '情绪十维当前值（emotion）', '喜悦/悲伤/愤怒/恐惧/惊讶/厌恶/接纳/舒缓/趋近/疏离之一（〔R05〕v4 口径：旧的「期待」已摘除、「舒缓」已入列）；**强度刻度 0–1**、**不参与注入**（组装器会排除它）', OUT('app/src/adapters/file-inputs.ts', 'L138–L145（design L29）'), true],
  ['emotionSource', '当前值的来路', '只在**状态快照件**里；服务进程内无快照通道 ⇒ 无件时如实「读不到」', OUT('app/src/adapters/ui-api.ts', 'L176（inv #21）'), true],
];

/** **L2 · 记忆曲线**（激活值／半衰期／检索阈值；`GET /self/memory`）。 */
export const MEMORY_DICT: readonly DebugDictEntry[] = [
  ['activationNow', '当前激活值（activationNow）', '该条**当前激活值**：按 `halfLifeHours` 半衰期衰减 ＋ `useCount × usageBoost`；**无单位（无量纲）**', OUT('app/src/core/memory/library.ts', 'L79（design L29）'), true],
  ['halfLifeHours', '半衰期（halfLifeHours）', '遗忘曲线**半衰期**｜单位＝小时｜**半衰期调大 ⇒ 记忆衰减慢、旧条目更易被召回**；数值未载 ⇒ 走夹具／调用方传入', OUT('app/src/core/memory/activation.ts', 'L13–L14／L20–L22（原写 compile/activation.ts（该路径不存在），已订正）'), true],
  ['retrievalThreshold', '检索阈值（retrievalThreshold）', '**激活值大于它才会被召回**（阈值不是点数）', OUT('app/src/core/memory/library.ts', 'L86 比较行（原写 L41–L48＝writeMemory 入参／字段，已订正）'), true],
  ['thresholdKind', '阈值口径（thresholdKind）', '阈值是**哪一类**（口径名，不是数值）', OUT('app/src/core/memory/library.ts', 'L20 常量（原写 L33＝`inputs: {`，已订正）'), true],
  ['curve', '遗忘曲线实测点', '盘上测得 4 点（20 分钟 ~58%／1 小时 44.2%／1 天 33.7%／1 周 25%）——**资产读数，非本页计算**', OUT('记忆系统.md', 'L307–L312（inv #22）'), true],
];

/** **L2 · 世界两维与转移**（两维枚举、天气权重、PRNG 转移式）。 */
export const WORLD_DICT: readonly DebugDictEntry[] = [
  ['dims', '自然／人文两维枚举', '两维各 4 类、**强制必选、无默认值**（无兜底、不随机、不填空）', OUT('app/src/core/world/world.ts', 'L24／L27／L30／L33（inv #30）'), true],
  ['weather', '七种天气与静态概率', '晴天 35% 等**只在资产**；代码口径＝「权重数值＝世界预设库内容 ⇒ 已挂起」，`selectWeather` 权重一律由调用方传入、无内置默认', OUT('app/src/core/world/weather.ts', 'L10（inv #31）'), true],
  ['transition', 'PRNG 转移式', 'FNV-1a（L11）／`createPrng`（L35）确定性流已在；**1–6 小时段时长与马尔可夫转移未实现**（现 `world.ts` L57：每格独立抽取）', OUT('app/src/core/world/prng.ts', 'L11／L35；world.ts L57（inv #32）'), true],
];

/** **L3 记录·事件日志**：时间戳／入口／模型／时长／原始应答／成败（**只读**，不进任何计算）。 */
export const RECORD_EVENT_DICT: readonly DebugDictEntry[] = [
  ['timestamp', '时刻（timestamp）', '这一轮**落盘时的时刻字符串**（**原样**抄盘上值，不解析、不换算时区）', OUT('app/data/turn-local-stub-*.json', '键 timestamp（本批实读）'), true],
  ['endpoint', '模型入口（endpoint）', '这一轮**发往哪个远端入口**；盘上是 `null` ⇒ 写「未载」，**不发明地址**', OUT('app/data/local-model-call-record.json', '键 endpoint'), true],
  ['model', '模型（model）', '这一轮用的模型标识（**原样字符串**）；`stub` ⇒ 就是桩，不是真模型', OUT('app/data/turn-local-stub-*.json', '键 model'), true],
  ['modelKind', '模型类别（modelKind）', '这一轮的模型**类别**（`stub`＝桩／其余照盘上原样）；**决定这条记录算不算真模型取证**', OUT('app/data/turn-local-stub-*.json', '键 modelKind'), true],
  ['latencyMs', '时长（latencyMs）', '从发起到收讫的**毫秒**数｜单位＝毫秒（键名自带；本页**不重算**）', OUT('app/data/local-model-call-record.json', '键 latencyMs'), true],
  ['rawResponse', '原始应答（rawResponse）', '模型**原样应答文本**（本页按上限截断显示 ⇒ 截断处已注明；**不改写、不摘要**）', OUT('app/data/turn-local-stub-*.json', '键 rawResponse'), true],
  ['ok', '成败（ok／failureReason）', '这一轮成功与否；失败必带 `failureReason` ⇒ **失败不静默**', OUT('app/data/local-model-call-record.json', '键 ok／failureReason'), true],
];

/** **L3 记录·参数快照**：这一轮**实际用了什么**（指纹——只证明「是这一份」，不证明内容对）。 */
export const RECORD_USAGE_DICT: readonly DebugDictEntry[] = [
  ['promptSha256', '提示词指纹（promptSha256）', '提示词文件内容的 **sha256**（**只做同一性比对**，不是内容本身）', OUT('app/data/local-model-call-record.json', '键 promptSha256'), true],
  ['systemSha256', '系统文本指纹（systemSha256）', '**实际下传的** system 文本的 sha256 ⇒ 用于证明「注入的那块没被改」', OUT('app/data/local-model-call-record.json', '键 systemSha256'), true],
  ['injectionFormVersion', '注入形状版本（injectionFormVersion）', '注入**形状**的版本名（形状 ≠ 取值；取值区间见 L2「参数三桶」）', OUT('app/data/local-model-call-record.json', '键 injectionFormVersion'), true],
  ['usage', '用量（usage）', '本轮 **token** 用量｜单位＝token｜盘上为 `null` ⇒ 写「未载」，**不填 0**（`useCount` 是**用的次数**，不是 token）', OUT('app/data/turn-local-stub-*.json', '键 usage（design L31）'), true],
  ['prompt', '实际请求（prompt）', '这一轮**实际下传**的那一小块（原样 JSON ＋ 键数）；**不展开、不摘要**', OUT('app/data/turn-local-stub-*.json', '键 prompt（design L31）'), true],
  ['parametersJson', '参数表（parameters.json）', '参数快照的**代码侧来源**：29 项参数表；本层只呈现**盘上记录里的字段**，不重算参数', OUT('app/data/parameters.json', 'L5 起（parameters 数组）'), true],
];

/** **L3 记录·可追溯 id**：能从「这一轮」追到**哪份盘上文件／哪一轮**。 */
export const RECORD_TRACE_DICT: readonly DebugDictEntry[] = [
  ['recordId', '记录 id（文件名）', '可追溯 id ＝**盘上文件名**（含 `timestamp`，逐轮唯一）；**本页不另造 id**', OUT('app/data/turn-local-stub-*.json', '文件名'), true],
  ['turnIndex', '轮次序（列表第几条）', '本页按**文件名倒序**（时间倒序；design §2 L3 口径）列出的**第几条**；1＝最新', OUT('app/reports/task-debug-design.md', 'L25（时间倒序列表）'), true],
  ['producedBy', '产出者（producedBy）', '写出这条记录的**程序与源文件**（便于追「谁写的」）', OUT('app/data/local-model-call-record.json', '键 producedBy'), true],
  ['schemaNote', '结构说明（structureNote）', '记录自带的一句结构说明（**原样**呈现；本页不给它加解释）', OUT('app/data/turn-local-stub-*.json', '键 structureNote'), true],
  ['sourcePath', '来源路径（本页实读）', '这条记录是**从哪个盘上路径读来的**（本页记录**读什么就写什么**）', OUT('app/src/adapters/ui-api-debug-records.ts', 'L63 collectRecordsFromDisk'), true],
];

/** **L3 记录层的边界句**（读不到 ⇒ 照此写；**不发明记录、不补字段**）。 */
export const RECORD_BOUNDARY_NOTE =
  '本层**只读**：**没有查询入口**（本批未新增 `GET /debug/turns`：`app/src/adapters/ui-api-all.ts` 挂钩点不在本单写域）⇒ 只读**盘上已有原始记录文件**。' +
  '**每轮落盘**由既有写入口 `POST /turn` 承担（design §4 第 2 批：挂在**既有写入口内**），**本层不写、不加写入口**；' +
  '盘上没有记录文件 ⇒ 如实写「未落盘 ⇒ 读不到」，**不发明一条示例记录**（design §4 第 2 批／§6 待裁定「落盘路径与保留条数」）。';

/** **L3 记录层的来源口径**（供页头与机检原样引用）。 */
export const RECORD_SOURCE_NOTE = '来源＝**盘上原始记录文件**（只追加、落盘写法照 `app/src/adapters/record-file.ts` L11–L15 原样写出，**不改写、不规范化**）。';

/** 概览／模块段落标题（页面导航锚）。 */
export const PAGE_TITLE = '开发者调试页 · 第一批＋第二批（概览／模块／原始记录；只读）';

/** **L3 记录层导航锚**（页内跳转用；本层不新开接口）。 */
export const RECORD_NAV_ANCHORS: readonly string[] = ['rec-event-1', 'rec-snapshot-1', 'rec-trace-1'];

/**
 * **未见211·调试页 三条**（`miss-debug`；**三条只读面：只登记引用校准，不取值、不下结论**）。
 * 出处指向的必须是**原句所在行**；每条「本机读数」＝**该行原样文本**；对错判定留给核验方。
 */
export const MISSDEBUG_DICT: readonly DebugDictEntry[] = [
  ['modelError', '①·模型与行号引用校准（本单实读 4 条）', '调试页出处列**逐个对行**：列出「键｜原报引用｜该行原样文本｜本单订正为」四栏；**本页只呈报，不判对错**（判对错是核验方的事）', OUT('app/src/adapters/ui-api-debug-dict.ts', 'L17／L23／L46／L47 订正前原句（本单实读）'), true],
  ['fieldError', '②·字段口径的路径引用（原报路径不存在）', '原把记忆半衰期的路径引用写成 `app/src/core/compile/activation.ts` ⇒ 按此路径**读不到文件**；本页据实写出原报路径与实读路径，**不改口径、不补数值**', OUT('app/src/core/memory/activation.ts', 'L13–L14／L20–L22（本单实读；原报路径不存在）'), true],
  ['routeError', '③·字段摊平表的键序与位点', '记录层摊平函数 `recordFields` 把盘上键摊成 18 项；`prompt` 一项落在**第 12 项**（不是字典里的第 5 项）；**本页只呈报位点与来源，不重排、不改写**', OUT('app/src/adapters/ui-api-debug-records.ts', 'L88 函数／L106 prompt 一项（本单实读）'), true],
];
