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
import { type PluginHost } from '../core/plugin/index.js';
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
export declare const READ_ACTIONS: readonly string[];
/**
 * **动作全集**：**写**动作（**只允许两个既定动作**：初始化「写档案／确认」＋「对话一轮」）。
 * - `POST /init/archive`＝初始化：**写档案**（既定①）
 * - `POST /init/compile`＝初始化内部步骤（**编译**：不改她、只本地算，属初始化环节）
 * - `POST /init/confirm`＝初始化：**确认**（既定②）
 * - `POST /init/restart`＝初始化内部步骤（**重来**：**确认后拒绝**；属初始化环节，不是新写入口）
 * - `POST /turn`＝**对话一轮**（既定②之外的既定动作）
 */
export declare const WRITE_ACTIONS: readonly string[];
/** 初始化会话（**内存态**；由调用方持有，服务层不落全局）。 */
export interface InitSession {
    archive: ArchiveInput | null;
    compileFingerprint: string | null;
    confirmedAtEpochSeconds: number | null;
}
/** **落到哪**（机检 ④ 的证据表：路径 ＋ 行号 ＋ 该行应含的符号）。 */
export declare const LANDS_ON: readonly {
    readonly endpoint: string;
    readonly file: string;
    readonly line: number;
    readonly symbol: string;
}[];
export interface UiApiConfig {
    /** 插件宿主（D2／C1 的"装了什么"来源）。 */
    readonly host: PluginHost;
    /** 状态快照文件（B2）；**由宿主给**，不在服务层写死路径。 */
    readonly statePath: string;
    /** 冻结件引用与哈希（A8；**由调用方给**，服务层不发明文本）。 */
    readonly irreversibleNotice: {
        readonly text: string;
        readonly frozenFile: string;
        readonly frozenSha256: string;
    };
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
export declare function buildUiRoutes(config: UiApiConfig): readonly ServiceRoute[];
/** **写动作**（`task-112`）：**只这五条**，且**都在既定动作之内**（见 `WRITE_ACTIONS` 的注释）。 */
export declare function buildWriteRoutes(config: UiWriteApiConfig): readonly ServiceRoute[];
/** **「她自己的东西」三条只读呈现的配置**（`task-122`；**全部 GET、无写入口**）。 */
export { buildSelfRoutes } from './ui-api-self.js';
export type { SelfViewConfig } from './ui-api-self.js';
export { PAIR_QR_FIELDS, buildPairRoutes } from './ui-api-pair.js';
export type { PairRouteConfig } from './ui-api-pair.js';
