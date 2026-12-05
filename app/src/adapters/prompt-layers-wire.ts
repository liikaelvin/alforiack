/**
 * adapters/prompt-layers-wire.ts —— 从运行目录把提示词分层所需的数据**原样镜像**成 PromptBlock。
 *
 * 只读、不解释、不概括；缺文件/坏 JSON/空数组都记 gaps，不编造内容。
 * 产品默认不启用；由 `PRODUCT_LAYERS_V1=1` 打开，先小范围验证。
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { PromptBlock } from '../core/prompt/layers.js';
import { intimacyBandNameOf } from '../core/expression/address-frame.js';

export interface PromptLayersWireInput {
  /** 运行目录；缺省 app/runtime。 */
  readonly runtimeDir?: string;
  /** 数据件目录；缺省自动探测 app/data 或 data（产品 cwd 是 product/app）。 */
  readonly dataDir?: string;
  /** 只用于日志/未来时间切分；当前不造值。 */
  readonly nowSeconds?: number;
  /** 本轮原话/查询；用于涌现层“与现有信念高度重合”的只读匹配。 */
  readonly queryText?: string;
  /**
   * 〔所有者 2026-12-05〕**记忆区正文**（`buildPromptLogBlock` 的产出，由调用方算好传进来）。
   *
   * 为什么从外面传：日志块与提示词分层的「动作记忆」必须**同源**——块头（`时段 ｜ 聊天 · 写便签`）、
   * 折叠区、未整理原文带时段头、末行轮次，一处算、一处印。给了就整块用它，没给才退回本层的旧拼装。
   */
  readonly logBlock?: string;
  /**
   * 〔表达层〕「她此刻」「她和他之间」两段人话（由调用方用 `expressionSectionsOf` 算好）。
   * 给了就摆在【此刻】最前面（数字之前）——数字是读数，人话才是她决定语气的东西。
   */
  readonly expressionText?: string;
  /**
   * 〔所有者 2026-12-05〕**表达建议**（该靠近还是该退开）——单独一块，摆在**最后**：
   * 它不是「她此刻是什么」，是「这一句该怎么说」。不混进状态层，也不混进记忆。
   */
  readonly adviceText?: string;
}

export interface PromptLayersWireResult {
  readonly blocks: readonly PromptBlock[];
  readonly gaps: readonly string[];
}

const RULES_TEXT = [
  '你只输出角色说出的台词，不写旁白，不作解释。',
  '你没有身体，也不身处任何天气之中；你只知道对方所处之地的天气。',
  '对方的身体感受，你以自己的状态作出回应，而不声称感同身受。',
].join('\n');

const TOOLS_TEXT = [
  '你能改自己的认知，记忆不归你改：',
  '- note 便签（记一句／改／删／置顶）、diary 日记（只写）；',
  '- self 你对自己的看法、self_preference 你的喜好、self_habit 你的习惯；',
  '- user 你对他的看法、user_preference 他的喜好、user_habit 他的习惯；',
  '- relation 你们的关系、appearance 可改的外貌。',
  '用法：在回复末尾放一个工具块——',
  '[[tool]]{"tool":"edit_cognition","args":{"type":"self","action":"write","text":"…"}}[[/tool]]',
  'note 支持 list／write／edit／delete／pin；其余先用 list 取得 id，再 edit／delete；diary 只 write。',
  '只有确实附上了工具块，修改才会发生；未附而声称已记录，与事实不符。',
  '记忆与期待不在眼前：要看就用本轮末尾的检索请求，给出关键词或时间窗口。',
].join('\n');

/**
 * 〔所有者 2026-12-05〕**你有什么**：只讲「有什么、怎么找」，**不写数量**（数量是状态，放状态层）。
 *
 * 与「涌现」的分界：这段是**轮椅**（清单＋方法），涌现是**内容自己浮上来**（信念/认知/期待沿革）。
 * 所以开头就写明「只是清单，不是内容」——两边不抢戏。
 */
/* 〔合并〕「可用记录」已并进 `TOOLS_TEXT`（同一件事：有什么、怎么拿），不再单开一块。 */

/** 亲密程度 9 档 → 一句自然的话（档名仍是数据件的 9 个；这里只把它们说成人话）。 */
const INTIMACY_SENTENCES: Readonly<Record<string, string>> = {
  很低: '你和他之间还很生疏。',
  低: '你和他还不算熟。',
  中偏下: '你和他多少有点熟了。',
  中下: '你和他已经说得上话。',
  中: '你和他有些亲近了。',
  中上: '你和他挺亲近。',
  中偏上: '你和他很亲近。',
  高: '你和他已经很亲近了。',
  很高: '你和他几乎无话不谈。',
};

const AFFECTION_LABELS = new Map<string, string>([
  ['aff_intimacy', '亲密'], ['aff_trust', '信任'], ['aff_commitment', '承诺'], ['aff_longing', '渴望'],
  ['aff_attach_anx', '依恋焦虑'], ['aff_attach_avo', '依恋回避'],
]);

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json => value !== null && typeof value === 'object' && !Array.isArray(value);
const textOf = (value: unknown): string => typeof value === 'string' ? value.trim() : '';
const num = (value: unknown): number | null => typeof value === 'number' && Number.isFinite(value) ? value : null;

function readJson(file: string, label: string, gaps: string[]): unknown | null {
  if (!existsSync(file)) { gaps.push(`${label} 缺文件：${file}`); return null; }
  try { return JSON.parse(readFileSync(file, 'utf8')); } catch (error) {
    gaps.push(`${label} 坏 JSON：${file}（${error instanceof Error ? error.message : String(error)}）`);
    return null;
  }
}

function detectDataDir(input: PromptLayersWireInput): string {
  if (input.dataDir !== undefined) return input.dataDir;
  if (existsSync('app/data/emotion-dimensions.json')) return 'app/data';
  if (existsSync('data/emotion-dimensions.json')) return 'data';
  return 'app/data';
}

function dateText(seconds: number): string {
  const date = new Date(seconds * 1000);
  const two = (n: number): string => String(n).padStart(2, '0');
  return `${String(date.getFullYear())}-${two(date.getMonth() + 1)}-${two(date.getDate())} ${two(date.getHours())}:${two(date.getMinutes())}`;
}

export function buildPromptBlocksFromRuntime(input: PromptLayersWireInput = {}): PromptLayersWireResult {
  const runtimeDir = input.runtimeDir ?? 'app/runtime';
  const dataDir = detectDataDir(input);
  const gaps: string[] = [];
  const blocks: PromptBlock[] = [];

  const snapshot = readJson(join(runtimeDir, 'snapshot.json'), '断面', gaps);
  const cognition = readJson(join(runtimeDir, 'cognition.json'), '认知层', gaps);
  const beliefs = readJson(join(runtimeDir, 'beliefs.json'), '信念库', gaps);
  const topic = readJson(join(runtimeDir, 'topic-store.json'), '块链', gaps);
  const chains = readJson(join(runtimeDir, 'expectation-chains.json'), '期待链', gaps);
  const chat = readJson(join(runtimeDir, 'chat-log.json'), '聊天记录', gaps);
  const stableIdentity = readJson(join(runtimeDir, 'identity.json'), '稳定身份', gaps);
  const deadArchive = readJson(join(runtimeDir, 'dead-archive.json'), '死档案', gaps);
  const personaBlocks = readJson(join(runtimeDir, 'persona-blocks.json'), '人格区块', gaps);
  const draft = readJson(join(runtimeDir, 'draft.json'), '初始化草稿', gaps);
  const cognitionSide = readJson(join(runtimeDir, 'cognition-side.json'), '便签', gaps);
  const emotionDims = readJson(join(dataDir, 'emotion-dimensions.json'), '情绪维度表', gaps);

  // 稳定层：规则、工具说明、客观身份、常驻认知、生效信念。
  blocks.push({ id: 'stable-rules', layer: 'stable', title: '行为准则', stability: 100, order: 0, text: RULES_TEXT });
  blocks.push({ id: 'stable-tools', layer: 'stable', title: '可用工具', stability: 99, order: 0, text: TOOLS_TEXT });
  /* 〔人格·建档的 persona〕`dead-archive.persona` 里除了名字/自称/生日，还有性格、驱动、
   * 自我概念种子——这些是建档时人填的，必须进提示词（此前整段没读，等于白填）。 */
  {
    const rows: string[] = [];
    /* ① 建档页填的散文区块（`persona-blocks.json`，trait／drive／自我概念／安全规则／称呼词表） */
    if (isObject(personaBlocks) && isObject(personaBlocks['blocks'])) {
      /* 〔性格不进提示词〕`trait`（13 根轴的人话）是**情绪系统的计算输入**，
       * 不是给她看的文本——摆进提示词等于把权重表念给她听。这里只留规矩类。 */
      const labels: Readonly<Record<string, string>> = {
        drive: '驱动', self_concept_seed: '自我概念',
        safe_rules: '安全规则', notice_whitelist: '在意的事',
      };
      for (const [key, label] of Object.entries(labels)) {
        const value = personaBlocks['blocks'][key];
        if (typeof value === 'string' && value.trim() !== '') rows.push(`${label}：${value.trim()}`);
        else if (Array.isArray(value) && value.length > 0) {
          const joined = value.filter((row): row is string => typeof row === 'string' && row.trim() !== '').join('、');
          if (joined !== '') rows.push(`${label}：${joined}`);
        }
      }
      /* 称呼词表是**三路裸数组**（建档页写入顺序：他怎么叫你／你怎么叫他／你自称），
       * 必须逐路标明归属，不能糊成「称呼词表：主人、安安、我」——那样分不清谁叫谁。 */
      const terms = Array.isArray(personaBlocks['blocks']['address_terms'])
        ? (personaBlocks['blocks']['address_terms'] as unknown[]).filter((row): row is string => typeof row === 'string' && row.trim() !== '')
        : [];
      if (terms.length >= 3) {
        rows.push(`称呼：他叫你「${terms[0] as string}」；你叫他「${terms[1] as string}」；你自称「${terms[2] as string}」`);
      } else if (terms.length > 0) {
        rows.push(`称呼词表（未分路）：${terms.join('、')}`);
      }
    }
    /* ② 死档案 persona 里除名字/自称/生日以外的段（旧档案只有这一份） */
    const persona = isObject(deadArchive) && typeof deadArchive['persona'] === 'string' ? deadArchive['persona'] : '';
    if (persona.trim() !== '') {
      /* 死档案的 persona 是「6 项填空」一行一条（名字／自称／她的生日／**你的**名字／性别／出生年月），
       * 那几行与【当前身份】【对方档案】重复，不能塞进这一块——这里只留真正的散文段（性格／驱动／自我概念）。 */
      const fillInKeys = /^(名字|自称|她的生日|你的名字|你的性别|你的出生年月|生日|出生年月)：/u;
      rows.push(...persona.split(/\r?\n/u)
        .map((line) => line.trim())
        .filter((line) => line !== '' && !fillInKeys.test(line)));
    }
    if (rows.length > 0) {
      blocks.push({ id: 'stable-persona', layer: 'stable', title: '性格与规矩', stability: 96.5, order: 0, text: rows.join('\n') });
    }
  }


  const character = isObject(snapshot) && isObject(snapshot['character']) ? snapshot['character'] : null;
  const identity = (() => {
    if (!isObject(stableIdentity) || !isObject(stableIdentity['fields'])) return [] as string[];
    const fields = stableIdentity['fields'];
    return [
      textOf(fields['sex']) ? `生理性别：${textOf(fields['sex'])}` : '',
      textOf(fields['race']) ? `种族：${textOf(fields['race'])}` : '',
      textOf(fields['appearance']) ? `生理外貌：${textOf(fields['appearance'])}` : '',
      textOf(fields['bornAt']) ? `创生日期：${textOf(fields['bornAt'])}` : '',
      textOf(fields['ageAtBirth']) ? `创生年龄：${textOf(fields['ageAtBirth'])}` : '',
    ].filter((line) => line !== '');
  })();
  if (identity.length > 0) blocks.push({ id: 'stable-identity', layer: 'stable', title: '身份档案', stability: 98, order: 0, text: identity.join('\n') });
  else gaps.push('身份卡：无 identity.json 或没有不可变字段（旧档案需补填；不拿 name/self_claim 冒充）');

  const slots = isObject(cognition) && isObject(cognition['slots']) ? cognition['slots'] : null;
  const slotTexts = (key: string): string[] => {
    const list = slots === null ? null : slots[key];
    if (!Array.isArray(list)) return [];
    return list.map((item) => isObject(item) ? textOf(item['text']) : '').filter((text) => text !== '');
  };
  const selfTexts = slotTexts('self');
  const userTexts = slotTexts('user');
  /* 〔常驻〕自我认同是**常驻格**：没有条目也摆出来（写「（暂无）」），
   * 让她知道自己有这一格、可以用 edit_cognition 写进去（所有者 2026-12-05：
   * 「有的东西是常驻渲染的」）。对方侧写仍按需出现（那是她对别人观察的积累，空着不丢人）。 */
  blocks.push({ id: 'stable-self', layer: 'stable', title: '自我认知', stability: 97, order: 0, text: selfTexts.length > 0 ? selfTexts.join('\n') : '（暂无记录。可用 type=self、action=write 写入关于自己的认知。）' });
  /* 对方认知不常驻（所有者 2026-12-05：块太多会分散注意力）——状态层给数量，内容用 list 查。 */
  /* 〔行为习惯四类 ＋ 可改外貌〕（所有者 2026-12-05）：都是认知层可改的条目，各自成块。 */
  {
    /* 常驻只留她自己的两栏（直接决定她怎么说话）；他的喜好／习惯与可改外貌改数量。 */
    const classBlocks: readonly (readonly [string, string, number])[] = [
      ['self_preference', '你的喜好', 95.8],
      ['self_habit', '你的习惯', 95.6],
    ];
    for (const [key, title, stability] of classBlocks) {
      const rows = slotTexts(key);
      if (rows.length > 0) blocks.push({ id: `stable-${key}`, layer: 'stable', title, stability, order: 0, text: rows.join('\n') });
    }
  }

  const beliefList = isObject(beliefs) && Array.isArray(beliefs['beliefs']) ? beliefs['beliefs'] : [];
  const activeBeliefs = beliefList
    .map((item) => isObject(item) ? { text: textOf(item['text']), replacedBy: item['replacedBy'] } : null)
    .filter((item): item is { text: string; replacedBy: unknown } => item !== null && item.text !== '' && (item.replacedBy === null || item.replacedBy === undefined));
  if (activeBeliefs.length > 0) blocks.push({ id: 'stable-beliefs', layer: 'stable', title: '当前信念', stability: 95, order: 0, text: activeBeliefs.map((item) => item.text).join('\n') });

  // 当前身份（名字/自称/来历/设定）：可随对话与整理变化 ⇒ 状态层，不进稳定身份卡。
  // 稳定层只放不可变生理事实（sex/race/bornAt/...）；这里让模型知道「她叫什么、从哪来、是谁」。
  const draftArchive = isObject(draft) && isObject(draft['archive']) ? draft['archive'] : null;
  /* 〔名字的来路〕她写进 `self` 的「我叫X」优先（工具能改），没有才用建档名——
   * 否则她改了认知层，提示词里的「名字」还是建档时那个，等于改了不生效。 */
  const selfNameFromCognition = (() => {
    if (slots === null || !Array.isArray(slots['self'])) return '';
    for (const row of slots['self'] as unknown[]) {
      if (!isObject(row)) continue;
      const id = typeof row['id'] === 'string' ? row['id'] : '';
      const text = textOf(row['text']);
      if (id.startsWith('name:')) return id.slice('name:'.length);
      const match = /^我叫(.+)$/u.exec(text);
      if (match !== null && match[1] !== undefined) return match[1].trim();
    }
    return '';
  })();
  const selfName = selfNameFromCognition !== '' ? selfNameFromCognition : (textOf(draftArchive?.['name']) || textOf(character?.['self_claim']));
  const selfClaim = textOf(draftArchive?.['self_claim']);
  const selfProse = isObject(draft) ? textOf(draft['prose']) : '';
  const currentSelfParts = [
    selfName === '' ? '' : `名字：${selfName}`,
    selfClaim === '' || selfClaim === selfName ? '' : `自称：${selfClaim}`,
    selfProse === '' ? '' : `来历与设定：${selfProse}`,
  ].filter((line) => line !== '');
  if (currentSelfParts.length > 0) {
    blocks.push({ id: 'state-self', layer: 'state', title: '当前身份', stability: 70, order: 0, text: currentSelfParts.join('\n') });
  }

  /**
   * 〔一个软件·接建档〕**对方是谁**：建档页「二 你」填的名字／性别／生日／称呼，
   * 落盘在 `draft.json` 的 `archive` 段（`/init/archive` 原样带入）。此前只有她自己的身份进提示词，
   * 对方的名字从没被读到 ⇒ 她一开口就只能问「怎么称呼你」，像不认识人。
   * 这里把它接到**状态层**（不写稳定身份卡：对方信息会随关系变化，不是不可变生理事实）。
   */
  const draftUser = draftArchive;
  const userName = textOf(draftUser?.['user_name']);
  const userGender = textOf(draftUser?.['user_gender']);
  const userBirthMonth = textOf(draftUser?.['user_birth_month']);
  const userParts = [
    userName === '' ? '' : `名字：${userName}`,
    userGender === '' ? '' : `性别：${userGender}`,
    userBirthMonth === '' ? '' : `生日月份：${userBirthMonth}`,
  ].filter((line) => line !== '');
  if (userParts.length > 0) {
    blocks.push({ id: 'state-user', layer: 'state', title: '对方档案', stability: 69, order: 0, text: userParts.join('\n') });
  }

  // 状态层：断面数值；只搬数值，不改写。
  const emotion = character !== null && isObject(character['emotion']) ? character['emotion'] : null;
  const affection = character !== null && isObject(character['affection']) ? character['affection'] : null;
  const derived = character !== null && isObject(character['derived']) ? character['derived'] : null;
  const expression = character !== null && isObject(character['expression']) ? character['expression'] : null;
  const world = isObject(snapshot) && isObject(snapshot['world']) ? snapshot['world'] : null;
  const dimensions = isObject(emotionDims) && Array.isArray(emotionDims['dimensions']) ? emotionDims['dimensions'] : [];
  const emotionName = new Map<string, string>();
  for (const item of dimensions) if (isObject(item) && textOf(item['id']) !== '') emotionName.set(textOf(item['id']), textOf(item['name']) || textOf(item['id']));

  const stateParts: string[] = [];
  /* 〔表达层优先·所有者 2026-12-05 裁定「撤数字」〕
   * 平常只给她**人话两段**（当前感受／你与他之间）；十维、五维、整体、表达方式这些数值
   * 是给 UI 与日志看的读数，不进提示词。
   * 兜底：表达层渲染不出来（静息值取不到、断面读不出）⇒ 退回数字，免得她这一轮对自己的状态一无所知。 */
  const hasExpression = input.expressionText !== undefined && input.expressionText.trim() !== '';
  if (hasExpression) stateParts.push((input.expressionText as string).trim());
  if (!hasExpression) {
    if (emotion !== null) {
      const lines = Object.entries(emotion)
        .map(([id, value]) => num(value) === null ? '' : `${emotionName.get(id) ?? id}：${(num(value) as number).toFixed(3)}`)
        .filter((line) => line !== '');
      if (lines.length > 0) stateParts.push(`情绪读数（表达层未渲染，退回原始数值）：\n${lines.join('；')}`);
    }
    if (affection !== null) {
      const lines = Object.entries(affection)
        .map(([id, value]) => num(value) === null ? '' : `${AFFECTION_LABELS.get(id) ?? id}：${(num(value) as number).toFixed(3)}`)
        .filter((line) => line !== '');
      if (lines.length > 0) stateParts.push(`感情读数：\n${lines.join('；')}`);
    }
    if (derived !== null) {
      const bits = [['valence', '正负'], ['ambivalence', '矛盾'], ['arousal', '激活']]
        .map(([key, label]) => num(derived[key]) === null ? '' : `${label}：${(num(derived[key]) as number).toFixed(3)}`)
        .filter((line) => line !== '');
      if (bits.length > 0) stateParts.push(`整体感受读数：${bits.join('；')}`);
    }
    if (expression !== null) {
      const bits = [['actionDensity', '动作密度'], ['metaphorTemperature', '比喻温度'], ['selfDisclosure', '自我暴露'], ['initiative', '主动性']]
        .map(([key, label]) => num(expression[key]) === null ? '' : `${label}：${(num(expression[key]) as number).toFixed(3)}`)
        .filter((line) => line !== '');
      if (bits.length > 0) stateParts.push(`表达方式读数：${bits.join('；')}`);
    }
  }
  /* 〔对方那边〕`world.section` 是**对方**的位置／天气／此刻（「你只知道对方那边正是什么天气」），
   * 不是她的环境——标成「环境」会让她以为自己身在雨里。
   *
   * 〔所有者 2026-12-05〕**「现在：<时段>」不再删**：改前把它剥掉（理由写「时间由记忆区负责」），
   * 结果【当前状态】里没有「现在是什么时段」——她只能从记忆区的时间戳自己推。时段是**她的时间感**，
   * 与「对方那边」并列写一行。 */
  if (world !== null) {
    const rawSection = textOf(world['section']);
    const match = /[；;]\s*现在：([^；;]*)/u.exec(rawSection);
    const nowPart = match === null ? '' : (match[1] ?? '').trim();
    const section = rawSection.replace(/[；;]\s*现在：[^；;]*/u, '').trim();
    if (section !== '') stateParts.push(`对方那边：${section}`);
    if (nowPart !== '') stateParts.push(`现在：${nowPart}`);
  }
  /* 〔关系与亲密·所有者 2026-12-05〕只陈述事实，不做解释、不替角色决定：
   * - 人际关系层面＝**字符串**（属于认知，可改；可能不止一层），模型自己理解它意味着什么边界；
   * - 亲密程度＝**数值原样**（生理适应程度，按自己的时间常数慢慢变）。 */
  {
    /* 〔认同＝保留修改权〕她改过的关系（`cognition.slots.relation`，工具写进去的）优先；
     * 没有才退回建档时的字符串。「认同」不是认死，是可改。 */
    const relationRows = isObject(cognition) && isObject(cognition['slots']) && Array.isArray(cognition['slots']['relation'])
      ? (cognition['slots']['relation'] as unknown[]).filter(isObject)
      : [];
    const relationFromCognition = relationRows.map((row) => textOf(row['text'])).filter((text) => text !== '').join('；');
    const relationAnchor = isObject(draft) && isObject(draft['archive']) ? textOf(draft['archive']['relation_anchor']) : '';
    const relationFromFrame = textOf((isObject(draft) && isObject(draft['archive']) ? draft['archive']['taIsWho'] : '') as unknown as string);
    const relation = relationFromCognition !== '' ? relationFromCognition : (relationAnchor !== '' ? relationAnchor : relationFromFrame);
    if (relation !== '') stateParts.push(`你们之间的人际关系层面：${relation}（可能不止一层；属于认知，可改，这也是双方保留的修改权）`);
    /* 〔亲密程度·人话〕不给数值、也不给档名标签（「中偏上」不是话）：按 9 档各配一句自然的话。 */
    const intimacy = affection === null ? null : num(affection['aff_intimacy']);
    if (intimacy !== null) {
      try {
        const { name } = intimacyBandNameOf(intimacy as number);
        const line = INTIMACY_SENTENCES[name];
        if (line !== undefined) stateParts.push(line);
        else stateParts.push(`你对他的亲密程度：${name}。`);
      } catch {
        /* 亲密值不在声明区间 ⇒ 不写（不编、不拿档名顶） */
      }
    }
  }

  /* 〔库存〕她手上直接管着的量（记忆与期待不在这里：那两条是检索/涌现走的，不写数量）。 */
  {
    const notes = isObject(cognitionSide) && Array.isArray(cognitionSide['notes']) ? cognitionSide['notes'].filter(isObject) : [];
    const slotRows = (key: string): number => (isObject(cognition) && isObject(cognition['slots']) && Array.isArray(cognition['slots'][key]) ? (cognition['slots'][key] as unknown[]).length : 0);
    const pinned = notes.filter((note) => note['pinned'] === true).length;
    const counts = [
      `便签：${String(notes.length)} 条${pinned > 0 ? `（置顶 ${String(pinned)}）` : ''}`,
      `自我认知：${String(slotRows('self'))} 条`,
      `对方认知：${String(slotRows('user'))} 条`,
      `他的喜好：${String(slotRows('user_preference'))} 条`,
      `他的习惯：${String(slotRows('user_habit'))} 条`,
      `可改外貌：${String(slotRows('appearance'))} 条`,
    ];
    stateParts.push(counts.join('\n'));
  }
  if (stateParts.length > 0) blocks.push({ id: 'state-now', layer: 'state', title: '当前状态', stability: 60, order: 0, text: stateParts.join('\n\n') });
  /* 〔表达建议〕独立一段、排在最后：它是「怎么说话」的提示，不是状态。 */
  if (input.adviceText !== undefined && input.adviceText.trim() !== '') {
    blocks.push({ id: 'advice', layer: 'state', title: '表达建议', stability: 5, order: 0, text: input.adviceText.trim() });
  }

  /* 〔杀旧链·所有者 2026-12-05〕记忆区**只有一条路**：调用方算好的日志块（`input.logBlock`）。
   * 旧的「本层自己拼：折叠一句＋未整理原文」整段删掉——它就是"偷偷用旧链"的典型：
   * 没传 logBlock 时会静默退回旧排版，块头、时段头、轮次、用户标注全都没有。 */
  if (input.logBlock !== undefined && input.logBlock.trim() !== '') {
    blocks.push({ id: 'action-log', layer: 'action', title: '记忆记录', stability: 40, order: 0, text: input.logBlock });
  } else {
    gaps.push('记忆区：调用方没有给日志块（记忆区这一块不出现；不走旧的本地拼装）');
  }

  // 涌现层：信念沿革（只在与当前查询高度重合时出现）；期待链只镜像 open 事件。
  const beliefRows = beliefList
    .map((item) => isObject(item) ? {
      id: textOf(item['id']),
      text: textOf(item['text']),
      peg: textOf(item['peg']),
      at: num(item['at']) ?? 0,
      replacedBy: typeof item['replacedBy'] === 'string' ? item['replacedBy'] : null,
    } : null)
    .filter((item): item is { id: string; text: string; peg: string; at: number; replacedBy: string | null } => item !== null && item.text !== '');
  const normalized = (text: string): string => text.replace(/\s+/gu, '').toLowerCase();
  const bigrams = (text: string): Set<string> => {
    const chars = [...normalized(text)];
    const out = new Set<string>();
    for (let i = 0; i + 1 < chars.length; i += 1) out.add(chars[i] + chars[i + 1]);
    return out;
  };
  const overlap = (a: string, b: string): number => {
    const A = bigrams(a); const B = bigrams(b);
    if (A.size === 0 || B.size === 0) return 0;
    let hit = 0;
    for (const gram of A) if (B.has(gram)) hit += 1;
    return hit / Math.max(A.size, B.size);
  };
  /* 涌现层取料：只有这里读块原文（与记忆区的排版无关）。 */
  const blockObjects = (isObject(topic) && Array.isArray(topic['blocks']) ? topic['blocks'] : []).filter(isObject);
  const query = input.queryText?.trim() ?? '';
  // 来自记忆涌现：与块原文高度重合时，直接返回那条记忆（原文，不摘要）。
  if (query !== '' && blockObjects.length > 0) {
    const hits = blockObjects
      .flatMap((block) => (Array.isArray(block['entries']) ? block['entries'].filter(isObject) : []))
      .filter((entry) => overlap(query, textOf(entry['text'])) >= 0.5)
      .slice(0, 3);
    const texts = hits.map((entry) => textOf(entry['text'])).filter((text) => text !== '');
    if (texts.length > 0) {
      blocks.push({ id: 'emergent-memory', layer: 'emergent', title: '记忆浮现', stability: 22, order: 0, text: texts.join('\n') });
    }
  }
  if (query !== '' && beliefRows.length > 0) {
    const groups = new Map<string, typeof beliefRows>();
    for (const belief of beliefRows) {
      const key = belief.peg !== '' ? belief.peg : belief.id;
      const list = groups.get(key) ?? [];
      list.push(belief);
      groups.set(key, list);
    }
    const matched = [...groups.values()].filter((group) => group.some((belief) => overlap(query, belief.text) >= 0.35));
    const lineageTexts = matched.map((group) => {
      const ordered = [...group].sort((a, b) => a.at - b.at);
      if (ordered.length < 2) return '';
      return ordered.map((belief) => belief.text).join('\n');
    }).filter((text) => text !== '');
    if (lineageTexts.length > 0) {
      blocks.push({ id: 'emergent-cognition', layer: 'emergent', title: '认知浮现', stability: 21, order: 0, text: `与当前信念高度重合的演变记录：\n${lineageTexts.join('\n\n')}` });
    }
  }

  // 涌现层：只镜像开着的期待链事件；记忆/认知涌现没有稳定读口，缺口如实记。
  const chainList = isObject(chains) && Array.isArray(chains['chains']) ? chains['chains'] : [];
  const open = chainList.filter((chain) => isObject(chain) && textOf(chain['status']) === 'open');
  const openTexts = open.map((chain) => {
    const topicText = textOf(chain['topic']);
    /* 段点里的 event 常与 topic 同句（整理时把同一句既当主题又当事件）⇒ 同句只留一份，
     * 否则【期待浮现】会写成「期待：X\nX」这种重复。 */
    const points = (Array.isArray(chain['points']) ? chain['points'] : [])
      .filter(isObject)
      .map((point) => textOf(point['event']))
      .filter((text) => text !== '' && text !== topicText);
    return [topicText === '' ? '' : `期待：${topicText}`, ...points].filter((line) => line !== '').join('\n');
  }).filter((text) => text !== '');
  if (openTexts.length > 0) blocks.push({ id: 'emergent-expectation', layer: 'emergent', title: '期待浮现', stability: 20, order: 0, text: openTexts.join('\n\n') });
  gaps.push('涌现：记忆按块原文重合；认知仅信念沿革；期待仅 open 链');

  return { blocks, gaps };
}
