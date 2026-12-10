/**
 * core/handoff-request.ts —— 她「找人」的那一句怎么被读成一次交接（纯函数、零 I/O）
 *
 * ## 口径
 * 她的工具通道就是**台词里单独一行**（与 `〔检索〕工具｜关键词` 同一套先例，见 `retrieval-round.ts`）。
 * 找人这一件写成：
 *
 * ```
 * 〔找人〕要把这件事说给它听的话
 * 〔找人〕D:\某个\文件.png          ← 给位置也行：两边各自去读
 * ```
 *
 * ## 本件只做「读她的意思」，不做「送」
 * 送是 `adapters/handoff-session.ts` 的事（只送不等；回话由门铃推回产品入口）。
 * 本件不读盘、不写盘、不取钟；解不出来的一律进 `rejected` 并点名，**不猜**。
 */
import { checkedContentOf, type HandoffContent } from './handoff.js';

/** 她的台词里用来点名「找人」的那一行开头（与 `〔检索〕` 并列，互不混淆）。 */
export const HANDOFF_REQUEST_MARK = '〔找人〕';

/** 一句请求：要送过去的那一样（字或位置）。 */
export interface HandoffRequestLine {
  /** 原样那行（留档用）。 */
  readonly raw: string;
  readonly content: HandoffContent;
}

/** 解不出来的那一行＋原因（不静默丢）。 */
export interface RejectedHandoffLine {
  readonly raw: string;
  readonly reason: string;
}

/**
 * 从她的台词里解出「找人」请求：**按出现顺序**、一行一条。
 *
 * - 只认以 `〔找人〕` 开头的行（允许行首空白）；其余行一律不算；
 * - 正文空 ⇒ 拒（不派一件没有内容的事）；
 * - 正文里出现换行不会被拆开（一行就是一条）；
 * - 位置必须是绝对路径（校验在 `core/handoff.ts:checkedContentOf`）。
 */
export function parseHandoffLines(modelText: string): {
  readonly requests: readonly HandoffRequestLine[];
  readonly rejected: readonly RejectedHandoffLine[];
} {
  const requests: HandoffRequestLine[] = [];
  const rejected: RejectedHandoffLine[] = [];
  for (const rawLine of modelText.split('\n')) {
    const line = rawLine.trim();
    if (!line.startsWith(HANDOFF_REQUEST_MARK)) continue;
    const body = line.slice(HANDOFF_REQUEST_MARK.length).trim();
    if (body === '') {
      rejected.push({ raw: line, reason: `「${HANDOFF_REQUEST_MARK}」后面是空的（要送什么没说）` });
      continue;
    }
    try {
      // 形状上像绝对路径（`D:\…`／`D:/…`／`\\…`）⇒ 当「位置」；否则一律当「字」。
      // 相对路径**不猜**：按字处理（要真给文件就给绝对路径，这是本件与门铃共同的约定）。
      const looksPath = /^[A-Za-z]:[\\/]/u.test(body) || body.startsWith('\\\\');
      requests.push(Object.freeze({ raw: line, content: checkedContentOf(looksPath ? { path: body } : { text: body }) }));
    } catch (error) {
      rejected.push({ raw: line, reason: error instanceof Error ? error.message : String(error) });
    }
  }
  return { requests: Object.freeze(requests), rejected: Object.freeze(rejected) };
}

/**
 * 她的台词里**去掉**「找人」那几行（那些是给工具看的，不是给她说给对方听的话）。
 * 其余逐字保留（含空行），不做美化。
 */
export function withoutHandoffLines(modelText: string): string {
  return modelText
    .split('\n')
    .filter((rawLine) => !rawLine.trim().startsWith(HANDOFF_REQUEST_MARK))
    .join('\n');
}

/**
 * 〔DECISIONS #81〕提示词里的**「找人」那一段**（只在通道接上时进 system）。
 *
 * 为什么必须有它：她的工具表里写着「找人／写 一句话，或者一个位置」，但**字面标记**（`〔找人〕`）
 * 只活在她的台词协议里，不教她她不可能凭空写对——而解不出来的一行只会留在对话里，等于这个功能不存在。
 *
 * 逐条对应本件的解析规则（`parseHandoffLines`）：单独一行、一行一件、绝对路径当位置、不念给用户听。
 */
export function handoffAskSection(): string {
  return [
    '=== 有些事你不自己做：找人 ===',
    '你说的话会直接进到对话里；但有些事不是说话，是去办。',
    `- 要办的事：在你这一轮的输出里**单独放一行**，照下面这个写法抄（方括号是字面的字）：`,
    `  ${HANDOFF_REQUEST_MARK}把这三天对话里出现最多的十个词统计出来`,
    '- 这一行由平台送出去，**不念给用户听**；你可以在同一轮另外留一句「你等一下，我找人帮帮忙」。',
    '- **写法不对就送不出去**（比如写成「找人：…」、或者夹在一句话中间）——那样它只是你对用户说的话。',
    // 〔实测教训 2026-11-29〕她说过「我找人写」但**没写那一行**（used=no）⇒ 用户看到一句承诺、然后什么也没发生。
    // 这一条是给她的硬约束：承诺与动作必须一起出现。
    '- **如果你在台词里说了要去找人**（「我找人」「我去问一下」「让人帮个忙」这类），**同一轮就必须带着那一行**；',
    '  **没有那一行就等于你没找**，用户只会看到你在敷衍。要么写那一行，要么别承诺。',
    `- 要给她看的东西（文件、图片）：那一行写它的**绝对路径**，例如 ${HANDOFF_REQUEST_MARK}D:\\某个\\文件.png（相对路径不算位置，会被当作字处理）。`,
    '- 对方办完，他的话会自己进到这边来（像有人跟你说了一句）；到那时你照常回话。来回几轮都行，还是这一行。',
    '- 不用找人：一个字都不用写它。',
  ].join('\n');
}