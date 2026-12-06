/**
 * core/perception/perceive.ts —— **感知层**：显著度 × 敏感度 → 五项产出（纯函数；零 `Math.random`）
 *
 * 依据（逐字）：`世界系统.md` §2.3（只读时钟＋世界状态；四类→五项）、§2.3.1（读角色状态只有感情四维／注意力焦点）、
 * §2.4 甲／乙（调制**落点**在 `../numeric/modulation.ts`，本件只产信号、不改值）、§2.5（调倾向不调值）、
 * §2.6（`cache_world_cursor` 判哪些事件是新的）、§7.1.1（潮汐／月相只进内容，不调制）。
 * 所有者：「让这几个参数吃角色断面来算」「这俩我刚说了可以算」⇒ 敏感度与 N／门槛都吃断面。
 * 硬口径：①世界与角色完全分开——只读世界产出 {@link WorldState}（无角色字段），角色量只从断面入参取；②只有感知层读世界；
 * ③**未注意 ⇒ 不产生调制信号**；④N／门槛**单一份**在 `../numeric/modulation.js`（复用，不重写常数）。
 */
import { attentionWindowOf } from '../numeric/modulation.js';
import type { DaypartKind, EnvSignal, PersonaSection, WeatherKind } from '../numeric/modulation.js';
import type { WorldState } from './world-state.js';
import type { PerceptionObservation, WorldObservation } from '../../types/world.js';

/** 感知五类（§2.3 的四类在世界侧落成五类：潮汐／月相合一类）。 */
export const PERCEPT_CLASSES = ['weather', 'daypart', 'tide', 'event', 'space'] as const;
export type PerceptClass = (typeof PERCEPT_CLASSES)[number];

/** 断面：五条敏感度式子＋N／门槛的输入（六项均为调用方给的 `[0,1]` 归一值；缺一即真抛，不补默认值）。 */
export interface PerceptSection extends PersonaSection { readonly anxiety: number; readonly fear: number; readonly timePerception: number }

/** 潮汐／月相敏感度**固定低**：取最低 0 ⇒ 只进环境描述、永不进调制（§7.1.1）。**团队构造·可调**。 */
export const TIDE_SENSITIVITY = 0;

/** 感知层入参：世界读数（本轮／上轮）＋断面＋读游标。全是注入，本件不读系统时钟。 */
export interface PerceptInput {
  readonly world: WorldState; readonly previous: WorldState | null; // 上轮世界读数（判变化量）；首轮 `null`
  /**
   * 〔H39·FD·D-5〕**上次读到事件的真实时刻**（epoch 秒；首轮 `null`）。
   *
   * 改前这一格是 `cursor: number`＝`floor(上次时刻 / 3600)` 的**小时序号**（§2.6 `cache_world_cursor`），
   * 判新用 `event.hour > cursor`：同一格里先后抽出的两条事件，后一条**不会被发现**（审计 `h39-D.md` D-5）。
   * 改后只比**真实时刻**：`event.atEpochSeconds > lastSeenEventAt`。`hour` 留在 `world-events.ts` 作**生成分辨率**，
   * 不再参与判新（判据①「不靠数格子」：格只决定「哪一格抽」，不决定「哪条是新的」）。
   */
  readonly lastSeenEventAt: number | null;
  /** 五项敏感度（角色断面）。**断面产品路径没有这一份来源** ⇒ 可不给：给了才算注意判定（见 `sectionUndetermined`）。 */
  readonly section?: PerceptSection;
  /** 断面那一行世界断面（`world.section`；给了 ⇒ 环境描述逐字用它，不自造文本）。 */
  readonly sectionText?: string;
}

/** 注意物清单的一行（三类读数齐备；selected＝过门槛且在前 N）。 */
export interface AttentionItem { readonly kind: PerceptClass; readonly salience: number; readonly sensitivity: number; readonly score: number; readonly selected: boolean }

/** **五项产出**（§2.3）：调制信号／环境描述／可注意到的变化／空间变更／注意物清单。 */
export interface PerceptResult {
  /** ① 调制信号；天气与时段**都未注意** ⇒ `null`（世界不影响她）；未注意的那类取 §2.4 的「无调制」行。 */
  readonly modulation: EnvSignal | null;
  readonly environment: string; // ② 环境描述（潮汐／月相只进这里）
  readonly noticedChanges: readonly string[]; // ③ 可注意到的变化（事件原文；未注意 ⇒ 空）
  readonly spaceNoticed: readonly string[]; // ④ 空间变更（她注意到的；未注意 ⇒ 空）
  readonly attention: readonly AttentionItem[]; // ⑤ 注意物清单（按分数降序）
  /** 本轮窗户（N／门槛）；五项敏感度未给 ⇒ `null`（不拿 0／0.5 顶）。 */
  readonly window: { readonly count: number; readonly threshold: number } | null;
  /** 五项敏感度未给时的原因（逐字写进 `s5.tuning.why`；给了敏感度 ⇒ 不出现）。 */
  readonly sectionUndetermined?: string;
}

/** `[0,1]` 归一值守卫：非有限数或越界即真抛（不夹取、不补 0.5）。 */
const unit = (value: number, name: string): number => {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1) throw new Error(`${name} 必须是 [0,1] 内的归一值，收到 ${String(value)}`);
  return value;
};

/**
 * 「这条事件是不是**上次之后**的」——〔H39·FD·D-5〕只按**真实时刻**判：`event.atEpochSeconds > lastSeenEventAt`。
 * `lastSeenEventAt === null`（首轮／没有上轮）⇒ 世界里的都算新的（无参照 ⇒ 同「显著度首轮＝1」口径）。
 */
const isNewEvent = (event: { readonly atEpochSeconds: number }, lastSeenEventAt: number | null): boolean =>
  lastSeenEventAt === null || event.atEpochSeconds > lastSeenEventAt;

/** 显著度：**与上轮比的变化量**（落 0–1：类别变／不变；潮汐取水位差；事件／空间取「有新的」）。 */
function salienceOf(kind: PerceptClass, world: WorldState, prev: WorldState | null, lastSeenEventAt: number | null): number {
  if (prev === null) return 1; // 无上轮 ⇒ 无参照 ⇒ 按「全是新的」计（团队构造·可调）
  switch (kind) {
    case 'weather': return prev.weather === world.weather ? 0 : 1;
    case 'daypart': return prev.daypart === world.daypart ? 0 : 1;
    case 'tide': return world.tide === null || prev.tide === null ? 0 : Math.abs(world.tide.level - prev.tide.level);
    case 'event': return world.events.some((event) => isNewEvent(event, lastSeenEventAt)) ? 1 : 0;
    case 'space': return world.spaceChanges.length > prev.spaceChanges.length ? 1 : 0;
  }
}

/** 敏感度：五条式子**吃断面**（团队构造·可调；斜率未载 ⇒ 取直读／两维均值，不自造系数）。 */
function sensitivityOf(kind: PerceptClass, s: PerceptSection): number {
  // 事件 ← 焦虑＋恐惧；天气 ← 唤醒；时段 ← 时间感知；潮汐 ← 固定低；空间 ← 主动性
  switch (kind) {
    case 'event': return (s.anxiety + s.fear) / 2;
    case 'weather': return s.arousal;
    case 'daypart': return s.timePerception;
    case 'tide': return TIDE_SENSITIVITY;
    case 'space': return s.initiative;
  }
}

/** 环境描述（②）：只写世界事实，不写「好／坏」。 */
const describe = (world: WorldState): string =>
  `天气=${world.weather}；时段=${world.daypart}；潮汐=${world.tide === null ? '无（水面为「无」）' : `${world.tide.stage}（水位 ${world.tide.level.toFixed(2)}）`}；月相=${world.moon.name}（照度 ${world.moon.illumination.toFixed(2)}）`;

/** **感知一次**：分数＝显著度×敏感度；≥门槛取前 N（N／门槛由断面算）；未注意 ⇒ 无调制信号。 */
export function perceive(input: PerceptInput): PerceptResult {
  const { world, previous, lastSeenEventAt, section, sectionText } = input;
  // 〔H39·FD·D-5〕判新基准是**真实时刻**（或首轮的 `null`）：非有限数即真抛，不夹取、不当 0。
  if (!(lastSeenEventAt === null || Number.isFinite(lastSeenEventAt))) {
    throw new Error(`判新基准 lastSeenEventAt 必须是有限数或 null（上次读到事件的真实时刻），收到 ${String(lastSeenEventAt)}`);
  }
  // 断面产品路径只有世界那一行文本、没有五项敏感度 ⇒ **不计算注意判定、不调制**（不拿 0／0.5 冒充「没注意」）。
  if (section === undefined) {
    return {
      modulation: null, environment: sectionText ?? describe(world), noticedChanges: [], spaceNoticed: [], attention: [], window: null,
      sectionUndetermined: '感知五项敏感度（percept.section）未给：断面只有世界断面文本、没有五项敏感度 ⇒ 注意判定不计算、不调制（不用 0／0.5 顶）',
    };
  }
  const s: PerceptSection = {
    anxiety: unit(section.anxiety, '焦虑'), fear: unit(section.fear, '恐惧'), arousal: unit(section.arousal, '唤醒'),
    timePerception: unit(section.timePerception, '时间感知'), initiative: unit(section.initiative, '主动性'),
  };
  const window = attentionWindowOf({ initiative: s.initiative, arousal: s.arousal });
  const rows = PERCEPT_CLASSES.map((kind) => {
    const salience = unit(salienceOf(kind, world, previous, lastSeenEventAt), `${kind} 显著度`), sensitivity = unit(sensitivityOf(kind, s), `${kind} 敏感度`);
    return { kind, salience, sensitivity, score: salience * sensitivity };
  });
  // 排序：分数降序；同分按 PERCEPT_CLASSES 次序（确定性，无随机）
  const ranked = [...rows].sort((a, b) => b.score - a.score || PERCEPT_CLASSES.indexOf(a.kind) - PERCEPT_CLASSES.indexOf(b.kind));
  const picked = new Set(ranked.filter((row) => row.score >= window.threshold).slice(0, window.inferenceCount).map((row) => row.kind));
  const weatherNoticed = picked.has('weather'), daypartNoticed = picked.has('daypart');
  return {
    // 未注意的那一类取 §2.4 的「无调制」行（多云／下午），不发明数值
    modulation: weatherNoticed || daypartNoticed
      ? { weather: (weatherNoticed ? world.weather : '多云') as WeatherKind, daypart: (daypartNoticed ? world.daypart : '下午') as DaypartKind, noticed: true }
      : null,
    environment: describe(world), noticedChanges: picked.has('event') ? world.events.filter((event) => isNewEvent(event, lastSeenEventAt)).map((event) => event.text) : [],
    spaceNoticed: picked.has('space') ? [...world.spaceChanges] : [],
    attention: rows.map((row) => ({ ...row, selected: picked.has(row.kind) })),
    window: { count: window.inferenceCount, threshold: window.threshold },
  };
}

// ───────── 旧口径（事件驱动中性搬运）：消费方 `core/loop/l4-turn.ts`／`core/pipeline.ts`／原本目录 `index.ts`
// （`index.ts` 已作为 MERGE 件并入本件并删除，WLD 合并单）
// 在本单写域之外，删掉导出会打断构建；本段不参与上面的显著度／敏感度判定，语义一字未改。 ─────────
/** 中性调制信号（旧口径：只表达环境量）。 */
export interface NeutralModulation { readonly weather: string; readonly elapsedSeconds: number; readonly eventCount: number }
/** 世界事件观察 → 中性观察（旧口径，原 `perceiveTick`）。 */
export function perceiveObservation(observation: WorldObservation): PerceptionObservation {
  const modulation: NeutralModulation = { weather: observation.weather, elapsedSeconds: observation.elapsedSeconds, eventCount: observation.events.length };
  return { environment: `时刻=${observation.atEpochSeconds};Δt=${observation.elapsedSeconds};天气=${observation.weather}`, modulation: { ...modulation }, noticedEvents: [...observation.events] };
}
/** 一段事件窗口 → 中性观察序列（旧口径）。 */
export const perceiveWindow = (observations: readonly WorldObservation[]): readonly PerceptionObservation[] => observations.map((observation) => perceiveObservation(observation));

// ───────── 承接原桶 `core/perception/index.ts`（纯 barrel，19 行；WLD 合并单已删源）─────────
// 本件现即感知层的对外面（原桶的唯一引用方 `core/turn.ts` 已改指本件）。
// 原桶头注**逐字**附后（其 `../world/` 是相对本目录写的，文字未改）：
/*
 * core/perception —— **感知层**(阶段 4;中性翻译者)
 *
 * ⚠️ 与 `../world/` 同理:**刻意不进入 `core/index.js` 这口桶**
 *    (角色侧若 import 那口桶就会传递触及世界侧)。
 *    ⇒ 角色侧**只允许**经本桶的类型接触世界产出的形状。
 *
 * 出处:`team/spec-stage4.md` §1／§3 第 7 条／§4「入」。
 */
// 原桶中 `from './perceive.js'` 的 3 名（perceiveObservation、perceiveWindow、NeutralModulation）本件自身已声明并 export，故不再转发。
// 下列语句自原桶**原行搬运**，导出名与来源件一字未改。

// 管道 12 的那道门（原 `./world-brief.js` 薄壳，2026-10-18 删件后并入本桶）：
// 角色侧要世界状态时只认本桶，不直连 `../world/**`（INV-034／035）。
export { worldBriefOf } from '../shared/context-brief.js';
export type { WorldBrief, WorldBriefInput } from '../shared/context-brief.js';

