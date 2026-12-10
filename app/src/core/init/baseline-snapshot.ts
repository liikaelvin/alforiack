/**
 * core/init/baseline-snapshot.ts —— §3.4「**缓存落基线**」的四行落点 ＋ §5.4 的两个调用者
 * 出处（原样句）：`初始化清单.md` L127「## 3.4 缓存落基线 ⚠️ 从没被写过」／L131「> **缓存的当前值 = 基线值。**」／
 * L133「**⚠️ 而"落基线"这个动作,全库没有任何一份文档写过它。**」／L137「| 感情六维的当前值 | 基础值(29 项里那六个) |」／
 * L138「| 情绪十维的当前值 | 静息值(29 项里那十个) |」／L139「| 表达六维的当前值 | 表达基线 |」／L140「| `cache_attention` | 空 / 中性 |」／
 * L262「**它不是"初始化的最后一步",是一个可重复调用的机制。**」／L264「**理由:它至少有两个调用者 ——**」／
 * L268「| **初始化** | 第 0 秒:把当前值写成基线值 |」／L269「| **[熔断](术语表.md) `safe_breaker`** | 它会让**表达六维取基线** —— 那就是同一个动作 |」／
 * L271「**所以它应当写进 [三部分架构](三部分架构.md) 的**缓存那一层**,而不是藏在初始化里。**」。
 * 状态如实登记（**不当"未见"用**）：对账格 `design-code-pending-master.md` L88（IL 行）该格标 **P（部分）**
 * ——「`L131·L266~L271`︱P｜§3.4／§5.4 "落基线"＝缓存每个当前值写成基线值」；波4 切片 `design-code-init-list.md`
 * §五-7 记「代码侧**无缓存层结构**，只有熔断退基线（`core/fuse.ts:18`）」⇒ 本件落的是该格**"无代码落点"的那一半**，
 * 本单**不**计入「未见 211」。口径：只落**四行落点 ＋ 两名册**，**不落任何数值**（基线值＝29 项里那六个／十个，
 * 本件不复制、不重算）。**不是写入口**：无 I/O、不落盘；也不导入 `core/fuse.ts`（同名动作、不同落点）。
 */

/** 「要落的 → 落到」四行（L137–L140 逐字；**恰四行，本件不自增行**）。 */
export const BASELINE_TARGETS = [
  { current: '感情六维的当前值', landsOn: '基础值(29 项里那六个)' },
  { current: '情绪十维的当前值', landsOn: '静息值(29 项里那十个)' },
  { current: '表达六维的当前值', landsOn: '表达基线' },
  { current: 'cache_attention', landsOn: '空 / 中性' },
] as const;

export type BaselineTargetId = (typeof BASELINE_TARGETS)[number]['current'];

/** 两名册（L268／L269 表行逐字）。L264「**至少有两个调用者**」⇒ 本件只登记这两个。 */
export const BASELINE_SNAPSHOT_CALLERS = ['初始化', 'safe_breaker'] as const;
export type BaselineCaller = (typeof BASELINE_SNAPSHOT_CALLERS)[number];

/** L262 逐字：**不是**"初始化的最后一步"。 */
export const BASELINE_IS_REPEATABLE_MECHANISM = '它不是"初始化的最后一步",是一个可重复调用的机制。';

/** 归属（L271 逐字）：写进三部分架构的**缓存那一层**。 */
export const BASELINE_LAYER = '缓存那一层';

/** 一次落基线的记录：调用者 ＋ 四行之一 ＋ 写下去的那一格（后者须是该行「落到」格的原样字面，L131）。 */
export interface BaselineSnapshot {
  readonly caller: BaselineCaller;
  readonly current: BaselineTargetId;
  readonly written: string;
}

/** 校验一次落基线。三条各自**真抛**：调用者不在两名册（L264／L268／L269）／那格不在四行里（L137–L140）／写下去的值 ≠ 该行「落到」格（L131）。 */
export function assertBaselineSnapshot(snapshot: BaselineSnapshot): BaselineSnapshot {
  if (!BASELINE_SNAPSHOT_CALLERS.includes(snapshot.caller)) {
    throw new Error(`落基线的调用者只有 ${BASELINE_SNAPSHOT_CALLERS.join(' / ')}：初始化清单.md L264／L268／L269`);
  }
  const row = BASELINE_TARGETS.find((r) => r.current === snapshot.current);
  if (row === undefined) {
    throw new Error(`「要落的」只能是那四行之一：初始化清单.md L137–L140，收到 ${String(snapshot.current)}`);
  }
  if (snapshot.written !== row.landsOn) {
    throw new Error(`落基线写下去的必须是「${row.landsOn}」：初始化清单.md L131「缓存的当前值 = 基线值」`);
  }
  return snapshot;
}
