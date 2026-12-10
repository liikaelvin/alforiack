/**
 * core/subconscious/read-state.ts —— 「读不出／半烂／可读」的**唯一定义**（以字为准；纯函数·零模型·零魔数）
 *
 * ## 口径出处（不新造；本件是 H4-D 的落点）
 * - 批任务 **H4-D（统一“读不出”的定义）**：**意群内已无可读字（全为 `▓`／空白）⇒ 读不出**；
 *   `可读度` **只**驱动侵蚀比例（§七.3「内容侵蚀的比例＝1 − 可读度」），**不再兼任**「读不出」的判据。
 * - `team/memory-v2-structure.md` §一「意群只用来量：烂到几分（可读／半烂含 `▓`／读不出）」；
 *   §七.3（比例与换字）；§八-3「烂的是 `▓`……读不出就不列」。
 * - **负控制（本批要求）**：`可读度` 极低但**仍有可读字** ⇒ 判**半烂**，不是读不出。
 *   （可读度低 ⇒ 换得多，但只要还剩一个可读字，就不是「读不出」。）
 *
 * ## 三态（唯一判据＝**字**，不看比例、不看计数阈值）
 * | 意群**此刻的文本** | 三态 |
 * |---|---|
 * | 一个可读字都没有（全 `▓`／空白） | `unreadable`（读不出） |
 * | 一个 `▓` 都没有 | `readable`（可读） |
 * | 其余（既有可读字、又含 `▓`） | `half`（半烂） |
 *
 * - **可读字**＝**既不是空白、也不是 `▓`** 的字符；`▓` 逐字沿用 `core/memory/garble.ts` 的 `GARBLE_CHAR`
 *   （同一个字只有一处定义，本件不另造常量）。
 * - **`▩` 按可读字计**：本批简报只写「全为 `▓`／空白」，`▩` 的归属**没有给依据** ⇒ 本件**不自定**；
 *   该点已列在报告未决项（若所有者认 `▩` 也不算可读字，只改 `isReadableChar` 一处即可）。
 * - **零魔数**：本件出现的数只有 `0`（「一个都没有」这个端点）；**没有**阈值、没有「低于 X 算读不出」。
 * - **纯函数**：不读时钟／环境／随机；同输入逐字同输出；不落盘、不改入参。
 * - **不静默**：非串入参一律抛（`[subconscious] …`），不兜底、不补默认值。
 *
 * ## 谁用它（三处判定必须同源，不许各判各的）
 * - `erode.ts`：侵蚀结果的**三态**（`state`）——由**产出的文本**按本件的 `readStateOfText` 判；
 * - `prune.ts`：删除判据（读不出 ＋ 无绑才删）——问 `erode.ts` 的 `erosionStateByReadable`，其底仍是本件；
 * - `recall.ts`：读出过滤（读不出就不列）——列不列看**文本里还有没有可读字**，并与三态互校。
 */

import { GARBLE_CHAR } from '../memory/garble.js';

/** 统一抛法（同仓风格：前缀标模块，不兜底）。 */
function fail(message: string): never {
  throw new Error(`[subconscious] ${message}`);
}

/** 被换上去的字符＝`▓`（§七.3；唯一来源 `garble.ts`，本件不另立常量）。 */
export const ERODED_CHAR: string = GARBLE_CHAR;

/** 三态（§一「可读／半烂含 `▓`／读不出」；定义件由本件持有，其余件一律引用本件）。 */
export const READ_STATES = Object.freeze(['readable', 'half', 'unreadable'] as const);
export type ReadState = (typeof READ_STATES)[number];

/** 空白（不是「字」：既不算可读字，也不进侵蚀分母；与 `erode.ts` 同一写法）。 */
const isBlank = (char: string): boolean => /\s/u.test(char);

function assertText(value: unknown, where: string): string {
  if (typeof value !== 'string' || value.length === 0) fail(`${where} 须为非空串：${JSON.stringify(value)}`);
  return value;
}

/** 断言一个值确实是三态之一（核验方拿它对账；不合法就抛）。 */
export function assertReadState(value: unknown, where: string): ReadState {
  if (typeof value !== 'string' || !(READ_STATES as readonly string[]).includes(value)) {
    fail(`${where} 须为 readable/half/unreadable：${JSON.stringify(value)}`);
  }
  return value as ReadState;
}

/**
 * **是不是一个「可读字」**：不是空白、也不是 `▓`。
 *
 * 这是本批「读不出」定义里**唯一**的原子判断；三处判定最终都归到它（或它的计数版 `readableCharCount`）。
 */
export function isReadableChar(char: string): boolean {
  if (typeof char !== 'string' || [...char].length !== 1) {
    fail(`isReadableChar 须接收单个字符（一个码位）：${JSON.stringify(char)}`);
  }
  return !isBlank(char) && char !== ERODED_CHAR;
}

/** 一段文本里**可读字的个数**（按码位计；空白与 `▓` 都不算）。 */
export function readableCharCount(text: string): number {
  assertText(text, 'readableCharCount.text');
  let count = 0;
  for (const char of text) if (isReadableChar(char)) count += 1;
  return count;
}

/** 这段文本里**还有没有可读字**（`false` ⇔ 全 `▓`／空白 ⇔ **读不出**）。 */
export function hasReadableChar(text: string): boolean {
  return readableCharCount(text) > 0;
}

/** 这段文本里**有没有 `▓`**（＝被侵蚀过／原文自带；只作读数，不作「读不出」的唯一判据）。 */
export function hasErodedChar(text: string): boolean {
  assertText(text, 'hasErodedChar.text');
  for (const char of text) if (char === ERODED_CHAR) return true;
  return false;
}

/**
 * **按字判三态**（本批唯一的定义；三处判定共用）：
 * - 可读字个数 `0` ⇒ `unreadable`（读不出：全 `▓`／空白）；
 * - 一个 `▓` 都没有 ⇒ `readable`（可读）；
 * - 其余 ⇒ `half`（半烂：还有可读字，也含 `▓`）。
 */
export function readStateOfText(text: string): ReadState {
  assertText(text, 'readStateOfText.text');
  if (!hasReadableChar(text)) return 'unreadable';
  if (!hasErodedChar(text)) return 'readable';
  return 'half';
}

/**
 * 断言「某个三态读数」与「它对应的文本」**一致**（核验方／各件的形状断言共用）。
 *
 * 负控制思路：把 `state` 从 `unreadable` 改成 `half`（或反之）而文本不动 ⇒ 必抛。
 */
export function assertReadStateMatchesText(state: ReadState, text: string, where: string): void {
  assertText(text, `${where}.text`);
  const want = readStateOfText(text);
  const got = assertReadState(state, where);
  if (got !== want) {
    fail(`${where}：三态与字不符（按字应为 ${want}，实为 ${got}）：${JSON.stringify(text)}`);
  }
}
