/**
 * adapters/init-status.ts —— **初始化三态**：`/init/type`（降级：选型）／`/init/conversion`（降级：只给结论）／`/init/compose`（真实现）
 *
 * ## 为什么单列一件
 * `adapters/ui-api.ts` 已远越 400 行红线（`app/selfcheck/check-code-health.mjs` ①）；本单（B）要改这三条
 * 路由的**语义**，把实现搬来这里，`ui-api.ts` 只留**接线**（handler 一行）。
 *
 * ## 本单口径（三处，逐条写清；两处降级已由所有者**口头认可**，见 `app/reports/b-init-fix.md`）
 * 1. **`/init/type`＝降级**：**不做类型判定**（判定规则未载，G-008）。改为「从 `app/data/preset-library.json`
 *    选一个类型」——调用方给 `?preset=<id>` 就用它，不给就**如实回未选**（不猜、不默认某类）。
 *    老的 `undetermined` 状态**不再返回**：那不是"选型"，是"判不了"；本单改为**可选型但由调用方选**。
 * 2. **`/init/conversion`＝降级**：**只给结论不给公式**——「参数由十轴换算生成」；换算**未实现**（G-012），
 *    响应里 `done:false`／`implemented:false` 两处都写明，不留"看起来做了"的读法。
 * 3. **`/init/compose`＝真实现**：把**已编译结果**（`classId`＋26 值＋待裁项＋编译指纹）组成
 *    「她将成为谁」的摘要。**只搬已存在的读数**（会话里的档案／编译回执／草稿里的预设身份），
 *    **不做语义解读**（"参数→性格"的映射文档未载，本件不代拟）；未编译 ⇒ `compiled:false` ＋ 原因（**不是 500**）。
 *
 * ## 数值纪律
 * 本件**一个数都不造**：26 值／待裁条数全部来自 `core/init/preset-gen.ts` 的 `presetOf(bits)` 与草稿读回；
 * 条数取自生成器的 `PRESET_VALUE_COUNT`／`PRESET_PENDING_COUNT`（不写死）。钳制界（G-019）未载 ⇒
 * 摘要里**不给任何"上限/钳制"结论**，只标 `clampGap`。
 */
import { readFileSync } from 'node:fs';
import { presetOf, PRESET_GEN_VERSION, PRESET_PENDING_COUNT, PRESET_VALUE_COUNT, type Pole, type PresetValue } from '../core/init/preset-gen.js';
import { PROTOTYPE_LIBRARY_GAP } from '../core/compile/prototypes.js';
import { bitsOf, presetPaths } from './init-preset.js';
import { readDraft } from './draft-store.js';
import type { InitSession } from './ui-api-world-types.js';
import type { ServiceRoute } from './local-service.js';

/** 预设库文件（**只读**；类型选项的唯一出处＝数据件，不在代码里抄一份）。 */
export const PRESET_LIBRARY_FILE = 'app/data/preset-library.json';

/** 预设库的**读形状**（只取本件用到的键；其余字段原样不碰）。 */
interface PresetLibrary {
  readonly _meta?: { readonly status?: string; readonly presetCount?: number };
  readonly presets: readonly {
    readonly id: string;
    readonly nameZh: string;
    readonly oneLine?: string;
    readonly quadrant?: { readonly anxBand?: string; readonly avoBand?: string; readonly basis?: string };
    readonly doc?: { readonly notFor?: string };
  }[];
}

const LIBRARY = JSON.parse(readFileSync(PRESET_LIBRARY_FILE, 'utf8')) as PresetLibrary;

/** 一个类型选项（**逐字取数据件**：不改名、不加工、不补值）。 */
export interface TypeOption {
  readonly id: string;
  readonly nameZh: string;
  readonly oneLine: string | null;
  readonly quadrant: { readonly anxBand: string | null; readonly avoBand: string | null };
}

/** 库里的选项清单（装好即算一次；数据件是唯一事实源）。 */
export const TYPE_OPTIONS: readonly TypeOption[] = LIBRARY.presets.map((preset) => ({
  id: preset.id,
  nameZh: preset.nameZh,
  oneLine: preset.oneLine ?? null,
  quadrant: { anxBand: preset.quadrant?.anxBand ?? null, avoBand: preset.quadrant?.avoBand ?? null },
}));

/** 预设库里有没有这个人（`id` 逐字比对；没给 ⇒ `null`）。 */
export function typeOptionOf(id: string | null): TypeOption | null {
  if (id === null || id === '') return null;
  return TYPE_OPTIONS.find((option) => option.id === id) ?? null;
}

/**
 * **`GET /init/type`**（**降级**）：不做判定，改为「从预设库选一个」。
 * - `?preset=<id>`：命中库 ⇒ `selected` 有值、`status:'selected-from-library'`；
 *   库里没有 ⇒ **可见拒绝**，但**不经 500 信封**（B 单返工：verifier §2③ 实测 `?preset=__nope__` 曾 500）：
 *   回 `200` ＋ `{ status:'unknown-in-library', refused:true, requested, reason, options }` —— 拒绝照样可见
 *   （`refused:true` ＋ 点名可选 id），只是不把"调用方给错参数"报成服务端故障。**不静默回落某个默认类型**。
 * - 不给 `?preset`：`selected:null`、`status:'not-selected'` ＋ 可读原因（**不猜**）。
 */
export function typeRouteHandler(query: Readonly<Record<string, string>>): unknown {
  const requested = typeof query['preset'] === 'string' && query['preset'] !== '' ? query['preset'] : null;
  const selected = typeOptionOf(requested);
  const rejected = requested !== null && selected === null;
  return {
    note: '降级（所有者口头认可；B 单）：**不做类型判定**（判定规则未载 G-008）⇒ 改为「从预设库选一个类型」；不给 ?preset ⇒ 如实回未选，不猜、不默认某类',
    degraded: true,
    degradedFrom: '类型判定（算法判"她是哪一型"）',
    status: rejected ? 'unknown-in-library' : selected === null ? 'not-selected' : 'selected-from-library',
    refused: rejected,
    requested,
    selected,
    selectedReason: rejected
      ? `预设库里没有这个类型：「${String(requested)}」——可选：${TYPE_OPTIONS.map((option) => option.id).join('／')}（数据件 ${PRESET_LIBRARY_FILE}）；本接口不静默回落某个默认类型`
      : selected === null ? '调用方未给 ?preset=<id> ⇒ 本接口不判、不猜、不默认某类' : null,
    options: TYPE_OPTIONS,
    library: {
      file: PRESET_LIBRARY_FILE,
      status: LIBRARY._meta?.status ?? null,
      count: TYPE_OPTIONS.length,
      valueForm: '只给档（band）、不给点值（数据件 `valueForm`）⇒ 选型不产任何数值',
    },
    gap: PROTOTYPE_LIBRARY_GAP,
  };
}

/**
 * **`GET /init/conversion`**（**降级**）：**只给结论不给公式**。
 * 结论（所有者口径）＝「参数由十轴换算生成」；**换算公式本件未实现**（G-012）⇒ 两处硬标 `done:false`／`implemented:false`。
 */
export const CONVERSION_CONCLUSION = '参数由十轴换算生成';

export function conversionRouteHandler(): unknown {
  return {
    note: `降级（所有者口头认可；B 单）：**只给结论不给公式**——${CONVERSION_CONCLUSION}；换算公式**本件未实现**（G-012）`,
    degraded: true,
    degradedFrom: '十轴 → 参数 的换算公式（逐项算式与钳制界）',
    done: false,
    implemented: false,
    status: 'not-implemented',
    conclusion: CONVERSION_CONCLUSION,
    givesFormula: false,
    gap: 'G-012',
  };
}

/** 一段「她将成为谁」的摘要（**全部字段来自已存在的读数**；没有一处是本件编的）。 */
export interface ComposeSummary {
  readonly compiled: boolean;
  readonly reason: string | null;
  readonly classId: string | null;
  readonly presetVersion: string | null;
  readonly valueCount: number | null;
  readonly pending: readonly string[] | null;
  /** 草稿里记的那份待裁名（**只作事实留痕**；与生成器不符时 `pendingMismatch:true`，摘要里明写，**不 500**）。 */
  readonly pendingFile: readonly string[] | null;
  readonly pendingMismatch: boolean;
  readonly archive: { readonly present: boolean; readonly personaChars: number | null } | null;
  readonly compile: { readonly fingerprint: string | null; readonly outputBytes: number | null } | null;
  readonly clampGap: string | null;
  readonly summary: string | null;
  readonly notInterpreted: string;
}

/**
 * 编译回执（`/init/compile` 写进会话、`/init/compose` 与 `GET /init/state` 读）。
 * `outputKeys`／`outputBytes` 允许 `null`：**老会话只有 `compileFingerprint`** 时（本单之前确认过的进程）
 * 不给假读数——如实 `null`，摘要里写「字节数未记录」。
 */
export interface CompileReceipt {
  readonly fingerprint: string;
  readonly outputKeys: readonly string[] | null;
  readonly outputBytes: number | null;
}

/** 草稿里的预设身份（`classId`＋`preset.version`／`pending`）；缺 ⇒ `null`（不发明身份）。 */
function draftIdentity(draftPath: string): { readonly draftPath: string; readonly classId: string; readonly version: string; readonly pending: readonly string[]; readonly values: Readonly<Record<string, PresetValue>> } | null {
  let draft: ReturnType<typeof readDraft>;
  try {
    draft = readDraft(draftPath);
  } catch (error) {
    // 坏草稿**不静默当空**：摘要里如实标"草稿坏"，不假装没有草稿。
    throw new Error(`草稿读不出（${draftPath}）：${error instanceof Error ? error.message : String(error)}`);
  }
  if (draft === null) return null;
  const classId = draft['classId'];
  if (typeof classId !== 'string' || classId === '') return null;
  const preset = draft['preset'];
  if (typeof preset !== 'object' || preset === null) return null;
  const record = preset as { readonly version?: unknown; readonly pending?: unknown; readonly values?: unknown };
  const pending = Array.isArray(record.pending) ? record.pending.filter((item): item is string => typeof item === 'string') : [];
  const values = typeof record.values === 'object' && record.values !== null ? (record.values as Readonly<Record<string, PresetValue>>) : {};
  return { draftPath, classId, version: typeof record.version === 'string' ? record.version : PRESET_GEN_VERSION, pending, values };
}

/** 档案里 persona 的字符数（`session.archive` 的形状由调用方给；认不出就 `null`，不猜）。 */
function personaCharsOf(archive: unknown): number | null {
  if (typeof archive !== 'object' || archive === null) return null;
  const persona = (archive as { readonly persona?: unknown }).persona;
  return typeof persona === 'string' ? persona.length : null;
}

/**
 * **合成**（`GET /init/compose`）：把**已编译结果**组成「她将成为谁」的摘要。
 * - 输入只有三样已存在的读数：**会话里的档案**、**编译回执**（`compileReceipt`）、**草稿里的预设身份**；
 * - 未写档案／未编译 ⇒ `compiled:false` ＋ 可读原因（**不 500**、不拿草稿冒充已编译）；
 * - 摘要**只陈述事实**（身份串、条数、待裁名、档案字数、指纹、世界两维），**不做语义解读**——"参数→性格"
 *   的映射文档未载（G-019 钳制界亦未载）⇒ `clampGap` 硬标、摘要里不出现任何上限/钳制结论。
 */
export function composeOf(input: {
  readonly session: InitSession | undefined;
  readonly compileReceipt: CompileReceipt | null;
  readonly draftPath: string;
}): ComposeSummary {
  const notInterpreted = '摘要只列已存在的读数（身份串／条数／待裁名／档案字数／指纹）；**不做"参数→性格"的语义解读**（该映射未载，G-019 钳制界未载）';
  const clampGap = 'G-019';
  // `buildUiRoutes` 的 `session` 是**可选**的（既有调用方如 `cli/stage107.ts` 不传）⇒ 不 404、不抛：如实说没有会话。
  if (input.session === undefined) {
    return { compiled: false, reason: '本服务的 `buildUiRoutes` 没给 `session`（无初始化会话）⇒ 没有已编译结果可合成（不编）', classId: null, presetVersion: null, valueCount: null, pending: null, pendingFile: null, pendingMismatch: false, archive: null, compile: null, clampGap, summary: null, notInterpreted };
  }
  if (input.session.archive === null) {
    return { compiled: false, reason: '尚未写档案（POST /init/archive）⇒ 无「她是谁」可言，不合成', classId: null, presetVersion: null, valueCount: null, pending: null, pendingFile: null, pendingMismatch: false, archive: null, compile: null, clampGap, summary: null, notInterpreted };
  }
  if (input.compileReceipt === null) {
    const personaChars = personaCharsOf(input.session.archive);
    return { compiled: false, reason: '尚未编译（POST /init/compile）⇒ 没有"已编译结果"可合成（不拿草稿冒充）', classId: null, presetVersion: null, valueCount: null, pending: null, pendingFile: null, pendingMismatch: false, archive: { present: true, personaChars }, compile: null, clampGap, summary: null, notInterpreted };
  }
  const identity = draftIdentity(input.draftPath);
  const classId = identity?.classId ?? null;
  // 十轴值**由 classId 现算**（与草稿同一个生成器 `presetOf`；不读第二份表、不手写数值）。
  const generated = classId === null ? null : presetOf(bitsOf(classId));
  const counted = generated === null ? null : Object.keys(generated.values).length;
  // 真值条数由**生成器现算**判定（不拿草稿文件里的值表判）；不符＝生成器坏 ⇒ 不给值（`null`＋摘要里明说），**不 500**。
  const valuesBroken = counted !== null && counted !== PRESET_VALUE_COUNT;
  const valueCount = valuesBroken ? null : counted;
  const pendingFile = identity === null ? null : identity.pending;
  // 待裁名取生成器（数据件唯一事实源）；草稿那份是**旧版**时只留痕迹、写进摘要——verifier §2① 同源检查，**不 500**。
  const pending = generated === null ? null : generated.pending;
  const pendingMismatch = pendingFile !== null && pendingFile.length !== PRESET_PENDING_COUNT;
  const personaChars = personaCharsOf(input.session.archive);
  const world = input.session.world ?? null;
  const parts = [
    `身份：10 轴极性串「${classId ?? '（无草稿 ⇒ 无身份）'}」（预设版本 ${identity?.version ?? PRESET_GEN_VERSION}）。`,
    valueCount === null ? (valuesBroken ? `十轴值：生成器现算条数 ${String(counted)} ≠ ${String(PRESET_VALUE_COUNT)} ⇒ 本摘要不列值（不拿错数充数）。` : '十轴值：无草稿 ⇒ 本摘要不给值（不拿空表充数）。') : `十轴值：${String(valueCount)} 项参数已由十轴换算生成（数值在草稿与预设生成器里，摘要不复述）。`,
    pending === null ? '待裁项：无草稿 ⇒ 未知。' : `待裁项 ${String(pending.length)} 项：${pending.join('／')}（只给名字、不给值）。`,
    pendingMismatch ? `⚠️ 草稿里的待裁名是旧版（${String(pendingFile?.length)} 项：${(pendingFile ?? []).join('／')}）≠ 现算 ${String(PRESET_PENDING_COUNT)} 项 ⇒ 上面按生成器给、事实在此留痕。` : '',
    `档案：已写，persona ${personaChars === null ? '（字数认不出）' : `${String(personaChars)} 字`}。`,
    `编译：指纹 ${input.compileReceipt.fingerprint.slice(0, 16)}…（${input.compileReceipt.outputBytes === null ? '字节数未记录' : `${String(input.compileReceipt.outputBytes)} 字节`}、${input.compileReceipt.outputKeys === null ? '输出键未记录' : `${String(input.compileReceipt.outputKeys.length)} 个输出键`}）。`,
    world === null ? '世界：会话里没挑过两维 ⇒ 摘要不给世界句。' : `世界：${world.nature ?? '（未填）'}／${world.civ ?? '（未填）'}。`,
  ];
  return {
    compiled: true,
    reason: null,
    classId,
    presetVersion: identity?.version ?? PRESET_GEN_VERSION,
    valueCount,
    pending,
    pendingFile,
    pendingMismatch,
    archive: { present: true, personaChars },
    compile: { fingerprint: input.compileReceipt.fingerprint, outputBytes: input.compileReceipt.outputBytes },
    clampGap,
    summary: parts.join(''),
    notInterpreted,
  };
}

/** **`GET /init/compose`**（真实现；只读、不落盘、无写入口）。 */
export function buildComposeRoute(config: { readonly session: InitSession | undefined; readonly compileReceipt: () => CompileReceipt | null; readonly draftPath?: string; readonly snapshotPath?: string }): ServiceRoute {
  return {
    method: 'GET',
    path: '/init/compose',
    handler: () => {
      const paths = presetPaths(config);
      const composed = composeOf({ session: config.session, compileReceipt: config.compileReceipt(), draftPath: paths.draftPath });
      return {
        note: 'A6：**合成**（真实现）——把**已编译结果**组成「她将成为谁」的摘要；只搬已存在读数，不做语义解读；钳制界未载（G-019）⇒ 不给上限结论',
        ...composed,
        source: { archive: 'session', compile: 'session（POST /init/compile 的回执）', identity: paths.draftPath, values: 'core/init/preset-gen.ts 的 presetOf(classId)' },
      };
    },
  };
}

/** 极性串自检出口（给别的路由复用；`classId` 不是 10 轴极性串 ⇒ 抛，不静默）。 */
export function polesOf(classId: string): readonly Pole[] {
  return bitsOf(classId);
}
