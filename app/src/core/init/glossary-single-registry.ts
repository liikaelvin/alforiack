/**
 * core/init/glossary-single-registry.ts —— §5.5.3「三处不一致」的**既有定式**：`术语表` 是唯一登记处
 *
 * 出处（原样句）：`初始化清单.md` L350「**★ 为什么"登"能消掉那个问题**:实现人报的是"标识符分散在三处且互不一致"
 * (`变量关系表` §三 · `参数清单` · `人格原型库` §5.4)。」／L351「**⇒ "三处不一致"的处置在本项目里已有定式:
 * `术语表` 是唯一登记处,别处一律指过去。**」。
 * 状态如实登记：L350–L351 **无独立行**；`app/src` 内 `唯一登记处`／`别处一律指过去` **皆 0 命中**
 * （`_tmp/miss-init16/scan.mjs` 改前实测）。相邻件**各占别的切面**：`naming-gate.ts` 判「三条不许／根集／唯一性」
 * （L340／L348），`param-id-column-pending.ts` 判「第 2 列待填／收口归 Lead」（L372–L379），**都不落"唯一登记处"这条定式**。
 * 口径：只落**处置方向与判据**，不产出标识符、不选哪个来源作准、不改 `术语表.md`。无 `import`、无 I/O、非写入口。
 */

/** L350 逐字：实现人报的问题（三处互不一致）。 */
export const THREE_SOURCES_DISAGREE = '标识符分散在三处且互不一致';

/** L350 逐字列出的三处（各自带自己的节段号）。 */
export const DISAGREEING_SOURCES = ['`变量关系表` §三', '`参数清单`', '`人格原型库` §5.4'] as const;
export type DisagreeingSource = (typeof DISAGREEING_SOURCES)[number];

/** L351 逐字：这件事**已有定式**（不是本单新立的规矩）。 */
export const DISPOSAL_IS_AN_EXISTING_PATTERN = '"三处不一致"的处置在本项目里已有定式';

/** L351 逐字：唯一登记处。 */
export const SINGLE_REGISTRY = '`术语表`';

/** L351 逐字：别处怎么办。 */
export const OTHERS_POINT_HERE = '别处一律指过去';

/**
 * 断言：某个来源**不得**自己给出定义（L351「别处一律指过去」）。
 * 自己定义 ⇒ **真抛**；来源不在 L350 那三处里 ⇒ 也**真抛**（登记面只有这三处，别处不必裁）。
 */
export function assertNoParallelDefinition(
  source: string,
  definesLocally: boolean,
): typeof OTHERS_POINT_HERE {
  if (!(DISAGREEING_SOURCES as readonly string[]).includes(source)) {
    throw new Error(`来源「${source}」不在 L350 所列三处内：${DISAGREEING_SOURCES.join(' · ')}`);
  }
  if (definesLocally) {
    throw new Error(`「${source}」不得自定标识符：初始化清单.md L351「${SINGLE_REGISTRY} 是唯一登记处,${OTHERS_POINT_HERE}」`);
  }
  return OTHERS_POINT_HERE;
}

/**
 * 断言：登记处**只能是** `术语表`（L351）。
 * 换别的登记处／空串 ⇒ **各自真抛**。
 */
export function assertSingleRegistry(registry: string): typeof SINGLE_REGISTRY {
  if (registry !== SINGLE_REGISTRY) {
    throw new Error(`唯一登记处只能是 ${SINGLE_REGISTRY}（初始化清单.md L351），收到「${registry}」`);
  }
  return SINGLE_REGISTRY;
}
