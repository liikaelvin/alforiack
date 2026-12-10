/**
 * core/init/doc-change-ledger.ts —— §六「它改了什么现有文档」：**只落了一处**
 *
 * 出处（原样句）：`初始化清单.md` L391「| **它改了什么现有文档** | 只落了一处:**"落基线"写进 [三部分架构](三部分架构.md)**;
 * 其余只登记 |」。
 * 状态如实登记：L391 **无独立行**；`app/src` 内 `它改了什么现有文档` **0 命中**（`_tmp/miss-init16/scan.mjs` 改前实测）。
 * 相邻件**不重复**：`list-self-status.ts` 落的是 L386／L388／L389／L390／L392 五行（**恰不含 L391**），
 * `baseline-snapshot.ts` 落的是"落基线"的**四行落点与两名册**（L127–L140／L262–L271），**不落"只此一处"这条账**。
 * 口径：只落**改动账的形状与上限**，不新增文档改动、不宣布其它文档已改。无 `import`、无 I/O、不落盘、非写入口。
 */

/** L391 逐字（去链接记号 `[..](..)`，文字不变）：唯一的改动是"落基线"，落点＝三部分架构。 */
export const BASELINE_DOC_TARGET = '三部分架构';

/** L391 逐字：这笔账只有一处。 */
export const ONLY_ONE_DOC_TOUCHED = '只落了一处';

/** L391 逐字：除这一处以外，其余**只登记**（不算改动）。 */
export const REST_IS_REGISTRATION_ONLY = '其余只登记';

/** L391 逐字（去链接记号，文字不变）：那唯一一处改的是什么。 */
export const THE_ONE_CHANGE = '"落基线"写进 三部分架构';

/** 改动账：文档名 ＋ 改了什么（L391 只认一处，故本类型只作形状，不允许多条）。 */
export type DocChange = { readonly doc: string; readonly what: string };

/**
 * 断言：改动账**至多一处，且那一处必须是** `三部分架构`（L391）。
 * 空账 ／ 多于一处 ／ 落在别的文档 ／ 说的不是"落基线" ⇒ **各自真抛**。
 */
export function assertOnlyBaselineDocTouched(changes: readonly DocChange[]): typeof ONLY_ONE_DOC_TOUCHED {
  if (!Array.isArray(changes)) throw new Error(`改动账须是数组：初始化清单.md L391「${ONLY_ONE_DOC_TOUCHED}」`);
  if (changes.length === 0) throw new Error(`改动账不得为空：L391「${ONLY_ONE_DOC_TOUCHED}」指的是恰好这一处`);
  if (changes.length > 1) {
    throw new Error(`L391「${ONLY_ONE_DOC_TOUCHED}」：其余「${REST_IS_REGISTRATION_ONLY}」，收到 ${changes.length} 处`);
  }
  const one = changes[0]!;
  if (one.doc !== BASELINE_DOC_TARGET) {
    throw new Error(`唯一改动只能落在 ${BASELINE_DOC_TARGET}（L391），收到「${one.doc}」`);
  }
  if (one.what !== THE_ONE_CHANGE) {
    throw new Error(`唯一改动说的是「${THE_ONE_CHANGE}」（L391），收到「${one.what}」`);
  }
  return ONLY_ONE_DOC_TOUCHED;
}

/**
 * 断言：某文档只被**登记**，没被改（L391「其余只登记」）。
 * 声称改了 `三部分架构` 以外的任何文档 ⇒ **真抛**。
 */
export function assertRegistrationOnly(doc: string, claimsChanged: boolean): typeof REST_IS_REGISTRATION_ONLY {
  if (doc === BASELINE_DOC_TARGET) {
    throw new Error(`${BASELINE_DOC_TARGET} 是那一处改动（L391），不走「${REST_IS_REGISTRATION_ONLY}」这条路`);
  }
  if (claimsChanged) {
    throw new Error(`「${doc}」只登记不改动：初始化清单.md L391「${REST_IS_REGISTRATION_ONLY}」`);
  }
  return REST_IS_REGISTRATION_ONLY;
}
