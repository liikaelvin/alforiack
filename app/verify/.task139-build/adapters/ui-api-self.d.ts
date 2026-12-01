/**
 * adapters/ui-api-self.ts —— **「她自己的东西」三条只读呈现的路由**（`task-139` 从 `ui-api.ts` 拆出；**行为不变**）。
 * 三条**全部 GET**：`/self/diary`（日记可读）／`/self/memory`（长期记忆可读不可改）／`/self/relation`（关系阶段）。
 * **服务只转发**到既有函数（`diarySummary`／`memoryCount`／`activationOf`），**不造业务规则**。
 */
import type { DiaryEntry, MemoryConfig, MemoryEntry } from '../types/memory.js';
import type { ServiceRoute } from './local-service.js';
export interface SelfViewConfig {
    /** 日记库（**由调用方给**：来源＝既有留档或既有函数产出）。 */
    readonly diaryLibrary: readonly DiaryEntry[];
    /** 长期记忆库（**只读**；**空也可以**——空就如实显示"暂无条目"）。 */
    readonly memoryLibrary: readonly MemoryEntry[];
    /** 记忆库来源说明（**读不到时如实写**，不许自拟）。 */
    readonly memorySourceNote: string;
    /** 记忆检索阈值（**测试输入**）。 */
    readonly memoryConfig: MemoryConfig;
    /** 算"当前激活值"用的时刻（**由调用方给**；core 不碰真实定时器）。 */
    readonly activationAtEpochSeconds: number;
    /** 当前关系阶段（**读不到就写 `undetermined` ＋ 理由＋缺口**）。 */
    readonly relationStage: {
        readonly status: 'resolved' | 'undetermined';
        readonly current: string | null;
        readonly reason: string;
        readonly gap: string | null;
        readonly landsOn: string;
    };
    /** 日记"最近若干条"的条数上限。 */
    readonly recentLimit: number;
}
/**
 * **她的三件只读呈现**（`task-122`；**全部 GET**；**服务只转发**到既有函数，**不造业务规则**）：
 * - `/self/diary`（日记：最近若干条＋时间）→ `diary/library.ts` 的 `diarySummary`（**L120**）；
 * - `/self/memory`（长期记忆：条目与既有字段）→ `memory/library.ts` 的 `memoryCount`（**L33**）／`activationOf`（**L79**）；
 * - `/self/relation`（关系阶段）→ `numeric/eight-steps.ts` 的 `ratchetStage`（**L167**）；**数值未定 ⇒ 如实"判不了"**。
 */
export declare function buildSelfRoutes(config: SelfViewConfig): readonly ServiceRoute[];
/**
 * **配对信息（只读、未鉴权）**的**白名单字段**（Lead 裁定，`task-129`）：
 * `serviceId`／`hosts`（可达地址列表，供手机挑一个能通的）／`handshakePath`／`protocolVersion`。
 * **严禁**任何凭据类字段（配对码本体／token／其它疑似凭据）。
 */
