#!/usr/bin/env node
/**
 * 提示词分层纯夹具：不读产品库、不启服务。
 * 验：空段静默、稳定性排序、稳定前缀 hash、镜像不改写、重复项、返回区追加。
 */
import assert from 'node:assert/strict';
import { buildTurnBase, renderStepReturn, stableHashOf } from '../dist/core/prompt/layers.js';

const full = [
  { id: 's1', layer: 'stable', title: '行为规则', text: '只输出角色说出的内容。', stability: 100, order: 0 },
  { id: 's2', layer: 'stable', title: '身份卡', text: '姓名：蓝安安。', stability: 100, order: 1 },
  { id: 'st1', layer: 'state', title: '情绪', text: '平静。', stability: 60, order: 0 },
  { id: 'a1', layer: 'action', title: '区块头', text: '2026-12-02#睡前｜时段｜3 条', stability: 40, order: 0 },
  { id: 'e1', layer: 'emergent', title: '来自记忆涌现', text: '用户说过“今天有点累”。', stability: 20, order: 0 },
];

const built = buildTurnBase(full);
assert.equal(built.system.indexOf('【稳定层】'), 0);
assert.ok(built.system.indexOf('【状态层】') > built.system.indexOf('【稳定层】'));
assert.ok(built.system.indexOf('【动作记忆】') > built.system.indexOf('【状态层】'));
assert.ok(built.system.indexOf('【涌现层】') > built.system.indexOf('【动作记忆】'));
assert.ok(built.stablePrefix.includes('只输出角色说出的内容。'));
assert.ok(!built.stablePrefix.includes('平静。'));

// 空段静默：只给 stable 时，不出现状态/动作/涌现标题
const onlyStable = buildTurnBase([full[0]]);
assert.ok(!onlyStable.system.includes('【状态层】'));
assert.ok(!onlyStable.system.includes('【动作记忆】'));
assert.ok(!onlyStable.system.includes('【涌现层】'));
assert.ok(!onlyStable.system.includes('（本轮无）'));

// 空正文/重复 id/重复正文不渲染
const deduped = buildTurnBase([
  { id: 'x', layer: 'state', text: '  ' , stability: 60 },
  { id: 'd', layer: 'action', text: '同一句', stability: 40 },
  { id: 'd', layer: 'action', text: '同一句', stability: 40 },
  { id: 'e', layer: 'emergent', text: '同一句', stability: 20 },
]);
assert.equal(deduped.blocks.length, 1);
assert.equal(deduped.blocks[0].id, 'd');

// 稳定 hash：只随稳定层变
const stateChanged = buildTurnBase([full[0], full[1], { ...full[2], text: '紧张。' }]);
assert.equal(built.stableHash, stateChanged.stableHash);
const stableChanged = buildTurnBase([{ ...full[0], text: '只输出角色说出的内容。不得旁白。' }]);
assert.notEqual(built.stableHash, stableChanged.stableHash);
assert.equal(stableHashOf(full), built.stableHash);

// 镜像不改写：正文原样出现（只去首尾空白）
const mirror = '第一行。\n第二行，保留标点。';
const mirrored = buildTurnBase([{ id: 'm', layer: 'action', text: `  ${mirror}  `, stability: 40 }]);
assert.ok(mirrored.system.includes(mirror));

// 返回区：按时间/工具/结果追加；空结果如实写“无结果”；全空不出现
const returns = renderStepReturn([
  { at: '2026-12-03 10:00', tool: 'memory.search', result: '用户：今天有点累' },
  { at: '2026-12-03 10:00', tool: 'memory.fetch', result: '' },
]);
assert.ok(returns.includes('[2026-12-03 10:00] memory.search → 用户：今天有点累'));
assert.ok(returns.includes('memory.fetch → 无结果'));
assert.equal(renderStepReturn([]), '');

// 跨轮缓存边界：状态变、稳定层不变 ⇒ 稳定前缀逐字相同且仍是前缀
{
  const turn1 = buildTurnBase([
    { id: 's', layer: 'stable', text: '稳定规则', stability: 100 },
    { id: 'st1', layer: 'state', text: '情绪：平静', stability: 60 },
    { id: 'a1', layer: 'action', text: '未整理：第一句', stability: 40 },
  ]);
  const turn2 = buildTurnBase([
    { id: 's', layer: 'stable', text: '稳定规则', stability: 100 },
    { id: 'st2', layer: 'state', text: '情绪：紧张', stability: 60 },
    { id: 'a2', layer: 'action', text: '未整理：第二句', stability: 40 },
  ]);
  assert.equal(turn1.stableHash, turn2.stableHash);
  assert.equal(turn1.stablePrefix, turn2.stablePrefix);
  assert.ok(turn2.system.startsWith(turn1.stablePrefix));
  assert.notEqual(turn1.system, turn2.system);
}

// 空输入：无标题、无占位
const empty = buildTurnBase([]);
assert.equal(empty.system, '');
assert.equal(empty.stablePrefix, '');
assert.equal(empty.blocks.length, 0);

console.log('check-prompt-layers: PASS');
