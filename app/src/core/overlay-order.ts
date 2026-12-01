/**
 * core/overlay-order.ts —— 〔H262〕**覆盖顺序写死在代码里**（认知层 → 增益 → 期待）
 *
 * 所有者裁定（逐字）：「评价层要干的事情就是把一个刺激翻译成能被情绪模块处理的形状。二者紧密相连。
 * 先客观判断然后状态覆盖。」对应的三段覆盖顺序是**固定**的，不得颠倒：
 *
 *   a 认知层：认不认得这个说法（不认得 ⇒ 覆盖面停在「读不懂」；只有 `style` ⇒ 不产生推动）
 *   b 增益　：人格（P1/P3/P4/P5）× 关系（S1–S6）逐维放大缩小
 *   c 期待　：他留下未闭合的起 ⇒ 落空时加一笔
 *
 * 本件只做两件事，没有任何数值：
 * - `OVERLAY_ORDER`：唯一一份顺序清单（写死在常量里，别处不许另抄一份）；
 * - `overlaySequencer()`：一个**顺序闸**。每进一段先 `enter(stage)`，顺序不对**当场抛错点名**
 *   （「第 2 段应为『增益』，实际进了『期待』」）——这样「顺序不得颠倒」不是靠注释和自觉，
 *   而是运行时就红。`record(step)` 把「这一段改了什么」逐条记进 `trail`（客观值 → 覆盖后值）。
 *
 * `order`／`trail` 就是 `s5` 读数里的 `overlayOrder`／`overlayTrail` 两格（同一份对象，不另抄）。
 *
 * ## 〔H263〕感受层（`feel`）为什么是「轨迹里有、覆盖顺序里没有」
 * 所有者裁定的完整顺序是：认知层 → 拆（判定）→ **感受（极性）** → 增益 → 期待。其中「拆」发生在认知层之前
 * （客观判断），「感受」是**把客观推动量按状态读一遍**（`core/act-feel.ts`）——它不是「另一道覆盖」，
 * 而是客观判断与覆盖之间的一层换算。故：
 * - `OVERLAY_ORDER`（覆盖三段的先后）**一字未改**；
 * - `trail` 里多一种段名 `'feel'`，由 `recordFeel()` 记，位置被钉死在「认知层之后、增益之前」（记错位置当场抛）。
 */

/** 覆盖三段（顺序即 `OVERLAY_ORDER` 的顺序）。 */
export type OverlayStage = 'cognition' | 'gain' | 'expectation';

/**
 * 〔H263〕**轨迹里可以出现的段名**＝覆盖三段 ＋ `feel`（感受层）。
 *
 * `feel` 为什么不在 `OVERLAY_ORDER` 里：覆盖三段是「谁改了客观值」的三道**互相替代**的覆盖，
 * 顺序闸管的是它们的先后；感受层不是另一道覆盖，而是**客观判断 → 覆盖**之间的一层换算
 * （把客观推动量按状态读一遍），只有接了状态（`deps.actFeel`）才有。于是它在轨迹里占一段
 * （`overlayTrail` 里看得到「这一段干了什么」），但不占覆盖三段的位置 ⇒ `overlayOrder` 逐字不变
 * （`OVERLAY_ORDER` 一字未改，H262 的顺序闸判据与读数逐字不变）。
 *
 * 它的位置由顺序闸保证：`recordFeel` 只许在**刚进「认知层」之后、还没进「增益」之前**记。
 */
export type OverlayTrailStage = OverlayStage | 'feel';

/** 一段一格的读数标签（读数里给人看的名字，与常量同序）。 */
export interface OverlayStep {
  readonly stage: OverlayTrailStage;
  /** `applied`＝真改了值；`suppressed`＝把推动量压掉；`skipped`＝这一段没作用（点名为什么）。 */
  readonly status: 'applied' | 'suppressed' | 'skipped';
  /** 进这一段**之前**的推动量（＝客观值或上一段覆盖后的值）。 */
  readonly from: Readonly<Record<string, number>>;
  /** 这一段**之后**的推动量（覆盖后值）。 */
  readonly to: Readonly<Record<string, number>>;
  /** 一句人话：这一段干了什么／为什么没干。 */
  readonly why: string;
  /** 读数补充（对象层级不限，便于逐格复算）。 */
  readonly detail?: Readonly<Record<string, unknown>>;
}

/** 覆盖三段（顺序即此数组顺序，**不得颠倒**）。 */
export const OVERLAY_ORDER = ['cognition', 'gain', 'expectation'] as const;

export const OVERLAY_LABELS: Readonly<Record<OverlayTrailStage, string>> = Object.freeze({
  cognition: '认知层',
  feel: '感受',
  gain: '增益',
  expectation: '期待',
});

export interface OverlaySequencer {
  /** 实际走过的段（按进入顺序）。 */
  readonly order: OverlayStage[];
  /** 每段「改了什么」：只在**真改了值**（或被压掉／被跳过）时记一条；没改值的段不留空壳。 */
  readonly trail: OverlayStep[];
  /** 进入一段。顺序不对 ⇒ 抛错点名（不静默调整、不重排）。 */
  enter(stage: OverlayStage): void;
  /** 记一条「这一段改了什么」。必须是刚 enter 的那一段（否则抛错点名「记到了没进的段」）。 */
  record(step: OverlayStep): void;
  /**
   * 〔H263〕记一条**感受层**（`stage:'feel'`）的轨迹。位置由顺序闸钉死：
   * 只许在「刚进认知层、还没进增益」时记（否则抛错点名）——即「认知层 → **感受** → 增益」。
   */
  recordFeel(step: Omit<OverlayStep, 'stage'>): void;
}

const labelOf = (stage: OverlayTrailStage): string => OVERLAY_LABELS[stage] ?? stage;

/**
 * 造一个顺序闸。
 *
 * 用法（`core/pipeline.ts` 的 act 档）：
 * ```
 * const overlay = overlaySequencer();
 * overlay.enter('cognition');   // 认知层覆盖；真改了才 record
 * overlay.enter('gain');        // 人格/关系逐维增益；真改了才 record
 * overlay.enter('expectation'); // 落空并入；真改了才 record
 * ```
 */
export function overlaySequencer(): OverlaySequencer {
  const order: OverlayStage[] = [];
  const trail: OverlayStep[] = [];
  return {
    order,
    trail,
    enter(stage: OverlayStage): void {
      const at = order.length;
      const want = OVERLAY_ORDER[at];
      if (want === undefined) {
        throw new Error(`[overlay-order] 覆盖只有 ${String(OVERLAY_ORDER.length)} 段（${OVERLAY_ORDER.map(labelOf).join('→')}），第 ${String(at + 1)} 次 enter 没位置：实际进了「${labelOf(stage)}」`);
      }
      if (want !== stage) {
        throw new Error(`[overlay-order] 覆盖顺序写死为 ${OVERLAY_ORDER.map(labelOf).join('→')}（不得颠倒）：第 ${String(at + 1)} 段应为「${labelOf(want)}」，实际进了「${labelOf(stage)}」`);
      }
      order.push(stage);
    },
    record(step: OverlayStep): void {
      const current = order[order.length - 1];
      if (current !== step.stage) {
        throw new Error(`[overlay-order] 这一条要记到「${labelOf(step.stage)}」，可当前段是「${current === undefined ? '（还没进任何段）' : labelOf(current)}」⇒ 覆盖轨迹与执行顺序对不上，拒绝记录`);
      }
      trail.push(Object.freeze({ ...step }));
    },
    recordFeel(step: Omit<OverlayStep, 'stage'>): void {
      const current = order[order.length - 1];
      if (current !== 'cognition') {
        throw new Error(`[overlay-order] 感受层只许记在「认知层」之后、「增益」之前：当前段是「${current === undefined ? '（还没进任何段）' : labelOf(current)}」⇒ 拒绝记录（顺序写死为 认知层→感受→增益→期待）`);
      }
      trail.push(Object.freeze({ ...step, stage: 'feel' as const }));
    },
  };
}
