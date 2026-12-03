#!/usr/bin/env node
/**
 * 预览：从真实运行目录镜像出 TurnBase（不启服务、不写盘）。
 * 用法：
 *   node app/scripts/preview-prompt-layers.mjs [_tmp/rm-cut/app/runtime]
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildTurnBase, renderStepReturn } from '../dist/core/prompt/layers.js';

const root = process.argv[2] ?? '_tmp/rm-cut/app/runtime';
const read = (name, fallback = null) => {
  try { return JSON.parse(readFileSync(join(root, name), 'utf8')); } catch { return fallback; }
};
const snapshot = read('snapshot.json') ?? {};
const topic = read('topic-store.json') ?? { blocks: [] };
const beliefs = read('beliefs.json') ?? { beliefs: [] };
const chains = read('expectation-chains.json') ?? { chains: [] };
const cognition = read('cognition.json') ?? { slots: {} };
const chat = read('chat-log.json') ?? { lines: [] };
const emotionDims = (() => {
  try { return JSON.parse(readFileSync(new URL('../data/emotion-dimensions.json', import.meta.url), 'utf8')).dimensions ?? []; } catch { return []; }
})();
const emotionName = new Map(emotionDims.map((d) => [d.id, d.name]));
const affectionName = new Map([
  ['aff_intimacy', '亲密'], ['aff_trust', '信任'], ['aff_commitment', '承诺'],
  ['aff_attach_anx', '依恋焦虑'], ['aff_attach_avo', '依恋回避'],
]);

const character = snapshot.character ?? {};
const archive = character.archive ?? {};
const blocks = Array.isArray(topic.blocks) ? topic.blocks : [];
const allEntries = blocks.flatMap((block) => (Array.isArray(block.entries) ? block.entries : []));
const firstAt = allEntries.map((entry) => entry.at).filter((at) => typeof at === 'number').sort((a, b) => a - b)[0];
const lastAt = allEntries.map((entry) => entry.at).filter((at) => typeof at === 'number').sort((a, b) => a - b).at(-1) ?? 0;
const dateText = (seconds) => {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds)) return '';
  const d = new Date(seconds * 1000);
  const two = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}`;
};

const blocksOut = [];
const num = (value) => (typeof value === 'number' ? value.toFixed(3) : '—');

// 1. 稳定层：只镜像客观身份、常驻认知、生效信念；规则与工具说明由本层写。
blocksOut.push({
  id: 'stable-rules', layer: 'stable', title: '行为规则', stability: 100, order: 0,
  text: '只输出角色说出的内容。不需要旁白。\n你没有身体，也不在任何天气里；你只知道对方那边正是什么天气。\n对于对方的物理体感表达，根据角色状态去共情，而非“感同身受”。',
});
blocksOut.push({
  id: 'stable-tools', layer: 'stable', title: '工具使用说明', stability: 99, order: 0,
  text: '当前可用的检索工具为：记忆检索（按时间段与关键词）、原文读取（按条目引用）。检索只用于取得材料，不用于改变状态。调用前先判断是否必要；不需要时直接回答。工具返回的内容会进入返回区；没有返回的结果不得虚构。',
});
const identity = [
  archive.name ? `姓名：${archive.name}` : '',
  archive.self_claim ? `自称：${archive.self_claim}` : '',
  archive.birthday ? `生日：${archive.birthday}` : '',
  archive.user_name ? `对方称呼：${archive.user_name}` : '',
  archive.user_gender ? `对方性别：${archive.user_gender}` : '',
  archive.user_birth_month ? `对方出生年月：${archive.user_birth_month}` : '',
].filter(Boolean).join('\n');
if (identity) blocksOut.push({ id: 'stable-identity', layer: 'stable', title: '身份卡', stability: 99, order: 0, text: identity });
const selfCognition = (cognition.slots?.self ?? []).map((item) => item.text).filter(Boolean);
const userCognition = (cognition.slots?.user ?? []).map((item) => item.text).filter(Boolean);
if (selfCognition.length > 0) blocksOut.push({ id: 'stable-self', layer: 'stable', title: '自我认同', stability: 98, order: 0, text: selfCognition.join('\n') });
if (userCognition.length > 0) blocksOut.push({ id: 'stable-user', layer: 'stable', title: '对方侧写', stability: 97, order: 0, text: userCognition.join('\n') });
const activeBeliefs = (beliefs.beliefs ?? []).filter((b) => b.replacedBy === null && typeof b.text === 'string' && b.text.trim() !== '');
if (activeBeliefs.length > 0) blocksOut.push({ id: 'stable-beliefs', layer: 'stable', title: '生效中的信念', stability: 96, order: 0, text: activeBeliefs.map((b) => b.text.trim()).join('\n') });

// 2. 状态层：断面数值，不写用户原话。
const emotionLines = Object.entries(character.emotion ?? {}).map(([id, value]) => `${emotionName.get(id) ?? id}：${num(value)}`);
const affectionLines = Object.entries(character.affection ?? {}).map(([id, value]) => `${affectionName.get(id) ?? id}：${num(value)}`);
const derived = character.derived ?? {};
const expression = character.expression ?? {};
const world = snapshot.world ?? {};
const stateText = [
  emotionLines.length ? `情绪：\n${emotionLines.join('；')}` : '',
  affectionLines.length ? `感情：\n${affectionLines.join('；')}` : '',
  Object.keys(derived).length ? `整体感受：正负 ${num(derived.valence)}；矛盾 ${num(derived.ambivalence)}；激活 ${num(derived.arousal)}` : '',
  Object.keys(expression).length ? `表达方式：动作密度 ${num(expression.actionDensity)}；比喻温度 ${num(expression.metaphorTemperature)}；自我暴露 ${num(expression.selfDisclosure)}；主动性 ${num(expression.initiative)}` : '',
  world.section ? `世界：${world.section}` : '',
].filter(Boolean).join('\n\n');
if (stateText) blocksOut.push({ id: 'state-now', layer: 'state', title: '此刻', stability: 60, order: 0, text: stateText });

// 3. 动作记忆：块头直接镜像；未整理原文从 chat-log 取最后一块之后的对话。
if (blocks.length > 0) {
  const header = `对话开始于 ${dateText(firstAt)}。`;
  // 同一颗粒度只取最新一块，避免“时段/天/周/月/年”把同一段原话重复成多行块头。
  const levelRank = new Map([['时段', 0], ['天', 1], ['周', 2], ['月', 3], ['年', 4]]);
  const latestByLevel = new Map();
  for (const block of blocks) {
    const at = Math.max(...(Array.isArray(block.entries) ? block.entries.map((entry) => entry.at ?? 0) : [0]));
    const level = block.level ?? '未知';
    if (!latestByLevel.has(level) || at >= latestByLevel.get(level).at) latestByLevel.set(level, { block, at });
  }
  const folded = [...latestByLevel.values()]
    .sort((a, b) => (levelRank.get(a.block.level) ?? 9) - (levelRank.get(b.block.level) ?? 9))
    .map(({ block }) => {
      const entries = Array.isArray(block.entries) ? block.entries : [];
      return `${block.seg ?? '未知时段'}｜${block.level ?? '未知颗粒度'}｜${entries.length} 条`;
    });
  const untidied = (chat.lines ?? []).filter((line) => typeof line.at === 'number' && line.at > lastAt);
  const text = [
    header,
    '',
    '----------------------------',
    '折叠区域，需要检索获取',
    '----------------------------',
    folded.join('\n'),
    ...(untidied.length === 0 ? [] : [
      '----------------------------',
      '未整理部分直接提供原文',
      '----------------------------',
      untidied.map((line) => `${line.who === 'her' ? '她' : '你'}：${line.text}`).join('\n'),
    ]),
  ].join('\n');
  blocksOut.push({ id: 'action-log', layer: 'action', title: '时间记录', stability: 40, order: 0, text });
}

// 4. 涌现：只给真实开着的期待链/当前信念；记忆涌现用最近块原文（与动作记忆去重由层负责）。
const openChains = (chains.chains ?? []).filter((chain) => chain.status === 'open');
if (openChains.length > 0) {
  const text = openChains.map((chain) => {
    const points = (chain.points ?? []).map((point) => point.event).filter(Boolean);
    return `期待：${chain.topic ?? '未命名'}\n${points.join('\n')}`;
  }).join('\n\n');
  blocksOut.push({ id: 'emergent-expectation', layer: 'emergent', title: '来自期待涌现', stability: 20, order: 0, text });
}

const base = buildTurnBase(blocksOut);
console.log(base.system);
console.log('\n===== 读数 =====');
console.log(JSON.stringify({ chars: base.system.length, stableChars: base.stablePrefix.length, stableHash: base.stableHash, blocks: base.blocks.length }, null, 2));
const step = renderStepReturn([
  { at: '2026-12-03 10:00', tool: 'memory.search', result: '用户：今天有点累' },
  { at: '2026-12-03 10:00', tool: 'memory.fetch', result: '（无结果）' },
]);
if (step) console.log('\n===== 返回区（StepLog 视图，不拼回 TurnBase） =====\n' + step);
