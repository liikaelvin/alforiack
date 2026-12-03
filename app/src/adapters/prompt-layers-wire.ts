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
  const emotionDims = readJson(join(dataDir, 'emotion-dimensions.json'), '情绪维度表', gaps);

  // 稳定层：规则、工具说明、客观身份、常驻认知、生效信念。
  blocks.push({ id: 'stable-rules', layer: 'stable', title: '行为规则', stability: 100, order: 0, text: RULES_TEXT });
  blocks.push({ id: 'stable-tools', layer: 'stable', title: '工具使用说明', stability: 99, order: 0, text: TOOLS_TEXT });

  const character = isObject(snapshot) && isObject(snapshot['character']) ? snapshot['character'] : null;
  const archive = character !== null && isObject(character['archive']) ? character['archive'] : null;
  const identity = archive === null ? [] : [
    textOf(archive['name']) ? `姓名：${textOf(archive['name'])}` : '',
    textOf(archive['self_claim']) ? `自称：${textOf(archive['self_claim'])}` : '',
    textOf(archive['birthday']) ? `生日：${textOf(archive['birthday'])}` : '',
    textOf(archive['user_name']) ? `对方称呼：${textOf(archive['user_name'])}` : '',
    textOf(archive['user_gender']) ? `对方性别：${textOf(archive['user_gender'])}` : '',
    textOf(archive['user_birth_month']) ? `对方出生年月：${textOf(archive['user_birth_month'])}` : '',
  ].filter((line) => line !== '');
  if (identity.length > 0) blocks.push({ id: 'stable-identity', layer: 'stable', title: '身份卡', stability: 98, order: 0, text: identity.join('\n') });
  else gaps.push('身份卡：archive 无可用客观字段');

  const slots = isObject(cognition) && isObject(cognition['slots']) ? cognition['slots'] : null;
  const slotTexts = (key: 'self' | 'user'): string[] => {
    const list = slots === null ? null : slots[key];
    if (!Array.isArray(list)) return [];
    return list.map((item) => isObject(item) ? textOf(item['text']) : '').filter((text) => text !== '');
  };
  const selfTexts = slotTexts('self');
  const userTexts = slotTexts('user');
  if (selfTexts.length > 0) blocks.push({ id: 'stable-self', layer: 'stable', title: '自我认同', stability: 97, order: 0, text: selfTexts.join('\n') });
  if (userTexts.length > 0) blocks.push({ id: 'stable-user', layer: 'stable', title: '对方侧写', stability: 96, order: 0, text: userTexts.join('\n') });

  const beliefList = isObject(beliefs) && Array.isArray(beliefs['beliefs']) ? beliefs['beliefs'] : [];
  const activeBeliefs = beliefList
    .map((item) => isObject(item) ? { text: textOf(item['text']), replacedBy: item['replacedBy'] } : null)
    .filter((item): item is { text: string; replacedBy: unknown } => item !== null && item.text !== '' && (item.replacedBy === null || item.replacedBy === undefined));
  if (activeBeliefs.length > 0) blocks.push({ id: 'stable-beliefs', layer: 'stable', title: '生效中的信念', stability: 95, order: 0, text: activeBeliefs.map((item) => item.text).join('\n') });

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

  // 动作记忆：最新块头 + 未整理原文；正文逐字镜像。
  const blockList = isObject(topic) && Array.isArray(topic['blocks']) ? topic['blocks'] : [];
  const blockObjects = blockList.filter(isObject);
  const allEntries = blockObjects.flatMap((block) => Array.isArray(block['entries']) ? block['entries'].filter(isObject) : []);
  const times = allEntries.map((entry) => num(entry['at'])).filter((at): at is number => at !== null).sort((a, b) => a - b);
  const firstAt = times[0];
  const lastAt = times.length > 0 ? times[times.length - 1] : null;
  if (blockObjects.length > 0) {
    const levelRank = new Map<string, number>([['时段', 0], ['天', 1], ['周', 2], ['月', 3], ['年', 4]]);
    const latest = new Map<string, { block: Json; at: number }>();
    for (const block of blockObjects) {
      const level = textOf(block['level']) || '未知';
      const at = Math.max(0, ...(Array.isArray(block['entries']) ? block['entries'].filter(isObject).map((entry) => num(entry['at']) ?? 0) : [0]));
      if (!latest.has(level) || at >= (latest.get(level)?.at ?? -1)) latest.set(level, { block, at });
    }
    const folded = [...latest.values()]
      .sort((a, b) => (levelRank.get(textOf(a.block['level'])) ?? 9) - (levelRank.get(textOf(b.block['level'])) ?? 9))
      .map(({ block }) => {
        const entries = Array.isArray(block['entries']) ? block['entries'] : [];
        return `${textOf(block['seg']) || '未知时段'}｜${textOf(block['level']) || '未知颗粒度'}｜${String(entries.length)} 条`;
      });
    const untidied = (isObject(chat) && Array.isArray(chat['lines']) ? chat['lines'] : [])
      .filter(isObject)
      .filter((line) => lastAt === null || (num(line['at']) ?? 0) > lastAt)
      .map((line) => `${textOf(line['who']) === 'her' ? '她' : '你'}：${textOf(line['text'])}`)
      .filter((line) => !line.endsWith('：'));
    const text = [
      firstAt === undefined ? '' : `对话开始于 ${dateText(firstAt)}。`,
      '',
      '----------------------------',
      '折叠区域，需要检索获取',
      '----------------------------',
      folded.join('\n'),
      ...(untidied.length === 0 ? [] : [
        '----------------------------',
        '未整理部分直接提供原文',
        '----------------------------',
        untidied.join('\n'),
      ]),
    ].filter((line, index) => !(index === 0 && line === '')).join('\n');
    blocks.push({ id: 'action-log', layer: 'action', title: '时间记录', stability: 40, order: 0, text });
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
  if (openTexts.length === 0) gaps.push('涌现：期待链无 open 项；记忆/认知涌现读口未接');
  else gaps.push('涌现：仅期待涌现有读口；记忆/认知涌现未接');

  return { blocks, gaps };
}
