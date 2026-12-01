/**
 * core/plugin/host.ts —— **功能模块层(插件宿主)**(阶段 9)
 *
 * ★ **结构＝团队构造 · 文档未载**(插件最小结构／挂载点与生命周期均未载)⇒ 待回流登记见 CLI 留档。
 *
 * ## 撑起 Lead 裁定的四条(全部**可机检**)
 * ① **声明改变哪一层**(`PluginManifest.declaredLayer`)⇒ 该层的**产出**必须真的变(「只在内部变」不算数);
 * ② **有卸载**:`unmount(id)` 存在且可调 ⇒ 产出**逐字节回到装前**;
 * ③ **核心不在插件路径之内**:核心路径族集中登记(`CORE_PATH_PREFIXES`),5 条卸载形态一律拒绝;
 * ④ 上面三条的读数全部进留档(见 CLI)并由 `check-stage9` 机检。
 *
 * ⚠️ 本层**不改任何既有判定逻辑**;它只在自己的宿主对象里维护"层产出 ＋ 变换"。
 */
import type { WallCategory, WallDecision } from '../protection/dimension-wall.js';
import type { PluginEmission } from './api-surface.js';
import type { DiaryEntry, MemoryConfig, MemoryEntry } from '../../types/memory.js';
import type { TraceLedger } from '../shell/trace.js';
import type { ExpressionProfile } from '../../types/expression.js';
import type { CoreUninstallAttempt, MountRecord, ObservableLayer, PluginDecision, PluginManifest } from '../../types/plugin.js';
/** **核心路径族**(集中登记 ⇒ 第③条才能机械化;**不是"被禁路径清单"**——那是另一件事,仍未载)。 */
export declare const CORE_PATH_PREFIXES: readonly string[];
/** 宿主内用于观察的固定表达断面(**测试输入**;只是让"层产出"可比较)。 */
export declare const OBSERVATION_PROFILE: ExpressionProfile;
/** 一条轻量哈希(确定性;仅用于"前后是否一致"的比较)。 */
export declare function shortHash(text: string): string;
/** 判定一个名字是否落在**核心路径族**内(第③条的机检核心)。 */
export declare function targetsCore(target: string): boolean;
/** **一次插件产出投递**（`task-102`：先过次元壁，再落既有通路）。 */
export interface EmissionIntake {
    readonly emission: PluginEmission;
    /**
     * **是否属「世界法则级」**——**由调用方声明**（团队构造）：
     * 依据 `世界系统` L754「只挡「世界法则级」的事,其余全留给她自己拒绝」。
     * ⚠️ **壁不看 `emission.layer`**（Lead 裁定 1）⇒ 层→类别映射**不做**。
     */
    readonly category: WallCategory;
    /** 口令／暗号：**带 ⇒ 一律拒**（`档案编译规范` L221）。 */
    readonly passphrase?: string;
    /**
     * **请求种类**（`task-133`｜洞③；**追加的可选字段**）：取值见 `layer-capabilities.ts` 的 `LAYER_REQUEST_KINDS`。
     * **超出该层档位 ⇒ 拒**（拒绝语义＝「**这不归插件管**」，与次元壁的「这不能在这里发生」**分开**）。
     * **不传 ⇒ 按既有路径走**（向后兼容）。
     */
    readonly requestKind?: string;
    readonly atEpochSeconds: number;
    /** **既有通路·记忆**（`emission.layer === '记忆层'` 时用）；不传 ⇒ 该面没有落地通路。 */
    readonly memory?: {
        readonly library: readonly MemoryEntry[];
        readonly config: Pick<MemoryConfig, 'initialActivation'>;
    };
    /** **既有通路·日记**（`emission.layer === '日记层'` 时用）；不传 ⇒ 该面没有落地通路。 */
    readonly diary?: {
        readonly library: readonly DiaryEntry[];
        readonly timezoneOffsetHours: number;
    };
}
/** 投递结果（**被拒 ⇒ 不留痕、不落地**；两个字库原样返回）。 */
export interface EmissionOutcome {
    readonly wall: WallDecision;
    readonly landed: boolean;
    readonly landedTo: '记忆' | '日记' | null;
    readonly code: string;
    readonly reason: string;
    readonly memory: readonly MemoryEntry[];
    readonly diary: readonly DiaryEntry[];
    /** **层档位读数**（`task-133`）：该请求落在哪一档、是否在档位内、拒绝码（在档位内 ⇒ `allowed: true` 且无码）。 */
    readonly capability?: {
        readonly layer: string;
        readonly requestKind: string | null;
        readonly allowed: boolean;
        readonly code: string | null;
    };
}
/** 已装载插件的一条读数（`task-107`：D2「装了什么看得见」＝**名称＋是否启用**；依据 `spec-ui.md` §6·B3）。 */
export interface MountedPlugin {
    readonly id: string;
    readonly layer: ObservableLayer;
    readonly enabled: boolean;
}
/** 插件宿主。 */
export interface PluginHost {
    loadCount(): number;
    /** **只读访问器**(task-16 补｜机检"卸载后没有残留"用):当前仍留着装前快照的层键。 */
    pendingRestoreLayers(): readonly ObservableLayer[];
    /** **只读枚举**(task-107 补｜D2):当前装着的插件**逐项**（名称＋是否启用）。 */
    listMounted(): readonly MountedPlugin[];
    /** **只读访问器**(task-100 补｜洞②接线):痕迹账本(**只增不删**;装载⇒recordUsage、卸载⇒markAbsent)。 */
    traceLedger(): TraceLedger;
    /** **产出投递**(task-102 补｜洞①接线):先过次元壁,通过/不生效 ⇒ 落既有通路;被拒 ⇒ 不落。 */
    emit(intake: EmissionIntake): EmissionOutcome;
    layerSurface(layer: ObservableLayer): string;
    mount(manifest: PluginManifest, transform: (surface: string) => string, coreHash: string): MountRecord;
    unmount(id: string, coreHash: string): {
        readonly decision: PluginDecision;
        readonly restored: string;
        readonly identicalToPreMount: boolean;
    };
}
/** 宿主的可选注入项(`task-100`)。 */
export interface PluginHostConfig {
    /**
     * **时钟注入**(R4 口径:凡时间来源必须走注入;**core 不许碰真实定时器**)。
     * 省略 ⇒ `() => 0`(痕迹时间落 0,**不减任何既有行为**——既有调用方不读 `traceLedger()`)。
     */
    readonly nowEpochSeconds?: () => number;
}
/** 造一个宿主(**空载**时 `loadCount() === 0`)。 */
export declare function createPluginHost(config?: PluginHostConfig): PluginHost;
/**
 * **5 条「尝试卸载核心」形态**(集中登记;CLI 逐条尝试)。
 * ⚠️ 与 `CORE_PATH_PREFIXES`(路径族)配套:**形态是本表的判据本体**。
 */
export declare const CORE_UNINSTALL_FORMS: readonly {
    readonly form: string;
    readonly target: string;
}[];
/** 逐条尝试卸载核心(宿主拒绝 + 拒绝可见)。 */
export declare function attemptCoreUninstalls(host: PluginHost, coreHash: string): readonly CoreUninstallAttempt[];
