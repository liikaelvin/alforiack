/**
 * core/memory/atom.ts —— **小抄（短期）8 格 ＋ `tokens`**（B3；口径 `team/spec-memory.md` §2.1）
 * 8 格＝`id／when／who／where／what／feeling／shock／arousal`（`ATOM_KEYS`，逐字同序）；`tokens[]` 是 §2.1 用「＋」附在后面的第 9 项（`ATOM_TOKEN_KEY`），**不计入 8 格**。
 * **已砍**：`turn`（不用）、`consumed／consumedInto`（压缩后直接删小抄）⇒ 本件不产出、不再留可改格。
 * `id`＝`atom-<epoch>-<序号>`：`epoch`＝`when`（unix 秒，只取输入给的 `atEpochSeconds`／`epochSeconds`／数字 `when`）；序号＝`ctx.atoms` 里同一 `epoch` 已有条数（从 0 起）。
 *   时刻缺或非整数 ⇒ **id 造不出**（不拿轮号冒充、不造时刻、不取 `Date.now()`）⇒ `id=null`，如实暴露上游缺 `at`。
 * `who{speaker,kind}`（**F1 口径**）：`kind ∈ SPEAKER_KINDS`（user／world／agent／plugin／role），不在集合 ⇒ `null`（不猜）。
 *   映射表（`WHO_MAP`）：世界（`world.said`／休眠／复苏）⇒ `{speaker:'世界',kind:'world'}`；用户 ⇒ `{speaker:<用户名字>,kind:'user'}`；
 *   她自己（主动意识）⇒ `{speaker:'她',kind:'role'}`；插件／其他 agent ⇒ `{speaker:<名字>,kind:'plugin'|'agent'}`。
 *   **不许把代码标识符写进 `speaker`**（`SPEAKER_CODE_IDENTIFIERS`）：`user`／`agent`／`plugin`／`world`／`role`（含 `world.said` 这种事件名前缀）
 *   一律先按标识符解成 `kind`，再换成名字；名字取不到 ⇒ **抛错点名缺哪一维**（不拿标识符顶、不静默写标识符）。
 *   名字来源（团队构造）：`who.name`／`who.displayName` → 顶层同名键（`input.userName`／`input.user_name`／`input.agentName`／`input.pluginName`／`input.from`）
 *   → `input.archive.user_name`（＝`character.archive.user_name`）／`input.character.archive.user_name`。`world`／`role` 两位是定值、不查名字。
 * `where{weather,daypart}` 原样取输入（缺 ⇒ `null`，不推天气／时段）。
 * `what`＝`input.what`／`input.sentence`，≤尺子 `maxLength`（缺 ⇒ `WHAT_MAX_CHARS`），超长截断并以 `…` 收尾。
 * `feeling`＝`ctx.composed` 值最高的两维（同值按维名升序）；`shock`＝`shockOf`（**R4：以评价层为准，恒为 true／false**，见该函数）／`arousal`＝`recordArousal`（两者写回 `ctx`；arousal 缺 ⇒ `null`，不补 0）。
 * `tokens`＝**B1 `token-index.extractTokens`** 抽取（不另写一套），上限取尺子 `maxItems`（缺 ⇒ B1 `TOKEN_TOP`）；**不补足、不凑数**（空数组合法）。
 *   简报「3–8」的下界 3 在尺子（`minItems:0`）与 §2.1／§2.3 均无出处 ⇒ 不据它报错，只如实计数（报告未决项 #1）。
 * 校验走 **B2 `schema.ts` 的 `validateSlip`**：入口 `assertAtom`（抛）／`atomGaps`（同一次校验，返回原因不抛）。`atomOf` 不内联校验：
 *   `when` 缺时尺子必抛（内联会把合法轮变红）；`shock` 已由 `shockOf` 保住布尔（R4：评价层给结论，**任何情况都不再有「判不了」**）。
 * `input.*` 键名是**团队构造**；缺键一律 `null`，**不填默认值**。写入后**不可改**：原子就地冻结。
 */
import { recordArousal, type ShockReading, type TurnContext } from '../turn-context.js';
import { SHOCK_THRESHOLDS as APPRAISAL_SHOCK_THRESHOLDS, judgeAppraisalShock, type ShockDecision } from '../numeric/shock.js';
import { loadMemorySchema, validateSlip, type MemorySchema } from './schema.js';
import { extractTokens, loadSynonymTable, TOKEN_TOP } from './token-index.js';
/** 8 格（逐字、同序）。 */ export const ATOM_KEYS = ['id', 'when', 'who', 'where', 'what', 'feeling', 'shock', 'arousal'] as const;
/** §2.1 附加格（不计入 8 格）。 */ export const ATOM_TOKEN_KEY = 'tokens';
/** `id` 前缀（`atom-<epoch>-<序号>`）。 */ export const ATOM_ID_PREFIX = 'atom';
/** `who.kind` 的五个取值（简报 F1：`world` 必须能记——世界消息不许记成 `user`）。 */
export const SPEAKER_KINDS = ['user', 'world', 'agent', 'plugin', 'role'] as const; export type SpeakerKind = (typeof SPEAKER_KINDS)[number];
/** **代码标识符**：这些串**不许**原样进 `who.speaker`（F1 硬口径；`world.said` 这种带后缀的事件名同判）。 */
export const SPEAKER_CODE_IDENTIFIERS = SPEAKER_KINDS;
/** 两位**定值**说话人（简报 F1 给定原值，不查名字）：世界／她自己。 */
export const FIXED_SPEAKER_NAMES = { world: '世界', role: '她' } as const;
/**
 * 用户**没填名字**时的中性称呼（名字可空：`docs/ui-redesign.md` §5.2「名字可以空」，
 * `archive-form.json` 的 `user_name` 已按 2026-12-03 口径改为选填）。
 *
 * 为什么是「你」：全产品对用户一律称「你」（界面、提示词、`state-user` 块都这么写）；
 * 这里是**中性称呼**，不是替他编一个名字——拿标识符 `user` 顶值仍然禁止。
 */
export const NAMELESS_USER_SPEAKER = '你';
/** 映射表（对外公布的一行一映射；与 `whoOf` 同源，报告直接引它）。 */
export const WHO_MAP = Object.freeze({
  world: '{ speaker: "世界", kind: "world" }', user: '{ speaker: <用户名字>, kind: "user" }',
  role: '{ speaker: "她", kind: "role" }', plugin: '{ speaker: <名字或来源>, kind: "plugin" }', agent: '{ speaker: <名字或来源>, kind: "agent" }',
} as const);
/** 名字来源键（按 `kind` 分；团队构造——仓内无「说话人名字键名」的口径文件）。 */
const NAME_KEYS: Readonly<Record<'user' | 'agent' | 'plugin', readonly string[]>> = {
  user: ['userName', 'user_name'], agent: ['agentName', 'agent_name', 'from'], plugin: ['pluginName', 'plugin_name', 'from'],
};
/** 冲击判据线（**单一事实源＝`core/numeric/shock.ts`**；本处只再导出，不再另存一份数）。 */ export const SHOCK_THRESHOLDS = APPRAISAL_SHOCK_THRESHOLDS;
/** `what` 兜底上限（尺子给了 `maxLength` 就用尺子的）。 */ export const WHAT_MAX_CHARS = 120;

export interface AtomWho { readonly speaker: string | null; readonly kind: SpeakerKind | null } export interface AtomWhere { readonly weather: string | null; readonly daypart: string | null }
export interface Atom {
  readonly id: string | null; readonly when: number | null; readonly who: AtomWho; readonly where: AtomWhere;
  readonly what: string | null; readonly feeling: readonly string[]; readonly shock: boolean;
  readonly arousal: number | null; readonly tokens: readonly string[];
}
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
/** 文本：空串不算有值。 */ const readText = (v: unknown): string | null => (typeof v === 'string' && v.length > 0 ? v : null); const readNum = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

let cachedSchema: MemorySchema | undefined;
/** 尺子（只读一次；缺文件／形状不符 ⇒ 抛，不兜底）。 */ export function schemaOf(): MemorySchema { cachedSchema ??= loadMemorySchema(); return cachedSchema; }
const slipField = (name: string) => [...schemaOf().blocks.slip.fields, ...(schemaOf().blocks.slip.attached ?? [])].find((f) => f.name === name);
/** 主观事实：`input.what` 优先，其次 `input.sentence`（都缺 ⇒ `null`）。 */
function whatOf(input: Readonly<Record<string, unknown>>): string | null {
  const raw = readText(input.what) ?? readText(input.sentence);
  if (raw === null) return null;
  const max = slipField('what')?.maxLength ?? WHAT_MAX_CHARS, chars = [...raw];
  return chars.length <= max ? raw : `${chars.slice(0, max - 1).join('')}…`;
}
/** 代码标识符判定：整串＝某个 kind，或 `.` 前那段＝某个 kind（`world.said` ⇒ `world`）。 */
function identifierOf(value: string): SpeakerKind | null {
  const text = value.trim().toLowerCase(), head = text.includes('.') ? text.slice(0, text.indexOf('.')) : text;
  return SPEAKER_KINDS.find((candidate) => candidate === text || candidate === head) ?? null;
}
/** 档案段（`character.archive` 在输入里可能平铺成 `archive`，也可能整棵带上）。 */
function archiveOf(input: Readonly<Record<string, unknown>>): Readonly<Record<string, unknown>> | null {
  if (isRecord(input['archive'])) return input['archive'];
  return isRecord(input['character']) && isRecord(input['character']['archive']) ? input['character']['archive'] : null;
}
/** 名字取数：`who.name`／`who.displayName` → 顶层同名键 → 档案段同名字段；标识符不算名字。 */
function nameOf(input: Readonly<Record<string, unknown>>, raw: Readonly<Record<string, unknown>>, kind: 'user' | 'agent' | 'plugin'): string | null {
  const keys = NAME_KEYS[kind], archive = archiveOf(input), candidates: (string | null)[] = [readText(raw['name']), readText(raw['displayName'])];
  for (const key of keys) { candidates.push(readText(raw[key]), readText(input[key])); if (archive !== null) candidates.push(readText(archive[key])); }
  return candidates.find((value): value is string => value !== null && identifierOf(value) === null) ?? null;
}
/** `kind` 定后取 `speaker`：世界／她自己取定值；用户没名字用中性称呼「你」；其余取不到就抛（不拿标识符顶）。 */
function speakerNameOf(input: Readonly<Record<string, unknown>>, raw: Readonly<Record<string, unknown>>, kind: SpeakerKind): string {
  if (kind === 'world' || kind === 'role') return FIXED_SPEAKER_NAMES[kind];
  const name = nameOf(input, raw, kind);
  if (name !== null) return name;
  /* 用户档案允许留空名字 ⇒ 这里不能把它当错误：用中性称呼落记忆，不编具体名字。 */
  if (kind === 'user') return NAMELESS_USER_SPEAKER;
  throw new Error(`[atom] who.kind="${kind}" 缺名字 ⇒ speaker 判不出（不许把代码标识符「${kind}」写进 who.speaker）：`
    + `需 who.name／who.displayName／input.${NAME_KEYS[kind].join('／input.')}`);
}
/** `who`：`input.who` 为对象时读它，否则读 `input.speaker`／`input.kind`；标识符先解成 `kind` 再换名字。 */
function whoOf(input: Readonly<Record<string, unknown>>): AtomWho {
  const raw = isRecord(input.who) ? input.who : input;
  const rawSpeaker = readText(raw['speaker']), declared = readText(raw['kind']);
  const kind = SPEAKER_KINDS.find((candidate) => candidate === declared) ?? (rawSpeaker === null ? null : identifierOf(rawSpeaker));
  if (kind === null) {
    if (rawSpeaker !== null && identifierOf(rawSpeaker) !== null) {
      throw new Error(`[atom] who 判不出：speaker 是代码标识符「${rawSpeaker}」而 kind 不在 [${SPEAKER_KINDS.join('|')}] ⇒ 不把标识符写进小抄`);
    }
    return Object.freeze({ speaker: rawSpeaker, kind: null });
  }
  return Object.freeze({ speaker: speakerNameOf(input, raw, kind), kind });
}
/** 对外入口：按同一张映射表解一条 `who`（自测／核验直接用，不另写一套对照表）。 */
export function mapWho(input: Readonly<Record<string, unknown>>): AtomWho { return whoOf(input); }
/** `where`：天气／昼夜段**原样取输入**。 */
function whereOf(input: Readonly<Record<string, unknown>>): AtomWhere {
  const raw = isRecord(input.where) ? input.where : input;
  return Object.freeze({ weather: readText(raw.weather), daypart: readText(raw.daypart) });
}
/** 当时值最高的两维（`ctx.composed` 是唯一当前值段；同值按维名升序）。 */
function feelingOf(ctx: TurnContext): readonly string[] {
  return Object.freeze(Object.entries(ctx.composed).filter(([, v]) => Number.isFinite(v))
    .sort((l, r) => r[1] - l[1] || (l[0] < r[0] ? -1 : l[0] > r[0] ? 1 : 0)).slice(0, 2).map(([dim]) => dim));
}
/** 唤醒取数：显式入参优先；否则同一份 `ctx.derived['emo_arousal']`；都缺 ⇒ `null`。 */
function arousalOf(ctx: TurnContext, explicit: number | null | undefined): number | null {
  if (typeof explicit === 'number' && Number.isFinite(explicit)) return explicit;
  const derived = ctx.derived['emo_arousal'];
  return typeof derived === 'number' && Number.isFinite(derived) ? derived : null;
}
/** 词元：只用 B1 的抽取器；上限取尺子，抽到几条写几条。 */
function tokensOf(what: string | null): readonly string[] {
  const top = slipField(ATOM_TOKEN_KEY)?.maxItems ?? TOKEN_TOP;
  return Object.freeze(what === null || top <= 0 ? [] : extractTokens(what, loadSynonymTable(), top));
}
/**
 * **冲击结论（R4：以评价层为准，恒为 `true`／`false`）**：判据搬进 `core/numeric/shock.ts`
 * （`judgeAppraisalShock`：`r_d = push_d ÷ headroom_d`，`shock = (max r_d ≥ ratio) ∧ (max push ≥ push)`）。
 * 结论**只由评价层交出的推动量 `ctx.pushes` ＋ 情绪侧余量 `ctx.headrooms` 决定**，不读任何注入的
 * `shockJudge`／`driftStep`；**任何情况都不给 `undefined`**——改前「推动量为空／无可用 headroom ⇒ 抛错」
 * 的两条支路改由该模块给结论（`shock=false` ／ 只按推动量腿判），故本函数**不再抛**。
 * 写回：`ctx.shock` 还是空 ⇒ 按同一份结论写一次（同源、可追）；已写 ⇒ 不覆盖（`setShock` 只许写一次）。
 */
function shockOf(ctx: TurnContext): boolean {
  const decision = judgeAppraisalShock({ pushes: ctx.pushes, headrooms: ctx.headrooms });
  if (ctx.shock === null) ctx.setShock(readingsOf(decision));
  return decision.shock;
}
/** 结论 → 回合对象上的读数（字段形状同 `core/turn-context.ts:ShockReading`；`fired` 恒为布尔）。 */
function readingsOf(decision: ShockDecision): ShockReading {
  return {
    fired: decision.shock, maxRatio: decision.maxRatio, maxPush: decision.maxPush,
    thresholds: APPRAISAL_SHOCK_THRESHOLDS, gaps: [decision.note],
  };
}
/** 一回合 → 一张小抄（读 `ctx`；**冲击结论与唤醒顺手写回 `ctx`**；`ctx.addAtom(atomOf(ctx))` 由调用方决定收不收）。 */
export function atomOf(ctx: TurnContext, arousal?: number | null): Atom {
  const input = ctx.input;
  const shock = shockOf(ctx); // 判完即写回（`setShock` 的产品调用点）；恒为布尔，不再有「判不了」
  recordArousal(ctx, arousalOf(ctx, arousal)); // 唤醒同样写回（缺 ⇒ 不写、不补 0）
  const when = readNum(input.atEpochSeconds) ?? readNum(input.epochSeconds) ?? readNum(input.when);
  const what = whatOf(input);
  const head = when !== null && Number.isInteger(when) ? `${ATOM_ID_PREFIX}-${String(when)}-` : null;
  const seq = head === null ? 0 : ctx.atoms.filter((atom) => isRecord(atom) && typeof atom.id === 'string' && atom.id.startsWith(head)).length;
  return Object.freeze({
    id: head === null ? null : `${head}${String(seq)}`, when, who: whoOf(input), where: whereOf(input),
    what, feeling: feelingOf(ctx), shock, arousal: ctx.arousal, tokens: tokensOf(what),
  });
}
/** 按 B2 尺子校验一条小抄：不合即抛（缺字段／多余字段／越界，点名到格）。 */
export function assertAtom(atom: Atom, schema: MemorySchema = schemaOf()): Atom { validateSlip({ ...atom }, schema); return atom; }
/** 同一次尺子校验但**不抛**：返回逐条原因（`[]`＝通过）。产品路径记 gap 用。 */
export function atomGaps(atom: Atom, schema: MemorySchema = schemaOf()): string[] {
  try { validateSlip({ ...atom }, schema); return []; } catch (error) { return [error instanceof Error ? error.message : String(error)]; }
}
