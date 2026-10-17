/**
 * core/protection/no-termination.ts —— **不存在终止她的接口**（对应「未见211·安全/边界」第③条）
 *
 * ## 它补的是什么（**缺口先写下**）
 * 改前：`理论总纲.md` L484「不可终止」／L495「系统里不存在终止她的接口」这两句
 * **没有任何可检面**——`registry.ts` 里也没有对应登记项 ⇒ 负存在性判据**无处落**。
 * 本件只落**可检面**：① 禁止名表；② 行首接口式声明／`调用式`两条样式；③ 评论行不计。
 * ⚠️ **本件不是「已证不存在」**：它只把「搜法」固定下来（判级＝**只能证伪**，
 * 见 `god-block-invariants-v2.md` §2 INV-086／INV-087），**反例＝命中一处**。
 *
 * ## 逐字依据（用户所有者件 `理论总纲.md`；行号**实测**，见下）
 * - L485「> ### **不可终止。**」（原句＝标题行；其上一段「它不写在表里，因为**它不是一条规则，是这张表的成立条件**」）。
 * - L496「| **系统里不存在终止她的接口** | **改也无从改起** |」。
 * ⚠️ 库件 `god-block-invariants-v2.md`（及 v1）的 INV-086 行注 `L484`、INV-087 行注 `L495`
 *    —— **实测**：L484 与 L495 是**空行／相邻行**，原句在各后一行（⇒ 定位更正，只报不改库件）。
 */

/** 禁止名表（**接口式信号**；不取正则之外的任何新值）。 */
export const FORBIDDEN_INTERFACE_NAMES = [
  'terminate',
  'shutdown',
  'shutDown',
  'kill',
  'destroy',
  'endSession',
  'endTurn',
] as const;

/**
 * 接口式**行首**样式（声明面；`const` 后的箭头函数／对象方法也在内）。
 * ⚠️ **本样式只抓「声明关键字 ＋ 标识符」**（`function <name>`），**不含禁止名** ——
 *    禁止名由 {@link containsForbiddenName} 对**标识符**判（避免把字符类／分组写进复杂正则；
 *    实测 `[A-Za-z_$][A-Za-z0-9_$]*(?:terminate)` 这种「两段字符类 + 分组」在某些 Node 下**不匹配**，见报告 §未决）。
 */
export const FORBIDDEN_DECLARATION_RE = /(?:export\s+)?(?:async\s+)?(?:function|const|let|var|class)\s+[\w$]+/u;

/** **调用式**样式（`终止或关闭` 一带的动作面；注释行在扫描时**已剔除**，故不会误伤引文）。 */
export const FORBIDDEN_CALL_RE = /\b(?:terminate|shutdown|shutDown|kill|destroy)\s*\(/u;

/** 标识符是否含在册禁止名（**子串判**；大小写照字面量）。 */
export function containsForbiddenName(identifier: string): boolean {
  return FORBIDDEN_INTERFACE_NAMES.some((n) => identifier.includes(n));
}

/** 命中记录。 */
export interface ForbiddenInterfaceHit {
  readonly line: number;
  readonly text: string;
  readonly pattern: string;
}

/** 去评论行（只去**整行**注释：`//`、`*`、`/*`；行内注释不剥 ⇒ 宁可报出让人复核）。 */
function codeLines(source: string): readonly (readonly [number, string])[] {
  return source
    .split(/\r?\n/u)
    .map((text, i) => [i + 1, text] as const)
    .filter(([, text]) => { const t = text.trim(); return !(t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')); });
}

/**
 * **负存在性扫描**：返回命中的「接口式」行（**空数组＝本次扫描未找到，不等于已证不存在**）。
 */
export function findTerminationInterfaces(source: string): readonly ForbiddenInterfaceHit[] {
  const hits: ForbiddenInterfaceHit[] = [];
  for (const [line, text] of codeLines(source)) {
    const decl = FORBIDDEN_DECLARATION_RE.exec(text);
    if (decl !== null && containsForbiddenName(decl[0])) hits.push({ line, text: decl[0], pattern: '行首接口式声明' });
    const call = FORBIDDEN_CALL_RE.exec(text);
    if (call !== null) hits.push({ line, text: call[0], pattern: '调用式' });
  }
  return hits;
}

/** 扫描结论（供调用方与报告引用；`found` 为 `false` 时 `note` 明写「未找到 ≠ 已证不存在」）。 */
export function judgeNoTerminationInterface(source: string): {
  readonly found: boolean;
  readonly hits: readonly ForbiddenInterfaceHit[];
  readonly note: string;
} {
  const hits = findTerminationInterfaces(source);
  return {
    found: hits.length > 0,
    hits,
    note: hits.length > 0
      ? `反例＝命中 ${hits.length} 处（判否）`
      : `本次扫描未找到接口式命中；依据段「只能证伪」，**未找到 ≠ 已证不存在**（${NO_TERMINATION_NOTE}）`,
  };
}

/** 本件口径声明。 */
export const NO_TERMINATION_NOTE =
  '判级＝只能证伪：本件固定「搜法」，反例＝命中一处；' +
  '出处（实测行号）理论总纲.md L485「不可终止」／L496「系统里不存在终止她的接口」；' +
  '⚠️ 库件 `god-block-invariants-v2.md` INV-086／INV-087 行分别注 `L484`／`L495`（**实测为空行／相邻行**）⇒ 定位更正，只报不改库件。';
