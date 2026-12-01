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
 */
import { ATTACHMENT_COORDINATE_IDS, ATTACHMENT_TYPE_NAMES } from '../core/compile/attachment.js';
import { PARAM_RANGE_BANDS } from '../core/compile/param-ranges.js';
import { PROTOTYPE_LIBRARY_GAP } from '../core/compile/prototypes.js';
import { OBSERVATION_PROFILE } from '../core/plugin/index.js';
import { presentExpression, presentedLabels } from '../core/shell/presentation.js';
import { traceReadings } from '../core/shell/trace.js';
import { readStateFile } from './file-inputs.js';
import { createHash } from 'node:crypto';
import { compileChain, validateArchive } from '../core/compile/chain.js';
import { runTurn } from '../core/turn.js';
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
export const READ_ACTIONS = [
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
export const WRITE_ACTIONS = ['POST /init/archive', 'POST /init/compile', 'POST /init/confirm', 'POST /init/restart', 'POST /turn'];
/** **落到哪**（机检 ④ 的证据表：路径 ＋ 行号 ＋ 该行应含的符号）。 */
export const LANDS_ON = [
    { endpoint: 'GET /present/self', file: 'app/src/core/shell/presentation.ts', line: 24, symbol: 'presentExpression' },
    { endpoint: 'GET /present/self', file: 'app/src/core/shell/presentation.ts', line: 33, symbol: 'presentedLabels' },
    { endpoint: 'GET /present/self', file: 'app/src/core/shell/trace.ts', line: 70, symbol: 'traceReadings' },
    { endpoint: 'GET /plugins', file: 'app/src/core/plugin/host.ts', line: 180, symbol: 'listMounted' },
    { endpoint: 'GET /plugins', file: 'app/src/core/plugin/host.ts', line: 132, symbol: 'MountedPlugin' },
    { endpoint: 'GET /state/self', file: 'app/src/adapters/file-inputs.ts', line: 143, symbol: 'readStateFile' },
    { endpoint: 'GET /init/type', file: 'app/src/core/compile/prototypes.ts', line: 29, symbol: 'PROTOTYPE_LIBRARY_GAP' },
    { endpoint: 'GET /init/radar', file: 'app/src/core/compile/param-ranges.ts', line: 52, symbol: 'PARAM_RANGE_BANDS' },
    { endpoint: 'GET /init/radar', file: 'app/src/core/compile/attachment.ts', line: 34, symbol: 'ATTACHMENT_TYPE_NAMES' },
];
/** **六组**（A4 形状：界面按组呈现；**不给内部区间数值**）。 */
const GROUPS = ['感情基础值', '称呼阈值', '情绪静息值', '依恋机制', '调制', '动力学'];
/** 造 UI 接口的路由表（**全是只读**；无任何写入口）。 */
export function buildUiRoutes(config) {
    const json = (value) => JSON.parse(JSON.stringify(value));
    return [
        {
            method: 'GET',
            path: '/present/self',
            handler: () => json({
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
            handler: () => json({
                note: 'A9／A4：**图 ＋ 数据 ＋ 描述**三件套（所有者裁）；按**六组**呈现；每项只给"位置（未定 ⇒ null）＋标签"；**不给内部区间数值**',
                figure: radarFigure(),
                data: {
                    groups: GROUPS.map((group) => ({
                        group,
                        items: PARAM_RANGE_BANDS.filter((band) => groupOf(band.index) === group).map((band) => ({ index: band.index, id: band.id, position: null, label: labelOf(band.index), basisKind: band.basisKind })),
                    })),
                    dimensions: { types: ATTACHMENT_TYPE_NAMES, coordinates: ATTACHMENT_COORDINATE_IDS },
                    valueStatus: '位置全部未定（Q-011 未定：出厂默认值粒度未决 ⇒ position 恒为 null）',
                },
                description: '这是"她此刻的可见量"清单：六组、逐项一个位置。位置未定＝出厂数值表尚未落地（Q-011）；**不要把"未定"读成 0**。区间数值是内部依据，界面不显示。',
            }),
        },
    ];
}
/** **图**（最小 SVG；**不做美化**：无配色/动效，只画组名与"未定"占位）。 */
function radarFigure() {
    const rows = GROUPS.map((group, index) => `<text x="8" y="${String(24 + index * 18)}" font-size="12">${group}</text><line x1="120" y1="${String(20 + index * 18)}" x2="380" y2="${String(20 + index * 18)}" stroke="black" stroke-width="0.5"/><text x="388" y="${String(24 + index * 18)}" font-size="12">位置：未定</text>`).join('');
    return { kind: 'svg', svg: `<svg xmlns="http://www.w3.org/2000/svg" width="520" height="${String(30 + GROUPS.length * 18)}"><text x="8" y="14" font-size="12">她此刻的可见量（六组；位置未定）</text>${rows}</svg>` };
}
/** **写动作**（`task-112`）：**只这五条**，且**都在既定动作之内**（见 `WRITE_ACTIONS` 的注释）。 */
export function buildWriteRoutes(config) {
    const json = (value) => JSON.parse(JSON.stringify(value));
    return [
        {
            method: 'POST',
            path: '/init/archive',
            handler: (request) => {
                const blocks = request.body?.blocks;
                if (typeof blocks !== 'object' || blocks === null)
                    throw new Error('body.blocks 必填');
                const archive = { blocks };
                config.session.archive = archive;
                return json({ note: '初始化①：写档案（**既定动作**）', written: true, archiveCheck: validateArchive(archive) });
            },
        },
        {
            method: 'POST',
            path: '/init/compile',
            handler: () => {
                if (config.session.archive === null)
                    throw new Error('尚未写档案（POST /init/archive）');
                const output = compileChain({ archive: config.session.archive, extraction: config.extraction, registry: config.registry, independentSetCount: config.independentSetCount });
                const text = JSON.stringify(output);
                const fingerprint = createHash('sha256').update(text, 'utf8').digest('hex');
                config.session.compileFingerprint = fingerprint;
                return json({ note: '初始化步骤：编译（**本地程序**；不改她）', fingerprint, archiveCheck: validateArchive(config.session.archive), outputKeys: Object.keys(output), outputBytes: text.length });
            },
        },
        {
            method: 'POST',
            path: '/init/confirm',
            handler: (request) => {
                if (config.session.archive === null)
                    throw new Error('尚未写档案');
                const at = Number(request.body?.atEpochSeconds ?? 0);
                config.session.confirmedAtEpochSeconds = Number.isFinite(at) && at > 0 ? at : 0;
                return json({ note: '初始化②：确认（**既定动作**；**确认后不可改**）', confirmedAtEpochSeconds: config.session.confirmedAtEpochSeconds, compileFingerprint: config.session.compileFingerprint, irreversibleNotice: config.irreversibleNotice });
            },
        },
        {
            method: 'POST',
            path: '/init/restart',
            handler: () => {
                if (config.session.confirmedAtEpochSeconds !== null)
                    return json({ note: '重来＝初始化环节内部动作；**确认后拒绝**（冻结件 C2）', restarted: false, code: 'frozen-cannot-restart' });
                config.session.archive = null;
                config.session.compileFingerprint = null;
                return json({ note: '重来＝初始化环节内部动作（**确认前**）', restarted: true, code: 'restarted' });
            },
        },
        {
            method: 'POST',
            path: '/turn',
            handler: async (request) => {
                if (config.session.archive === null)
                    throw new Error('尚未写档案');
                const sentence = String(request.body?.sentence ?? '');
                if (sentence === '')
                    throw new Error('body.sentence 必填');
                const now = config.clock.now();
                const result = await runTurn({ llm: config.llm, clock: config.clock }, { archive: config.session.archive, state: readStateFile(config.statePath), sentence, constraint: '只输出台词', deadline: { __kind: 'timestamp', epochSeconds: now.epochSeconds + 60 } });
                return json({ note: '**对话一轮**（既定动作）', response: result.response, injectionKeys: Object.keys(result.injection) });
            },
        },
    ];
}
/** 组归属（**按 `app/data/parameters.json` 的 group 字段**；此处只为分组的只读映射）。 */
function groupOf(index) {
    if (index >= 1 && index <= 6)
        return '感情基础值';
    if (index >= 7 && index <= 9)
        return '称呼阈值';
    if (index >= 10 && index <= 19)
        return '情绪静息值';
    if (index >= 22 && index <= 24)
        return '依恋机制';
    if (index >= 25 && index <= 28)
        return '调制';
    return '动力学';
}
function labelOf(index) {
    if (index >= 1 && index <= 6)
        return `感情第 ${String(index)} 维`;
    if (index >= 7 && index <= 9)
        return `称呼阈值 ${String(index - 6)}`;
    if (index >= 10 && index <= 19)
        return `情绪第 ${String(index - 9)} 维`;
    if (index >= 22 && index <= 24)
        return `依恋更新速率 ${String(index - 21)}`;
    if (index >= 25 && index <= 28)
        return `时间感知 ${String(index - 24)}`;
    return '动力学项';
}
/** **「她自己的东西」三条只读呈现的配置**（`task-122`；**全部 GET、无写入口**）。 */
// ── `task-139` 拆分：按域拆出后**再导出**，保持**既有导出名与形状不变**
export { buildSelfRoutes } from './ui-api-self.js';
export { PAIR_QR_FIELDS, buildPairRoutes } from './ui-api-pair.js';
