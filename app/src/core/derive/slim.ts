/**
 * core/derive/slim.ts —— **断面瘦身口径**：哪些是输入／状态（要存）、哪些是派生（只现算，不落盘）
 *
 * 依据 `app/reports/d6-init-audit.md` §8b（「真正该存的输入与状态」表）与 `app/scripts/check-registry.mjs`
 * 的 `droppable` 标记（`app/data/param-registry.json`：断面派生 53 条 `droppable=true`，唯一例外 `character.memory.count`）。
 *
 * - **派生块**（`DERIVED_SNAPSHOT_BLOCKS`）＝写侧**不落盘**、读侧由 `deriveSnapshotView` 现算补回；
 *   块内叶子逐条对应 A1 登记的 53 条（26＋9＋6＋5＋5＋`gaps`＋`pending`）。
 * - **输入／状态路径**（`INPUT_STATE_PATHS`）＝瘦身后**保留**的路径（含两处常量 `schema`／`preset.version`、
 *   数据件抄录 `preset.pending`）。
 * - 本件不做写入（写路径归 B2 的 `adapters/snapshot-entry.ts`／`draft-store.ts`）：只给「瘦身投影」「补回视图」
 *   「拍平成叶子路径」三个纯函数，供写侧与核验共用同一份清单（防两侧各写一份口径）。
 */
import { deriveSnapshotView, type SnapshotView, type SnapshotViewDeps, type SnapshotViewInputs } from './snapshot-view.js';

const isObj = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** 派生路径（写侧不落盘）。**13 个块级路径 + 5 个 `character.proactive` 读数 + 5 个 `world` 字段 + 2 个顶层数组**。
 * `R2` 追加（原 11 条不改）：本轮**读数**也不落盘 —— 它们每轮重算，落盘只会让下一轮读到上一轮的旧数：
 * - `character.derived`：VAD 三量（读侧由情绪当前值现算，`snapshot-view.ts:derivedOfValues`）；
 * - `character.appraisal`：s5 评价六维（**要模型看本轮输入**才出得来 ⇒ 读侧不代算，缺就报缺）；
 * - `character.proactive.rate|timeLeg|emoLeg|at|reason`：主动表达率的**读数**（回合开始由 `proactiveStamp` 现算）。
 *   ⚠️ 同块下的 `character.proactive.settle` 是**状态**（区间结算：`lastRefreshAt`／`pendingEvents`／…），
 *   不在本清单里 ⇒ 照旧落盘（`adapters/entry-pipeline.ts:withSettleState`）。
 * 依据 `app/reports/d6-init-audit.md` §8b 与 `app/scripts/check-registry.mjs` 的 `droppable` 标记（`app/data/param-registry.json`）。 */
export const DERIVED_SNAPSHOT_BLOCKS: readonly string[] = [
  'preset.values',
  'character.emotionResting', 'character.affectionBase', 'character.expression',
  'character.derived', 'character.appraisal',
  'character.proactive.rate', 'character.proactive.timeLeg', 'character.proactive.emoLeg',
  'character.proactive.at', 'character.proactive.reason',
  'world.weather', 'world.daypart', 'world.section', 'world.description', 'world.weatherWeights',
  'gaps', 'pending',
];

/** 上面清单里**读侧现算不上**的那几块（本轮读数：要么要模型，要么要回合开始时的事件／记忆）——
 *  `derived-read.ts` 的清单自检只认 `VIEW_RECOMPUTED_BLOCKS`，免得要求视图交出它算不出的块（那只能靠编值）。 */
const NOT_RECOMPUTED_BY_VIEW: readonly string[] = [
  'character.appraisal',
  'character.proactive.rate', 'character.proactive.timeLeg', 'character.proactive.emoLeg',
  'character.proactive.at', 'character.proactive.reason',
];

/** **读侧视图能现算**的派生块（＝`deriveSnapshotView` 的产出；`derived-read.ts` 用它做清单自检）。
 *  由 `DERIVED_SNAPSHOT_BLOCKS` 减去 `NOT_RECOMPUTED_BY_VIEW` 得出 ⇒ 两侧不会各写一份清单。 */
export const VIEW_RECOMPUTED_BLOCKS: readonly string[] = DERIVED_SNAPSHOT_BLOCKS.filter((path) => !NOT_RECOMPUTED_BY_VIEW.includes(path));

/** 输入／状态路径（瘦身后保留；缺就不出现——本件**不补 0、不补 `{}`**）。 */
export const INPUT_STATE_PATHS: readonly string[] = [
  'schema', 'classId', 'preset.version', 'preset.pending',
  'character.archive', 'character.emotion', 'character.affection', 'character.memory.count',
  'world.nature', 'world.civ', 'world.seed', 'world.seedSource',
  'at', 'turn',
];

/** 按路径取块（缺 ⇒ `undefined`；不做类型断言、不造值）。
 *  `derived-read.ts` 的读侧块自检也用这一份（清单与取块只有一处写法），故导出。 */
export function blockAt(raw: Record<string, unknown>, path: string): unknown {
  let node: unknown = raw;
  for (const key of path.split('.')) {
    if (!isObj(node)) return undefined;
    node = node[key];
  }
  return node;
}

/** 按路径写块（父块不存在 ⇒ 建 `{}`；只用于**补回视图**，不用于写盘）。 */
function putAt(target: Record<string, unknown>, path: string, value: unknown): void {
  const keys = path.split('.');
  let node: Record<string, unknown> = target;
  for (const key of keys.slice(0, -1)) {
    const next = node[key];
    node = isObj(next) ? next : (node[key] = {});
  }
  node[keys[keys.length - 1]] = value;
}

/** 原始断面对象 ⇒ 现算输入（缺的字段**原样缺**，由 `deriveSnapshotView` 抛错点名，不默认）。 */
export function inputsOfSnapshot(raw: Record<string, unknown>): SnapshotViewInputs {
  const character = isObj(raw['character']) ? raw['character'] : {};
  const world = isObj(raw['world']) ? raw['world'] : {};
  // 〔R68〕断面顶层 `initParams.affectionBase`（R50 的块）：成长回写过的基座 ⇒ 视图拿它当 `character.affectionBase`。
  // **只有它是「对象且非空」时才交出去**：形状／逐维数值的硬校验在 `snapshot-view.ts:assertPersistedBase`
  // （坏块在那里抛，不在这里静默丢掉——丢掉会让视图回落 `classId` 现算，把写回的基座吞掉）。
  const initParams = isObj(raw['initParams']) ? raw['initParams'] : undefined;
  const persistedBase = initParams === undefined ? undefined : initParams['affectionBase'];
  return {
    classId: typeof raw['classId'] === 'string' ? raw['classId'] : '',
    at: typeof raw['at'] === 'number' ? raw['at'] : null,
    turn: typeof raw['turn'] === 'number' ? raw['turn'] : null,
    ...(isObj(persistedBase) ? { initParamsAffectionBase: persistedBase as Readonly<Record<string, number>> } : {}),
    character: {
      archive: isObj(character['archive']) ? (character['archive'] as Readonly<Record<string, string>>) : undefined,
      emotion: isObj(character['emotion']) ? (character['emotion'] as Readonly<Record<string, number>>) : undefined,
      affection: isObj(character['affection']) ? (character['affection'] as Readonly<Record<string, number>>) : undefined,
      memory: isObj(character['memory']) ? (character['memory'] as { readonly count?: number }) : undefined,
    },
    world: {
      nature: typeof world['nature'] === 'string' ? world['nature'] : undefined,
      civ: typeof world['civ'] === 'string' ? world['civ'] : undefined,
      seed: typeof world['seed'] === 'string' ? world['seed'] : undefined,
      seedSource: typeof world['seedSource'] === 'string' ? world['seedSource'] : undefined,
    },
  };
}

/** 视图 ⇒ 补回用的 patch（逐块；块内的叶子不再细分）。 */
function patchOf(view: SnapshotView): readonly (readonly [string, unknown])[] {
  return [
    ['preset.values', view.preset.values],
    ['character.emotionResting', view.character.emotionResting],
    ['character.affectionBase', view.character.affectionBase],
    ['character.expression', view.character.expression],
    ['character.derived', view.character.derived],
    ['world.weather', view.world.weather],
    ['world.daypart', view.world.daypart],
    ['world.section', view.world.section],
    ['world.description', view.world.description],
    ['world.weatherWeights', view.world.weatherWeights],
    ['gaps', view.gaps],
    ['pending', view.pending],
  ];
}

/** **瘦身投影**：只留输入／状态；被剔掉的派生路径逐条记在 `removed`（写侧与核验都要的读数）。 */
export function slimSnapshotOf(raw: Record<string, unknown>): { readonly slim: Record<string, unknown>; readonly removed: readonly string[] } {
  const slim: Record<string, unknown> = {};
  for (const path of INPUT_STATE_PATHS) {
    const value = blockAt(raw, path);
    if (value !== undefined) putAt(slim, path, structuredCloneSafe(value));
  }
  const removed = DERIVED_SNAPSHOT_BLOCKS.filter((path) => blockAt(raw, path) !== undefined);
  return { slim, removed };
}

/** 补回视图：输入／状态原样 ＋ 53 条派生现算（键序不保证与旧文件相同；值逐条相同由 `_tmp/b1/compare.mjs` 对账）。 */
export function applySnapshotView(raw: Record<string, unknown>, deps: SnapshotViewDeps = {}): Record<string, unknown> {
  const view = deriveSnapshotView(inputsOfSnapshot(raw), deps);
  const filled: Record<string, unknown> = { ...raw };
  for (const [path, value] of patchOf(view)) putAt(filled, path, value);
  if (!isObj(filled['character'])) filled['character'] = {};
  return filled;
}

/** `structuredClone` 在本仓 TS lib 里不保证可用 ⇒ 只对可打印 JSON 值做深拷贝（断面全是 JSON 值）。 */
function structuredCloneSafe(value: unknown): unknown {
  return value === undefined ? undefined : (JSON.parse(JSON.stringify(value)) as unknown);
}

/** 拍平：视图 ⇒ **53 条叶子路径**（26＋9＋6＋5＋5＋`gaps`＋`pending`）＋各自的值，供逐字对账。 */
export function derivedLeafPaths(view: SnapshotView): readonly { readonly path: string; readonly value: unknown }[] {
  const leaves: { path: string; value: unknown }[] = [];
  const pushBlock = (prefix: string, block: Readonly<Record<string, unknown>>): void => {
    for (const [key, value] of Object.entries(block)) leaves.push({ path: `${prefix}.${key}`, value });
  };
  pushBlock('preset.values', view.preset.values);
  pushBlock('character.emotionResting', view.character.emotionResting);
  pushBlock('character.affectionBase', view.character.affectionBase);
  pushBlock('character.expression', view.character.expression);
  pushBlock('character.derived', view.character.derived);
  leaves.push({ path: 'world.weather', value: view.world.weather });
  leaves.push({ path: 'world.daypart', value: view.world.daypart });
  leaves.push({ path: 'world.section', value: view.world.section });
  leaves.push({ path: 'world.description', value: view.world.description });
  leaves.push({ path: 'world.weatherWeights', value: view.world.weatherWeights });
  leaves.push({ path: 'gaps', value: view.gaps });
  leaves.push({ path: 'pending', value: view.pending });
  return leaves;
}
