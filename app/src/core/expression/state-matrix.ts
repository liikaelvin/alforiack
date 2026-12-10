/**
 * core/expression/state-matrix.ts —— **矩阵判定与渲染（纯函数 `renderMatrix`）**
 *
 * 出处：run R07 派单「矩阵判定」＋ 文档 `team/spec-expression-matrix.md` §一／§六.3。
 * 原型件：**不改产品接线**（不进 `/turn`、不进 prompt）。
 *
 * ## 稳定／涌动的判定（R12 所有者裁定逐字；改判据须先改本节）
 * ```
 * 「这里的稳定指的是本轮和上一轮情绪同档且不被覆盖的情况。」
 *
 * 稳定版（「还是…」） 当且仅当：本轮档 == 上轮档（prevLevels）且 overridden[维] !== true
 * 同档但被覆盖        ⇒ 涌动版（不加「还是」）
 * 不同档              ⇒ 涌动版
 * 无上轮数据（首轮）  ⇒ 一律涌动版（不许凭空说「还是」）
 * 冲击（|Δ|≥冲击阈）  句前加「突然」；普通变化**不加任何词**（R11 所有者裁定）
 * ```
 *
 * ## 档位与报不报（R07 起未改）
 * ```
 * 稳定低档（档1–3）  负维 ⇒ 静（不报）
 *                    正维 ⇒ 报（用"缺"的写法，见 sentence-table）
 * 稳定中段（档4–6）  不单独报
 * 稳定高档（档7–9）  报（一样是信息）
 * 涌动                任何档都报，用涌动版句子
 * 全场都不报          静息 ⇒「安静。」；非静息 ⇒ 单句「情绪平静」
 * ```
 *
 * ## 静息判据（**R13 所有者裁定；替换 R12 的"无档≥6 且 无档≤2"**）
 * ```
 * 「静息就看情绪位置在不在静息值。和中性要区分开啊。」
 *
 * 中性   0.50 —— 只用于档位切分（9 档切点），不参与静息判定
 * 静息   各维自己的静息值（`preset-gen.ts:restingOf` 产出的那一组；通常不是 0.50）
 *
 * 静息 ⇔ 每一维 |本轮值 − 该维静息值| ≤ RESTING_TOL
 *        且 本轮无涌动（各维 |Δ| 均未达 DELTA_THRESHOLD）
 * 缺 restingLevels／缺某一维的静息值 ⇒ **抛**（不许拿 0.5 顶）
 * ```
 * `RESTING_TOL` 的唯一来路是数据件 `app/data/expression.json` 的 `resting.tol`
 * （初值 0.05，**团队构造·可调**；缺键／越界 ⇒ 装载即抛，代码不写死默认值）。
 *
 * ## 静息时的输出（**R14 所有者裁定；替换 R13 的逐维展开**）
 * ```
 * 「最强一维。要不然会成为白开水」
 *
 * 静息 ⇒ **只报最强那一维**（其余维一句都不报）：
 *         「安静，」＋ 最强维的稳定版句子
 *         最强 ＝ **第一族六维**里该维**当前值最高**者（R16 限定；第二族四维一律不报）；
 *                并列按情绪优先序（**负面维优先**），再并列按 EMOTION10 次序
 *         该维落在**中段（档4–6）**且句子没有信息量 ⇒ 只输出「安静。」（兜底，判据见 `informativeAtResting`）
 *         低档负维同样不报（沿用"低档负维⇒静"的旧规矩）⇒ 同样回落到「安静。」
 * 非静息 ⇒ 照 R13／§11–§13 的逐维＋合成规则，**不加「安静」**（本支一字未改）
 * ```
 * 静息支**不再逐维出句**：静息段的 `lines` 恰一行、整段最多两个分句（「安静」＋一句）。
 * 「稳定版」口径沿用 R12（同档＋未被覆盖＋有上轮数据）；不满足时退回涌动版（**不许凭空说「还是」**），
 * 但**仍只出一条情绪句**——R14 管的是"几条"，不是"哪一版"。
 *
 * ## R15 增补：`silentDims`（第二族接管四维，本件其余判定一字未改）
 * ```
 * 第二族（趋近／疏离／接纳／舒缓）改用 family2.ts 的措辞与分位切点，
 * ⇒ 本件对这些维**不出句**（tracked=false／reason='silent-family2'），
 *   但它们**仍参与静息判定**（R13／R14 的判据只认值，不认谁出句）。
 * 缺省（不给 silentDims）⇒ 行为与 R14 逐字相同（老调用点、老断言不受影响）。
 * 静息分支不看 silentDims：静息时只报最强一维，用的是**第一族**的句子。
 * ```
 *
 * ## R16 修正：静息分支**只在第一族里挑最强**（bug 修复；派单逐字）
 * ```
 * 「静息时只在第一族（喜／悲／怒／怕／厌／惊讶）里挑最强那一维；第二族一律不报」
 *
 * R15 的实际输出：⑩ 静息 ⇒「安静，稍微有点接纳不了。」——接纳值 0.3005 是十维里最高，
 * 于是"最强维"挑到了第二族的接纳（措辞还是第一族文案表的"接纳不了"，读起来更像 bug）。
 * 现改为：候选＝`FAMILY1_DIMS` 六维；静息判定仍读全部给出值的维（`restOf` 不看族）。
 * 新违例类见 `expressionViolations().restingFamily2`（静息段出现第二族措辞 ⇒ 应 0）。
 * ```
 *
 * ## 已知缺口（如实登记，不自决）
 * ```
 * ① `restingOf` 给的是**九维**（含 emo_surprise，**不含 emo_relief**）⇒ 本轮若给了 emo_relief
 *    就取不到它的静息值 ⇒ 抛（不拿 0.5 顶）。补 relief 静息行归所有者，不在本件代拟。
 * ② 现行库里静息值全落在档1–档2（`_tmp/r14/resting.md` 有实测读数）⇒「最强维落在中段 ⇒ 只『安静。』」
 *    那一支在真实静息值下走不到，只能由人为样例（静息值取 0.50 那一组）演示（`_tmp/r14/render.md` 的 ⑪c）。
 * ```
 *
 * ## 排序与合成（R07／R10 起未改）
 * ```
 * 排序               按 |值−0.5| 降序；并列负面优先；再并列按 EMOTION10 次序
 * 合成               排序后相邻两维一正一负且都 ≥ 档6 ⇒ 合成一句（**无连接词、强先弱后**）
 * ```
 *
 * ## 三处口径要写明（免得把"没做"当"做了"）
 * - **合成的词面取"强度词＋情绪名"，不取整句**（R10 起，R11 去掉连接词）：合成句是
 *   `{强}名A，{弱}名B。`（如「非常生气，有点高兴」），**两边强度各自保留**、**强的在前**、
 *   **不加任何连接词**（又／一边／可／但／虽然／而 一律不许）。只有冲击才在句首加「突然」。
 *   （R09 是只取情绪名「又生气又高兴」，强度丢了；R10 加「又…又…」并给非冲击也加「一下子」，
 *   所有者判「又」是连接词、「一下子」只该给冲击，R11 一起删。`coreOf` 仍导出给读数脚本用，合成不走它。）
 * - **整段是连贯的一段话，不用「／」分隔**（R10 起，R11 去掉「也」）：`paragraph` 由 `paragraphOf(lines)` 直出——
 *   多句之间只用逗号顺接、整段收一个句号；**同一段只在首句用「还是」**，后续句直接说状态，**不插「也」**
 *   （所有者：不加连接词）。一段最长三个分句（`PARAGRAPH_MAX_CLAUSES`）；超过就另起一段（按行切，不拆合成句）。
 * - **瞬时维（惊讶）另论**：不进稳定/涌动两版；`band ≥ SURPRISE_MIN_BAND（4）` 才占一句，
 *   价性 `neutral` ⇒ **永不参与合成**（合成要求一正一负）。
 * - **两版由文案表自己区分**（R09 起）：稳定版带「还是」起头，涌动版是裸的"强度词＋情绪名"；
 *   本件只按 `mode` 取句，冲击时另加 `IMPACT_WORD`。**`mode` 由上面的稳定判定给**（R12 起读 `prevLevels`／
 *   `overridden`）；文案表本身一字未改（171 句照旧）。
 */

import { readFileSync } from 'node:fs';

import { EMOTION10, type Emotion10Dim } from '../emotion10.js';
import { DELTA_THRESHOLD, IMPACT_THRESHOLD, IMPACT_WORD, SYNTH_MIN_BAND, type Band } from './band-table.js';
// 〔R22〕档位切点只有一份：数据件 `app/data/expression.json` 的 `cuts.dims`（R16 拟合版）。
// 改前本件用 `band-table.ts:BAND_CUTS`（旧 0.5 等宽手写常量），与第二族的数据件切点不是同一把尺。
import { bandOfDim } from './cuts.js';
import {
  DIM_WORDS,
  EMOTION_NAME_WHITELIST,
  SENTENCE_TABLE,
  SURPRISE_SENTENCES,
  persistentSentence,
  surpriseSentence,
  synthPhraseOf,
  type Persistent10Dim,
} from './sentence-table.js';

/** 低档上限（档1–3）。 */
export const LOW_MAX_BAND: Band = 3;
/** 高档下限（档7–9）。 */
export const HIGH_MIN_BAND: Band = 7;
/** 瞬时维占一句的门（档 ≥ 4，"还算吃惊"以上）。 */
export const SURPRISE_MIN_BAND: Band = 4;
/** 全场都不报、且**非静息**时的那一句（含"平"字，是**唯一**豁免禁词检查的句子）。 */
export const FLAT_LINE = '情绪平静。';

/** **静息**时的整句（全场都不报 ⇒ 只有「安静」，没有情绪描述可跟）。 */
export const REST_FLAT_LINE = '你此刻很平静。';

/** 静息前缀（所有者逐字：「安静状态两个字，后面跟着情绪描述」）。 */
export const REST_WORD = '安静';

/**
 * **第一族六维**（R16 修 ⑩ 的 bug 用）：喜／悲／厌／怕／怒／惊讶。
 *
 * 出处：run R16 派单逐字「静息时只在第一族（喜／悲／怒／怕／厌／惊讶）里挑最强那一维；第二族一律不报」。
 * R15 的静息支在**十维**里挑最强 ⇒ ⑩ 输出了「安静，稍微有点接纳不了」（接纳属第二族，值 0.3005 是十维最高）。
 * 本件据此把静息支的候选**限定在这六维**；第二族四维仍参与**静息判定**（判据只认值），只是不许被挑出来报。
 */
export const FAMILY1_DIMS: readonly Emotion10Dim[] = Object.freeze([
  'emo_joy',
  'emo_sadness',
  'emo_disgust',
  'emo_fear',
  'emo_anger',
  'emo_surprise',
] as const);

/** **第二族四维**（趋近／疏离／接纳／舒缓）：静息段里一句都不许出现（R16 新违例类的判据面）。 */
export const FAMILY2_DIMS: readonly Emotion10Dim[] = Object.freeze([
  'emo_acceptance',
  'emo_relief',
  'emo_approach',
  'emo_distance',
] as const);

/**
 * 第二族的**字面标记**（族名＋情绪名，来自 `DIM_WORDS`，不另造词）：
 * 静息段里出现任一个 ⇒ R16-① 违例。
 */
export const FAMILY2_MARKERS: readonly string[] = Object.freeze([
  ...new Set(FAMILY2_DIMS.flatMap((dim) => [DIM_WORDS[dim].label, DIM_WORDS[dim].name])),
]);

/**
 * **静息容差 `tol`（R13）**：唯一来路是数据件 `app/data/expression.json` 的 `resting.tol`
 * （初值 `0.05`，**团队构造·可调**）。
 *
 * 装载口径同 `core/init/preset-gen.ts` 的 `rMin`：**缺键／类型不对／越出 [0,1] ⇒ 抛**，
 * 不回车到任何代码里的默认值（RULES §0.1 单一事实源）。
 * 本常量在模块导入期读一次（只读、不写盘）；`renderMatrix` 本身仍是纯函数。
 *
 * 数据件的读法：**相对工作区根**（`.dsh` 一律从工作区根起跑）。
 * 同 `core/init/preset-gen.ts:32／142／244`（`readFileSync('app/data/…')`）与
 * `core/numeric/emotion-dynamics.ts:172` —— 本仓数据件都按这条读，不另造一套定位法。
 */
const EXPRESSION_DATA_PATH = 'app/data/expression.json';

export const RESTING_TOL: number = ((): number => {
  const raw: unknown = JSON.parse(readFileSync(EXPRESSION_DATA_PATH, 'utf8'));
  const tol: unknown =
    raw !== null && typeof raw === 'object' ? (raw as { resting?: { tol?: unknown } }).resting?.tol : undefined;
  if (typeof tol !== 'number' || !Number.isFinite(tol) || tol < 0 || tol > 1) {
    throw new Error(
      `state-matrix：静息容差读不出——${EXPRESSION_DATA_PATH} 的 resting.tol=${JSON.stringify(tol) ?? 'undefined'}（须为 [0,1] 内的有限数；静息容差只许由数据件给，代码不写默认值）`,
    );
  }
  return tol;
})();

/** 稳定版的起头词（首轮一律不许出现，见「首轮出现『还是』」违例）。 */
export const STABLE_WORD = '还是';

/** 渲染用的版别：稳定／涌动（持续维）；瞬时维单列。 */
export type SentenceMode = 'stable' | 'surge' | 'instant';

/** 每一维"报不报"＋"稳定还是涌动"的理由（可读、可断言；不进文案）。 */
export type TrackReason =
  | 'stable-low-negative' // 静：同档未被覆盖的低档负维
  | 'stable-low-positive' // 报：同档未被覆盖的低档正维（"缺"的写法）
  | 'stable-mid' // 静：同档未被覆盖的中段
  | 'stable-high' // 报：同档未被覆盖的高档
  | 'surge' // 〔旧〕R11 及更早：|Δ| 达涌门 ⇒ 报；R12 起不再由判定产出（保留给旧断言）
  | 'surge-band' // 报：本轮档 ≠ 上轮档 ⇒ 涌动版
  | 'surge-overridden' // 报：同档但该维被上游覆盖重算 ⇒ 涌动版
  | 'surge-first-round' // 报：没有上轮数据（首轮）⇒ 一律涌动版
  | 'instant-low' // 静：瞬时维没到门
  | 'instant' // 报：瞬时维
  | 'silent-family2'; // 静：该维由第二族（family2.ts）出句，本件不出句（R15）

/** 输入：十维值（0–1）＋ 各维静息值（必填）＋ 上轮十维 ＋ 覆盖标记 ＋ 可选 Δ ＋ 可选的当轮瞬时惊讶。 */
export interface MatrixInput {
  readonly levels: Readonly<Partial<Record<Emotion10Dim, number>>>;
  /**
   * **十维各自的静息值（R13 必填）**：静息判据只认它，不认 0.5。
   *
   * - 本轮**给出的每一维**都必须在这份表里有值；缺一维 ⇒ **抛**（不许拿 0.5 顶）；
   * - 整份缺省 ⇒ **抛**；
   * - 值只看位置（`[0,1]`），不看档：同一档里贴着静息值就是静息，离得远就不是。
   * - 来路：`core/init/preset-gen.ts:restingOf`（经 `adapters/preset-feed.ts`／`adapters/snapshot-entry.ts`
   *   装配到断面）；本件不另算、不补值。`restingOf` 给九维（**无 `emo_relief`**），故给了感情舒缓维
   *   就取不到静息值 ⇒ 抛（见文件头「已知缺口」）。
   */
  readonly restingLevels: Readonly<Partial<Record<Emotion10Dim, number>>>;
  /**
   * **上轮十维**（R12）：判定"同档"用。缺省／缺某一维 ＝ 该维**没有上轮数据** ⇒ 一律涌动版。
   * 只比档（`bandOf`），不比原值。
   */
  readonly prevLevels?: Readonly<Partial<Record<Emotion10Dim, number>>>;
  /**
   * **覆盖标记**（R12）：维 → 本轮是否被上游覆盖重算（如 `core/pipeline.ts:1306-1322` 的趋近／疏离）。
   * - `overridden[维] === true` ⇒ 即使同档也走涌动版；
   * - **整个对象缺省 ＝ 未供给** ⇒ 稳健起见全部按"被覆盖"处理（该维稳定判定降级为涌动版，不许瞎说「还是」）；
   * - 给了对象但缺该维的键 ⇒ 该维 false（无覆盖）。
   */
  readonly overridden?: Readonly<Partial<Record<Emotion10Dim, boolean>>>;
  readonly deltas?: Readonly<Partial<Record<Emotion10Dim, number>>>;
  /** 当轮瞬时惊讶 0–1；`null`／缺省 ＝ 当轮没有（或判不了）。 */
  readonly instantSurprise?: number | null;
  /**
   * **不出句的维（R15）**：这些维**仍参与静息判定与"最强维"**，但不参与逐维报句／合成
   * （`tracked=false`，`reason='silent-family2'`）——第二族（`family2.ts`）接手它们的措辞。
   * 缺省 ＝ 不出声的维为空 ⇒ 行为与 R14 逐字相同。
   */
  readonly silentDims?: readonly Emotion10Dim[];
}

/** 排序后的一维（含未报的维：报告要能逐维列出"值·档·静/报·理由"）。 */
export interface MatrixEntry {
  readonly dim: Emotion10Dim;
  readonly value: number;
  readonly band: Band;
  readonly mode: SentenceMode;
  readonly tracked: boolean;
  readonly reason: TrackReason;
  /** 报的维有句（涌动用涌动版；冲击时句首带「突然」）；不报的维是空串。 */
  readonly sentence: string;
  /** 该维 Δ（没给就是 null）。 */
  readonly delta: number | null;
  /** 该维这轮是**冲击**（涌动且 |Δ| ≥ `IMPACT_THRESHOLD`）——只有冲击才「突然」。 */
  readonly impact: boolean;
  /** **上轮档**（R12）；`null` ＝ 没有上轮数据（首轮）⇒ 涌动版。瞬时维恒 `null`。 */
  readonly prevBand: Band | null;
  /** **本轮该维是否被上游覆盖重算**（R12）；整份 `overridden` 未供给时一律 `true`（降级为涌动版）。 */
  readonly overridden: boolean;
  /** 该维的稳定判定是否成立（同档 ＋ 未被覆盖 ＋ 有上轮数据）；瞬时维恒 `false`。 */
  readonly stable: boolean;
  /** **该维的静息值**（R13；由 `restingLevels` 取，缺则抛）。 */
  readonly restingValue: number;
  /** **本轮值离该维静息值多远**（千分位整数；`|值−静息|`，判据读它，不用裸浮点减）。 */
  readonly restDistance: number;
  /** 该维是否**贴静息**（`restDistance ≤ round(RESTING_TOL·1000)`）。 */
  readonly atResting: boolean;
}

/**
 * **静息时的那一维（R14）**：全场只报它、只报一句。
 * 判据只有一份（`strongestOf` ＋ `informativeAtResting`），报告与脚本都抄这里。
 */
export interface RestingPick {
  /** 最强维（值最高者；并列负面优先，再并列按 EMOTION10 次序）。 */
  readonly dim: Emotion10Dim;
  /** 该维本轮值（也是"最高"的读数）。 */
  readonly value: number;
  /** 该维档位。 */
  readonly band: Band;
  /** 与它**同值的并列维**（不含它自己；按情绪优先序排好）。报告要点名"谁跟它并列、为什么取它"。 */
  readonly tiedWith: readonly Emotion10Dim[];
  /** 该维的句子**有没有信息量**（中段／低档负维 ⇒ false ⇒ 整段只有「安静。」）。 */
  readonly informative: boolean;
  /** 出句用哪一版：`stable`＝「还是…」（R12 口径成立时）；`surge`＝不能说的「还是」时退回涌动版；`instant`＝惊讶。 */
  readonly mode: SentenceMode;
  /** 实际出的那一句（**不含**「安静」前缀）；`informative === false` 时是空串。 */
  readonly sentence: string;
}

/** 输出：最终行 ＋ 整段 ＋ 排序后的逐维明细（是否合成也在 `merged` 里点名）。 */
export interface MatrixResult {
  readonly lines: string[];
  /**
   * **整段口头输出**（R10 起）：`lines` 顺接成一段连贯的话——多句之间用逗号、整段收一个句号，
   * 不用「／」；同一段只在首句用「还是」。超过三个分句就另起一段（段间用 `\n`）。
   * 产品接线仍只读 `lines`（本件不进 `/turn`），这段是给报告与验收读的。
   */
  readonly paragraph: string;
  readonly entries: MatrixEntry[];
  /** 合成发生的位置：`[前一行序号, 被并进来的下一维在 `entries` 里的下标]`，只作读数用。 */
  readonly merged: readonly (readonly [number, number])[];
  /** 全场都不报（输出即 `FLAT_LINE`／静息时 `REST_FLAT_LINE`）。 */
  readonly flat: boolean;
  /** **本轮是静息**（R13 判据见文件头：每维贴自己的静息值且无涌动）⇒ `paragraph` 以「安静」起头。 */
  readonly resting: boolean;
  /** **静息时报的那一维（R14，只一条）**；非静息恒 `null`；静息但一个维都没有时也是 `null`。 */
  readonly restingPick: RestingPick | null;
  /** 静息的判据读数（空了才静息；否则逐条点名哪一维、离静息多远／怎么涌动，把静息判掉）。 */
  readonly restWhy: readonly string[];
  /** 判据用的容差（`RESTING_TOL` 的快照，读数可查）。 */
  readonly restingTol: number;
}

/* ───────────────────────── 小工具 ───────────────────────── */

/** 距离判据的定点标尺（千分位）：同 `render-state.ts`，不用裸浮点减。 */
const DIST_SCALE = 1000;

function distanceMilli(value: number): number {
  return Math.abs(Math.round(value * DIST_SCALE) - DIST_SCALE / 2);
}

/** 取句子的"首句"（第一个逗号前的那一截，**去掉句末标点**——合成时不能把句号留在句中）。 */
export function coreOf(sentence: string): string {
  const at = sentence.indexOf('，');
  const head = at === -1 ? sentence : sentence.slice(0, at);
  return head.replace(/[。！？]+$/u, '');
}

function needLevel(levels: MatrixInput['levels'], dim: Emotion10Dim): number | null {  const raw = levels[dim];
  if (raw === undefined) return null;
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0 || raw > 1) {
    throw new Error(`renderMatrix：情绪值不合法——dim=${dim} value=${JSON.stringify(raw) ?? 'undefined'}`);
  }
  return raw;
}

function needDelta(deltas: MatrixInput['deltas'], dim: Emotion10Dim): number | null {
  if (deltas === undefined) return null;
  const raw = deltas[dim];
  if (raw === undefined) return null;
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    throw new Error(`renderMatrix：变化量不合法——dim=${dim} delta=${JSON.stringify(raw) ?? 'undefined'}`);
  }
  return raw;
}

/**
 * 取该维静息值（R13）。**必填、缺即抛**：整份表缺省、表里缺该维的键、值不在 `[0,1]` —— 三种都抛，
 * 一律**不拿 0.5 顶**（所有者：「静息就看情绪位置在不在静息值。和中性要区分开啊。」）。
 */
function needResting(restingLevels: MatrixInput['restingLevels'], dim: Emotion10Dim): number {
  if (restingLevels === undefined || restingLevels === null || typeof restingLevels !== 'object') {
    throw new Error(`renderMatrix：缺 restingLevels（十维静息值必填；不许拿 0.5 顶）——dim=${dim}`);
  }
  const raw = restingLevels[dim];
  if (raw === undefined) {
    throw new Error(`renderMatrix：缺该维静息值——dim=${dim}（restingLevels 里没有这一维；不许拿 0.5 顶）`);
  }
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0 || raw > 1) {
    throw new Error(`renderMatrix：静息值不合法——dim=${dim} resting=${JSON.stringify(raw) ?? 'undefined'}`);
  }
  return raw;
}

/** 上轮值 → 上轮档（缺键／缺表 ⇒ `null` ＝ 没有上轮数据）。 */
function prevBandOf(prevLevels: MatrixInput['prevLevels'], dim: Emotion10Dim): Band | null {
  if (prevLevels === undefined) return null;
  const raw = prevLevels[dim];
  if (raw === undefined) return null;
  if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < 0 || raw > 1) {
    throw new Error(`renderMatrix：上轮情绪值不合法——dim=${dim} prev=${JSON.stringify(raw) ?? 'undefined'}`);
  }
  return bandOfDim(dim, raw);
}

/**
 * 本轮该维是否被覆盖（R12）。**整份 `overridden` 缺省 ＝ 未供给** ⇒ 一律 `true`：
 * 上游说不清哪几维被重算时，宁可走涌动版，也不许凭空说「还是」（派单逐字：不许瞎说）。
 */
function overriddenOf(overridden: MatrixInput['overridden'], dim: Emotion10Dim): boolean {
  if (overridden === undefined) return true;
  return overridden[dim] === true;
}

/**
 * 判定一维（持续九维）：返回 mode／tracked／reason。**稳定判定见文件头（R12 所有者裁定）**：
 * 同档 ＋ 未被覆盖 ＋ 有上轮数据才是稳定版；其余一律涌动版。档位只决定"报不报"。
 */
function judgePersistent(
  dim: Persistent10Dim,
  band: Band,
  prevBand: Band | null,
  overridden: boolean,
): { mode: SentenceMode; tracked: boolean; reason: TrackReason } {
  if (prevBand === null) return { mode: 'surge', tracked: true, reason: 'surge-first-round' }; // 首轮：不许说「还是」
  if (band !== prevBand) return { mode: 'surge', tracked: true, reason: 'surge-band' }; // 档变了 ⇒ 涌动
  if (overridden) return { mode: 'surge', tracked: true, reason: 'surge-overridden' }; // 同档但被覆盖 ⇒ 涌动
  const positive = DIM_WORDS[dim].valence === 'positive';
  if (band <= LOW_MAX_BAND) {
    return positive
      ? { mode: 'stable', tracked: true, reason: 'stable-low-positive' }
      : { mode: 'stable', tracked: false, reason: 'stable-low-negative' };
  }
  if (band >= HIGH_MIN_BAND) return { mode: 'stable', tracked: true, reason: 'stable-high' };
  return { mode: 'stable', tracked: false, reason: 'stable-mid' };
}

/**
 * **静息判据（R13 所有者裁定；唯一一份）**：
 * ```
 * 「静息就看情绪位置在不在静息值。和中性要区分开啊。」
 *
 * 静息 ⇔ 每一维 |本轮值 − 该维静息值| ≤ tol（tol ＝ RESTING_TOL，数据件给）
 *        且 本轮无涌动（各维 |Δ| 均未达 DELTA_THRESHOLD；没给 Δ 的维按 0 算）
 * ```
 * **中性（0.5）不参与**——它只用于档位切分。判据只看"离该维自己的静息值多远"，与档位无关。
 * 返回判据读数：`why` 空 ⇒ 静息；否则逐条点名"哪一维、离静息多远／怎么涌动"，把静息判掉。
 * 距离用千分位定点（`DIST_SCALE`）比，不用裸浮点差。
 */
export function restOf(entries: readonly MatrixEntry[], tol: number = RESTING_TOL): { resting: boolean; why: string[] } {
  const why: string[] = [];
  const tolMilli = Math.round(tol * DIST_SCALE);
  for (const e of entries) {
    const label = DIM_WORDS[e.dim].label;
    if (e.restDistance > tolMilli) {
      why.push(`${label} 离静息 ${(e.restDistance / DIST_SCALE).toFixed(3)} > tol ${tol}（本轮 ${e.value}／静息 ${e.restingValue}）`);
    }
    if (e.delta !== null && Math.abs(e.delta) >= DELTA_THRESHOLD) {
      why.push(`${label} 涌动：|Δ|=${Math.abs(e.delta)} ≥ ${DELTA_THRESHOLD}`);
    }
  }
  return { resting: why.length === 0, why };
}

/**
 * **静息时"最强那一维"（R14 所有者裁定；唯一一份）**：
 * ```
 * 「最强一维。要不然会成为白开水」
 *
 * 最强 ＝ 该维**当前值最高**者（R16：调用方只传**第一族六维** ⇒ 第二族不会被挑出来）
 * 并列  ＝ 同值者按情绪优先序：**负面维优先**（与排序口径同一句：负面权重 0、其余 1）
 * 再并列 ＝ 按 EMOTION10 次序（不另造次序）
 * ```
 * 与"排序"（`renderMatrix` 里按 |值−0.5| 降序那套）**不是同一把尺**：静息时报的是"最高那一维"，
 * 不是"离中性最远那一维"——静息值本来就在低档，按 |值−0.5| 排会把最低值排到前面（那是错的尺）。
 * 传空表 ⇒ `null`（调用方按"没有维可报"处理）。
 */
export function strongestOf(entries: readonly MatrixEntry[]): MatrixEntry | null {
  const negRank = (dim: Emotion10Dim): number => (DIM_WORDS[dim].valence === 'negative' ? 0 : 1);
  let best: MatrixEntry | null = null;
  for (const e of entries) {
    if (best === null) {
      best = e;
      continue;
    }
    if (e.value !== best.value) {
      if (e.value > best.value) best = e;
      continue;
    }
    if (negRank(e.dim) !== negRank(best.dim)) {
      if (negRank(e.dim) < negRank(best.dim)) best = e;
      continue;
    }
    if (EMOTION10.indexOf(e.dim) < EMOTION10.indexOf(best.dim)) best = e;
  }
  return best;
}

/** 与 `strongestOf` 的同值并列者（不含它自己；按情绪优先序排好）。 */
export function tiedWithOf(entries: readonly MatrixEntry[], pick: MatrixEntry): Emotion10Dim[] {
  const negRank = (dim: Emotion10Dim): number => (DIM_WORDS[dim].valence === 'negative' ? 0 : 1);
  return entries
    .filter((e) => e.dim !== pick.dim && e.value === pick.value)
    .map((e) => e.dim)
    .sort((a, b) => (negRank(a) !== negRank(b) ? negRank(a) - negRank(b) : EMOTION10.indexOf(a) - EMOTION10.indexOf(b)));
}

/**
 * **静息时该维"句子有没有信息量"（R14 兜底判据；唯一一份）**：
 * ```
 * 中段（档4–6）        ⇒ 没有信息量（该档本来就不单独报）⇒ 只输出「安静。」
 * 低档（档1–3）负维    ⇒ 没有信息量（沿用"低档负维⇒静"）⇒ 只输出「安静。」
 * 低档（档1–3）正维    ⇒ 有（"缺"的写法，如「稍微有点接纳不了」）
 * 高档（档7–9）        ⇒ 有
 * 瞬时维惊讶           ⇒ 档 ≥ SURPRISE_MIN_BAND 才有
 * ```
 * **只看档与价性**，不看 `tracked`／`mode`：静息支要判的是"这句话本身有没有信息"，
 * 而 `tracked` 里混着"本轮变了没变"这条与静息支无关的理由。
 */
export function informativeAtResting(entry: MatrixEntry): boolean {
  if (entry.dim === 'emo_surprise') return entry.band >= SURPRISE_MIN_BAND;
  if (entry.band >= HIGH_MIN_BAND) return true;
  if (entry.band <= LOW_MAX_BAND) return DIM_WORDS[entry.dim].valence === 'positive';
  return false;
}

/* ───────────────────────── 主函数 ───────────────────────── */

/**
 * **合成句的唯一句式（R11）：强度词都留着，强的在前，不加任何连接词**
 *
 * 所有者裁定（逐字）：「出现合成的时候直接按照强度先强后弱，不加连接词」，
 * 并判 R10 的「又…又…」「一下子」不合格。故本件逐字生成：
 * ```
 * 非常生气，有点高兴。        档8 ＋ 档3（合成门仍是两维都 ≥ 档6，< 档6 不会进合成）
 * 极度生气，很高兴。          档9 ＋ 档6
 * 突然非常生气，非常高兴。    任一维冲击（|Δ|≥0.5）⇒ 句首「突然」（整句受它管）
 * ```
 * - 强度词走 `synthPhraseOf`（同一张 `BAND_HEAD`，不另写一套）；
 * - **一个连接词都不许**：又／一边／可／但／虽然／而 全在 `COMPOSITE_CONNECTIVES` 里判（`expressionViolations`）；
 * - **不拆成两句**（每维只出现这一次），也不带处境（一句里塞两个处境就不成话了）。
 */
export function synthSentenceOf(a: MatrixEntry, b: MatrixEntry): string {
  const prefix = a.impact || b.impact ? IMPACT_WORD : '';
  /* 强的在前：档高的那句放前；同档保持排序次序（不额外搅动） */
  const hi = a.band >= b.band ? a : b;
  const lo = a.band >= b.band ? b : a;
  /* 〔合句〕正负同时成立时写成「既……又……」的完整句，不再把两句判断并排堆叠。 */
  return `${prefix}既${synthPhraseOf(hi.dim, hi.band)}，又${synthPhraseOf(lo.dim, lo.band)}。`;
}

/* ───────────────────────── 整段（R10：一段连贯的话，不用「／」） ───────────────────────── */

/** 一段最多几个分句（派单：「最长三句一段」）。 */
export const PARAGRAPH_MAX_CLAUSES = 3;
/** 段内分隔符（派单：不许「／」）。 */
export const PARAGRAPH_FORBIDDEN_SEPARATOR = '／';

/** 去掉句末标点（合成／顺接时不能把句号留在段中）。 */
function trimEnd(text: string): string {
  return text.replace(/[。！？]+$/u, '');
}

/** 分句数（按「，」「。」切，空串不算）。 */
function clauseCount(text: string): number {
  return trimEnd(text)
    .split(/[，。]/u)
    .filter((s) => s.length > 0).length;
}

/**
 * 把 `lines` 顺接成**一段连贯的话**（R10 起；R11 去掉「也」）：
 * ```
 * ① 不用「／」分隔：句与句之间用逗号，整段收一个句号；
 * ② 同一段只在首句用「还是」：后续句剥掉「还是」，直接说状态——**不插「也」**
 *    （所有者：「不加连接词」；R10 的「也」是连接词，R11 删）；
 * ③ 最长三句一段：按**行**切段（不拆合成句），段间用换行；单行本身超三句就自占一段。
 * ```
 * 单行输入原样返回（「情绪平静」没有句号，是所有者定死的收尾句，不补标点）。
 */
export function paragraphOf(lines: readonly string[]): string {
  const body = lines.map((l) => l.trim()).filter((l) => l.length > 0);
  if (body.length === 0) throw new Error('paragraphOf：没有可成段的行');
  if (body.length === 1) return body[0] as string;

  /* 先按行切段：累加到「再加一行就超三句」为止 */
  const groups: string[][] = [];
  let current: string[] = [];
  let currentClauses = 0;
  for (const line of body) {
    const n = clauseCount(line);
    if (current.length > 0 && currentClauses + n > PARAGRAPH_MAX_CLAUSES) {
      groups.push(current);
      current = [];
      currentClauses = 0;
    }
    current.push(line);
    currentClauses += n;
  }
  if (current.length > 0) groups.push(current);

  /* 〔合句独立成段〕「既……又……」是完整句：不再把别的判断用逗号接到它后面，否则「又」对不上。 */
  const selfContained = (line: string): boolean => line.includes('既') && line.includes('又');
  const splitGroups: string[][] = [];
  for (const group of groups) {
    const rest: string[] = [];
    for (const line of group) {
      if (selfContained(line)) {
        if (rest.length > 0) { splitGroups.push(rest.splice(0, rest.length)); }
        splitGroups.push([line]);
      } else {
        rest.push(line);
      }
    }
    if (rest.length > 0) splitGroups.push(rest);
  }
  const paragraphs: string[] = [];
  let firstSentenceSeen = false;
  for (const group of splitGroups) {
    const pieces: string[] = [];
    for (const line of group) {
      const core = trimEnd(line);
      if (!firstSentenceSeen) {
        firstSentenceSeen = true;
        pieces.push(core);
        continue;
      }
      /* 段内非首句：干掉「还是」，直接说状态（不加「也」——所有者：不加连接词） */
      pieces.push(core.startsWith('还是') ? core.slice('还是'.length) : core);
    }
    paragraphs.push(`${pieces.join('，')}。`);
  }
  return paragraphs.join('\n');
}

/**
 * 逐段落**文字面**回判（判据只有这一份，报告与脚本都抄它的计数）：
 * ```
 * ① 段内出现「／」；
 * ② 段内「还是」出现次数 > 1（应只在首句）；
 * ③ 一段超过三个分句。
 * ```
 * 合成句的强度／连接词／顺序三类要读档位，判不了字面 ⇒ 见 `expressionViolations(result)`。
 * 返回空数组 ＝ 过。
 */
export function paragraphViolations(paragraph: string): string[] {
  const bad: string[] = [];
  const chunks = paragraph.split('\n').map((s) => s.trim()).filter((s) => s.length > 0);
  for (const [i, chunk] of chunks.entries()) {
    const tag = chunks.length > 1 ? `第 ${i + 1} 段：` : '';
    if (chunk.includes(PARAGRAPH_FORBIDDEN_SEPARATOR)) bad.push(`${tag}段内出现「／」`);
    const shi = chunk.match(/还是/gu) ?? [];
    if (shi.length > 1) bad.push(`${tag}段内「还是」出现 ${shi.length} 次（应 ≤ 1）`);
    if (clauseCount(chunk) > PARAGRAPH_MAX_CLAUSES) {
      bad.push(`${tag}一段 ${clauseCount(chunk)} 个分句（应 ≤ ${PARAGRAPH_MAX_CLAUSES}）`);
    }
  }
  return bad;
}

/* ───────────── 逐句回判（R11 三类新违例；判据只有这一份） ───────────── */

/** 合成句里**一个都不许有**的连接词（所有者逐字：又／一边／可／但／虽然／而）。 */
export const COMPOSITE_CONNECTIVES: readonly string[] = Object.freeze(['又', '一边', '可', '但', '虽然', '而']);

/** 只许冲击用的词 ＋ 已作废的词（出现即违例）。 */
export const SUDDEN_WORDS: readonly string[] = Object.freeze([IMPACT_WORD, '一下子']);

/**
 * 整段里出现了几个**情绪名**（白名单整词匹配；匹配掉的段用「｜」替掉，免得一个词被数两遍）。
 * R14-① 的唯一判据：静息 ⇒ 应 ≤ 1（＝只报最强一维）。
 */
function emotionNameHits(text: string): string[] {
  const hits: string[] = [];
  let rest = text;
  for (const name of EMOTION_NAME_WHITELIST) {
    const parts = rest.split(name);
    const n = parts.length - 1;
    for (let i = 0; i < n; i += 1) hits.push(name);
    if (n > 0) rest = parts.join('｜');
  }
  return hits;
}

/** 结构化的违例（每类都是字符串数组；空＝该类过）。 */
export interface ExpressionViolations {
  /** R11-① 非冲击的句子（稳定／普通变化）里出现「突然」或「一下子」。 */
  readonly sudden: string[];
  /** R11-① 的反向：冲击（|Δ|≥0.5）的句子漏了「突然」。 */
  readonly missingSudden: string[];
  /** R11-② 合成句里出现连接词。 */
  readonly connective: string[];
  /** R11-③ 合成句两维不是强度降序（强的没在前）。 */
  readonly order: string[];
  /** 旧④ 合成句两边缺强度词（每边都要有 很／非常／极度…）。 */
  readonly intensity: string[];
  /** **R13-①（原 R12-A）非静息出现「安静」**（应 0）：静息前缀只许在静息时加（静息＝R13 的 restOf 判据）。 */
  readonly quietWhenNotResting: string[];
  /** **R13-②（原 R12-A 的反向）** 静息却没有「安静」起头（应 0）。 */
  readonly quietMissing: string[];
  /** **R12-B 首轮出现「还是」**（应 0）：没有上轮数据的维一律涌动版，不许凭空说「还是」。 */
  readonly firstRoundStill: string[];
  /**
   * **R14-① 静息时输出多于一条情绪句**（应 0）：静息只许报最强一维，整段只该有**一个**情绪名。
   * 判据是字面数白名单情绪名（`EMOTION_NAME_WHITELIST`）在整段里出现几次——不读 `entries`，
   * 免得"实现把 `tracked` 改坏了"这种错被同一份实现自证过去。
   */
  readonly restingTooMany: string[];
  /**
   * **R16-① 静息段里出现第二族措辞**（应 0）：静息只在第一族六维里挑最强，第二族一律不报。
   *
   * 两条判据同时跑（任一命中即违例）：
   * - **字面**：整段里出现第二族四维的**族名**或**情绪名**（接纳／舒缓／趋近／疏离／想凑近／想退开）；
   * - **结构**：`restingPick.dim` 落在第二族四维里（免得第一族文案表里没有"舒缓"字面那种漏网：
   *   舒缓的句子写「放松／肩也放下来了」，字面查不到"舒缓"）。
   */
  readonly restingFamily2: string[];
}

/**
 * 拿 `renderMatrix` 的结构化结果回判（**不看字面猜档位**）：
 * ```
 * ① 非冲击的涌动句（以及稳定句）里不许有「突然」「一下子」；冲击句必须有「突然」；
 * ② 合成句里不许有连接词：又／一边／可／但／虽然／而；
 * ③ 合成句必须是强度降序（档高者的短语在前）；
 * ④（R13-①②／原 R12-A）非静息不许出现「安静」；静息必须以「安静」起头；
 * ⑤（R12-B）没有上轮数据的维（首轮）不许出现「还是」；
 * ⑥（R14-①）静息整段只许一个情绪名（＝只报最强一维）；
 * ⑦（R16-①）静息段里不许出现第二族措辞（族名／情绪名字面 ＋ `restingPick.dim` 结构两条）。
 * ```
 * 返回每类各自的数组，空数组＝该类 0 违例。报告与脚本都抄这里的计数，不另写一套。
 */
export function expressionViolations(result: MatrixResult): ExpressionViolations {
  const sudden: string[] = [];
  const missingSudden: string[] = [];
  const connective: string[] = [];
  const order: string[] = [];
  const intensity: string[] = [];
  const quietWhenNotResting: string[] = [];
  const quietMissing: string[] = [];
  const firstRoundStill: string[] = [];
  const restingTooMany: string[] = [];
  const restingFamily2: string[] = [];

  /* 〔选择性渲染·所有者 2026-12-05〕同一时刻只翻译最主要的几种情绪：
   * 一种时讲**多强烈**，两三种时讲**有哪些**；再多就成了报菜名（「极度害怕，极度难过，厌烦了，有点高兴」），
   * 读者反而抓不住重点。这里按强度序只留前 3 条，其余不报。 */
  const SELECTIVE_MAX = 2;
  const reported = result.entries.filter((e) => e.tracked).slice(0, SELECTIVE_MAX);
  const pairAt = new Map<number, readonly [number, number]>();
  for (const m of result.merged) pairAt.set(m[1] - 1, m);

  /* R13-①②：静息前缀只在静息时加（`resting` 缺省按"非静息"判，坏结果更容易被抓出来） */
  const para = typeof result.paragraph === 'string' ? result.paragraph : '';
  if (result.resting !== true && para.includes(REST_WORD)) {
    quietWhenNotResting.push(`非静息却出现「${REST_WORD}」：${para}`);
  }
  if (result.resting === true && !para.startsWith(REST_WORD)) {
    quietMissing.push(`静息却没有以「${REST_WORD}」起头：${para}`);
  } else if (result.resting === true && (para.match(new RegExp(REST_WORD, 'gu')) ?? []).length > 1) {
    quietWhenNotResting.push(`「${REST_WORD}」出现多次（只该在段首一次）：${para}`);
  }

  /* R14-①：静息时只许一条情绪句（字面数白名单情绪名，不读 tracked） */
  if (result.resting === true) {
    const hits = emotionNameHits(para);
    if (hits.length > 1) {
      restingTooMany.push(`静息时输出 ${hits.length} 条情绪句（应 ≤ 1，只报最强一维）：${hits.join('／')}｜${para}`);
    }
  }

  /* R16-①：静息段里不许出现第二族（字面＋结构两条判据） */
  if (result.resting === true) {
    const litHits = FAMILY2_MARKERS.filter((w) => para.includes(w));
    if (litHits.length > 0) {
      restingFamily2.push(`静息段里出现第二族措辞「${litHits.join('／')}」：${para}`);
    }
    const pickDim = result.restingPick?.dim;
    if (pickDim !== undefined && FAMILY2_DIMS.includes(pickDim)) {
      restingFamily2.push(`静息时挑中的最强维是第二族的「${DIM_WORDS[pickDim].label}」（值 ${result.restingPick?.value}）：${para}`);
    }
  }

  /* R12-B：首轮（无上轮数据）不许出现「还是」 */  for (const e of result.entries) {
    if (e.dim === 'emo_surprise') continue;
    const noPrev = e.prevBand === undefined || e.prevBand === null;
    if (noPrev && e.tracked && e.sentence.includes(STABLE_WORD)) {
      firstRoundStill.push(`首轮（无上轮数据）却出现「${STABLE_WORD}」：${DIM_WORDS[e.dim].label}（档${e.band}）｜${e.sentence}`);
    }
  }

  for (let i = 0; i < reported.length; i += 1) {
    const a = reported[i] as MatrixEntry;
    const m = pairAt.get(i);
    const tag = `${DIM_WORDS[a.dim].label}`;
    if (m === undefined) {
      /* 单维句 */
      const text = a.sentence;
      if (!a.impact && SUDDEN_WORDS.some((w) => text.includes(w))) {
        sudden.push(`${tag}（档${a.band}，Δ=${a.delta ?? '无'}）不是冲击却带「${SUDDEN_WORDS.filter((w) => text.includes(w)).join('／')}」：${text}`);
      }
      if (a.impact && !text.startsWith(IMPACT_WORD)) {
        missingSudden.push(`${tag}（Δ=${a.delta}）过了冲击阈却没有「${IMPACT_WORD}」：${text}`);
      }
      continue;
    }

    /* 合成句：a ＋ 下一维 */
    const b = reported[i + 1] as MatrixEntry;
    const line = result.lines[m[0]] as string;
    const impact = a.impact || b.impact;
    const hits = COMPOSITE_CONNECTIVES.filter((w) => line.includes(w));
    if (hits.length > 0) connective.push(`「${line}」里有连接词：${hits.join('／')}`);
    if (!impact && SUDDEN_WORDS.some((w) => line.includes(w))) {
      sudden.push(`合成「${line}」不是冲击却带「${SUDDEN_WORDS.filter((w) => line.includes(w)).join('／')}」`);
    }
    if (impact && !line.startsWith(IMPACT_WORD)) missingSudden.push(`合成「${line}」过了冲击阈却没有「${IMPACT_WORD}」`);
    for (const dim of [a.dim, b.dim] as const) {
      const band = dim === a.dim ? a.band : b.band;
      const phrase = synthPhraseOf(dim, band);
      if (!line.includes(phrase)) intensity.push(`合成「${line}」里「${DIM_WORDS[dim].label}」缺强度词（应为「${phrase}」）`);
    }
    const hi = a.band >= b.band ? a : b;
    const lo = a.band >= b.band ? b : a;
    const head = trimEnd(line).replace(new RegExp(`^${IMPACT_WORD}`, 'u'), '');
    const first = head.split('，')[0] as string;
    if (first !== synthPhraseOf(hi.dim, hi.band)) {
      order.push(
        `合成「${line}」不是强度降序：应把「${synthPhraseOf(hi.dim, hi.band)}」（档${hi.band}）放前，实际前段是「${first}」（弱维 ${DIM_WORDS[lo.dim].label}＝档${lo.band}）`,
      );
    }
    i += 1;
  }
  return { sudden, missingSudden, connective, order, intensity, quietWhenNotResting, quietMissing, firstRoundStill, restingTooMany, restingFamily2 };
}

/**
 * 渲染：`levels` ＋ **`restingLevels`（必填）** ＋ `prevLevels?` ＋ `overridden?` ＋ `deltas?` ＋ `instantSurprise?`
 * ⇒ 最终行 ＋ 逐维明细 ＋ 整段。
 * 纯函数：无随机、无时钟、不写盘；同输入逐字同输出（`RESTING_TOL` 在模块导入期从数据件读一次）。
 */
export function renderMatrix(input: MatrixInput): MatrixResult {
  if (input === null || typeof input !== 'object' || input.levels === null || typeof input.levels !== 'object') {
    throw new Error('renderMatrix：输入必须是 { levels, restingLevels, prevLevels?, overridden?, deltas?, instantSurprise? }');
  }
  if (input.restingLevels === null || typeof input.restingLevels !== 'object') {
    throw new Error('renderMatrix：缺 restingLevels（十维静息值必填；不许拿 0.5 顶）');
  }
  const { levels, deltas } = input;
  const tolMilli = Math.round(RESTING_TOL * DIST_SCALE);

  const rows: { dim: Emotion10Dim; value: number; distance: number; restDistance: number; order: number }[] = [];
  const entries: MatrixEntry[] = [];

  for (const dim of EMOTION10) {
    const value = dim === 'emo_surprise' ? (input.instantSurprise ?? null) : needLevel(levels, dim);
    if (value === null) continue;
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1) {
      throw new Error(`renderMatrix：瞬时惊讶不合法——value=${JSON.stringify(value) ?? 'undefined'}`);
    }
    const band = bandOfDim(dim, value);
    const delta = dim === 'emo_surprise' ? null : needDelta(deltas, dim);
    const impact = delta !== null && Math.abs(delta) >= IMPACT_THRESHOLD;
    /* 静息判据只认该维自己的静息值（R13）；缺一维即抛，不拿 0.5 顶 */
    const restingValue = needResting(input.restingLevels, dim);
    const restDistance = Math.abs(Math.round(value * DIST_SCALE) - Math.round(restingValue * DIST_SCALE));

    let mode: SentenceMode;
    let tracked: boolean;
    let reason: TrackReason;
    let sentence: string;
    let prevBand: Band | null = null;
    let overridden = false;
    let stable = false;
    if (dim === 'emo_surprise') {
      tracked = band >= SURPRISE_MIN_BAND;
      mode = 'instant';
      reason = tracked ? 'instant' : 'instant-low';
      sentence = tracked ? surpriseSentence(band) : '';
    } else {
      prevBand = prevBandOf(input.prevLevels, dim);
      overridden = overriddenOf(input.overridden, dim);
      const j = judgePersistent(dim, band, prevBand, overridden);
      mode = j.mode;
      tracked = j.tracked;
      reason = j.reason;
      stable = j.mode === 'stable';
      /* 冲击才「突然」；普通变化不加任何词（R11 裁定） */
      const prefix = impact ? IMPACT_WORD : '';
      sentence = tracked ? `${prefix}${persistentSentence(dim, band, stable ? 'stable' : 'surge')}` : '';
      /* R15：第二族接手的维——不出句，但静息判定与"最强维"照旧读它的值（上面已算完） */
      if (input.silentDims?.includes(dim) === true) {
        tracked = false;
        sentence = '';
        reason = 'silent-family2';
      }
    }

    rows.push({ dim, value, distance: distanceMilli(value), restDistance, order: EMOTION10.indexOf(dim) });
    entries.push({
      dim,
      value,
      band,
      mode,
      tracked,
      reason,
      sentence,
      delta,
      impact,
      prevBand,
      overridden,
      stable,
      restingValue,
      restDistance,
      atResting: restDistance <= tolMilli,
    });
  }

  /* 排序：**离各自静息值的距离**降序（不是 |值−0.5|——静息值不是 0.5，按它排会把
   * 「厌烦 0.02」排到「高兴 0.52」前面）；并列负面优先；再并列按 EMOTION10 次序。 */
  const index = new Map(rows.map((r, i) => [r.dim, i]));
  const order = [...rows].sort((a, b) => {
    if (b.restDistance !== a.restDistance) return b.restDistance - a.restDistance;
    const av = DIM_WORDS[a.dim].valence === 'negative' ? 0 : 1;
    const bv = DIM_WORDS[b.dim].valence === 'negative' ? 0 : 1;
    if (av !== bv) return av - bv;
    return a.order - b.order;
  });
  const sorted: MatrixEntry[] = order.map((r) => entries[index.get(r.dim) as number]);
  /* 〔选择性渲染·所有者 2026-12-05〕同一时刻只翻译最主要的两种情绪：
   * 一种时讲**多强烈**，两种时讲**有哪些**（一正一负就合「既…又…」）；
   * 再多就成了报菜名（「极度害怕，极度难过，厌烦了，有点高兴」），读者反而抓不住重点。 */
  /* 「没有难过」「没有生气」这类**缺席句**信息量最低：先挑有内容的，名额不够才拿它们补位。 */
  const present = sorted.filter((e) => e.tracked && !e.sentence.startsWith('没有'));
  const absent = sorted.filter((e) => e.tracked && e.sentence.startsWith('没有'));
  const reported = [...present, ...absent].slice(0, 2);
  const rest = restOf(sorted, RESTING_TOL);

  /* ───────────── 静息支（R14；R16 改为只在第一族里挑最强） ───────────── */
  if (rest.resting) {
    /*
     * R16：候选**只许第一族六维**（派单逐字：「静息时只在第一族里挑最强那一维；第二族一律不报」）。
     * 第二族四维仍算在 `entries`／`sorted` 里（静息判定已用它们），只是不许被挑出来报。
     */
    const family1Entries = sorted.filter((e) => FAMILY1_DIMS.includes(e.dim));
    const pickEntry = strongestOf(family1Entries);
    if (pickEntry === null) {
      /* 第一族一维都没有（空 levels，或只给了第二族四维）⇒ 静息且无可报（沿用 R13 的「安静。」，不另造） */
      return {
        lines: [REST_FLAT_LINE],
        paragraph: REST_FLAT_LINE,
        entries: sorted,
        merged: [],
        flat: true,
        resting: true,
        restingPick: null,
        restWhy: rest.why,
        restingTol: RESTING_TOL,
      };
    }
    const informative = informativeAtResting(pickEntry);
    /*
     * 「稳定版」口径沿用 R12（同档＋未被覆盖＋有上轮数据）；不满足时退回涌动版
     * ——**不许凭空说「还是」**（R12-B），但整段仍只这一条情绪句（R14 管条数）。
     */
    const stableAllowed =
      pickEntry.dim !== 'emo_surprise' &&
      pickEntry.prevBand !== null &&
      pickEntry.prevBand === pickEntry.band &&
      !pickEntry.overridden;
    const pickMode: SentenceMode = pickEntry.dim === 'emo_surprise' ? 'instant' : stableAllowed ? 'stable' : 'surge';
    const bare =
      informative === false
        ? ''
        : pickEntry.dim === 'emo_surprise'
          ? surpriseSentence(pickEntry.band)
          : persistentSentence(pickEntry.dim, pickEntry.band, stableAllowed ? 'stable' : 'surge');
    const pick: RestingPick = {
      dim: pickEntry.dim,
      value: pickEntry.value,
      band: pickEntry.band,
      tiedWith: tiedWithOf(family1Entries, pickEntry),
      informative,
      mode: pickMode,
      sentence: bare,
    };
    /* 该维没信息量（中段档4–6／低档负维）⇒ 只「安静。」，不拿别的维顶（否则又成逐维展开） */
    if (!informative) {
      return {
        lines: [REST_FLAT_LINE],
        paragraph: REST_FLAT_LINE,
        entries: sorted,
        merged: [],
        flat: true,
        resting: true,
        restingPick: pick,
        restWhy: rest.why,
        restingTol: RESTING_TOL,
      };
    }
    /*
     * 「安静」当一个分句交给 `paragraphOf` 数（R13 起）：否则前缀白吃一个分句位；
     * 顺带让描述句按 §10 不带「还是」（段内非首句），于是静息读作「安静，稍微有点接纳不了。」。
     */
    return {
      lines: [bare],
      paragraph: paragraphOf([REST_WORD, bare]),
      entries: sorted,
      merged: [],
      flat: false,
      resting: true,
      restingPick: pick,
      restWhy: rest.why,
      restingTol: RESTING_TOL,
    };
  }

  /* 非静息 ＋ 全场都不报 ⇒「情绪平静」（`lines` 与 `paragraph` 同一句，别两份真值） */
  if (reported.length === 0) {
    return {
      lines: [FLAT_LINE],
      paragraph: FLAT_LINE,
      entries: sorted,
      merged: [],
      flat: true,
      resting: false,
      restingPick: null,
      restWhy: rest.why,
      restingTol: RESTING_TOL,
    };
  }

  /* 合成：相邻两维一正一负且都 ≥ 档6 ⇒ 一句（**强度都留着、强的在前**，见 `synthSentenceOf`） */
  const lines: string[] = [];
  const merged: (readonly [number, number])[] = [];
  const used = new Set<number>();
  for (let i = 0; i < reported.length; i += 1) {
    if (used.has(i)) continue;
    const a = reported[i] as MatrixEntry;
    const va = DIM_WORDS[a.dim].valence;
    /* 〔合句〕不再要求「相邻」：同一段里只要有一正一负、且两边都 ≥ 档6，就合成一句
     *（「既极度害怕，又有点高兴」）。相邻与否是数据排列的偶然，不该决定读起来顺不顺。 */
    if ((va === 'positive' || va === 'negative') && a.band >= SYNTH_MIN_BAND) {
      const paired = reported.findIndex((b, k) => {
        if (k <= i || used.has(k)) return false;
        const vb = DIM_WORDS[b.dim].valence;
        return (vb === 'positive' || vb === 'negative') && vb !== va && b.band >= SYNTH_MIN_BAND;
      });
      if (paired >= 0) {
        lines.push(synthSentenceOf(a, reported[paired] as MatrixEntry));
        merged.push([lines.length - 1, i + 1]);
        used.add(i);
        used.add(paired);
        continue;
      }
    }
    lines.push(a.sentence);
  }

  const body = paragraphOf(lines);
  /* 走到这里必是**非静息**（静息已在上面两支返回）：不加「安静」，逐维＋合成照 R13／§11–§13。 */
  return { lines, paragraph: body, entries: sorted, merged, flat: false, resting: false, restingPick: null, restWhy: rest.why, restingTol: RESTING_TOL };
}

/** 供报告／脚本读的一句：某维某档某版（惊讶走瞬时表）。 */
export function sentenceOf(dim: Emotion10Dim, band: Band, mode: SentenceMode): string {
  if (dim === 'emo_surprise') return SURPRISE_SENTENCES[band - 1] as string;
  if (mode === 'instant') throw new Error(`sentence-table：持续维 ${dim} 没有瞬时版`);
  return SENTENCE_TABLE[dim][mode][band - 1] as string;
}
