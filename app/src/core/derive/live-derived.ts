/**
 * core/derive/live-derived.ts —— **s3 派生表的现算入口**（读侧不再从断面读派生表）
 *
 * ## 为什么有本件（断点 `x1-step-debug`，实跑取证）
 * 断面瘦身（`derive/slim.ts:DERIVED_SNAPSHOT_BLOCKS`）之后盘上没有派生块，而 `core/pipeline.ts` 的 s3
 * 仍**只吃调用方直通的 `derived.slots`**（一张派生表）⇒ 产品入口从不给 ⇒ `s3` 恒 `missing`
 * （`派生量槽位：derived.slots`）⇒ 组话 `app/src/core/reply.ts` 的 `derivedText` 抛「组话缺派生量」⇒ `/turn` 500。
 *
 * ## 本件的口径（**只改读取路径，不改任何数值**）
 * - **三量**（`emo_valence` 净值／`emo_ambivalence` 矛盾度／`emo_arousal` 唤醒）＝**本轮现算**，逐量调产品件
 *   （`numeric/vad.ts` 的 `mass`／`valenceOf`／`ambivalenceOf`／`arousalWithBaseline`，与
 *   `compile/derived-current.ts:vadRows`／`derivedThreeOfRound` 同一算式、同一登记 id、同一行形）；
 *   驱动＝本轮十维当前值，P/N 权重缺省＝`CONSTRUCTED_PN_WEIGHTS`（与 `vadRows` 同一把尺子），
 *   唤醒的负载／静息基线来自单一事实源 `app/data/vad-loads.json`（`core/numeric/vad-loads.ts:readVadLoads`）。
 *   逐量算的理由与 `numeric/emotion-round.ts` 同：「待定维只挡依赖它的量，其余照算」——算不出的那一行
 *   原样 `undetermined` ＋ `reason` 点名「由哪个输入算不出」＋ 登记 id（`vad.pn_weights`／`vad.arousal_loads`），
 *   **不按 0 顶、不拿旧式静息 0 顶、不静默跳过**。
 * - **其余行**（感情基础值 #1–#6／情绪静息值 #10–#19／依恋安全 #5×#6／未定参数 #20·#21·#29）**沿用**
 *   `deriveCurrentValues` 的口径，但**槽位源不代拟**：S4 的 29 槽随「按类查表」一起删除后，产品侧没有槽位
 *   来源 ⇒ 本件**空槽表**原样交给 `deriveCurrentValues`（那些行如实 `undetermined` 并点名「初值表缺 #N 槽」）。
 *   **不取带中点、不拿静息值冒充初值槽、不按 0 顶。**
 * - 调用方**显式给了 `slots`**（`body.pipeline.derived` 直通）⇒ 走 `deriveCurrentValues` 的**原路**，
 *   本件一个数都不改、也不覆盖（对照口保留）。
 *
 * ## 缺项纪律
 * - 十维当前值**整份缺** ⇒ 返回 `status:'missing'`（点名缺哪条派生量、由哪个输入算不出）——那一段没有上游，
 *   由调用方记 `missing`（与 `core/pipeline.ts` 的段契约一致，不按 0 顶）；
 * - 十维在、但某条派生量**算不出**（缺维／缺唤醒负载／缺静息基线）⇒ 该行 `undetermined` ＋ reason 点名缺的输入
 *   ＋ 登记 id（不改数、不硬上）；组话侧对**任何**未定行都抛（`core/reply.ts:derivedText`，单一口径「缺一即抛」，
 *   不再按登记表分「放行／抛」两支）。
 * - 负载／静息基线**数据件缺或坏** ⇒ `readVadLoads` 原样抛（缺文件不补默认值）。
 */
import { readVadLoads, type VadLoads } from '../numeric/vad-loads.js';
import {
  CONSTRUCTED_PN_WEIGHTS,
  deriveCurrentValues,
  type DerivedCurrentRow, type DerivedInputs, type DerivedSlot,
} from '../compile/derived-current.js';
import {
  AROUSAL_LOAD_ORDER, arousalWithBaseline, ambivalenceOf, mass, NEGATIVE_DIMENSIONS, POSITIVE_DIMENSIONS, valenceOf,
  type Bounded,
} from '../numeric/vad.js';

/** 现算入参：本轮十维当前值（唯一驱动）＋可选直通槽位＋可选 VAD 输入（权重／负载／静息基线）。 */
export interface LiveDerivedInput {
  /** 本轮十维当前值（`emotion.current` 或状态文件的 `emotion`）；缺 ⇒ `status:'missing'`。 */
  readonly values?: Readonly<Record<string, number>> | undefined;
  /** 直通槽位（给了 ⇒ 走 `deriveCurrentValues` 原路，不覆盖）。 */
  readonly slots?: readonly DerivedSlot[];
  /** 派生输入（`derived.inputs`：VAD 权重／负载／静息基线；表达选项）。缺的负载／基线才读数据件。 */
  readonly inputs?: DerivedInputs;
}

/** 现算结果：一张表（`rows`）或「上游整份缺」（`missing`，逐条点名）。 */
export type LiveDerivedResult =
  | { readonly status: 'rows'; readonly rows: readonly DerivedCurrentRow[]; readonly source: string }
  | { readonly status: 'missing'; readonly missing: readonly string[] };

/** 现算依赖（只给自测换数据源；缺省＝产品单一事实源 `app/data/vad-loads.json`）。 */
export interface LiveDerivedDeps {
  /** VAD 负载／唤醒静息基线的读入口（缺省 `readVadLoads`；注入即零读盘）。 */
  readonly readVad?: () => VadLoads;
}

/** 三量的中文叫法（错误信息里点名用；id 逐字＝`derived-current.ts:vadRows` 的 id）。 */
const QUANTITY = { valence: 'emo_valence（净值）', ambivalence: 'emo_ambivalence（矛盾度）', arousal: 'emo_arousal（唤醒）' } as const;
/** 行底（**逐字**照 `vadRows` 的 `group`／`index`／`source`）。 */
const ROW_BASE = { group: 'VAD 派生量', index: null, source: 'vad.ts 头注／spec-stage3-appendix §2（式子已载；权重与负载数值未载）' } as const;
/** 行文案（**逐字**照 `vadRows`／`derivedThreeOfRound` 的 `formula`；本件不改算式、只调产品件）。 */
const F_VALENCE = 'P − N（P=Σ正维×权重;N=Σ负维×权重）；净值值域 [−1,1]';
const F_AMBIVALENCE = 'min(P, N)；矛盾度值域 [0,1]';
const F_AROUSAL = 'clamp(静息基线 + Σ 负载ᵢ × (维度ᵢ − 静息ᵢ), 0, 1)';
/** 登记 id（与 `vadRows` 逐字同：`core/numeric/undetermined.ts` 的登记项）。 */
const BLOCKER_PN = 'vad.pn_weights';
const BLOCKER_AROUSAL = 'vad.arousal_loads';

/** 一行「算出」：值 ＋ 越界留证（`boundedVad` 的 `clamped`／`raw`，不静默改数）。 */
const computedRow = (id: string, formula: string, bounded: Bounded): DerivedCurrentRow => ({
  ...ROW_BASE, id, formula, status: 'computed', value: bounded.value, blocker: null,
  reason: bounded.clamped ? `越界截界：原值 ${String(bounded.raw)} ⇒ ${String(bounded.value)}（上游权重/维度超域）` : null,
});

/** 一行「算不出」：**不兜底、不按 0 顶**，原样记 `undetermined` ＋ reason 点名「由哪个输入算不出」＋ 登记 id。 */
const absentRow = (id: string, formula: string, blocker: string, reason: string): DerivedCurrentRow => ({
  ...ROW_BASE, id, formula, status: 'undetermined', value: null, blocker, reason,
});

/**
 * 三量**逐量算**（与 `numeric/emotion-round.ts` 同一把尺子：待定维只挡依赖它的量，其余照算）。
 * 算式**一律调产品件**（`mass`／`valenceOf`／`ambivalenceOf`／`arousalWithBaseline`），本件不重写任何式子。
 */
function vadRowsLive(values: Readonly<Record<string, number>>, inputs: DerivedInputs): readonly DerivedCurrentRow[] {
  const weights = inputs.vad?.weights ?? CONSTRUCTED_PN_WEIGHTS;
  const positive = mass(POSITIVE_DIMENSIONS, values, weights);
  const negative = mass(NEGATIVE_DIMENSIONS, values, weights);
  const pnAbsent = positive.status === 'undetermined' ? positive.reason : negative.status === 'undetermined' ? negative.reason : null;
  const pnRows = pnAbsent === null && positive.status === 'resolved' && negative.status === 'resolved'
    ? [
      computedRow('emo_valence', F_VALENCE, valenceOf(positive.value, negative.value)),
      computedRow('emo_ambivalence', F_AMBIVALENCE, ambivalenceOf(positive.value, negative.value)),
    ]
    : [
      absentRow('emo_valence', F_VALENCE, BLOCKER_PN, `净值算不出：${String(pnAbsent)}（驱动＝本轮当前值：${POSITIVE_DIMENSIONS.join('／')} 进 P、${NEGATIVE_DIMENSIONS.join('／')} 进 N）`),
      absentRow('emo_ambivalence', F_AMBIVALENCE, BLOCKER_PN, `矛盾度算不出：${String(pnAbsent)}（同上，驱动＝本轮当前值）`),
    ];
  const arousal = arousalWithBaseline(values, inputs.vad?.loads ?? null, inputs.vad?.resting ?? null);
  const arousalRow = arousal.status === 'resolved'
    ? computedRow('emo_arousal', F_AROUSAL, { value: arousal.value, raw: arousal.value, clamped: false })
    : absentRow('emo_arousal', F_AROUSAL, BLOCKER_AROUSAL,
      `唤醒算不出：${arousal.reason}（驱动＝本轮当前值：${AROUSAL_LOAD_ORDER.join('／')} 各乘负载后再加静息基线；负载／静息基线取 app/data/vad-loads.json 的 loads／_meta.baseline.arousal_resting）`);
  return [...pnRows, arousalRow];
}

/**
 * **现算 s3 派生表**：见文件头注。
 * 同一份入参必得逐字同输出（除缺省读数据件外无 I/O；`deps.readVad` 可注入）。
 */
export function derivedRowsLive(input: LiveDerivedInput, deps: LiveDerivedDeps = {}): LiveDerivedResult {
  const given = input.inputs?.vad;
  // 直通槽位：**原路**（`deriveCurrentValues` 一字不动；本件不覆盖、不补 VAD 输入）。
  if (input.slots !== undefined) {
    return { status: 'rows', rows: deriveCurrentValues(input.slots, input.inputs ?? {}), source: '直通槽位 derived.slots（原路，未覆盖）' };
  }
  const values = input.values ?? {};
  if (Object.keys(values).length === 0) {
    return {
      status: 'missing',
      missing: [
        `派生量三量（${QUANTITY.valence}／${QUANTITY.ambivalence}／${QUANTITY.arousal}）：本轮当前值缺（快照 emotion.current／state.emotion 都没有）⇒ VAD 无从现算（不按 0 顶；本段不再从断面读派生表）`,
      ],
    };
  }
  // 唤醒的负载／静息基线：调用方给的优先；缺的那一半才读单一事实源（缺文件／坏文件由 `readVadLoads` 原样抛）。
  const loads = given?.loads ?? null;
  const resting = given?.resting ?? null;
  const needFile = (loads === null || loads === undefined) || (resting === null || resting === undefined);
  const fromFile = needFile ? (deps.readVad ?? readVadLoads)() : undefined;
  const vad: NonNullable<DerivedInputs['vad']> = {
    ...(given?.weights === undefined ? {} : { weights: given.weights }),
    loads: loads ?? fromFile?.loads ?? null,
    resting: resting ?? fromFile?.resting ?? null,
  };
  const inputs: DerivedInputs = { ...(input.inputs ?? {}), vad };
  // 其余行：空槽表 ⇒ 沿用 `deriveCurrentValues`（缺槽如实 `undetermined` 点名，不代拟槽位值）；它自带的三行 VAD 换成本件
  // **逐量现算**的那三行（同一 id／同一行形／同一登记 id；三行仍在表尾，与 `deriveCurrentValues` 的次序一致）。
  const vadIds = new Set(['emo_valence', 'emo_ambivalence', 'emo_arousal']);
  const others = deriveCurrentValues([], inputs).filter((row) => !vadIds.has(row.id));
  const rows = [...others, ...vadRowsLive(values, inputs)];
  return {
    status: 'rows',
    rows,
    source: `现算：三量←VAD 产品件逐量（mass／valenceOf／ambivalenceOf／arousalWithBaseline；驱动＝本轮当前值；负载／静息基线←${needFile ? 'app/data/vad-loads.json' : '调用方给的 derived.inputs.vad'}）；其余行←deriveCurrentValues（空槽表，初值槽无来源即如实 undetermined）`,
  };
}
