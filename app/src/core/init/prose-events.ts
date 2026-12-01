/**
 * core/init/prose-events.ts —— 自由散文 → **初始记忆事件**（按事件分割，**不硬造**）
 *
 * 口径（所有者逐字）：「自由散文描述部分按照事件分割进入初始记忆」。
 * 一条事件＝时间／地点／人物／发生了什么；四要素**齐**才成一条事件，缺一即进 `leftovers`。
 * 不补默认值、不编地点/人物、不拆分改写原文：`quote` 恒为原始段落，`what` 只取其中带动作的句子。
 * 时间口径：用户写「去年冬天」就**原样存相对字符串**，本文件不做任何绝对日期换算。
 * 边界：纯函数，无 I/O、不落盘、不调模型；判定是字面规则，抽不出的不猜。
 */

export interface ProseEvent {
  readonly time?: string;
  readonly place?: string;
  readonly people?: string;
  readonly what: string;
  readonly feeling?: string;
  readonly quote: string;
}

export interface ProseSplit {
  readonly events: readonly ProseEvent[];
  readonly leftovers: readonly string[];
}

/** 相对时间词（命中即**原样**取用，不换算成绝对日期）。 */
const TIME =
  /(?:去年|今年|前年|明年|去年底|年初)(?:的)?(?:冬天|夏天|春天|秋天|初|底|末)?|(?:上|这|下)(?:个)?(?:周|星期|月)|(?:昨天|今天|明天|前天|后天|当晚|那天|那晚|那年|那时|当时|后来|从前|以前|曾经|小时候|童年|上次|这次|第一次|第二天|次日|周末|凌晨|清晨|早上|上午|中午|下午|傍晚|晚上|夜里|半夜|深夜|多年|当年)|[\d一二三四五六七八九十百]+(?:年|月|日|岁)(?:前|底|初|的时候)?/u;
/** 「在…」的宾语里属于抽象名词的，先于地点判定排除。 */
const NOT_PLACE = /(?:记忆|印象|梦|心里|心中|电话|视频|网上|一起|时候|此|一切|这件事|那件事|手中|眼里)/u;
const PLACE_CUE = /[家里园校院馆店场站楼房室厅间街路镇村市厂司台港岛山河湖海]/u;
const PREP_PLACE = /(?:在|到|去了|回到|来自|从)([^，。！？；、\s]{1,10})/gu;
const PEOPLE =
  /(?:我们|你们|他们|她们|妈妈|爸爸|父母|奶奶|爷爷|外婆|外公|姥姥|姥爷|姐姐|妹妹|哥哥|弟弟|朋友|同学|同事|老师|邻居|室友|老板|医生|护士|孩子|女儿|儿子|男朋友|女朋友|爱人|丈夫|妻子|对象|家人|我|你|他|她)/gu;
const ACTION =
  /(?:吃|喝|走|跑|去|来|回|睡|醒|哭|笑|说|聊|唱|跳|买|卖|做|写|读|看|听|玩|洗|煮|包|送|接|等|找|见|抱|打|开|关|坐|站|躺|搬|装|修|剪|拍|遇见|碰见|认识|上班|下班|上学|放学|旅行|旅游|结婚|吵架|分手|生病|住院|做饭|散步|加班|搬家|离开|发生)/u;
const FEELING =
  /(?:开心|高兴|快乐|难过|伤心|委屈|害怕|紧张|安心|温暖|暖和|冷|累|生气|愤怒|失望|幸福|害羞|尴尬|踏实|孤单|心疼|平静|舒服|难受|兴奋|想哭|感动)/u;

const sentences = (block: string): readonly string[] =>
  block.split(/[。！？；!?;\n]+/u).map((s) => s.trim()).filter((s) => s !== '');

/** 取「在/到/回到…」后的地点短语；抽象名词与时间词不算地点。 */
function pickPlace(block: string): string | undefined {
  for (const m of block.matchAll(PREP_PLACE)) {
    const raw = m[1];
    if (TIME.test(raw) || NOT_PLACE.test(raw)) continue;
    if (PLACE_CUE.test(raw) || raw.length <= 6) return raw;
  }
  return undefined;
}

/** 取段落里出现的人物称呼（去重、保序，按词表顺序拼接）。 */
function pickPeople(block: string): string | undefined {
  const found = [...new Set([...block.matchAll(PEOPLE)].map((m) => m[0]))];
  return found.length === 0 ? undefined : found.join('、');
}

/** 一段散文 → 事件与残留（**四要素不齐即不产事件**）。 */
export function splitEvents(prose: string): ProseSplit {
  if (typeof prose !== 'string') throw new Error('splitEvents 只接受字符串散文：收到 ' + typeof prose);
  const events: ProseEvent[] = [];
  const leftovers: string[] = [];
  for (const raw of prose.split(/\r?\n\s*\r?\n/u)) {
    const block = raw.replace(/\s+/gu, ' ').trim();
    if (block === '') continue;
    const time = TIME.exec(block)?.[0];
    const place = pickPlace(block);
    const people = pickPeople(block);
    const lines = sentences(block);
    const acted = lines.filter((s) => ACTION.test(s));
    if (time === undefined || place === undefined || people === undefined || acted.length === 0) {
      leftovers.push(block);
      continue;
    }
    // 感受只取**别的**句子：与动作同句的不当感受（不重复引述、不硬造）。
    const felt = lines.find((s) => FEELING.test(s) && !ACTION.test(s));
    events.push({
      time,
      place,
      people,
      what: acted.join('；'),
      ...(felt === undefined ? {} : { feeling: felt }),
      quote: block,
    });
  }
  return { events, leftovers };
}
