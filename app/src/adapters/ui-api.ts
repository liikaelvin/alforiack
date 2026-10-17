/**
 * adapters/ui-api.ts —— **UI 接口面（只转发）**（`task-107`）
 *
 * ## 定位（照 `task-107` 第 4 条）
 * 本文件**不实现任何业务规则**：每条路由**只把请求转到盘上已有的函数／常量**，
 * 并在 `LANDS_ON` 里写明**落到哪（文件＋行号）**（供机检 ④ 逐条核）。
 *
 * ## 逐条"落到哪／为什么"
 * | 端点 | 落到 | 类别 |
 * |---|---|---|
 * | `GET /present/self`（C1） | `core/shell/presentation.ts` L24／L33＋`core/shell/trace.ts` L70＋`core/plugin/host.ts` `listMounted` | **接口缺**（逻辑在、没暴露）⇒ 包一层 |
 * | `GET /plugins`（D2） | `core/plugin/host.ts` `listMounted()` | **接口缺** ⇒ 包一层 |
 * | `GET /state/self`（B2） | `adapters/file-inputs.ts` L143 `readStateFile` | **接口缺** ⇒ 包一层 |
 * | `GET /init/type`（A3） | `core/compile/prototypes.ts` L29（**缺口标记**） | **规则未载**（G-008）⇒ **如实申报"判不了＋缺什么"** |
 * | `GET /init/conversion`（A5） | 无函数 ⇒ 常量申报"未做" | **规则未载**（G-012） |
 * | `GET /init/compose`（A6） | 无函数 ⇒ 常量申报"未做"；钳制界未载 | **规则未载**（G-019） |
 * | `GET /init/irreversible-notice`（A8） | 冻结件文本（**只读常量**＋引用与哈希） | **接口缺** ⇒ 只读常量 |
 * | `GET /init/radar`（A9／A4 形状） | `core/compile/param-ranges.ts` L52＋`core/compile/attachment.ts` L34 | **接口缺** ⇒ 包一层（**只给六组＋位置＋标签，不给内部区间数值**） |
 * | `GET /init/world`（`task-172`） | **只读会话承载** `InitSession.world`（`task-164` 的 S1b 世界两维） | **只加承载**：取不到会话 ⇒ 如实 `stored:false,world:null`；**不参与任何计算** |
 *
 * ## `task-172`（R-031：改前 → 改后）
 * - **改前**：世界两维（`env_nature`／`env_civ`）**挑完就丢**（只做必选门与可见拒绝，`wiredIntoSession=false`）。
 * - **改后**：两维**并入既有的"写档案"输入**（`POST /init/archive` 的**可选** `world`）⇒ 落到**既有会话承载**
 *   `InitSession.world`；新增**只读**回读 `GET /init/world`；`POST /init/confirm` 回显两维。
 * - **为什么选这条承载（最小改动）**：① **不加写入口**（`WRITE_ACTIONS` 仍恰 5 ⇒ 不碰"恰 5 条"断言）；
 *   ② **不新建状态文件**；③ `world` **可选** ⇒ 既有调用方**一字不改、编译照过**；
 *   ④ **不参与计算**：世界**不进** `compileChain` 的输入、**不改**产物指纹、**不进**任何公式。
 *
 * ## `task-177`（R-031：改前 → 改后；**世界两维持久化**）
 * - **改前**：两维只活在**进程内存** ⇒ **重启即丢**（`GET /init/world` 读回 `stored:false`）。
 * - **改后**：`POST /init/confirm` 那一刻把两维**并进既有 `statePath`**（新增顶层键 `world`；
 *   `world-persist.ts`）⇒ **换一个进程**再 `GET /init/world` 也读得回（读回落 `world-store.ts`）；
 *   **仍不新增写入口**（恰 5）、**不新建状态文件**、**不改既有接口语义**；`GET /init/world` **仍只读**
 *   （会话优先、其次盘上；都没有 ⇒ 如实 `stored:false,world:null`，**不发明值、不抛**）。
 * - **仍不参与任何计算**：`chain.ts` 只吃 `archive`／`extraction`／`registry`／`independentSetCount`
 *   ⇒ 带／不带世界的产物指纹**逐字相同**（机检实跑核）。
 *
 * ## `fix-radar`（C2；R-031：改前 → 改后）
 * - **改前**：`groupOf` 末行 `return '动力学'` 是**兜底**（任何落空的 index 静默归入 `动力学`），
 *   且 `依恋机制` 写成 `22–24` ⇒ 参数表 `21`（`appr_asem_weight`）也落进兜底 ⇒
 *   `动力学` 里塞的是 **#21**，而参数表 `动力学` 组**只到 #20** ⇒ 「动力学」组 `items` 恒为 `[]`。
 * - **改后**：组的 index 范围**逐字对齐** `app/data/parameters.json` 的 `group` 字段（`GROUP_INDEX_RANGES`）；
 *   **取消兜底组**（落不进任何范围**当场抛**）；空组在 `data.groups[].zeroNote` **如实标注**、
 *   `figure` 里该组**画「0 项（见「零项注」）」**（C2：**如实画 0 项，不偷填**）。
 * - **不改的**：`WRITE_ACTIONS` 仍恰 5 条（**无新写入口**）；`items` 仍只给 `position: null` ＋标签
 *   （**不给内部区间数值**）；`PARAM_RANGE_BANDS`／`GAPS`／`ENUMS` 三桶**一字未动**。
 */

import { ATTACHMENT_COORDINATE_IDS, ATTACHMENT_TYPE_NAMES } from '../core/compile/attachment.js';
import { PARAM_RANGE_BANDS, PARAM_RANGE_GAPS } from '../core/compile/param-ranges.js';
// `fix-radar`（C2）：**组层**（组的 index 范围／分组／图）落在同目录 `radar-groups.ts`（400 行红线）。
import { assertGroupRangesCover, groupViews, radarFigure } from './radar-groups.js';
import { PROTOTYPE_LIBRARY_GAP } from '../core/compile/prototypes.js';
// `task-172`：世界两维（S1b）的**承载**与校验（**只承载、不计算**）。
import { validateWorld, type WorldSelection } from '../core/compile/world.js';
import { OBSERVATION_PROFILE, type PluginHost } from '../core/plugin/index.js';
import { presentExpression, presentedLabels } from '../core/shell/presentation.js';
import { traceReadings } from '../core/shell/trace.js';
// 【C 类第三批 · 改动③】此处原有一句 `import { diarySummary } from '../core/diary/library.js';`——
// `task-139` 把「她自己的东西」三条只读路由拆去 `ui-api-self.ts` 后，**本文件不再使用它**（文件内 0 处调用）。
// 留着的唯一效果是让人以为「日记读入口挂在本文件」（`design-code-diary.md` L27 引的即此句）⇒ **已摘掉**。
// 日记／记忆／关系三条读入口的真实落点＝`./ui-api-self.ts` 的 `buildSelfRoutes`（`diarySummary(config.diaryLibrary)`）。
import { THRESHOLD_KIND, activationOf, memoryCount } from '../core/memory/library.js';
import type { DiaryEntry, MemoryConfig, MemoryEntry } from '../types/memory.js';
import { readStateFile } from './file-inputs.js';
// `task-177`：世界两维的**落盘与读回**（随既有 `/init/confirm` 写进既有 `statePath`）——
// **不新增写入口、不新建状态文件**（见文件头 `task-177` 段）。
import { buildWorldRoute, persistWorldAtConfirm } from './ui-api-world.js';
// `task-182`／A3：世界门拒绝时**把细分码带进 HTTP 响应体**（走既有 `code` 字段，不新造信封）。
import { worldRefusalError } from './world-refusal-code.js';
import type { InitSession, WorldRead } from './ui-api-world-types.js';
import { createHash } from 'node:crypto';

import { compileChain, validateArchive } from '../core/compile/chain.js';
import { runTurn } from '../core/turn.js';
import type { ServiceRoute } from './local-service.js';
import type { ArchiveInput } from '../types/archive.js';
import type { ExtractionRecord, ParameterSpec } from '../types/evidence.js';
import type { ClockSource } from '../ports/clock.js';
import type { Llm } from '../ports/llm.js';

/**
 * **服务端"静态读动作"清单**（`task-131` 消歧：**它与"服务端 GET 路由集"不是同一个集合**）。
 *
 * ⚠️ **同名不同物，读的人注意**：
 * - **本常量**＝**手写的静态清单**（`/health` 与"她自己的东西"之前那 9 条；**不含**后加的
 *   `GET /self/diary`／`GET /self/memory`／`GET /self/relation`／**`GET /pair/qr`**）；
 * - **服务端真正的 GET 路由集** ＝ 运行时由 `buildUiRoutes`／`buildSelfRoutes`／`buildPairRoutes`
 *   装配出来的那些（**权威以路由表为准**；本清单只是**旧快照**，仅供"写入口/读入口"的对照）。
 * ⇒ **判"服务端有没有某条 GET"时，一律查路由表，不要查本常量**（`task-130` 复核因此一度误判）。
 */
export const READ_ACTIONS: readonly string[] = [
  'GET /health',
  'GET /present/self',
  'GET /plugins',
  'GET /state/self',
  'GET /init/type',
  'GET /init/conversion',
  'GET /init/compose',
  'GET /init/irreversible-notice',
  'GET /init/radar',
];

/**
 * **动作全集**：**写**动作（**只允许两个既定动作**：初始化「写档案／确认」＋「对话一轮」）。
 * - `POST /init/archive`＝初始化：**写档案**（既定①）
 * - `POST /init/compile`＝初始化内部步骤（**编译**：不改她、只本地算，属初始化环节）
 * - `POST /init/confirm`＝初始化：**确认**（既定②）
 * - `POST /init/restart`＝初始化内部步骤（**重来**：**确认后拒绝**；属初始化环节，不是新写入口）
 * - `POST /turn`＝**对话一轮**（既定②之外的既定动作）
 */
export const WRITE_ACTIONS: readonly string[] = ['POST /init/archive', 'POST /init/compile', 'POST /init/confirm', 'POST /init/restart', 'POST /turn'];

/**
 * 初始化会话（**内存态**；由调用方持有，服务层不落全局）。
 * `task-177`：**型搬去 `ui-api-world-types.ts`**（只为不与世界那条路由成环），
 * **导出位置不变**（既有调用方仍从 `ui-api.js` 取它）。
 */
export type { InitSession, WorldRead } from './ui-api-world-types.js';

/** **落到哪**（机检 ④ 的证据表：路径 ＋ 行号 ＋ 该行应含的符号）。 */
export const LANDS_ON: readonly { readonly endpoint: string; readonly file: string; readonly line: number; readonly symbol: string }[] = [
  { endpoint: 'GET /present/self', file: 'app/src/core/shell/presentation.ts', line: 24, symbol: 'presentExpression' },
  { endpoint: 'GET /present/self', file: 'app/src/core/shell/presentation.ts', line: 33, symbol: 'presentedLabels' },
  { endpoint: 'GET /present/self', file: 'app/src/core/shell/trace.ts', line: 70, symbol: 'traceReadings' },
  { endpoint: 'GET /plugins', file: 'app/src/core/plugin/host.ts', line: 180, symbol: 'listMounted' },
  { endpoint: 'GET /plugins', file: 'app/src/core/plugin/host.ts', line: 132, symbol: 'MountedPlugin' },
  { endpoint: 'GET /state/self', file: 'app/src/adapters/file-inputs.ts', line: 143, symbol: 'readStateFile' },
  { endpoint: 'GET /init/type', file: 'app/src/core/compile/prototypes.ts', line: 29, symbol: 'PROTOTYPE_LIBRARY_GAP' },
  { endpoint: 'GET /init/radar', file: 'app/src/core/compile/param-ranges.ts', line: 52, symbol: 'PARAM_RANGE_BANDS' },
  { endpoint: 'GET /init/radar', file: 'app/src/core/compile/attachment.ts', line: 34, symbol: 'ATTACHMENT_TYPE_NAMES' },
  // `task-177`：世界两维的**读回落到哪**——会话优先、其次**既有 `statePath`**（重启后仍读得回）。
  { endpoint: 'GET /init/world', file: 'app/src/adapters/ui-api-world.ts', line: 45, symbol: 'resolveWorldRead(config.session, config.statePath)' },
];

// ⚠️ `fix-radar`（C2）：**组层**（组的 index 范围／分组／图）按职责搬到 `./radar-groups.ts`
//    ——只为 `ui-api.ts` 不越 400 行红线（`check-code-health` ①）；**语义一字未改**。
export interface UiApiConfig {
  /** 插件宿主（D2／C1 的"装了什么"来源）。 */
  readonly host: PluginHost;
  /** 状态快照文件（B2）；**由宿主给**，不在服务层写死路径。 */
  readonly statePath: string;
  /** 冻结件引用与哈希（A8；**由调用方给**，服务层不发明文本）。 */
  readonly irreversibleNotice: { readonly text: string; readonly frozenFile: string; readonly frozenSha256: string };
  /**
   * 初始化会话（`task-172`：**可选**，只被 `GET /init/world` 用）。
   * ⚠️ **必须可选**：`buildUiRoutes` 的既有调用方（如 `app/src/cli/stage107.ts`）**不在本单写域**，
   *    它们不传 session ⇒ 该路由如实回 `{stored:false, world:null}`（**不报错、不发明值**）。
   */
  readonly session?: InitSession;
}

/** **写动作**所需的额外注入（`task-112`；**只有写路由用** ⇒ 读路由的既有配置不变）。 */
export interface UiWriteApiConfig extends UiApiConfig {
  /** 编译所需的两份既有输入（**由调用方从 `app/data/**` 读出**）。 */
  readonly extraction: ExtractionRecord;
  readonly registry: readonly ParameterSpec[];
  readonly independentSetCount: number;
  /** 初始化会话（**调用方持有**）。 */
  readonly session: InitSession;
  /** 对话一轮所需的两个端口（**由调用方注入**；core 不碰真实定时器）。 */
  readonly llm: Llm;
  readonly clock: ClockSource;
}

/** 造 UI 接口的路由表（**全是只读**；无任何写入口）。 */
export function buildUiRoutes(config: UiApiConfig): readonly ServiceRoute[] {
  const json = (value: unknown): unknown => JSON.parse(JSON.stringify(value));
  return [
    {
      method: 'GET',
      path: '/present/self',
      handler: () =>
        json({
          note: 'C1「她此刻的样子」＝只读聚合；来源限定＝表达断面＋痕迹＋装了什么（**未新增任何写入口**）',
          expression: presentExpression(OBSERVATION_PROFILE),
          labels: presentedLabels(presentExpression(OBSERVATION_PROFILE)),
          trace: traceReadings(config.host.traceLedger()),
          installed: config.host.listMounted(),
        }),
    },
    {
      method: 'GET',
      path: '/plugins',
      handler: () => json({ note: 'D2：名称＋是否启用（可含版本号；本实现无版本字段 ⇒ 不显示）', list: config.host.listMounted(), loadCount: config.host.loadCount() }),
    },
    {
      method: 'GET',
      path: '/state/self',
      handler: (request) => json({ note: 'B2：状态读出（落到既有 readStateFile）', path: String(request.query['path'] ?? config.statePath), state: readStateFile(String(request.query['path'] ?? config.statePath)) }),
    },
    {
      method: 'GET',
      path: '/init/type',
      handler: () => json({ note: 'A3：类型判定**未实现**（规则未载 G-008）⇒ 如实申报"判不了＋缺什么"', status: 'undetermined', gap: PROTOTYPE_LIBRARY_GAP }),
    },
    {
      method: 'GET',
      path: '/init/conversion',
      handler: () => json({ note: 'A5：换算是"做了/未做"⇒ 本实现**未做**（G-012 未做，只留接口）', status: 'not-done', gap: 'G-012' }),
    },
    {
      method: 'GET',
      path: '/init/compose',
      handler: () => json({ note: 'A6：合成**未做**；钳制界**未载**（G-019）⇒ 只申报状态', status: 'not-done', clampGap: 'G-019' }),
    },
    {
      method: 'GET',
      path: '/init/irreversible-notice',
      handler: () => json({ note: 'A8：不可逆提示（只读常量；引用以冻结件＋哈希为准）', text: config.irreversibleNotice.text, frozenFile: config.irreversibleNotice.frozenFile, frozenSha256: config.irreversibleNotice.frozenSha256, frozenNote: '所引＝**2026-10-13 重冻版**（`task-105` 解冻→按乙重写 C5→重新冻结；`T-293`）；本机实测与 `T-293` 记的前缀一致' }),
    },
    {
      method: 'GET',
      path: '/init/radar',
      handler: () => {
        assertGroupRangesCover(PARAM_RANGE_BANDS);
        const groups = groupViews(PARAM_RANGE_BANDS, PARAM_RANGE_GAPS);
        return json({
          note: 'A9／A4：**图 ＋ 数据 ＋ 描述**三件套（所有者裁）；按**六组**呈现；每项只给"位置（未定 ⇒ null）＋标签"；**不给内部区间数值**；**空组如实画 0 项＋`zeroNote`**',
          figure: radarFigure(groups),
          data: {
            groups,
            dimensions: { types: ATTACHMENT_TYPE_NAMES, coordinates: ATTACHMENT_COORDINATE_IDS },
            valueStatus: '位置全部未定（Q-011 未定：出厂默认值粒度未决 ⇒ position 恒为 null）',
          },
          description: '这是"她此刻的可见量"清单：六组、逐项一个位置。位置未定＝出厂数值表尚未落地（Q-011）；**不要把"未定"读成 0**。区间数值是内部依据，界面不显示。**空组＝该组在本接口的区间面恰 0 项（`zeroNote` 写明归属）——不是遗漏、不是 0 值**。',
        });
      },
    },
    // ⚠️ `task-159`：**`/mobile` 不在这里挂**——它属"唯一权威组合" `ui-api-all.ts` 的 **mobile 组**
    //    （`task-156` 曾挂在这里 ⇒ 与 `buildAllRoutes` 重复挂载；现在只留一处权威定义）。
    // `task-177`：**`GET /init/world`**（只读；会话优先、其次既有 `statePath`）——**拆到 `ui-api-world.ts`**
    //    （只为行数；语义一字未改）。
    buildWorldRoute({ ...(config.session === undefined ? {} : { session: config.session }), statePath: config.statePath }),
  ];
}

/** **写动作**（`task-112`）：**只这五条**，且**都在既定动作之内**（见 `WRITE_ACTIONS` 的注释）。 */
export function buildWriteRoutes(config: UiWriteApiConfig): readonly ServiceRoute[] {
  const json = (value: unknown): unknown => JSON.parse(JSON.stringify(value));
  return [
    {
      method: 'POST',
      path: '/init/archive',
      handler: (request) => {
        const body = (request.body ?? {}) as { blocks?: unknown; world?: unknown };
        const blocks = body.blocks;
        if (typeof blocks !== 'object' || blocks === null) throw new Error('body.blocks 必填');
        const [selection, worldCheck] = readWorldFromBody(body.world);
        // 校验通过后才写入（含"省略 world"的既有路径）。
        const archive = { blocks } as unknown as ArchiveInput;
        config.session.archive = archive;
        if (selection !== null) config.session.world = selection;
        return json({ note: '初始化①：写档案（**既定动作**）', written: true, archiveCheck: validateArchive(archive), world: worldCheck });
      },
    },
    {
      method: 'POST',
      path: '/init/compile',
      handler: () => {
        if (config.session.archive === null) throw new Error('尚未写档案（POST /init/archive）');
        const output = compileChain({ archive: config.session.archive, extraction: config.extraction, registry: config.registry, independentSetCount: config.independentSetCount });
        const text = JSON.stringify(output);
        const fingerprint = createHash('sha256').update(text, 'utf8').digest('hex');
        config.session.compileFingerprint = fingerprint;
        return json({ note: '初始化步骤：编译（**本地程序**；不改她）', fingerprint, archiveCheck: validateArchive(config.session.archive), outputKeys: Object.keys(output as unknown as Record<string, unknown>), outputBytes: text.length });
      },
    },
    { method: 'POST', path: '/init/confirm', handler: (request) => confirmHandler(config, request) },
    {
      method: 'POST',
      path: '/init/restart',
      handler: () => {
        if (config.session.confirmedAtEpochSeconds !== null) return json({ note: '重来＝初始化环节内部动作；**确认后拒绝**（冻结件 C2）', restarted: false, code: 'frozen-cannot-restart' });
        config.session.archive = null;
        config.session.compileFingerprint = null;
        return json({ note: '重来＝初始化环节内部动作（**确认前**）', restarted: true, code: 'restarted' });
      },
    },
    { method: 'POST', path: '/turn', handler: (request) => turnHandler(config, request) },
  ];
}

/**
 * 把 `body.world` 读成一次世界选择（`task-172`；**省略它 ⇒ 行为与改前逐字相同**）。
 * - 带了但**不完整／取值非法 ⇒ 抛**（可见拒绝：非 200 ＋ 可读原因）——调用方**在写入之前**调它，
 *   于是"被拒时档案也不落"（不留半写入的会话）。
 * - `task-182`／A3：抛出的那个 `Error` **带 `code`**（＝ `verdict.code` 的细分码，见 `world-refusal-code.ts`）；
 *   文案仍是改前那句（`世界两维必选（S1b）：…`），**reason 一字未改**。
 * - 返回的 `worldCheck`＝给读数的三态（`provided`／`ok`／拒绝码与缺哪维）。
 */
function readWorldFromBody(raw: unknown): [WorldSelection | null, { provided: boolean; ok: boolean | null; code: string | null; missing: readonly string[]; message: string | null }] {
  const empty = { provided: false, ok: null, code: null, missing: [] as readonly string[], message: null };
  if (raw === undefined || raw === null) return [null, empty];
  const asRecord = raw as { nature?: unknown; civ?: unknown; description?: unknown };
  const candidate: WorldSelection = {
    nature: typeof asRecord.nature === 'string' && asRecord.nature !== '' ? asRecord.nature : null,
    civ: typeof asRecord.civ === 'string' && asRecord.civ !== '' ? asRecord.civ : null,
    description: typeof asRecord.description === 'string' ? asRecord.description : '',
  };
  const verdict = validateWorld(candidate);
  if (!verdict.ok) {
    // `task-182`／A3：细分码随错误信封透出（`code`），**文案保持改前那句**（reason 不变）。
    throw worldRefusalError(verdict.code, `世界两维必选（S1b）：${String(verdict.message)}`);
  }
  return [candidate, { provided: true, ok: verdict.ok, code: verdict.code, missing: verdict.missing, message: verdict.message }];
}

/** **`POST /init/confirm`**（既定动作；`task-177`：世界两维**在此落盘**，见 `ui-api-world.ts`）。 */
function confirmHandler(config: UiWriteApiConfig, request: { readonly body?: unknown }): unknown {
  if (config.session.archive === null) throw new Error('尚未写档案');
  const at = Number((request.body as { atEpochSeconds?: unknown } | null)?.atEpochSeconds ?? 0);
  // ★ `task-177`：**先落盘再置确认时间**（落盘失败 ⇒ 可见报错，**不留下"已确认但没落盘"**）；
  //   会话里没挑过世界 ⇒ **什么都不写**（保持改前行为）。
  const worldPersisted = persistWorldAtConfirm(config.session, config.statePath);
  config.session.confirmedAtEpochSeconds = Number.isFinite(at) && at > 0 ? at : 0;
  return {
    note: '初始化②：确认（**既定动作**；**确认后不可改**）',
    confirmedAtEpochSeconds: config.session.confirmedAtEpochSeconds,
    compileFingerprint: config.session.compileFingerprint,
    // `task-172`：确认时**回显**两维（选完 → 会话 → 确认那一刻仍在）；`task-177`：＋**落盘证据**。
    world: config.session.world ?? null,
    worldPersisted,
    irreversibleNotice: config.irreversibleNotice,
  };
}

/** **`POST /turn`**（既定动作：**对话一轮**；状态从既有 `readStateFile(config.statePath)` 来）。 */
async function turnHandler(config: UiWriteApiConfig, request: { readonly body?: unknown }): Promise<unknown> {
  if (config.session.archive === null) throw new Error('尚未写档案');
  const body = request.body as { sentence?: unknown; deadlineEpochSeconds?: unknown } | null;
  const sentence = String(body?.sentence ?? '');
  if (sentence === '') throw new Error('body.sentence 必填');
  // ★ 2026-10-16 所有者裁定「所有时间严格与现实同步」:原写法 `now.epochSeconds + 60` 是
  //   **凭空造一个 60 秒预算**(固定步长)——已删。超时秒数**文档未载 ⇒ 不发明默认值**
  //   (`core/turn.ts` L60–66 同口径:截止时刻＝**宿主给的绝对时刻**,core 由两时刻相减得预算)。
  const deadlineEpochSeconds = Number(body?.deadlineEpochSeconds);
  if (!Number.isFinite(deadlineEpochSeconds) || deadlineEpochSeconds <= 0) {
    throw new Error('body.deadlineEpochSeconds 必填(绝对截止时刻由宿主给;不发明默认值)');
  }
  const result = await runTurn(
    { llm: config.llm, clock: config.clock },
    {
      archive: config.session.archive as never,
      state: readStateFile(config.statePath) as never,
      sentence,
      constraint: '只输出台词',
      deadline: { __kind: 'timestamp', epochSeconds: deadlineEpochSeconds },
    },
  );
  return { note: '**对话一轮**（既定动作）', response: result.response, injectionKeys: Object.keys(result.injection as unknown as Record<string, unknown>) };
}

/** **「她自己的东西」三条只读呈现的配置**（`task-122`；**全部 GET、无写入口**）。 */
// ── `task-139` 拆分：按域拆出后**再导出**，保持**既有导出名与形状不变**
export { buildSelfRoutes } from './ui-api-self.js';
export type { SelfViewConfig } from './ui-api-self.js';
export { PAIR_QR_FIELDS, buildPairRoutes } from './ui-api-pair.js';
export type { PairRouteConfig } from './ui-api-pair.js';
