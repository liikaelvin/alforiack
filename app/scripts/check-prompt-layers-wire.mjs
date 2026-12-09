#!/usr/bin/env node
/**
 * prompt-layers-wire 夹具：正常/空/缺文件/坏 JSON 四态，以及身份/信念/动作/期待镜像。
 * 不读真实运行目录、不启服务、不调模型。
 */
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { buildPromptBlocksFromRuntime } from '../dist/adapters/prompt-layers-wire.js';
import { buildTurnBase } from '../dist/core/prompt/layers.js';

const at = Math.floor(new Date(2026, 11, 2, 22, 57, 43).getTime() / 1000);
mkdirSync(join(process.cwd(), '_tmp'), { recursive: true });
const root = mkdtempSync(join(process.cwd(), '_tmp', 'prompt-wire-'));
const runtime = join(root, 'runtime');
const data = join(root, 'data');
mkdirSync(runtime, { recursive: true });
mkdirSync(data, { recursive: true });

const write = (dir, name, value) => writeFileSync(join(dir, name), JSON.stringify(value), 'utf8');
write(data, 'emotion-dimensions.json', { dimensions: [{ id: 'emo_joy', name: '喜悦' }, { id: 'emo_sadness', name: '悲伤' }] });
write(runtime, 'snapshot.json', {
  character: {
    archive: { name: '蓝安安', self_claim: '我', birthday: '2006-03-04', user_name: '大肥鱼' },
    emotion: { emo_joy: 0.1, emo_sadness: 0.2 },
    affection: { aff_intimacy: 0.3, aff_trust: -0.4 },
    derived: { valence: -0.1, ambivalence: 0.2, arousal: 0.3 },
    expression: { actionDensity: 0.4, metaphorTemperature: 0.5, selfDisclosure: 0.3, initiative: 0.5 },
  },
  world: { section: '用户的位置：杭州；现在：深夜' },
});
write(runtime, 'identity.json', { schema: 'stable-identity/v1', fields: { sex: '女', race: '精灵', bornAt: '2006-03-04', ageAtBirth: '20' } });
write(runtime, 'cognition.json', { slots: { self: [{ text: '她说话短' }], user: [{ text: '他是大肥鱼' }], world: [] } });
write(runtime, 'beliefs.json', { beliefs: [
  { id: 'b0', peg: 'p1', at: at - 86400, text: '旧结论', replacedBy: 'b1' },
  { id: 'b1', peg: 'p1', at, text: '他不喜欢被追问', replacedBy: null },
] });
write(runtime, 'topic-store.json', { blocks: [
  { seg: '2026-12-02#睡前', level: '时段', entries: [{ at, text: '用户：今天有点累' }] },
  { seg: '2026-11-20#睡前', level: '时段', entries: [{ at: at - 10 * 86400, text: '更早的原文' }] },
] });
write(runtime, 'expectation-chains.json', { chains: [
  { topic: '他会不会回来', status: 'open', points: [{ event: '他说今天有点累' }] },
  { topic: '旧期待', status: 'closed', points: [{ event: '不该出现' }] },
] });
write(runtime, 'chat-log.json', { lines: [
  { at: at + 10, who: 'user', text: '今天有点累' },
  { at: at + 11, who: 'her', text: '怎么累的。' },
] });

/* 〔杀旧链〕记忆区只由调用方给（`logBlock`）：本层不再自己拼。这里造一份等价的内容验接线。 */
const logBlock = ['对话开始于[2026-12-02 22:57:43]', '', '12月2日·睡前 ｜ 聊天', '', '12月2日·睡前', '你：今天有点累', '她：怎么累的。'].join('\n');
const normal = buildPromptBlocksFromRuntime({ runtimeDir: runtime, dataDir: data, queryText: '他不喜欢被追问', logBlock });
const system = buildTurnBase(normal.blocks).system;
assert.ok(system.includes('生理性别：女'));
assert.ok(system.includes('种族：精灵'));
assert.ok(!system.includes('姓名：蓝安安'));
assert.ok(system.includes('她说话短'));
assert.ok(system.includes('他不喜欢被追问'));
assert.ok(system.includes('认知浮现'));
assert.ok(system.includes('旧结论'));
assert.ok(system.includes('12月2日·睡前 ｜ 聊天'));
assert.ok(!system.includes('｜时段｜'));
assert.ok(system.includes('你：今天有点累'));
/* 〔2026-12-09〕期待浮现改成**触发式**：这句话跟期待链对不上就不报（改前是 open 就每轮贴）。 */
assert.ok(!system.includes('期待：他会不会回来'), 'query 与期待链无关时不该浮现');
{
  const expectSystem = buildTurnBase(buildPromptBlocksFromRuntime({ runtimeDir: runtime, dataDir: data, queryText: '他今天会不会回来', logBlock }).blocks).system;
  assert.ok(expectSystem.includes('期待：他会不会回来'), 'query 与期待链对得上时应浮现一轮');
}
{
  const memory = buildPromptBlocksFromRuntime({ runtimeDir: runtime, dataDir: data, queryText: '今天有点累', logBlock });
  const memorySystem = buildTurnBase(memory.blocks).system;
  assert.ok(memorySystem.includes('记忆浮现'));
  assert.ok(memorySystem.includes('用户：今天有点累'));
}
assert.ok(!system.includes('不该出现'));
assert.ok(system.includes('喜悦：0.100'));
assert.ok(!system.includes('（本轮无）'));

// 空数组：没有内容的分区不渲染
write(runtime, 'beliefs.json', { beliefs: [] });
write(runtime, 'cognition.json', { slots: { self: [], user: [] } });
write(runtime, 'topic-store.json', { blocks: [] });
write(runtime, 'expectation-chains.json', { chains: [] });
const empty = buildPromptBlocksFromRuntime({ runtimeDir: runtime, dataDir: data });
const emptySystem = buildTurnBase(empty.blocks).system;
assert.ok(!emptySystem.includes('生效中的信念'));
/* 〔所有者 2026-12-05〕自我认同是**常驻格**：没有条目也要摆出来（写「暂无」），
 * 让她知道自己有这一格、可以用 edit_cognition 写进去。 */
assert.ok(emptySystem.includes('自我认知'));
assert.ok(emptySystem.includes('暂无'));
assert.ok(!emptySystem.includes('动作记忆'));
assert.ok(!emptySystem.includes('来自期待涌现'));

// 缺文件：不抛，记 gap
const missingDir = join(root, 'missing');
mkdirSync(missingDir);
const missing = buildPromptBlocksFromRuntime({ runtimeDir: missingDir, dataDir: data });
assert.ok(missing.gaps.some((gap) => gap.includes('断面')));
assert.ok(missing.gaps.some((gap) => gap.includes('块链')));
assert.ok(buildTurnBase(missing.blocks).system.includes('【稳定层】'));

// 坏 JSON：记 gap，不抛
const badDir = join(root, 'bad');
mkdirSync(badDir);
writeFileSync(join(badDir, 'beliefs.json'), '{not json', 'utf8');
const bad = buildPromptBlocksFromRuntime({ runtimeDir: badDir, dataDir: data });
assert.ok(bad.gaps.some((gap) => gap.includes('信念库') && gap.includes('坏 JSON')));

rmSync(root, { recursive: true, force: true });
console.log('check-prompt-layers-wire: PASS');
