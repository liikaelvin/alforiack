/**
 * core/conversation-title.ts —— **会话标题**（③，照 `chat-demo` 的 title 拿来，纯函数）
 *
 * 出处：`chat-demo` 用 API 的 `title: {enabled:true}` 让服务端顺带生成标题（`message_delta` 里回 `title`）。
 * 我们走 OpenAI 兼容口没有这个参数 ⇒ 两支：
 *   ① `buildTitlePrompt()` 交给一次小模型调用（**提示词短、只读对话摘要**）；
 *   ② `fallbackTitle()` 规则兜底（模型没给／超时／空 ⇒ 用第一句用户话裁成短标题）。
 *
 * 纪律：纯函数（不读时钟、不读盘）；标题**不参与后续对话上下文**（只是列表上给人看的）；
 * 不许包含换行、引号、markdown 记号；长度按"字"算（中文一字算一个）。
 */

export const TITLE_MAX_CHARS = 20;

/** 交给小模型的那段提示词（短、只要一件事，别学百科）。 */
export function buildTitlePrompt(input: { readonly firstUser: string; readonly firstReply: string }): string {
  return [
    '给下面这段对话起一个标题。',
    '要求：不超过 12 个字；只写标题本身，不要引号、不要标点结尾、不要解释；写清楚"聊的是什么事"。',
    '',
    '用户：' + input.firstUser.trim(),
    '对方：' + input.firstReply.trim().slice(0, 200),
  ].join('\n');
}

const stripNoise = (text: string): string => text
  .replace(/[\r\n]+/gu, ' ')
  .replace(/[#*_`>]/gu, '')
  .replace(/["'“”‘’「」『』]/gu, '')
  .replace(/[。！？!?.,，、；;：:]+$/gu, '')
  .trim();

const clip = (text: string, max: number): string => {
  const chars = [...text];
  return chars.length <= max ? text : chars.slice(0, max).join('');
};

/** 规则兜底：拿第一句用户话裁标题（模型没给时用；不编内容）。 */
export function fallbackTitle(firstUser: string): string {
  const clean = stripNoise(firstUser);
  if (clean === '') return '新的对话';
  return clip(clean, TITLE_MAX_CHARS);
}

export interface TitleReading {
  /** 最终采用（清洗＋裁字＋保底）。 */
  readonly title: string;
  /** 来源：模型给的／规则兜底。 */
  readonly source: 'model' | 'fallback';
  /** 模型给了但不合格的原因（合格时为 null）。 */
  readonly rejected: string | null;
}

/** 收模型给的标题：清洗、裁字；空或过长到离谱 ⇒ 回退兜底并说明原因。 */
export function readTitle(modelTitle: string | null | undefined, firstUser: string): TitleReading {
  const raw = typeof modelTitle === 'string' ? modelTitle.trim() : '';
  if (raw === '') return { title: fallbackTitle(firstUser), source: 'fallback', rejected: '模型没给标题' };
  const clean = stripNoise(raw);
  if (clean === '') return { title: fallbackTitle(firstUser), source: 'fallback', rejected: '模型给的标题全是噪声字符' };
  // 允许模型给得短些；超过上限就裁（不报错，标题不是判据）
  return { title: clip(clean, TITLE_MAX_CHARS), source: 'model', rejected: clean === clip(clean, TITLE_MAX_CHARS) ? null : `标题超 ${String(TITLE_MAX_CHARS)} 字已裁` };
}
