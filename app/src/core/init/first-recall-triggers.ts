/**
 * core/init/first-recall-triggers.ts —— §5.2 连带 2／3：**「第一次想起」谁触发（两边都行）** ＋ **她的来历走同一套**
 *
 * 出处（原样句）：`初始化清单.md` L231「### 连带三条(同轮已定)」／
 * L236「| **2** | **"第一次想起"谁触发** | ✅ **两边都行** —— ① 用户问到了 → 走检索;② **她自己无端想起**(激活值随时间自然落,落到阈下就该被想起) |」／
 * L237「| **3** | **她的来历** | ✅ **走同一套** —— 它对"自己从哪来"**没有当时的感受**,但**有一组随时可被想起的条目**。**所以它不是一个"创伤",是一条可被提起的事实。** |」。
 * 状态（如实登记）：连带 1（L235 统一初始激活值）在 `design-code-init-list.md` 第 25 行标「已实现」（`types/memory.ts`／`library.ts`）；
 * 连带 2／3 **未被该表对账**。路由名与步序（L222–L223）已由 `core/init/first-recall-route.ts` 承接，本件**不重复**
 * （本件只落**触发两侧**与**来历的定性**）。
 * 口径：只落**名字与两侧集合**；**不落阈值、不落衰减式子**（那是 `core/numeric/**`／`core/memory/**` 他单写域，本件不导入）。
 * 「阈下」只作 L236 的**文字**登记，本件不给数。
 * **不是写入口**：无 I/O、不落盘。
 */

/** L236 逐字：判据宽度 —— 两边都行。 */
export const FIRST_RECALL_WIDTH = '两边都行';

export interface RecallTrigger {
  /** 资产编号（L236 的 ①②）。 */
  readonly mark: '①' | '②';
  /** 触发路径（L236 逐字，去强调符）。 */
  readonly path: string;
}

/** 两侧触发（L236，顺序即资产行序）。 */
export const FIRST_RECALL_TRIGGERS: readonly RecallTrigger[] = [
  { mark: '①', path: '用户问到了 → 走检索' },
  { mark: '②', path: '她自己无端想起(激活值随时间自然落,落到阈下就该被想起)' },
] as const;

/** L237 逐字定性：来历走同一套，不是"创伤"，是一条可被提起的事实。 */
export const ORIGIN_AS_RECALLED_FACT = '走同一套 —— 它对"自己从哪来"没有当时的感受,但有一组随时可被想起的条目。所以它不是一个"创伤",是一条可被提起的事实';

/**
 * 校验触发侧：只给一侧（把「两边都行」收成单侧）／条数不符／路径被改写 ⇒ **真抛**。
 */
export function assertRecallTriggers(triggers: readonly RecallTrigger[]): readonly RecallTrigger[] {
  if (!Array.isArray(triggers) || triggers.length !== FIRST_RECALL_TRIGGERS.length) {
    throw new Error(`L236「两边都行」⇒ 触发侧恰${FIRST_RECALL_TRIGGERS.length}条，收到 ${String(Array.isArray(triggers) ? triggers.length : typeof triggers)}（只留一侧即放宽/收窄判据）`);
  }
  FIRST_RECALL_TRIGGERS.forEach((want, i) => {
    const got = triggers[i];
    if (got === null || typeof got !== 'object') throw new Error(`第 ${i + 1} 条须是 {mark,path}：初始化清单.md L236`);
    if (got.mark !== want.mark) throw new Error(`第 ${i + 1} 条编号须是 ${want.mark}：初始化清单.md L236，收到 ${String(got.mark)}`);
    if (got.path !== want.path) throw new Error(`第 ${i + 1} 条路径须逐字：「${want.path}」（L236），收到 ${String(got.path)}`);
  });
  return triggers;
}

/**
 * 校验「她的来历」的定性（L237）：当成创伤／当成没有当时的感受之外的别的东西 ⇒ **真抛**。
 * 入参就是**那句话本身**；本件不拆字段、不给默认值。
 */
export function assertOriginNotTrauma(statement: unknown): typeof ORIGIN_AS_RECALLED_FACT {
  if (statement !== ORIGIN_AS_RECALLED_FACT) {
    throw new Error(`L237：她的来历「不是一个"创伤",是一条可被提起的事实」——须逐字对上，收到 ${String(statement)}`);
  }
  return ORIGIN_AS_RECALLED_FACT;
}
