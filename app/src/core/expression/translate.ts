/**
 * core/expression/translate.ts —— **把情绪读数翻译成一段连贯的话**
 *
 * ## 为什么要有这一层（所有者 2026-12-05）
 * 「描写情绪的时候想想：什么时候侧重情绪有哪些，什么时候侧重情绪有多强烈。
 *   选择性的渲染，能更有效地翻译。用语言把那些信息描述出来的同时**不漏又不多嘴**。」
 *
 * 旧的渲染是「每个维度各出一句，再拼起来」：
 * ```
 * 极度害怕，极度难过，厌烦了。
 * 没有生气，有点高兴。极度紧张。
 * ```
 * —— 逐维拼接会同时犯两个错：**漏**（低档的维不报，信息丢了）与**多嘴**
 * （同一组的维各占一句、强度词重复、缺席句占位）。
 *
 * 本层把「组句」从「逐维」改成「按组组织」：
 * 1. **显著项全收**（离静息超过阈值的维，一个不丢）——「不漏」；
 * 2. **按组归类**（心境正向／心境负向／关系倾向／关系态度）——同组不重复说第二遍；
 * 3. **主次分明**：主导项带强度词，同组其余用「也有点…」轻描，不占句位；
 * 4. **矛盾用转折**：正负两组都显著时，主导在前、另一组用「但…也」；
 * 5. **缺席句只在解释矛盾时出现**（「一点难过的意思都没有」），否则不写。
 *
 * 纪律：纯函数；不读时钟／文件；入参不动；缺输入即抛（不猜、不补）。
 */

import type { Emotion10Dim } from '../emotion10.js';

/** 一句的素材：某维的现成句子与它的离静息距离（`restDistance` 由渲染器算好）。 */
export interface TranslateItem {
  readonly dim: Emotion10Dim;
  /** 已算好的句子（含强度词，可能带「没有…」的缺席形）。 */
  readonly sentence: string;
  /** 离静息的距离（越大越显著）。 */
  readonly restDistance: number;
  /** 档位（1–9；冲击判定要高档才有意义）。 */
  readonly band: number;
  /** 与上一轮的变化量（缺 ⇒ 只说明这一维没有上轮数据）。 */
  readonly delta: number | null;
}

/**
 * 〔所有者 2026-12-05〕**情绪状态**——渲染的辅助判据（不是新的数据字段，只在这里用来决定「侧重什么」）。
 *
 * - `resting`：静息（角色底色）——几乎不报，一句「很平静」；
 * - `calm`：平静（日常对话多半在这里）——侧重**有哪些**（种类），强度平缓；
 * - `excited`：激发（有事引起注意）——侧重**多强烈**（主导项带强度，次要不多说）；
 * - `impact`：冲击（变化量相对阈值确认；覆盖性、时间短）——强调**突变**。
 */
export type EmotionState = 'resting' | 'calm' | 'excited' | 'impact';

/** 冲击阈值：沿用渲染器的 `IMPACT_THRESHOLD` 口径（变化量超过它就算冲击）。 */
export const IMPACT_DELTA = 0.15;

/** 判定本轮情绪状态（纯函数；静止不静息由调用方给，因为静息判据在渲染器里）。 */
export function emotionStateOf(items: readonly TranslateItem[], resting: boolean): EmotionState {
  if (resting) return 'resting';
  const impacted = items.some((item) => item.delta !== null && Math.abs(item.delta) >= IMPACT_DELTA);
  if (impacted) return 'impact';
  const excited = items.some((item) => item.band >= 7);
  return excited ? 'excited' : 'calm';
}

/** 组（按"说的是哪件事"分；同组的维不重复说）。 */
const GROUPS: Readonly<Record<string, readonly Emotion10Dim[]>> = {
  pos: ['emo_joy', 'emo_relief'],
  neg: ['emo_sadness', 'emo_disgust', 'emo_fear', 'emo_anger'],
  approach: ['emo_approach'],
  distance: ['emo_distance'],
  acceptance: ['emo_acceptance'],
};

/** 强度前缀（剥掉它们得到"情绪词"，用于轻描）。 */
const INTENSITY = ['极度', '非常', '很', '有点', '稍微有点', '完全', '特别', '稍微'];

/** 剥强度词，得到裸词（用于「也有点…」）：`极度害怕` → `害怕`；`没有难过` → 缺席（返回 null）。 */
export function bareWordOf(sentence: string): string | null {
  const text = sentence.trim().replace(/[。！？]+$/u, '');
  if (text.startsWith('没有')) return null;
  for (const prefix of INTENSITY) {
    if (text.startsWith(prefix)) {
      const rest = text.slice(prefix.length).replace(/(了|的)$/u, '');
      return rest === '' ? null : rest;
    }
  }
  return text.replace(/(了|的)$/u, '');
}

/** 一段话的素材（分组后）。 */
export interface TranslateGroups {
  readonly pos: readonly TranslateItem[];
  readonly neg: readonly TranslateItem[];
  readonly approach: readonly TranslateItem[];
  readonly distance: readonly TranslateItem[];
  readonly acceptance: readonly TranslateItem[];
}

/** 按组归类（组内按显著度降序；空组是空数组）。 */
export function groupItems(items: readonly TranslateItem[]): TranslateGroups {
  const pick = (key: keyof typeof GROUPS): readonly TranslateItem[] => {
    const dims = GROUPS[key] as readonly Emotion10Dim[];
    return items.filter((item) => dims.includes(item.dim)).sort((a, b) => b.restDistance - a.restDistance);
  };
  return {
    pos: pick('pos'),
    neg: pick('neg'),
    approach: pick('approach'),
    distance: pick('distance'),
    acceptance: pick('acceptance'),
  };
}

/** 同组内的「其余项」轻描（不占句位）：`也有点害怕`。 */
function faintOf(item: TranslateItem): string {
  const bare = bareWordOf(item.sentence);
  return bare === null ? '' : `也有点${bare}`;
}

/** 组内成句：主导项带原句，其余轻描接在后面。 */
function groupPhrase(items: readonly TranslateItem[]): string {
  if (items.length === 0) return '';
  /* 每组只出**最强那一项**：同组的第二项再多说一句，就是同一件事说两遍（多嘴）。
   * 「不漏」靠的是「每个显著组都出现」（正／负／关系／态度），不是把组内每一项都念出来。 */
  const [lead] = items;
  return lead === undefined ? '' : lead.sentence.trim().replace(/[。！？]+$/u, '');
}

/**
 * **翻译成一段话**（主入口）。
 *
 * 输出规则（逐条可测）：
 * - 心境两组：只有一组 ⇒ 一句；两组都有 ⇒ 主导在前，另一组用「但…」；
 * - 关系：倾向（趋近／疏离）与态度（接纳度）合成一段（两句以内）；
 * - 全空 ⇒ 空串（调用方决定要不要写平句）。
 */
export interface TranslatedSections {
  /** 心境（**状态**）：「你很害怕，但也很高兴。」 */
  readonly mood: string;
  /** 关系状态（**状态**）：接不接受眼前的相处。 */
  readonly relationState: string;
  /** 关系建议（**表达建议**）：该靠近还是该退开——它决定怎么说，不是她此刻是什么。 */
  readonly relationAdvice: string;
}

export function translateEmotions(items: readonly TranslateItem[], state: EmotionState = 'calm'): TranslatedSections {
  /* 静息：不翻译情绪（调用方用平句）。 */
  if (state === 'resting') return { mood: '', relationState: '', relationAdvice: '' };
  const groups = groupItems(items);
  const moodLines: string[] = [];

  /* ① 心境：正负两组 */
  const presentOnly = (items: readonly TranslateItem[]): readonly TranslateItem[] => items.filter((item) => !item.sentence.trim().startsWith('没有'));
  const pos = groupPhrase(presentOnly(groups.pos));
  const neg = groupPhrase(presentOnly(groups.neg));
  const posLead = groups.pos[0];
  const negLead = groups.neg[0];
  const posStronger = posLead !== undefined && (negLead === undefined || posLead.restDistance >= negLead.restDistance);
  /* 「理性告诉你…」这类句子自带主语（理性），再加「你」就成「你理性告诉你」——跳过它。 */
  const withYou = (text: string): string => {
    const body = text.replace(/^[。！？]+/u, '').trim();
    if (body === '') return '';
    return body.startsWith('你') || body.startsWith('理性') ? body : `你${body}`;
  };
  /* 转折里的次项收「也有点…」：去掉句尾「了」（「厌烦了」→「也有点厌烦」），读着才像一句话。 */
  const soft = (text: string): string => text.replace(/了$/u, '');
  if (pos !== '' && neg !== '') {
    moodLines.push(withYou(posStronger ? `${pos}，但也有点${soft(neg)}。` : `${neg}，但也${soft(pos)}。`));
  } else if (pos !== '') {
    moodLines.push(withYou(`${pos}。`));
  } else if (neg !== '') {
    moodLines.push(withYou(`${neg}。`));
  }
  /* 〔冲击〕**保留矛盾**（所有者：覆盖只是因为一下子刺激太大，体现变化量才是目的）：
   * 只在主导项前加「一下子」，让「变化」读得出来，不删另一组。 */
  if (state === 'impact' && moodLines.length > 0) {
    moodLines[0] = (moodLines[0] as string).replace(/^你/u, '你一下子');
  }

  /* ② 关系：趋近／疏离＝**表达建议**（该靠近还是退开）；接纳度＝**关系状态**（接不接受眼前的相处）。 */
  const approach = groups.approach[0];
  const distance = groups.distance[0];
  const acceptance = groups.acceptance[0];
  const noun = (item: TranslateItem): string => item.sentence.trim().replace(/[。！？]+$/u, '');
  const adviceParts: string[] = [];
  if (approach !== undefined && distance !== undefined) {
    adviceParts.push(withYou(`${noun(approach)}，${noun(distance)}。`));
  } else if (approach !== undefined) {
    adviceParts.push(withYou(`${noun(approach)}。`));
  } else if (distance !== undefined) {
    adviceParts.push(withYou(`${noun(distance)}。`));
  }
  /* 〔2026-12-09 所有者裁定〕**删掉「关系状态」这一句**（「你完全不能接受眼前的相处」这类）：
   * 「生理趋近／疏离保留；剩下的、由外部道德与规矩管理的**边界感**，用认知层的二人关系来界定。」
   * ⇒ 接纳度不再单独出一句人话（它与「表达建议」两根轴同时施压，会让她把每句闲聊都读成「你在躲我」）。
   * 边界感改由提示词里那句「你们之间的人际关系层面」承担。 */
  const relationState = '';

  return {
    mood: moodLines.join('\n'),
    relationState,
    relationAdvice: adviceParts.join(''),
  };
}
