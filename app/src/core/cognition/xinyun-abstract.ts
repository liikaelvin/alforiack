/**
 * core/cognition/xinyun-abstract.ts —— **认知层第 4 层：心云提供的抽象层**（H107·c4）**只留读接口**
 *
 * ## 出处（口径不在本件）
 * - `team/spec-cognition-todo.md:55`：第 4 层＝**心云提供的抽象层**，「由记忆侧供上来的抽象（概念级）」；
 * - 同件 `:59`（**本条是本件存在的理由**）：「第 4 层"抽象层"具体供什么形状（**现在心云只会供细节/涌现**）」
 *   + `:57-60` 四项「待设计」 ⇒ **心云当前不产抽象**；
 * - 同件 `:48`（所有者原话）：「4，心云提供的抽象层。」
 *
 * ## 本件做什么（**只做读，不做产**）
 * 一个**读接口** `readXinyunAbstracts(source)`：接受**注入**的抽象源，把条目如实读出来；
 * 产品侧注入 `PRODUCT_XINYUN_ABSTRACT_SOURCE`（空源）⇒ **如实返空 ＋ 非空原因**（不编条目、不写占位条目）。
 * 口径同 `core/retrieval-tools.ts:28`「**空永远带原因**」。
 *
 * ## 本件明确不做（三条，都是为了「不编」）
 * 1. **不从细节／涌现／概念点拼抽象**：注入源若拿 `details`／`emergent`／`points` 这类表来冒充抽象源 ⇒
 *    **抛并点名**（`spec-cognition-todo.md:59` 明写心云今天只有细节/涌现；把细节当抽象＝编）。
 * 2. **不造抽象形状**：条目只有 `{id, text}`（最小形状），不新增概念字段（形状「待设计」，本件不自裁）。
 * 3. **不落盘、不缓存、不衰减**：给什么读什么；谁持久化／谁衰减＝`spec-cognition-todo.md:57-58` **待设计**。
 *
 * ## 不接产品链
 * 本件不写盘、不读盘、无全局状态；`app/src` 内除本目录外无引用（与 `core/cognition/**` 同档）。
 */
import type { XinyunAbstract, XinyunAbstractReading } from '../../types/cognition.js';

/** 统一抛法（同仓风格：前缀标模块，不兜底）。 */
function fail(message: string): never {
  throw new Error(`[cognition] ${message}`);
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * **抽象源**：一个只读取件口。本件只认这一个形状 —— 有心云抽象就从这个口来。
 *
 * ★ 形状刻意做成「一个函数」，而不是「一张表」：这样「注入了别的表」这件事在**类型外**也能被判掉
 *   （见 `NON_ABSTRACT_KEYS`）。源由装配层／仪器注入，本件不自带数据。
 */
export interface XinyunAbstractSource {
  /** 现有抽象条目（空数组＝心云当前没有抽象；**不是错误**）。 */
  abstracts(): readonly XinyunAbstract[];
}

/**
 * **不是抽象源**的那几格：心云今天确实有的产物（细节／涌现／概念点／意群／云）。
 * 注入源带这些键却没有 `abstracts()` ⇒ 有人想「拿细节冒充抽象」⇒ 抛并点名（`spec-cognition-todo.md:59`）。
 */
const NON_ABSTRACT_KEYS: readonly string[] = ['details', 'emergent', 'points', 'concepts', 'senseGroups', 'scenes'];

/**
 * **产品口径的空抽象源**：心云当前不产抽象（`spec-cognition-todo.md:59`）⇒ 产品侧就注入这一份。
 *
 * ★ 它是「声明没有生产者」，不是「伪造一批空条目」：`abstracts()` 返空数组，读接口据此返
 *   `{available:false, items:[], reason:<非空串>}`。等心云真的产抽象了，装配层换一份源即可（读接口不变）。
 */
export const PRODUCT_XINYUN_ABSTRACT_SOURCE: XinyunAbstractSource = Object.freeze({
  abstracts: (): readonly XinyunAbstract[] => Object.freeze([]),
});

/** 空结果的**原因**（逐字，供核验方 grep；点名「心云当前不产抽象」，不写「无抽象」这种含糊话）。 */
export const XINYUN_ABSTRACT_EMPTY_REASON =
  '心云当前不产抽象（team/spec-cognition-todo.md:59「现在心云只会供细节/涌现」）⇒ 本层如实返空，不从细节／涌现／概念点拼抽象';

/** 有结果时的**原因**（说明条目来自注入源，不是本层造的）。 */
export const XINYUN_ABSTRACT_AVAILABLE_REASON = '条目取自注入的心云抽象源（本层只读，不造条目）';

/**
 * **读**第 4 层（唯一的对外能力）。
 *
 * - 有抽象 ⇒ `{ available: true, items: [...], reason: XINYUN_ABSTRACT_AVAILABLE_REASON }`（**正控制**用）；
 * - 没有抽象 ⇒ `{ available: false, items: [], reason: XINYUN_ABSTRACT_EMPTY_REASON }`（产品口径：**如实返空**）；
 * - 源缺 `abstracts()`、或拿细节／涌现／概念点冒充抽象、或条目形状不合法 ⇒ **抛并点名**（不编、不兜底）。
 */
export function readXinyunAbstracts(source: unknown): XinyunAbstractReading {
  if (!isRecord(source)) fail(`第 4 层抽象源不是对象：${JSON.stringify(source)}`);
  if (typeof source['abstracts'] !== 'function') {
    const impostors = NON_ABSTRACT_KEYS.filter((key) => key in source);
    if (impostors.length > 0) {
      fail(`第 4 层只收心云抽象源（abstracts()）；注入源里的 ${impostors.join('/')} 是细节／涌现／概念点，`
        + '不是抽象（team/spec-cognition-todo.md:59「现在心云只会供细节/涌现」）⇒ 不拿它冒充抽象');
    }
    fail('第 4 层抽象源缺 abstracts()（心云抽象的唯一取件口；本层不自带数据、不兜底造空）');
  }
  const raw = (source['abstracts'] as () => unknown)();
  if (!Array.isArray(raw)) fail(`抽象源 abstracts() 须返回数组：${JSON.stringify(raw)}`);
  const seen = new Set<string>();
  const items: XinyunAbstract[] = [];
  for (const [index, entry] of raw.entries()) {
    if (!isRecord(entry)) fail(`抽象条目 abstracts()[${String(index)}] 不是对象：${JSON.stringify(entry)}`);
    const id = entry['id'];
    const text = entry['text'];
    if (typeof id !== 'string' || id.trim() === '') fail(`抽象条目 abstracts()[${String(index)}].id 须为非空串：${JSON.stringify(id)}`);
    if (typeof text !== 'string' || text.trim() === '') fail(`抽象条目 abstracts()[${String(index)}].text 须为非空串：${JSON.stringify(text)}`);
    if (seen.has(id)) fail(`抽象源含重复 id ${JSON.stringify(id)}（不静默去重）`);
    seen.add(id);
    items.push(Object.freeze({ id, text }));
  }
  if (items.length === 0) {
    return Object.freeze({
      available: false,
      items: Object.freeze([]),
      reason: XINYUN_ABSTRACT_EMPTY_REASON,
    });
  }
  return Object.freeze({
    available: true,
    items: Object.freeze(items),
    reason: XINYUN_ABSTRACT_AVAILABLE_REASON,
  });
}
