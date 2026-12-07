/**
 * core/trace-store.ts —— **回合缓存落盘**：一轮一个文件 `app/runtime/turns/<turn>.json`（轮末整份），**留 50 轮**（超出删最旧）。
 *
 * 〔H35·F3〕**本件不再自己写轮档**：注入 `TurnLanding`（装配点给，产品里＝`core/main.ts` 的 `MainIo`）后
 * ① 先把这一轮的数据追加进**自己的缓存片区** `<cacheRoot>/trace-turn.json`，② 再交 main 的 `writeTurn` 原子落盘
 * （`.tmp`→`rename`→回读校验在 main 那边发生）。回执 `landed:'main'` 即「本件零写盘」。
 * 未装端口 ⇒ 走旧写口，回执 `landed:'trace-store'`（**如实标出**，不假装已收口；读数见 `turnLandingReadout()`）。
 * 端口注入与调用方目录不一致 ⇒ **抛**（`TurnLandingError`），不将错就错地写岔目录。
 * 本件**没有**时钟：片区条目的 `at`／`created` 全取端口给的 `now()`，本件不取 `Date.now()`、不设单位。
 *
 * 同源：只写 `TurnContext.toJSON()` 那一份对象，不另算一份；本件不派生数值、不判冲击。
 * **轮号来源唯一**（硬口径 1）：`turns/` 目录里**最大文件序号 ＋ 1**（没有文件 ⇒ 1）；**不读**断面 `turn`、`at` 或调用方传参。
 * **禁覆写历史**（硬口径 2）：目标文件已存在 ⇒ 抛错（写前显式 `existsSync` 检查），旧轮一字不动。
 * **原子 id 归一**（硬口径 3）：写入时按**指派轮号**写成 `<轮号>#<轮内序号>`（从 0 起），磁盘上 `turn` 与 id 同源。
 * 另有**出生基线** `0000.json`（turn=0，初始化那一轮；`writeBirthBaseline`，见下）——同一目录，但**不在保留口径内**：
 * 它是初始化三件不可逆物之一（`core/init/idempotency.ts`），被 `pruneTurns` 删掉就等于少一道「已初始化」闸。
 * 只删本件认得的 `<整数>.json`，目录里其它文件不动（不替别人收拾）。
 * **写入校验（B3）**：落盘前按 `app/data/turn-cache-schema.json` 逐字段核（`validateTurnCache`）——缺字段／`null` 无码／码为 `missing` ⇒ 抛，盘上不留半份文件。
 */

import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

import { openPartition } from './cache/partition.js';
import { entryOf } from './cache/types.js';

/* ══════════════════════════════════════════════════════════════════════════════════
 * 〔H35·F3〕**轮档走缓存片区，落盘交给 main**
 *
 * ## 改前（本件自己写盘）
 * `writeTurnFile`／`writeBirthBaseline` 自己 `mkdirSync` ＋ `writeFileSync` 写
 * `app/runtime/turns/<turn>.json`：写口散在 core 里，谁写的、写没写、写在哪，只能靠 grep 反推。
 *
 * ## 改后（注入落盘端口；本件只交数据）
 * 注入 `TurnLanding` 之后，本件**不再碰盘**：
 * 1. **写自己的片区**：`<cacheRoot>/trace-turn.json` 追加一条 `{trace, owner:'trace-turn', created, data:{turn, signalSeq, payload}}`
 *    ——轮档数据先落在缓存片区（片区名本件所有，别人只读）；`trace.seq` 只装**信号号**，轮号只在 `data.turn`
 *    （〔H39·FB·B2〕见 `stageTurn`）；
 * 2. **交 main 落盘**：`landing.writeTurn(turn, payload)`（产品里就是 `core/main.ts` 的 `io.writeTurn`）＋
 *    有 `drain` 就当场排空（main 的原子写 `.tmp`→`rename`→回读校验在那边发生）。
 *
 * ## 缺注入／错注入
 * - **没装端口** ⇒ 本件仍走旧写口，但**回执写明** `landed:'trace-store'`（不是静默、不假装已收口）；
 *   扫描读数因此可判「产品路径上到底谁写的」。
 * - **装了端口但 `turnsDir` 与调用方给的目录不一致** ⇒ **抛**（`TurnLandingError`，点名两个目录）：
 *   否则「按 A 目录算轮号、往 B 目录写文件」，历史会被静默写岔。
 * - 没装端口 ⇒ **不**在这里抛（`/turn` 是既有产品入口，抛＝当轮 500）；收口由装配点注入一行完成，
 *   缺格读数见 `turnLandingReadout()`。
 *
 * ## 数值纪律
 * 本件不取钟：片区条目的 `trace.at`／`created` 全部取**注入端口给的 `now()`**；不注入就没有条目（走旧写口）。
 * ══════════════════════════════════════════════════════════════════════════════════ */

/** 本件写的片区名（`<cacheRoot>/trace-turn.json`）；一个模块只写自己片区。 */
export const TRACE_TURN_PARTITION = 'trace-turn';

/** 端口错（缺 `now`／`turnsDir` 对不上）；与「缺注入」分开报，便于判据分流。 */
export class TurnLandingError extends Error {
  constructor(message: string) {
    super(`[trace-store] ${message}`);
    this.name = 'TurnLandingError';
  }
}

/**
 * **落盘端口**（装配注入）：`core/main.ts` 的 `MainIo` 结构上满足本体（见 `landingFromMainIo`）。
 * - `cacheRoot`：本件写自己片区用的根（**注入值**，本件不自定位）；
 * - `turnsDir`：main 实际写轮档的目录（给了就与调用方传的 `dir` 对账，不一致 ⇒ 抛）；
 * - `now`：本件的钟（条目 `at`／`created` 取它，单位由装配方统一）；
 * - `seq`：可选，**当前正在处理的信号号**（`core/main.ts` 的 `MainIo.seqOf`）；不在信号期 ⇒ 回 `null`。
 *   〔H39·FB·B2〕它只用来填缓存条目的 `trace.seq`（那一栏**只装信号号**，不装轮号）。
 * - `writeTurn`：把轮档交给 main（产品＝`MainIo.writeTurn`）；
 * - `drain`：可选，`MainIo.drain`（给了就当场排空，写不成当场抛）。
 */
export interface TurnLanding {
  readonly cacheRoot: string;
  readonly turnsDir?: string;
  readonly now: () => number;
  /** 〔H39·FB·B2〕当前信号号（不在信号期 ⇒ `null`）。缺这一格 ⇒ 本件按「无信号期」记 `0`。 */
  readonly seq?: () => number | null;
  readonly writeTurn: (turn: number | string, value: unknown) => void;
  readonly drain?: () => unknown;
}

/** 装配点一行接上：`installTurnLanding(landingFromMainIo(main.io, () => clock.now().epochSeconds))`。 */
export function landingFromMainIo(
  io: {
    readonly paths: () => { readonly cacheRoot: string; readonly turnsDir: string };
    readonly writeTurn: (turn: number | string, value: unknown) => void;
    /** 〔H39·FB·B2〕有这一格 ⇒ 轮档条目的 `trace.seq` 记真信号号（`MainIo` 已有；不给 ⇒ 记 `0`＝无信号期）。 */
    readonly seqOf?: () => number | null;
    readonly drain?: () => unknown;
  },
  now: () => number,
): TurnLanding {
  const paths = io.paths();
  return {
    cacheRoot: paths.cacheRoot,
    turnsDir: paths.turnsDir,
    now,
    ...(io.seqOf === undefined ? {} : { seq: () => io.seqOf!() }),
    writeTurn: (turn, value) => io.writeTurn(turn, value),
    ...(io.drain === undefined ? {} : { drain: () => io.drain!() }),
  };
}

let installedLanding: TurnLanding | null = null;
/** 已交 main 落盘的轮数／仍走旧写口的轮数（判据读这两个数，不靠猜）。 */
const landingCounts = { main: 0, legacy: 0 };
/**
 * **缺注入时怎么办**（〔F3〕团队构造；两档都由装配点选，本件不自作主张）：
 * - `'compat'`（本件缺省，留给**没有 main 的进程**——例：`cli/init-first.ts` 的出生基线 `writeBirthBaseline`）：
 *   没装端口 ⇒ 走旧写口，回执 `landed:'trace-store'`。
 * - `'strict'`：没装端口 ⇒ **抛 `TurnLandingError` 并点名 `TurnLanding`**。
 *   **产品装配已选这一档**：`adapters/ui-api-wired.ts:createSignalBridge`（`/turn` 与三条生命周期路由的唯一装配点）
 *   在 `createWiredMain` 之后一行 `installTurnLanding(landingFromMainIo(main.io, …), 'strict')` ⇒ 产品路径上
 *   「本件零写盘、轮档由 main 写」是硬约束，不是口头约定。
 * 两档都**不回退默认路径、不读配置文件**：`strict` 下缺注入就是红。
 */
export type TurnLandingPolicy = 'compat' | 'strict';
let landingPolicy: TurnLandingPolicy = 'compat';
/** 安装落盘端口（`null` ⇒ 摘掉）；`policy` 缺省保留当前档。 */
export function installTurnLanding(landing: TurnLanding | null, policy?: TurnLandingPolicy): void {
  installedLanding = landing;
  if (policy !== undefined) landingPolicy = policy;
}
/** 当前端口（没装 ⇒ `null`）。 */
export function turnLanding(): TurnLanding | null {
  return installedLanding;
}
/** 端口读数：装没装、当前档、各自落了几轮。 */
export function turnLandingReadout(): { readonly installed: boolean; readonly policy: TurnLandingPolicy; readonly landedByMain: number; readonly landedByLegacy: number } {
  return { installed: installedLanding !== null, policy: landingPolicy, landedByMain: landingCounts.main, landedByLegacy: landingCounts.legacy };
}
/** 落盘归属（回执用）：`main`＝已交 main（本件零写盘）；`trace-store`＝仍旧写口。 */
export type TurnLandedBy = 'main' | 'trace-store';

/** 轮档落盘回执（`landed` 是**新增**读数，既有调用方只取 `path`／`chars` 不受影响）。 */
export interface TurnWriteReceipt {
  readonly path: string;
  readonly chars: number;
  readonly nullCodes: readonly NullCodeEntry[];
  readonly landed: TurnLandedBy;
  /** 端口写的片区文件路径（旧写口 ⇒ `null`）。 */
  readonly staging: string | null;
}

/** 取端口并按调用方的目录对账（错注入 ⇒ 抛，不将错就错地写岔目录）。 */
function landingFor(dir: string, landing: TurnLanding | undefined): TurnLanding | null {
  const port = landing ?? installedLanding;
  if (port !== null && port !== undefined) {
    if (port.turnsDir !== undefined && trimDir(port.turnsDir) !== trimDir(dir)) {
      throw new TurnLandingError(`落盘端口的 turnsDir=${JSON.stringify(port.turnsDir)} 与调用方目录 ${JSON.stringify(dir)} 不一致（按一个目录算轮号、往另一个目录写会写岔历史）`);
    }
    return port;
  }
  // 没装端口：`strict` 档当场抛（点名缺哪一格），`compat` 档回 null 让调用方走旧写口
  if (landingPolicy === 'strict') {
    throw new TurnLandingError(`缺注入 TurnLanding（policy=strict）：轮档必须经装配点注入的落盘端口交给 main，本件不许自己写盘`);
  }
  return null;
}

/**
 * **写自己的片区**：轮档数据先落 `<cacheRoot>/trace-turn.json`（追加一条，越界写由缓存层抛）。
 *
 * 〔H39·FB·B2〕**轮号不占 `trace.seq` 那一栏**（审计 `h39-B.md` B2：同名字段在别处装的是信号号，
 * 读盘判据分不清「第几个信号」还是「第几轮」）。改前这一栏写的是 `turn`；改后：
 * - `trace.seq` ＝**当前信号号**（端口 `seq()` 给；不在信号期 ⇒ `0`——与 `INITIAL_CURSOR.seq=0`
 *   「还没有信号」同一含义，**不是轮号**；`core/prompt/call.ts` 的无信号期记录也是这个写法）；
 * - 轮号只出现在 `data.turn`（本来就有），另加一格 `data.signalSeq`（`number | null`）把「那一轮是哪个信号」写实。
 */
function stageTurn(port: TurnLanding, turn: number, payload: unknown): string {
  const at = port.now();
  if (typeof at !== 'number' || !Number.isFinite(at)) throw new TurnLandingError(`端口 now() 必须回有限数，收到 ${JSON.stringify(at)}`);
  const signalSeq = port.seq === undefined ? null : port.seq();
  if (signalSeq !== null && (!Number.isInteger(signalSeq) || signalSeq < 0)) {
    throw new TurnLandingError(`端口 seq() 必须回 null 或非负整数信号号，收到 ${JSON.stringify(signalSeq)}`);
  }
  const partition = openPartition(port.cacheRoot, TRACE_TURN_PARTITION);
  partition.put(entryOf({
    trigger: 'trace-store/writeTurn',
    at,
    seq: signalSeq ?? 0,
    owner: TRACE_TURN_PARTITION,
    created: at,
    data: { turn, signalSeq, payload },
  }));
  return partition.file;
}

/** 轮档 JSON 文本（与 main 的 `jsonText` 同形：两空格缩进＋结尾换行）；只在键序上依赖对象自身。 */
const turnText = (payload: unknown): string => `${JSON.stringify(payload, null, 2)}\n`;

export const TURN_RETENTION = 50; // 所有者指令「留 50 轮」（简报原话）；本件不设别的保留数
const TURN_FILE = /^\d+\.json$/;
const trimDir = (dir: string): string => dir.replace(/[\\/]+$/, '');
const fail = (message: string): never => { throw new Error(`[trace-store] ${message}`) };
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/* ---- 写入校验（B3）：落盘前按 `app/data/turn-cache-schema.json` 逐字段核 ----
 * ① 字典列为必含而缺 ⇒ 抛；② 值为 null、顶层 `nulls` 无同路径条目 ⇒ 抛；③ 码为 `missing`／码不合法／码不在该字段允许集 ⇒ 抛。
 * 合法未定（前三码）收进返回值 `nullCodes`；盘上载体仍照 schema 的顶层 `nulls`（nullEncoding 明令不许两处并存）。出生基线 0000.json 形状不同，不走本尺子。
 */
export const TURN_CACHE_SCHEMA = 'app/data/turn-cache-schema.json';
export const NULL_CODE_LIST = ['not_loaded', 'not_applicable', 'not_yet'] as const;
export interface NullCodeEntry { readonly path: string; readonly code: string; readonly why?: string }
type Dict = Record<string, unknown>;
type CheckCtx = { readonly schema: Dict; readonly codes: Map<string, Dict>; readonly problems: string[]; readonly ok: NullCodeEntry[] };
let cachedSchema: Dict | null = null;
/** 字段字典（单一事实源；只读、只解析一次）。 */
export function loadTurnCacheSchema(path: string = TURN_CACHE_SCHEMA): Dict {
  if (cachedSchema === null) cachedSchema = JSON.parse(readFileSync(path, 'utf8')) as Dict;
  return cachedSchema;
}
/** 码载体＝schema 顶层 `nulls`；`nullCodes` 作等价别名读入（简报措辞），从不写到盘上。 */
function codeKeeperOf(json: Dict): Map<string, Dict> {
  const map = new Map<string, Dict>();
  for (const keeper of [json['nulls'], json['nullCodes']]) if (isObj(keeper)) for (const [path, entry] of Object.entries(keeper)) if (isObj(entry)) map.set(path, entry);
  return map;
}
const bad = (ctx: CheckCtx, path: string, why: string): void => { ctx.problems.push(`${path}：${why}`) };
function checkNull(path: string, spec: Dict, ctx: CheckCtx): void {
  const entry = ctx.codes.get(path); const code = entry?.['code'];
  const allowed = Array.isArray(spec['allowedNullCodes']) ? (spec['allowedNullCodes'] as unknown[]).map(String) : [];
  if (entry === undefined) bad(ctx, path, '值为 null 但顶层 nulls 无同路径条目（null 必须带原因码）');
  else if (code === 'missing') bad(ctx, path, '码为 missing（应给未给，一律抛）');
  else if (typeof code !== 'string' || !(NULL_CODE_LIST as readonly string[]).includes(code)) bad(ctx, path, `码不合法（${String(code)}）`);
  else if (!allowed.includes(code)) bad(ctx, path, `码 ${code} 不在该字段允许集 [${allowed.join('／')}]`);
  else ctx.ok.push(typeof entry['why'] === 'string' ? { path, code, why: entry['why'] } : { path, code });
}
function checkFields(base: string, obj: Dict, fields: readonly Dict[], ctx: CheckCtx): void {
  for (const field of fields) {
    const name = String(field['name']); const path = base === '' ? name : `${base}.${name}`;
    if (obj[name] === undefined) { if (field['required'] !== false) bad(ctx, path, '缺字段（字典列为必含）'); continue; }
    checkField(path, obj[name], field, ctx);
  }
}
function checkField(path: string, value: unknown, spec: Dict, ctx: CheckCtx): void {
  if (value === null) { if (spec['nullable'] !== true) return bad(ctx, path, '值为 null 但该字段不许空'); return checkNull(path, spec, ctx); }
  const type = String(spec['type'] ?? 'any'); const el = isObj(spec['elements']) ? spec['elements'] : null;
  const fields = Array.isArray(spec['fields']) ? (spec['fields'] as Dict[]) : null; const keySet = spec['keySet'];
  const keys = typeof keySet === 'string' ? (ctx.schema['keySets'] as Dict)[keySet] : keySet;
  if (type === 'map' || type === 'object') {
    if (!isObj(value)) return bad(ctx, path, `应为对象，收到 ${typeof value}`);
    if (type === 'map' && Array.isArray(keys) && el !== null) { for (const key of keys.map(String)) { const v = value[key]; if (v === undefined) bad(ctx, path, `缺键 ${key}（map 段必须写全）`); else checkField(`${path}.${key}`, v, el, ctx); } return; }
    if (fields !== null) checkFields(path, value, fields, ctx);
    return;
  }
  if (type === 'array' || type === 'array<string>') {
    if (!Array.isArray(value)) return bad(ctx, path, `应为数组，收到 ${typeof value}`);
    if (type === 'array<string>' && !value.every((v) => typeof v === 'string')) return bad(ctx, path, '数组元素应为字符串');
    if (el !== null) value.forEach((v, i) => { const p = `${path}[${i}]`; if (fields !== null && isObj(v)) checkFields(p, v, fields, ctx); else checkField(p, v, el, ctx); });
    return;
  }
  if (type === 'number' && (typeof value !== 'number' || !Number.isFinite(value))) return bad(ctx, path, `应为有限数，收到 ${JSON.stringify(value)}`);
  if (type === 'string' && typeof value !== 'string') return bad(ctx, path, `应为字符串，收到 ${typeof value}`);
  if (type === 'boolean' && typeof value !== 'boolean') return bad(ctx, path, `应为布尔，收到 ${typeof value}`);
}
/** 校验本体：`stages[*].fields[*]`（数组段元素字段在段 `fields`、元素属性在 `elements`；map 段按 `keySets×elements`）＋ `scalarKeys[*]`；有问题即抛。 */
export function validateTurnCache(json: Dict, schemaPath: string = TURN_CACHE_SCHEMA): { readonly nullCodes: readonly NullCodeEntry[] } {
  const schema = loadTurnCacheSchema(schemaPath); const ctx: CheckCtx = { schema, codes: codeKeeperOf(json), problems: [], ok: [] };
  for (const stage of schema['stages'] as Dict[]) { const n = String(stage['name']); if (json[n] === undefined) bad(ctx, n, '整段缺（字典列为必含）'); else checkField(n, json[n], stage, ctx); }
  const scalars = (schema['scalarKeys'] as Dict | undefined)?.['keys'];
  if (Array.isArray(scalars)) for (const spec of scalars as Dict[]) { const n = String(spec['name']); if (json[n] === undefined) bad(ctx, n, '根标量缺（字典列为必含）'); else checkField(n, json[n], spec, ctx); }
  if (ctx.problems.length > 0) return fail(`写入校验不通过（${ctx.problems.length} 条，前 8 条）：\n${ctx.problems.slice(0, 8).join('；\n')}`);
  return { nullCodes: ctx.ok };
}

/** 按**指派轮号**归一整份回合对象：`turn` 取指派值，`atoms[i]` 的 `id`／`turn` 写成 `<轮号>#<轮内序号>`（从 0 起）。 */
function withAssignedTurn(json: Record<string, unknown>, turn: number): Record<string, unknown> {
  const out: Record<string, unknown> = { ...json, turn };
  const atoms = json['atoms'];
  if (Array.isArray(atoms)) out['atoms'] = atoms.map((atom, index) => (isObj(atom) ? { ...atom, id: `${turn}#${index}`, turn } : atom));
  return out;
}

/** 一轮一个文件：`<turn>.json`（编号必须是整数，非整数不猜文件名）。 */
export function turnFilePath(dir: string, turn: number): string {
  if (!Number.isInteger(turn) || turn < 0) fail(`turn 必须是非负整数，收到 ${turn}`);
  return `${trimDir(dir)}/${turn}.json`;
}

/**
 * **出生基线**（turn=0，初始化那一轮）的文件名：所有者口径写作 `0000.json`（四位补零，便于人读）。
 * `listTurnFiles` 的 `^\d+\.json$` 认得它（`Number('0000')===0`）⇒ 读侧按「第 0 轮、最旧」看到，不会漏读。
 */
export const BIRTH_TURN_FILE = '0000.json';

export function birthTurnPath(dir: string): string {
  return `${trimDir(dir)}/${BIRTH_TURN_FILE}`;
}

/**
 * 写出生基线：`baseline.turn` 必须是 0（别把普通回合写进基线文件）；目录缺则建。
 * **不裁剪**：初始化不产生新回合，保留 50 轮仍只在 `writeTurnContext` 里执行（同一口径，不两处各算）。
 */
export function writeBirthBaseline(dir: string, baseline: { readonly turn: number }, landing?: TurnLanding): { readonly path: string; readonly chars: number; readonly landed: TurnLandedBy; readonly staging: string | null } {
  if (baseline.turn !== 0) fail(`出生基线的 turn 必须是 0，收到 ${baseline.turn}`);
  const path = birthTurnPath(dir);
  const text = `${JSON.stringify(baseline, null, 2)}\n`;
  const port = landingFor(dir, landing);
  if (port !== null) { // 〔F3〕交 main：先写自己片区，再让 main 落盘（本件零写盘）
    landingCounts.main += 1;
    const staging = stageTurn(port, baseline.turn, baseline);
    port.writeTurn(baseline.turn, baseline);
    port.drain?.();
    return { path, chars: text.length, landed: 'main', staging };
  }
  landingCounts.legacy += 1;
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  writeFileSync(path, text, 'utf8');
  return { path, chars: text.length, landed: 'trace-store', staging: null };
}

/** 轮末整份落盘：`json` 为 `TurnContext.toJSON()` 的返回（对象）。**文件名与 `turn` 格由本件指派**，不取断面里的值。
 *  **落盘前逐字段核**（`validateTurnCache`）：缺字段／`null` 无码／码为 `missing` ⇒ **抛，不写文件**。 */
export function writeTurnFile(dir: string, json: unknown, landing?: TurnLanding): TurnWriteReceipt {
  if (!isObj(json)) return fail(`回合对象必须是对象，收到 ${json === null ? 'null' : typeof json}`);
  const turn = nextTurnNumber(dir); // 硬口径 1：轮号唯一来源＝目录最大序号＋1（不读断面 turn／不读入参）
  const path = turnFilePath(dir, turn);
  if (existsSync(path)) fail(`轮文件已存在，拒绝覆写历史：${path}`); // 硬口径 2
  const payload = withAssignedTurn(json, turn);
  const checked = validateTurnCache(payload); // B3：校验在「写」之前，失败 ⇒ 抛（盘上无半份文件）
  const text = turnText(payload);
  const port = landingFor(dir, landing);
  if (port !== null) { // 〔F3〕交 main：先写自己片区（`<cacheRoot>/trace-turn.json`），再让 main 原子落盘
    landingCounts.main += 1;
    const staging = stageTurn(port, turn, payload);
    port.writeTurn(turn, payload);
    port.drain?.();
    return { path, chars: text.length, nullCodes: checked.nullCodes, landed: 'main', staging };
  }
  landingCounts.legacy += 1;
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  writeFileSync(path, text, 'utf8');
  return { path, chars: text.length, nullCodes: checked.nullCodes, landed: 'trace-store', staging: null };
}

/** `turns/` 里现有文件的**最大序号**（没有文件 ⇒ 0；`0000.json` 基线＝0）。 */
export function maxTurnNumber(dir: string): number {
  const files = listTurnFiles(dir);
  const last = files[files.length - 1];
  return last === undefined ? 0 : last.turn;
}

/** 下一轮号＝最大序号 ＋ 1（空目录 ⇒ 1）。**全仓唯一**的轮号算法，别的件不许另算。 */
export function nextTurnNumber(dir: string): number {
  return maxTurnNumber(dir) + 1;
}

/** 现有轮文件，**按 turn 升序**（最旧在前）；缺目录 ⇒ 空。 */
export function listTurnFiles(dir: string): readonly { readonly turn: number; readonly path: string }[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).filter((e) => e.isFile() && TURN_FILE.test(e.name))
    .map((e) => ({ turn: Number(e.name.slice(0, -5)), path: `${trimDir(dir)}/${e.name}` }))
    .sort((a, b) => a.turn - b.turn);
}

/** 留 `keep` 轮：超出即删**最旧**（turn 最小者），返回被删路径。 **出生基线 `0000.json` 不在保留口径内**（删了会少一道初始化幂等闸）。 */
export function pruneTurns(dir: string, keep: number = TURN_RETENTION): readonly string[] {
  if (!Number.isInteger(keep) || keep < 1) fail(`保留轮数必须是正整数，收到 ${keep}`);
  // 出生基线（turn=0）永远留着；`keep` 只数真实回合，免得它占掉一个名额（改前 50 轮实际只剩 49 轮对话）。
  const files = listTurnFiles(dir).filter((file) => file.turn !== 0);
  const doomed = files.slice(0, Math.max(0, files.length - keep));
  for (const file of doomed) rmSync(file.path);
  return doomed.map((file) => file.path);
}

/** 记一轮：整份落盘 → 按保留数删最旧（同一份对象，不另算）。注入落盘端口时由 main 写（本件零写盘）。 */
export function writeTurnContext(dir: string, ctx: { toJSON(): unknown }, landing?: TurnLanding): TurnWriteReceipt & { readonly pruned: readonly string[] } {
  const written = writeTurnFile(dir, ctx.toJSON(), landing);
  return { ...written, pruned: pruneTurns(dir) };
}
