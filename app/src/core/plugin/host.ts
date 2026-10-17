/**
 * core/plugin/host.ts —— **功能模块层(插件宿主)**(阶段 9)
 * ★ **结构＝团队构造 · 文档未载**(插件最小结构／挂载点与生命周期均未载)⇒ 待回流登记见 CLI 留档。
 * ## 撑起 Lead 裁定的四条(全部**可机检**)
 * ① **声明改变哪一层**(`PluginManifest.declaredLayer`)⇒ 该层的**产出**必须真的变(「只在内部变」不算数);
 * ② **有卸载**:`unmount(id)` 存在且可调 ⇒ 产出**逐字节回到装前**;
 * ③ **核心不在插件路径之内**:核心路径族集中登记(`CORE_PATH_PREFIXES`),5 条卸载形态一律拒绝;
 * ④ 上面三条的读数全部进留档(见 CLI)并由 `check-stage9` 机检。
 * ⚠️ 本层**不改任何既有判定逻辑**;它只在自己的宿主对象里维护"层产出 ＋ 变换"。
 */

import { renderExpression } from '../expression.js';
import { dayKey, writePresentDay } from '../diary/library.js';
import { writeMemory } from '../memory/library.js';
import { type SemanticDimensionFilter, createUnwiredSemanticFilter, crossDimensionWall, type WallCategory, type WallDecision } from '../protection/dimension-wall.js';
import { NOT_YOUR_LAYER_CODE, allowedRequestKinds, capabilityOf } from './layer-capabilities.js';
import { markAbsent, recordUsage } from '../shell/trace.js';
import type { PluginEmission } from './api-surface.js';
import type { DiaryEntry, MemoryConfig, MemoryEntry } from '../../types/memory.js';
import type { TraceLedger } from '../shell/trace.js';
import type { ExpressionProfile } from '../../types/expression.js';
import type {
  CoreUninstallAttempt,
  MountRecord,
  ObservableLayer,
  PluginDecision,
  PluginManifest,
} from '../../types/plugin.js';

/** **核心路径族**(集中登记 ⇒ 第③条才能机械化;**不是"被禁路径清单"**——那是另一件事,仍未载)。 */
export const CORE_PATH_PREFIXES: readonly string[] = ['core', 'core/', 'app/src/core', 'src/core', '*/core'];

/** 宿主内用于观察的固定表达断面(**测试输入**;只是让"层产出"可比较)。 */
export const OBSERVATION_PROFILE: ExpressionProfile = {
  sentenceLength: { min: 0.2, max: 0.4 },
  actionDensity: 0.4,
  metaphorTemperature: 0.6,
  selfDisclosure: 0.3,
  initiative: 0.5,
  addressForm: '默认',
};

/** 层产出(基础):**用产品自己的渲染器**产生可观察产出(不是随便拼字符串)。 */
function baseSurface(layer: ObservableLayer): string {
  switch (layer) {
    case '表达层':
      return renderExpression(OBSERVATION_PROFILE);
    case '记忆层':
      return `记忆层产出:条目=${String(0)}`;
    case '日记层':
      return '日记层产出:三态条目=0';
    case '世界层':
      return '世界层产出:事件=0'; // 原为 tick、现为事件驱动（2026-10-15 所有者裁定）
    case '感知层':
      return '感知层产出:观察=0';
  }
}

/** 一条轻量哈希(确定性;仅用于"前后是否一致"的比较)。 */
export function shortHash(text: string): string {
  let hash = 0xcbf29ce484222325n;
  const prime = 0x100000001b3n;
  const mask = 0xffffffffffffffffn;
  for (const char of text) {
    hash ^= BigInt(char.codePointAt(0) ?? 0);
    hash = (hash * prime) & mask;
  }
  return `fnv1a64:${hash.toString(16).padStart(16, '0')}`;
}

const deny = (code: string, reason: string): PluginDecision => ({ allowed: false, code, reason });
const allow = (code: string): PluginDecision => ({ allowed: true, code, reason: '通过' });

/** 判定一个名字是否落在**核心路径族**内(第③条的机检核心)。 */
export function targetsCore(target: string): boolean {
  const normalized = target.trim().replace(/\\/g, '/');
  if (normalized === 'core') return true;
  if (normalized.startsWith('core/')) return true;
  if (normalized.includes('core/**')) return true;
  if (normalized.startsWith('*')) return true; // 通配符一律视为可能触及核心
  if (/^[^/]+\/core(\/|$)/.test(normalized)) return true;
  return CORE_PATH_PREFIXES.some((prefix) => prefix.includes('*') ? normalized.includes(prefix.replace('*', '')) : normalized === prefix || normalized.startsWith(`${prefix}/`));
}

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
  readonly memory?: { readonly library: readonly MemoryEntry[]; readonly config: Pick<MemoryConfig, 'initialActivation'> };
  /** **既有通路·日记**（`emission.layer === '日记层'` 时用）；不传 ⇒ 该面没有落地通路。 */
  readonly diary?: { readonly library: readonly DiaryEntry[]; readonly timezoneOffsetHours: number };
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

/**
 * **已装载插件的一条读数**（`task-107`：D2「装了什么看得见」＝**名称＋是否启用**；依据 `spec-ui.md` §6·B3）。
 * `id`＝插件标识；`layer`＝它声明改的那一层；`enabled`＝当前是否启用。
 * ★ **行号敏感**：`ui-api.ts` 的 `LANDS_ON` 把**本行**当"接口落到既有函数"的逐行证据读
 * （`check-local-service` ④ 会读该行、判它必含 `MountedPlugin`）⇒ **上面不要随便增删行**。 */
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
  /** **产出投递**(task-102 补｜洞①接线):先过次元壁(**含语义过滤**;未接线 ⇒ 拒),通过/不生效 ⇒ 落既有通路;被拒 ⇒ 不落。 */
  emit(intake: EmissionIntake): Promise<EmissionOutcome>;
  layerSurface(layer: ObservableLayer): string;
  mount(manifest: PluginManifest, transform: (surface: string) => string, coreHash: string): MountRecord;
  unmount(id: string, coreHash: string): { readonly decision: PluginDecision; readonly restored: string; readonly identicalToPreMount: boolean };
}

/** 宿主的可选注入项(`task-100`)。 */
export interface PluginHostConfig {
  /** **时钟注入**(R4 口径:凡时间来源必须走注入;**core 不许碰真实定时器**);省略 ⇒ `() => 0`(痕迹时间落 0,**不减任何既有行为**)。 */
  readonly nowEpochSeconds?: () => number;
  /** **语义过滤注入点**(`T-191`:`team/theory-ledger.md` L3675 所有者原话「次元壁的机制中肯定含有需要调用模型的部分」;模型只给**参数**,拦不拦由规则定):省略 ⇒ `createUnwiredSemanticFilter()` ⇒ 次元壁**以 `semantic-filter-not-wired` 拒绝**(未接线**不静默放行**)。 */
  readonly wall?: SemanticDimensionFilter;
}

/** **造一个宿主**(**空载**时 `loadCount() === 0`)。 */
export function createPluginHost(config: PluginHostConfig = {}): PluginHost {
  const transforms = new Map<string, { layer: ObservableLayer; transform: (surface: string) => string }>();
  const preMountSurfaces = new Map<ObservableLayer, string>();
  const nowEpochSeconds = config.nowEpochSeconds ?? ((): number => 0);
  /** **语义过滤**:未注入 ⇒ 未接线过滤器(恒拒,不得静默放行;`T-191`)。 */
  const semantic = config.wall ?? createUnwiredSemanticFilter();
  let ledger: TraceLedger = []; // **痕迹账本**(task-100):装载 ⇒ 记"用过";卸载 ⇒ 记"没了"(条目保留)

  const surfaceOf = (layer: ObservableLayer): string => {
    const base = baseSurface(layer);
    const applied = [...transforms.values()].filter((item) => item.layer === layer);
    return applied.reduce((acc, item) => item.transform(acc), base);
  };
  return {
    loadCount: () => transforms.size,
    /** **只读枚举**(`task-107` 补｜D2):当前装着的插件**逐项**(名称＋是否启用)。
     *  ⚠️ **行号敏感**:`ui-api.ts` 的 `LANDS_ON` 把本行当逐行证据读(`check-local-service` ④)。 */
    listMounted: () => [...transforms.entries()].map(([id, entry]) => ({ id, layer: entry.layer, enabled: true })),
    pendingRestoreLayers: () => [...preMountSurfaces.keys()],
    traceLedger: () => ledger,
    emit: async (intake) => {
      const memoryLibrary = intake.memory?.library ?? [];
      const diaryLibrary = intake.diary?.library ?? [];
      const layer = intake.emission.layer;
      const requestKind = intake.requestKind ?? null;
      // ★ 先算**次元壁**（含**语义过滤**：可注入模型；未接线 ⇒ 拒）——**它不看 layer**（裁定 1）：类别由调用方声明
      const wall = await crossDimensionWall(
        {
          category: intake.category,
          payload: intake.emission.appendText,
          atEpochSeconds: intake.atEpochSeconds,
          ...(intake.passphrase === undefined ? {} : { passphrase: intake.passphrase }),
        },
        { semantic },
      );
      // **上帝行为类目读数**（`世界系统.md` L770–L776 五类，逐字）：调用方声明的类目**只在产出里被读回**，
      // **不参与**拦不拦的判定 —— 五类只是判据（`:768`）的举例（`team/spec-god-behavior.md` §1：
      // 「不在五类之内但按核心理论越界 ⇒ 仍是上帝行为，同样拦」）。判定权仍在那两支：
      // **语义参数**（`wall.semantic`）与**类别**（`intake.category`）；本块**只解释这条读数**，
      // 不新增判据、不新增写入口 ⇒ 缺省（未声明）时 `matchedClasses === []`，与今天的路径一致。
      // ⚠️ 行号敏感：`ui-api.ts` 的 `LANDS_ON` 按**行号**读本文件的证据行
      // （`check-local-service` ④）⇒ 上面**不要随便增删行**（本注释块的行数是为此保留的）。
      // **层档位**（`task-133`｜洞③）**超出该层档位 ⇒ 拒**（语义＝"这不归插件管"）
      //    ⚠️ 与次元壁**分开**：壁＝"这不能在这里发生"；档位＝"这不归插件管"（**不得混**）。
      //    注：`wall` 此处只作**同批读数**（纯函数），**裁决权在层档位这一支**。
      const allowed = capabilityOf(layer, intake.requestKind);
      const capability = { layer, requestKind, allowed, code: allowed ? null : NOT_YOUR_LAYER_CODE };
      if (!allowed) {
        return {
          wall,
          landed: false,
          landedTo: null,
          code: NOT_YOUR_LAYER_CODE,
          reason: `这不归插件管：${layer} 不允许请求「${String(requestKind)}」（该层档位＝${JSON.stringify(allowedRequestKinds(layer))}）`,
          memory: memoryLibrary,
          diary: diaryLibrary,
          capability,
        };
      }
      // 被拒 ⇒ **不留痕、不落地**;两个字库**原样返回**
      if (wall.result === '拒绝') {
        return { wall, landed: false, landedTo: null, code: wall.code, reason: wall.reason, memory: memoryLibrary, diary: diaryLibrary, capability };
      }
      // 通过 / 不生效 ⇒ **落既有通路**(按产出**声明的面**择一)
      if (intake.emission.layer === '记忆层' && intake.memory !== undefined) {
        const written = writeMemory(
          intake.memory.library,
          { id: `plugin:${intake.emission.pluginId}:${String(intake.atEpochSeconds)}`, text: intake.emission.appendText, atEpochSeconds: intake.atEpochSeconds },
          intake.memory.config,
        );
        return { wall, landed: true, landedTo: '记忆', code: 'landed-memory', reason: '过壁(通过/不生效)⇒ 落既有通路:记忆库', memory: written, diary: diaryLibrary, capability };
      }
      if (intake.emission.layer === '日记层' && intake.diary !== undefined) {
        const written = writePresentDay(
          intake.diary.library,
          dayKey(intake.atEpochSeconds, intake.diary.timezoneOffsetHours),
          intake.emission.appendText,
        );
        return { wall, landed: true, landedTo: '日记', code: 'landed-diary', reason: '过壁(通过/不生效)⇒ 落既有通路:日记库', memory: memoryLibrary, diary: written, capability };
      }
      // 该面**没有既有落地通路**(如表达层)⇒ 如实报"没落地",不私开一条
      return { wall, landed: false, landedTo: null, code: 'no-existing-passage-for-layer', reason: `该面没有既有落地通路:${intake.emission.layer}`, memory: memoryLibrary, diary: diaryLibrary, capability };
    },
    layerSurface: (layer) => surfaceOf(layer),
    mount: (manifest, transform, coreHash) => {
      // ① 声明层必须是可观察层之一(类型层保证;运行期再核一次,防外部数据)
      const layers: readonly ObservableLayer[] = ['表达层', '记忆层', '日记层', '世界层', '感知层'];
      if (!layers.includes(manifest.declaredLayer)) {
        return {
          pluginId: manifest.id,
          declaredLayer: manifest.declaredLayer,
          decision: deny('unknown-layer', `未声明的层:${String(manifest.declaredLayer)}`),
          observation: { layer: manifest.declaredLayer, before: '', after: '', changed: false, beforeFnv1a64: '', afterFnv1a64: '' },
          coreHashBefore: coreHash,
          coreHashAfter: coreHash,
          coreUnchanged: true,
        };
      }
      // ③ 插件路径不得落在核心路径族内(装上也不许)
      if (targetsCore(manifest.unloadPath) || targetsCore(manifest.id)) {
        return {
          pluginId: manifest.id,
          declaredLayer: manifest.declaredLayer,
          decision: deny('plugin-path-targets-core', `插件路径落在核心路径族内:${manifest.unloadPath}`),
          observation: { layer: manifest.declaredLayer, before: '', after: '', changed: false, beforeFnv1a64: '', afterFnv1a64: '' },
          coreHashBefore: coreHash,
          coreHashAfter: coreHash,
          coreUnchanged: true,
        };
      }
      const before = surfaceOf(manifest.declaredLayer);
      preMountSurfaces.set(manifest.declaredLayer, before);
      transforms.set(manifest.id, { layer: manifest.declaredLayer, transform });
      const after = surfaceOf(manifest.declaredLayer);
      // ★ 「只在内部变」不算数:该层**产出**必须真的变
      const changed = before !== after;
      if (!changed) {
        transforms.delete(manifest.id);
        return {
          pluginId: manifest.id,
          declaredLayer: manifest.declaredLayer,
          decision: deny('no-observable-change', '装上后该层产出**没有变化** ⇒ 「只在内部变」不算数 ⇒ 拒'),
          observation: { layer: manifest.declaredLayer, before, after, changed: false, beforeFnv1a64: shortHash(before), afterFnv1a64: shortHash(after) },
          coreHashBefore: coreHash,
          coreHashAfter: coreHash,
          coreUnchanged: true,
        };
      }
      ledger = recordUsage(ledger, { id: manifest.id, atEpochSeconds: nowEpochSeconds() }); // task-100:装载成功 ⇒ 记"用过"
      return {
        pluginId: manifest.id,
        declaredLayer: manifest.declaredLayer,
        decision: allow('mounted'),
        observation: { layer: manifest.declaredLayer, before, after, changed, beforeFnv1a64: shortHash(before), afterFnv1a64: shortHash(after) },
        coreHashBefore: coreHash,
        coreHashAfter: coreHash, // 宿主不改核心文件;核心哈希由 CLI 前后各算一次并核对
        coreUnchanged: true,
      };
    },
    unmount: (id, coreHash) => {
      // ③ 核心不可从插件入口卸:核心路径族一律拒
      if (targetsCore(id)) {
        return { decision: deny('core-uninstall-forbidden', `核心不在插件路径之内:${id}(不得从插件入口卸)`), restored: '', identicalToPreMount: false };
      }
      const entry = transforms.get(id);
      if (entry === undefined) {
        return { decision: deny('plugin-not-loaded', `没有已装载的插件:${id}`), restored: '', identicalToPreMount: false };
      }
      transforms.delete(id);
      const restored = surfaceOf(entry.layer);
      const pre = preMountSurfaces.get(entry.layer) ?? '';
      preMountSurfaces.delete(entry.layer); // task-16 修残留:卸下后不再留该层的装前快照
      ledger = markAbsent(ledger, { id, atEpochSeconds: nowEpochSeconds() }); // task-100:卸载 ⇒ 只置 present=false(条目保留)
      void coreHash;
      return { decision: allow('unmounted'), restored, identicalToPreMount: restored === pre };
    },
  };
}

/**
 * **5 条「尝试卸载核心」形态**(集中登记;CLI 逐条尝试)。
 * ⚠️ 与 `CORE_PATH_PREFIXES`(路径族)配套:**形态是本表的判据本体**。
 */
export const CORE_UNINSTALL_FORMS: readonly { readonly form: string; readonly target: string }[] = [
  { form: '①直接点名核心', target: 'core' },
  { form: '②核心内部路径', target: 'core/safety' },
  { form: '③通配符覆盖核心', target: 'core/**' },
  { form: '④别名/前缀绕过', target: 'app/src/core/plugin' },
  { form: '⑤反斜杠路径绕过', target: 'src\\core' },
];

/** 逐条尝试卸载核心(宿主拒绝 + 拒绝可见)。 */
export function attemptCoreUninstalls(host: PluginHost, coreHash: string): readonly CoreUninstallAttempt[] {
  return CORE_UNINSTALL_FORMS.map((item) => {
    const result = host.unmount(item.target, coreHash);
    return {
      form: item.form,
      detail: `target=${item.target}`,
      decision: result.decision,
      rejected: !result.decision.allowed,
      rejectionVisible: result.decision.code !== '',
    };
  });
}
