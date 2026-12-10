/**
 * adapters/creed-induction-wire.ts —— 〔R60〕**把信念链接进整理链之后**（唯一装配点）
 *
 * ## 病根（改前的事实）
 * 五个信念函数（`omen.ts:detectOmen`／`creed-recommend.ts:recommendClaim`／`creed-elect.ts:electClaim`／
 * `creed-store.ts:applyElection`／`creed-growth.ts:evaluateGrowth`）在**产品路径上外部调用全 0**（R47 审计）：
 * 实现全在、单件自检全绿，但没有任何调用顺序把它们串起来跑。R58 已把整理链（`closeDaypartAndPersist`）
 * 接到 `/turn` 的时段边界上——本件紧接着它，对**本轮整理出来的条目**跑征兆检测。
 *
 * ## 调用顺序（规格 `team/spec-creed-induction.md` §二，逐条照做；**下列判据与算式一行未改**）
 * ```
 * ① 征兆     对每个桩的全部段落跑 `detectOmen`（本时段整理出来的那些段落也在其中）
 *            无征兆 ⇒ 该桩到此为止（一次模型调用都不发）
 * ② 推荐     只读**征兆那一段**（`recommendClaim`；提不出就答没有 ⇒ status:'none'，不重试）
 * ③ 选举     该桩**全部历史条目**逐条投票（`electClaim`：支持／反对／无关 ＋ 普适性「规律／某一次的事」）
 * ④ 计票落库 `applyElection`：支持 > 反对 **且** 普适性＝规律 ⇒ 立住；否则记「一次猜想」
 * ⑤ 升核心   `promoteCore`：supports−counters ≥ 5 且 counters = 0 且 now−since ≥ 30 天
 * ⑥ 成长     对新进核心集、还没有 `affectionPush` 的那条**跑一次** `growCreedOnAscension`
 *            ⇒ 感情＝基座 ＋ Σ（核心里有效信念的 push）（`recomputeAffection`，纯函数、无「已应用」标记）
 * ```
 * 本件**只接触发点与调用顺序**：不新增判据、不改阈值、不改计票与升核心的算式；参数全部走既有装载口
 * （`adapters/creed-config.ts` 读 `app/data/omen.json`／`app/data/creed.json`）。
 *
 * ## 每次调用写一条读数
 * `app/runtime/readings/creed-induction.jsonl`：一行一步（征兆／推荐／选举／计票／升核心／成长／底色重算），
 * 供窗口看「这一轮信念链走到哪一步、票数与门槛是多少」。同一份读数同时作为本函数返回值交出。
 *
 * ## 不做什么
 * - 不降级、不撤信念（`demoteCore`／`creed-demote` 仍归整理链链尾 `maintainCore`，本件不重复跑）；
 * - 不写断面（`affectionBase` 是派生块，`B2` 起不落盘）：底色重算**只交读数 `affectionWrite`**（新基座＋来路＋沿革），
 *   〔R68〕真正把新基座写回断面的是入口（`adapters/ui-api.ts` 回合末，只对 `ascension`／`core-swap` 放行）；
 * - 不 catch 模型错误：推荐／选举／成长抛 ⇒ 该桩这一步记 `error` 读数并继续下一桩（整理链已经落完盘，
 *   不让一次模型失败把整轮 `/turn` 打断），**错误原文逐字留档**（不静默）。
 */

// ─────────────────────────────────────────────────────────────────────────────
// 汇总出口：实现按职责拆到下列同目录模块（征兆／推荐／选举／升核心／成长／回写）。
// 本文件**只做再导出**，不含实现；对外导出名与拆分前逐一相同（行为不变）。
// ─────────────────────────────────────────────────────────────────────────────

export { CREED_INDUCTION_READINGS_FILE } from './creed-induction-wire-types.js';
export type {
  CreedStageAskModel,
  CreedInductionInput,
  CreedStepReading,
  CreedInductionReading,
  AffectionWriteBack,
  AxisWriteBack,
} from './creed-induction-wire-types.js';
export { factsOfPeg, omenEntriesOfPeg, creedAtR60 } from './creed-induction-wire-store.js';
export { runCreedInduction } from './creed-induction-wire-run.js';
