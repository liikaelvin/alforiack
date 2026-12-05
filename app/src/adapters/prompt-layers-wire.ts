/**
 * adapters/prompt-layers-wire.ts —— 从运行目录把提示词分层所需的数据**原样镜像**成 PromptBlock。
 *
 * 只读、不解释、不概括；缺文件/坏 JSON/空数组都记 gaps，不编造内容。
 * 产品默认不启用；由 `PRODUCT_LAYERS_V1=1` 打开，先小范围验证。
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { PromptBlock } from '../core/prompt/layers.js';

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
}

export interface PromptLayersWireResult {
  readonly blocks: readonly PromptBlock[];
  readonly gaps: readonly string[];
}

const RULES_TEXT = [
  '只输出角色说出的内容。不需要旁白。',
  '你没有身体，也不在任何天气里；你只知道对方那边正是什么天气。',
  '对于对方的物理体感表达，根据角色状态去共情，而非“感同身受”。',
].join('\n');

const TOOLS_TEXT = [
  '本轮若开放检索，检索方式与可用工具以 system 末尾的「这一轮先决定」段为准。',
  '不要假设未声明的工具或参数存在；检索只用于取得材料，不用于改变状态。',
  '工具返回的内容会进入返回区；没有返回的结果不得虚构。',
  '',
  '【改自己的认知】只有**一个**工具 `edit_cognition`，改哪一栏走 `type` 参数（记忆不在可改范围）：',
  '- 记一句便签：`{"type":"note","action":"write","text":"要记的话","about":"关于谁或哪件事"}`',
  '- 改／删／置顶便签：先 `{"type":"note","action":"list"}` 拿到 id，再 `edit`／`delete`／`pin`',
  '- 用户给你取名字／改名：`{"type":"name","action":"write","name":"你要叫的名字"}`',
  '用法（放在回复末尾，系统会执行并从你说的话里去掉）：',
  '[[tool]]{"tool":"edit_cognition","args":{"type":"note","action":"write","text":"要记的话"}}[[/tool]]',
  '[[tool]]{"tool":"edit_cognition","args":{"type":"name","action":"write","name":"蓝安安"}}[[/tool]]',
  '**只有真的放了工具块才算改过。** 没放工具块却说「记好了／我记住了」，那就是假话——不许这样。',
  '改／删／置顶读不到 id 就不动。不需要工具时一个字都不要带工具块。',
].join('\n');

const AFFECTION_LABELS = new Map<string, string>([
  ['aff_intimacy', '亲密'], ['aff_trust', '信任'], ['aff_commitment', '承诺'],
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
  const draft = readJson(join(runtimeDir, 'draft.json'), '初始化草稿', gaps);
  const emotionDims = readJson(join(dataDir, 'emotion-dimensions.json'), '情绪维度表', gaps);

  // 稳定层：规则、工具说明、客观身份、常驻认知、生效信念。
  blocks.push({ id: 'stable-rules', layer: 'stable', title: '行为规则', stability: 100, order: 0, text: RULES_TEXT });
  blocks.push({ id: 'stable-tools', layer: 'stable', title: '工具使用说明', stability: 99, order: 0, text: TOOLS_TEXT });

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
  if (identity.length > 0) blocks.push({ id: 'stable-identity', layer: 'stable', title: '身份卡', stability: 98, order: 0, text: identity.join('\n') });
  else gaps.push('身份卡：无 identity.json 或没有不可变字段（旧档案需补填；不拿 name/self_claim 冒充）');

  const slots = isObject(cognition) && isObject(cognition['slots']) ? cognition['slots'] : null;
  const slotTexts = (key: 'self' | 'user'): string[] => {
    const list = slots === null ? null : slots[key];
    if (!Array.isArray(list)) return [];
    return list.map((item) => isObject(item) ? textOf(item['text']) : '').filter((text) => text !== '');
  };
  const selfTexts = slotTexts('self');
  const userTexts = slotTexts('user');
  /* 〔常驻〕自我认同是**常驻格**：没有条目也摆出来（写「（暂无）」），
   * 让她知道自己有这一格、可以用 edit_cognition 写进去（所有者 2026-12-05：
   * 「有的东西是常驻渲染的」）。对方侧写仍按需出现（那是她对别人观察的积累，空着不丢人）。 */
  blocks.push({ id: 'stable-self', layer: 'stable', title: '自我认同', stability: 97, order: 0, text: selfTexts.length > 0 ? selfTexts.join('\n') : '（暂无；你可以用 edit_cognition 写下关于自己的认知）' });
  if (userTexts.length > 0) blocks.push({ id: 'stable-user', layer: 'stable', title: '对方侧写', stability: 96, order: 0, text: userTexts.join('\n') });

  const beliefList = isObject(beliefs) && Array.isArray(beliefs['beliefs']) ? beliefs['beliefs'] : [];
  const activeBeliefs = beliefList
    .map((item) => isObject(item) ? { text: textOf(item['text']), replacedBy: item['replacedBy'] } : null)
    .filter((item): item is { text: string; replacedBy: unknown } => item !== null && item.text !== '' && (item.replacedBy === null || item.replacedBy === undefined));
  if (activeBeliefs.length > 0) blocks.push({ id: 'stable-beliefs', layer: 'stable', title: '生效中的信念', stability: 95, order: 0, text: activeBeliefs.map((item) => item.text).join('\n') });

  // 当前身份（名字/自称/来历/设定）：可随对话与整理变化 ⇒ 状态层，不进稳定身份卡。
  // 稳定层只放不可变生理事实（sex/race/bornAt/...）；这里让模型知道「她叫什么、从哪来、是谁」。
  const draftArchive = isObject(draft) && isObject(draft['archive']) ? draft['archive'] : null;
  const selfName = textOf(draftArchive?.['name']) || textOf(character?.['self_claim']);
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
    blocks.push({ id: 'state-user', layer: 'state', title: '对方（你）', stability: 69, order: 0, text: userParts.join('\n') });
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
  if (emotion !== null) {
    const lines = Object.entries(emotion)
      .map(([id, value]) => num(value) === null ? '' : `${emotionName.get(id) ?? id}：${(num(value) as number).toFixed(3)}`)
      .filter((line) => line !== '');
    if (lines.length > 0) stateParts.push(`情绪：\n${lines.join('；')}`);
  }
  if (affection !== null) {
    const lines = Object.entries(affection)
      .map(([id, value]) => num(value) === null ? '' : `${AFFECTION_LABELS.get(id) ?? id}：${(num(value) as number).toFixed(3)}`)
      .filter((line) => line !== '');
    if (lines.length > 0) stateParts.push(`感情：\n${lines.join('；')}`);
  }
  if (derived !== null) {
    const bits = [['valence', '正负'], ['ambivalence', '矛盾'], ['arousal', '激活']]
      .map(([key, label]) => num(derived[key]) === null ? '' : `${label} ${(num(derived[key]) as number).toFixed(3)}`)
      .filter((line) => line !== '');
    if (bits.length > 0) stateParts.push(`整体感受：${bits.join('；')}`);
  }
  if (expression !== null) {
    const bits = [['actionDensity', '动作密度'], ['metaphorTemperature', '比喻温度'], ['selfDisclosure', '自我暴露'], ['initiative', '主动性']]
      .map(([key, label]) => num(expression[key]) === null ? '' : `${label} ${(num(expression[key]) as number).toFixed(3)}`)
      .filter((line) => line !== '');
    if (bits.length > 0) stateParts.push(`表达方式：${bits.join('；')}`);
  }
  if (world !== null && textOf(world['section']) !== '') stateParts.push(`世界：${textOf(world['section'])}`);
  if (stateParts.length > 0) blocks.push({ id: 'state-now', layer: 'state', title: '此刻', stability: 60, order: 0, text: stateParts.join('\n\n') });

  // 动作记忆：**优先用调用方算好的日志块**（与 `/turn` 的日志同源）；没给才退回本层旧拼装。
  const blockList = isObject(topic) && Array.isArray(topic['blocks']) ? topic['blocks'] : [];
  const blockObjects = blockList.filter(isObject);
  const atOf = (block: Json): number => Math.max(0, ...(Array.isArray(block['entries'])
    ? block['entries'].filter(isObject).map((entry) => num(entry['at']) ?? 0)
    : [0]));
  const times = blockObjects.map((block) => atOf(block)).filter((at) => at > 0).sort((a, b) => a - b);
  const firstAt = times[0];
  const lastAt = times.length > 0 ? times[times.length - 1] : null;
  if (input.logBlock !== undefined && input.logBlock.trim() !== '') {
    /* 同源：调用方（`/turn`）已经算好整块记忆区（首行／折叠区／块头／时段头／末行轮次） */
    blocks.push({ id: 'action-log', layer: 'action', title: '时间记录', stability: 40, order: 0, text: input.logBlock });
  } else if (blockObjects.length > 0) {
    const windowStart = (input.nowSeconds ?? Math.floor(Date.now() / 1000)) - 7 * 86400;
    const hasFolded = times.some((at) => at < windowStart);
    const untidied = (isObject(chat) && Array.isArray(chat['lines']) ? chat['lines'] : [])
      .filter(isObject)
      .filter((line) => lastAt === null || (num(line['at']) ?? 0) > lastAt)
      .map((line) => `${textOf(line['who']) === 'her' ? '她' : '你'}：${textOf(line['text'])}`)
      .filter((line) => !line.endsWith('：'));
    const lines = [
      firstAt === undefined ? '' : `对话开始于 ${dateText(firstAt)}。`,
      ...(hasFolded ? ['', '----------------------------', '这部分记忆被折叠，需要的话请回忆检索。', '----------------------------'] : []),
      ...(untidied.length === 0 ? [] : [
        '----------------------------',
        '未整理部分直接提供原文',
        '----------------------------',
        untidied.join('\n'),
      ]),
    ].filter((line, index) => !(index === 0 && line === ''));
    blocks.push({ id: 'action-log', layer: 'action', title: '时间记录', stability: 40, order: 0, text: lines.join('\n') });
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
  const query = input.queryText?.trim() ?? '';
  // 来自记忆涌现：与块原文高度重合时，直接返回那条记忆（原文，不摘要）。
  if (query !== '' && blockObjects.length > 0) {
    const hits = blockObjects
      .flatMap((block) => (Array.isArray(block['entries']) ? block['entries'].filter(isObject) : []))
      .filter((entry) => overlap(query, textOf(entry['text'])) >= 0.5)
      .slice(0, 3);
    const texts = hits.map((entry) => textOf(entry['text'])).filter((text) => text !== '');
    if (texts.length > 0) {
      blocks.push({ id: 'emergent-memory', layer: 'emergent', title: '来自记忆涌现', stability: 22, order: 0, text: texts.join('\n') });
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
      blocks.push({ id: 'emergent-cognition', layer: 'emergent', title: '来自认知涌现', stability: 21, order: 0, text: `与现有信念高度重合的沿革：\n${lineageTexts.join('\n\n')}` });
    }
  }

  // 涌现层：只镜像开着的期待链事件；记忆/认知涌现没有稳定读口，缺口如实记。
  const chainList = isObject(chains) && Array.isArray(chains['chains']) ? chains['chains'] : [];
  const open = chainList.filter((chain) => isObject(chain) && textOf(chain['status']) === 'open');
  const openTexts = open.map((chain) => {
    const points = Array.isArray(chain['points']) ? chain['points'].filter(isObject).map((point) => textOf(point['event'])).filter((text) => text !== '') : [];
    const topicText = textOf(chain['topic']);
    return [topicText === '' ? '' : `期待：${topicText}`, ...points].filter((line) => line !== '').join('\n');
  }).filter((text) => text !== '');
  if (openTexts.length > 0) blocks.push({ id: 'emergent-expectation', layer: 'emergent', title: '来自期待涌现', stability: 20, order: 0, text: openTexts.join('\n\n') });
  gaps.push('涌现：记忆按块原文重合；认知仅信念沿革；期待仅 open 链');

  return { blocks, gaps };
}
